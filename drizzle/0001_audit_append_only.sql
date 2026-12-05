-- Single-row chain head. Only the SECURITY DEFINER trigger below touches it.
CREATE TABLE IF NOT EXISTS audit_chain_head (
  id        boolean PRIMARY KEY DEFAULT true CHECK (id),
  last_seq  bigint  NOT NULL,
  last_hash text    NOT NULL
);
INSERT INTO audit_chain_head (id, last_seq, last_hash)
VALUES (true, 0, repeat('0', 64))
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

-- Canonical, unambiguous serialization of an entry (everything except id and hash).
CREATE OR REPLACE FUNCTION audit_entry_payload(e audit_log) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_array(
    e.seq,
    to_char(e.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    e.actor_id, e.actor_email, e.action, e.document_id, e.target_user_id,
    e.outcome, e.ip, e.user_agent, e.details, e.prev_hash
  )::text
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION audit_entry_hash(e audit_log) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT encode(sha256(convert_to(audit_entry_payload(e), 'UTF8')), 'hex')
$$;
--> statement-breakpoint

-- Assigns seq, server time, prev_hash and hash. FOR UPDATE on the head row serializes
-- concurrent inserts, so the chain can never fork.
CREATE OR REPLACE FUNCTION audit_log_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  head audit_chain_head%ROWTYPE;
BEGIN
  SELECT * INTO head FROM audit_chain_head WHERE id = true FOR UPDATE;
  NEW.seq         := head.last_seq + 1;
  NEW.occurred_at := clock_timestamp();
  NEW.prev_hash   := head.last_hash;
  NEW.hash        := audit_entry_hash(NEW);
  UPDATE audit_chain_head SET last_seq = NEW.seq, last_hash = NEW.hash WHERE id = true;
  RETURN NEW;
END $$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION audit_log_reject_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END $$;
--> statement-breakpoint

CREATE TRIGGER audit_log_before_insert
  BEFORE INSERT ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_before_insert();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_reject_mutation();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_reject_mutation();
--> statement-breakpoint

-- Walks the chain: detects edited rows (hash mismatch), deleted middle rows (seq gap /
-- prev_hash mismatch) and deleted tail rows (head mismatch).
CREATE OR REPLACE FUNCTION audit_verify_chain()
RETURNS TABLE (valid boolean, checked bigint, first_invalid_seq bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  r audit_log%ROWTYPE;
  expected_prev text := repeat('0', 64);
  expected_seq  bigint := 1;
  n bigint := 0;
BEGIN
  FOR r IN SELECT * FROM audit_log ORDER BY seq LOOP
    IF r.seq <> expected_seq OR r.prev_hash <> expected_prev OR r.hash <> audit_entry_hash(r) THEN
      RETURN QUERY SELECT false, n, r.seq;
      RETURN;
    END IF;
    expected_prev := r.hash;
    expected_seq  := r.seq + 1;
    n := n + 1;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM audit_chain_head WHERE last_seq = n AND last_hash = expected_prev) THEN
    RETURN QUERY SELECT false, n, n + 1;
    RETURN;
  END IF;
  RETURN QUERY SELECT true, n, NULL::bigint;
END $$;
