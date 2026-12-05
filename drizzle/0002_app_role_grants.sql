DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'trustvault_app') THEN
    CREATE ROLE trustvault_app NOLOGIN;   -- LOGIN + password set by scripts/db/set-app-role-password.ts
  END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM trustvault_app;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO trustvault_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE         ON users          TO trustvault_app;
GRANT SELECT, INSERT, DELETE         ON sessions       TO trustvault_app;
GRANT SELECT, INSERT, UPDATE         ON documents      TO trustvault_app;
GRANT SELECT, INSERT, DELETE         ON document_blobs TO trustvault_app;
GRANT SELECT, INSERT, UPDATE         ON shares         TO trustvault_app;
GRANT SELECT, INSERT                 ON audit_log      TO trustvault_app;  -- never UPDATE/DELETE/TRUNCATE
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO trustvault_app;
--> statement-breakpoint
REVOKE ALL ON FUNCTION audit_verify_chain() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION audit_verify_chain() TO trustvault_app;
-- NOTE: no privileges on audit_chain_head or __drizzle_migrations. No ALTER DEFAULT PRIVILEGES.
-- RULE: every future migration that adds a table MUST add its explicit GRANT here (new migration).
