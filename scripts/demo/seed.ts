/**
 * Presentation data seeder.
 *
 * Creates fictional demo accounts (@example.com), uploads sample documents, shares, revokes and
 * provokes a few denials, all through the app's public HTTP API. Nothing touches the database
 * directly, so every password is Argon2id-hashed, every file is encrypted with AES-256-GCM, and
 * every event lands in the hash-chained audit log exactly as it would for real users.
 *
 * Usage (server must be running):  npm run demo:seed            -> http://localhost:3100
 *                                   BASE_URL=https://… npm run demo:seed
 *
 * Passwords are random per account and written only to manuals/demo-accounts.local.md
 * (git-ignored). Re-running is safe: existing accounts are logged in with the saved password and
 * documents that already exist (same filename for the same owner) are not uploaded twice.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:3100').replace(
  /\/$/,
  '',
);
const CRED_DIR = join(process.cwd(), 'manuals');
const CRED_FILE = join(CRED_DIR, 'demo-accounts.local.md');
const CRED_JSON = join(CRED_DIR, 'demo-accounts.local.json');

type Account = { key: string; email: string; role: string };
type Permission = 'view' | 'download';

const ACCOUNTS: Account[] = [
  {
    key: 'priya',
    email: 'priya.sharma@example.com',
    role: 'Head of Legal — owns contracts and board papers',
  },
  {
    key: 'marcus',
    email: 'marcus.lee@example.com',
    role: 'Finance Director — owns forecasts and budgets',
  },
  {
    key: 'elena',
    email: 'elena.garcia@example.com',
    role: 'Board member — receives shared documents',
  },
  {
    key: 'sam',
    email: 'sam.okafor@example.com',
    role: 'External auditor — was given access, then revoked',
  },
  {
    key: 'jordan',
    email: 'jordan.kim@example.com',
    role: 'Outsider — no shares; every attempt is denied',
  },
];

// ---------------------------------------------------------------- tiny HTTP client with a cookie
class Session {
  cookie = '';
  constructor(readonly email: string) {}

  async req(method: string, path: string, body?: unknown, form?: FormData) {
    const headers: Record<string, string> = {};
    if (this.cookie) headers.cookie = this.cookie;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      redirect: 'manual',
    });
    // Keep only the session cookie name=value; over HTTPS it is __Host-tv_session, locally tv_session.
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const m = /((?:__Host-)?tv_session=[^;]*)/.exec(setCookie);
      if (m?.[1]) this.cookie = m[1];
    }
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      /* binary or HTML body */
    }
    return { status: res.status, json };
  }
}

// ---------------------------------------------------------------- sample file builders
function pdf(title: string, lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const content = [
    'BT /F2 18 Tf 72 740 Td (' + esc(title) + ') Tj ET',
    'BT /F1 10 Tf 72 722 Td (CONFIDENTIAL - fictional sample document for the TrustVault demo) Tj ET',
    ...lines.map(
      (l, i) => `BT /F1 11 Tf 72 ${690 - i * 18} Td (${esc(l)}) Tj ET`,
    ),
  ].join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets
    .map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)
    .join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// A simple bar chart (RGB PNG) drawn pixel by pixel; no image libraries needed.
function barChartPng(values: number[]): Buffer {
  const w = 480;
  const h = 280;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  const max = Math.max(...values);
  const barW = Math.floor((w - 60) / values.length) - 12;
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      let rgb: [number, number, number] = [248, 249, 250];
      if (y === h - 30 && x > 30 && x < w - 20) rgb = [85, 91, 102];
      const i = Math.floor((x - 40) / (barW + 12));
      const inBar =
        x >= 40 && i >= 0 && i < values.length && (x - 40) % (barW + 12) < barW;
      if (inBar) {
        const top = h - 30 - Math.round((values[i]! / max) * (h - 70));
        if (y >= top && y < h - 30)
          rgb = i === values.length - 1 ? [29, 78, 216] : [10, 11, 13];
      }
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = rgb[0];
      raw[o + 1] = rgb[1];
      raw[o + 2] = rgb[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

type DocSpec = { owner: string; filename: string; mime: string; bytes: Buffer };

const DOCS: DocSpec[] = [
  {
    owner: 'priya',
    filename: 'NDA-Acme-Corp-2026.pdf',
    mime: 'application/pdf',
    bytes: pdf('Mutual Non-Disclosure Agreement', [
      'Parties: Northwind Holdings Ltd. and Acme Corp. (both fictional).',
      'Term: 24 months from the effective date of 1 March 2026.',
      '1. Confidential Information includes all financial and technical data.',
      '2. The receiving party shall use it only to evaluate the proposed deal.',
      '3. Obligations survive termination for three (3) years.',
      'Signed: P. Sharma, Head of Legal',
    ]),
  },
  {
    owner: 'priya',
    filename: 'Merger-Term-Sheet-DRAFT.pdf',
    mime: 'application/pdf',
    bytes: pdf('Project Lighthouse - Indicative Term Sheet', [
      'Status: DRAFT v3 - not for distribution.',
      'Structure: share purchase of 100% of the target.',
      'Indicative price range: subject to due diligence.',
      'Exclusivity: 60 days from signature.',
      'Conditions: board approval, regulatory clearance.',
    ]),
  },
  {
    owner: 'priya',
    filename: 'Board-Minutes-Q4-2026.md',
    mime: 'text/plain',
    bytes: Buffer.from(
      [
        '# Board Meeting Minutes - Q4 2026 (fictional)',
        '',
        '**Present:** E. Garcia (chair), P. Sharma, M. Lee',
        '',
        '## 1. Project Lighthouse',
        '- Term sheet reviewed; legal to circulate v4 next week.',
        '',
        '## 2. Budget 2027',
        '- Finance presented the draft; approved subject to headcount review.',
        '',
        '## 3. Audit',
        '- External auditor access to be time-boxed and revoked after fieldwork.',
        '',
      ].join('\n'),
    ),
  },
  {
    owner: 'marcus',
    filename: 'Q4-Revenue-Forecast.csv',
    mime: 'text/plain',
    bytes: Buffer.from(
      [
        'region,oct,nov,dec,q4_total',
        'North,412000,398500,455200,1265700',
        'South,301250,322900,340100,964250',
        'East,275400,281000,299800,856200',
        'West,350900,362300,401750,1114950',
        '',
      ].join('\n'),
    ),
  },
  {
    owner: 'marcus',
    filename: 'Budget-2027-Summary.pdf',
    mime: 'application/pdf',
    bytes: pdf('Budget 2027 - Summary', [
      'Operating expenditure: flat versus 2026.',
      'Capital expenditure: +8% (data-centre refresh).',
      'Headcount: +4 roles in Security and Compliance.',
      'Prepared by: M. Lee, Finance Director',
    ]),
  },
  {
    owner: 'marcus',
    filename: 'Quarterly-Revenue-Chart.png',
    mime: 'image/png',
    bytes: barChartPng([62, 71, 68, 80, 77, 93]),
  },
];

// ---------------------------------------------------------------- credentials (local only)
type Creds = Record<string, string>;
function loadCreds(): Creds {
  if (!existsSync(CRED_JSON)) return {};
  return JSON.parse(readFileSync(CRED_JSON, 'utf8')) as Creds;
}
function saveCreds(creds: Creds) {
  mkdirSync(CRED_DIR, { recursive: true });
  writeFileSync(CRED_JSON, JSON.stringify(creds, null, 2));
  const rows = ACCOUNTS.map(
    (a) =>
      `| ${a.email} | \`${creds[a.email] ?? '(not created)'}\` | ${a.role} |`,
  );
  writeFileSync(
    CRED_FILE,
    [
      '# TrustVault demo accounts (LOCAL ONLY — never commit)',
      '',
      `Seeded against: ${BASE_URL}`,
      '',
      '| Email | Password | Persona |',
      '| --- | --- | --- |',
      ...rows,
      '',
      'All people and documents are fictional. Your own admin account is not listed here.',
      '',
    ].join('\n'),
  );
}
function newPassword(): string {
  // 4 random words-ish chunks: 20+ chars, well inside the 12–128 rule.
  return `Demo-${randomBytes(9).toString('base64url')}-${randomBytes(3).toString('hex')}`;
}

// ---------------------------------------------------------------- steps
function check(ok: boolean, label: string, status: number) {
  console.log(`${ok ? '  ok ' : ' FAIL'}  ${label} -> ${status}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  console.log(`Seeding demo data via ${BASE_URL}\n`);
  const health = await fetch(`${BASE_URL}/api/health`).catch(() => null);
  if (!health || !health.ok) {
    throw new Error(
      `Server not reachable at ${BASE_URL}. Start it first (npm run build && npm run start:test).`,
    );
  }

  const creds = loadCreds();
  const s: Record<string, Session> = {};

  console.log('Accounts');
  for (const a of ACCOUNTS) {
    const sess = new Session(a.email);
    let password = creds[a.email];
    if (!password) {
      password = newPassword();
      const r = await sess.req('POST', '/api/auth/signup', {
        email: a.email,
        password,
      });
      if (r.status === 409) {
        console.log(
          `  skip  ${a.email} already exists but no saved password; not used`,
        );
        continue;
      }
      check(r.status === 201, `signup ${a.email}`, r.status);
      if (r.status !== 201) continue;
      creds[a.email] = password;
      saveCreds(creds);
    } else {
      const r = await sess.req('POST', '/api/auth/login', {
        email: a.email,
        password,
      });
      check(r.status === 200, `login ${a.email}`, r.status);
      if (r.status !== 200) continue;
    }
    s[a.key] = sess;
  }
  saveCreds(creds);
  const need = (k: string) => {
    const x = s[k];
    if (!x) throw new Error(`Account "${k}" unavailable; see messages above.`);
    return x;
  };

  console.log('\nDocuments');
  const ids: Record<string, string> = {};
  for (const d of DOCS) {
    const owner = need(d.owner);
    const list = await owner.req('GET', '/api/documents');
    const existing = (
      list.json.documents as { id: string; filename: string }[] | undefined
    )?.find((x) => x.filename === d.filename);
    if (existing) {
      ids[d.filename] = existing.id;
      console.log(`  skip  ${d.filename} (already uploaded)`);
      continue;
    }
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(d.bytes)], { type: d.mime }),
      d.filename,
    );
    const r = await owner.req('POST', '/api/documents', undefined, form);
    check(r.status === 201, `upload ${d.filename}`, r.status);
    if (r.status === 201) ids[d.filename] = r.json.id as string;
  }

  const email = (k: string) => ACCOUNTS.find((a) => a.key === k)!.email;
  const share = async (
    owner: string,
    file: string,
    to: string,
    permission: Permission,
  ) => {
    const r = await need(owner).req(
      'POST',
      `/api/documents/${ids[file]}/shares`,
      {
        email: email(to),
        permission,
      },
    );
    check(
      r.status === 201 || r.status === 200,
      `${owner} shares ${file} with ${to} (${permission})`,
      r.status,
    );
    return (r.json.share as { granteeId?: string } | undefined)?.granteeId;
  };
  const hit = async (
    who: string,
    file: string,
    kind: 'view' | 'download',
    expect: number,
  ) => {
    const r = await need(who).req('GET', `/api/documents/${ids[file]}/${kind}`);
    check(
      r.status === expect,
      `${who} ${kind}s ${file} (expect ${expect})`,
      r.status,
    );
  };

  console.log('\nSharing');
  await share('priya', 'NDA-Acme-Corp-2026.pdf', 'elena', 'download');
  await share('priya', 'NDA-Acme-Corp-2026.pdf', 'marcus', 'view');
  await share('priya', 'Board-Minutes-Q4-2026.md', 'elena', 'view');
  const samGrantee = await share(
    'priya',
    'Board-Minutes-Q4-2026.md',
    'sam',
    'view',
  );
  await share('priya', 'Merger-Term-Sheet-DRAFT.pdf', 'marcus', 'view');
  await share('priya', 'Merger-Term-Sheet-DRAFT.pdf', 'marcus', 'download'); // share.update
  await share('marcus', 'Q4-Revenue-Forecast.csv', 'priya', 'download');
  await share('marcus', 'Q4-Revenue-Forecast.csv', 'sam', 'view');
  await share('marcus', 'Budget-2027-Summary.pdf', 'elena', 'view');
  await share('marcus', 'Quarterly-Revenue-Chart.png', 'elena', 'view');
  await share('marcus', 'Quarterly-Revenue-Chart.png', 'priya', 'view');

  console.log('\nActivity');
  await hit('elena', 'NDA-Acme-Corp-2026.pdf', 'view', 200);
  await hit('elena', 'NDA-Acme-Corp-2026.pdf', 'download', 200);
  await hit('marcus', 'NDA-Acme-Corp-2026.pdf', 'view', 200);
  await hit('marcus', 'NDA-Acme-Corp-2026.pdf', 'download', 403); // view-only -> denied
  await hit('elena', 'Board-Minutes-Q4-2026.md', 'view', 200);
  await hit('sam', 'Board-Minutes-Q4-2026.md', 'view', 200);
  await hit('sam', 'Q4-Revenue-Forecast.csv', 'view', 200);
  await hit('priya', 'Q4-Revenue-Forecast.csv', 'download', 200);
  await hit('marcus', 'Merger-Term-Sheet-DRAFT.pdf', 'download', 200);
  await hit('elena', 'Quarterly-Revenue-Chart.png', 'view', 200);
  await hit('jordan', 'Merger-Term-Sheet-DRAFT.pdf', 'view', 404); // stranger -> uniform 404

  console.log('\nRevocation');
  if (samGrantee) {
    const r = await need('priya').req(
      'DELETE',
      `/api/documents/${ids['Board-Minutes-Q4-2026.md']}/shares/${samGrantee}`,
    );
    check(
      r.status === 200 || r.status === 204,
      'priya revokes sam on Board-Minutes-Q4-2026.md',
      r.status,
    );
    await hit('sam', 'Board-Minutes-Q4-2026.md', 'view', 404); // revoked -> next request refused
  }

  console.log('\nFailed login (shows in the audit log)');
  const bad = new Session(email('jordan'));
  const r = await bad.req('POST', '/api/auth/login', {
    email: email('priya'),
    password: 'wrong-password-123',
  });
  check(r.status === 401, 'login as priya with a wrong password', r.status);

  console.log(`\nDone. Credentials: ${CRED_FILE}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
