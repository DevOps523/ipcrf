# IPCRF Phase 1 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and prove the Cloudflare D1/R2/API, device authorization, SMTP, localhost companion, and PNPKI foundation required by every later feature.

**Architecture:** A dependency-light TypeScript Cloudflare Worker owns validation, D1, private R2, roles, mutations, and SMTP. The existing React project gains a Node companion bound only to `127.0.0.1`; it keeps the raw device key and PNPKI password outside browser storage and performs the real certificate proof locally.

**Tech Stack:** Cloudflare Workers, TypeScript, Wrangler, D1/SQLite, R2, Workers TCP sockets, Vitest with `@cloudflare/vitest-pool-workers`, Node built-ins, `pdf-lib`, `@signpdf/signpdf`, `@signpdf/signer-p12`, `@signpdf/placeholder-pdf-lib`, `@signpdf/utils`, `node-forge`.

## Global Constraints

- PDFs remain private; no public R2 URL.
- D1 stores only SHA-256 device-key hashes.
- The companion binds only to `127.0.0.1`.
- P12 files/passwords never leave the Supervisor computer; passwords live only in process memory.
- The actual PNPKI P12 must sign an 8.5-by-13-inch PDF and validate in Adobe Acrobat after an R2 round trip before signature UI work.
- Gmail SMTP uses `smtp.gmail.com:465` with implicit TLS.
- Every mutation requires `Idempotency-Key`; D1 constraints remain authoritative.
- `.dev.vars`, `.local/`, P12/PFX files, proof PDFs, and `.superpowers/` stay out of Git.

## File Map

- `cloudflare-api/src/index.ts` — route dispatch.
- `cloudflare-api/src/http.ts` — envelopes, API errors, CORS.
- `cloudflare-api/src/auth.ts` — device roles.
- `cloudflare-api/src/idempotency.ts` — mutation reservation/replay.
- `cloudflare-api/src/validation.ts` — shared boundary validation.
- `cloudflare-api/src/storage.ts` — R2 versioning and cleanup.
- `cloudflare-api/src/smtp.ts` — Gmail SMTP and MIME.
- `cloudflare-api/src/routes/settings.ts` — session/cycle routes.
- `cloudflare-api/src/routes/proof.ts` — Supervisor-only temporary R2 compatibility round trip.
- `cloudflare-api/migrations/0001_initial.sql` — MVP schema.
- `admin-dashboard/server/index.js` — localhost server/proxy.
- `admin-dashboard/server/signing.js` — P12 inspection/signing.
- `admin-dashboard/server/prove-pnpki.mjs` — compatibility proof.

---

### Task 1: Scaffold the Worker and HTTP contract

**Files:**
- Create: `.gitignore`
- Create: `cloudflare-api/package.json`
- Create: `cloudflare-api/tsconfig.json`
- Create: `cloudflare-api/wrangler.jsonc`
- Create: `cloudflare-api/vitest.config.ts`
- Create: `cloudflare-api/worker-configuration.d.ts` using `wrangler types`
- Create: `cloudflare-api/src/http.ts`
- Create: `cloudflare-api/src/index.ts`
- Test: `cloudflare-api/test/http.test.ts`

**Interfaces:**
- Produces `Env`, `ApiError`, `json`, `problem`, `requireIdempotencyKey`, and `withPublicCors`.
- Envelopes are `{ok:true,data:T}` and `{ok:false,error:{code,message,fields?}}`.

- [ ] **Step 1: Write the failing contract test**

```ts
import { expect, it } from 'vitest';
import { ApiError, json, problem, requireIdempotencyKey } from '../src/http';
it('uses stable envelopes', async () => {
  expect(await json({ id:'7' }).json()).toEqual({ ok:true, data:{ id:'7' } });
  const response=problem(new ApiError(422,'VALIDATION_FAILED','Invalid',{gmail:'Required'}));
  expect([response.status,await response.json()]).toEqual([422,{ok:false,error:{code:'VALIDATION_FAILED',message:'Invalid',fields:{gmail:'Required'}}}]);
});
it('requires idempotency', () => expect(() => requireIdempotencyKey(new Request('https://x',{method:'POST'}))).toThrow(/Idempotency-Key/));
```

- [ ] **Step 2: Verify the test fails**

Run: `cd cloudflare-api && npm test -- --run test/http.test.ts`

Expected: FAIL because `src/http.ts` is absent.

- [ ] **Step 3: Implement the contract and configuration**

Use scripts `dev=wrangler dev`, `deploy=wrangler deploy`, `test=vitest`, `typecheck=tsc --noEmit`, `types=wrangler types`; install `wrangler>=4.36.0`, `vitest^4.1.0`, TypeScript, and `@cloudflare/vitest-pool-workers`.

```ts
export class ApiError extends Error {
  constructor(public status:number,public code:string,message:string,public fields?:Record<string,string>){super(message)}
}
export const json=<T>(data:T,status=200)=>Response.json({ok:true,data},{status,headers:{'Cache-Control':'no-store'}});
export function problem(error:unknown){
  const value=error instanceof ApiError?error:new ApiError(500,'INTERNAL_ERROR','The request could not be completed.');
  return Response.json({ok:false,error:{code:value.code,message:value.message,...(value.fields&&{fields:value.fields})}},{status:value.status,headers:{'Cache-Control':'no-store'}});
}
export function requireIdempotencyKey(request:Request){
  const key=request.headers.get('Idempotency-Key')?.trim();
  if(!key||key.length>100)throw new ApiError(400,'IDEMPOTENCY_KEY_REQUIRED','A valid Idempotency-Key header is required.');
  return key;
}
```

`withPublicCors` permits exact origins from `APPS_SCRIPT_ORIGINS`, sets `Vary: Origin`, and allows `GET,POST,OPTIONS` plus `Content-Type,Idempotency-Key`. Configure D1 `DB`, R2 `PDFS`, lookup rate limit 60/minute, submit limit 10/minute, and required secrets `SMTP_USER`,`SMTP_APP_PASSWORD`. Add ignore rules for `.superpowers/`, `.vscode/`, `node_modules`, `dist`, `.dev.vars`, `admin-dashboard/.local/`, `*.p12`, `*.pfx`, and proof PDFs.

- [ ] **Step 4: Verify contract and types**

Run: `cd cloudflare-api && npm install && npm run types && npm test -- --run test/http.test.ts && npm run typecheck`

Expected: tests PASS; TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add .gitignore cloudflare-api
git commit -m "feat: scaffold Cloudflare API contract"
```

---

### Task 2: Create the D1 schema

**Files:**
- Create: `cloudflare-api/migrations/0001_initial.sql`
- Test: `cloudflare-api/test/migrations.test.ts`
- Modify: `cloudflare-api/vitest.config.ts`

**Interfaces:**
- Produces `users`, `system_settings`, `admin_devices`, `submissions`, `idempotency_keys`, and `object_cleanup`.
- Enforces one active Supervisor and one submission per ID/year/semester.

- [ ] **Step 1: Write failing migration tests**

```ts
beforeAll(async()=>applyD1Migrations(env.DB,env.TEST_MIGRATIONS));
it('seeds First semester',async()=>expect(await env.DB.prepare('SELECT active_semester FROM system_settings WHERE id=1').first()).toEqual({active_semester:'First'}));
it('rejects case-insensitive duplicate IDs',async()=>{
  await env.DB.prepare("INSERT INTO users VALUES('ABC-1','A','ML','PANGLAO',1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").run();
  await expect(env.DB.prepare("INSERT INTO users VALUES('abc-1','B','ML','PANGLAO',1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").run()).rejects.toThrow();
});
```

- [ ] **Step 2: Verify missing tables fail**

Run: `cd cloudflare-api && npm test -- --run test/migrations.test.ts`

Expected: FAIL with `no such table`.

- [ ] **Step 3: Implement all constraints**

Use `id_number TEXT COLLATE NOCASE PRIMARY KEY`; checks for exact position/semester/status/email-state values; `rating_scaled BETWEEN 100000 AND 500000`; `row_version DEFAULT 1`; `UNIQUE(id_number,year,semester)`; and every metadata field in the approved spec. Add `email_kind`, `email_operation_id`, and `email_last_error` for deterministic retry. Add `CREATE UNIQUE INDEX one_active_supervisor ON admin_devices(role) WHERE role='Supervisor' AND is_active=1`. `idempotency_keys` stores Processing/Completed and small JSON responses. `object_cleanup` stores failed R2 deletions. Register `readD1Migrations('./migrations')` as `TEST_MIGRATIONS`.

- [ ] **Step 4: Verify schema**

Run: `cd cloudflare-api && npm test -- --run test/migrations.test.ts`

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/migrations cloudflare-api/test/migrations.test.ts cloudflare-api/vitest.config.ts
git commit -m "feat: add authoritative D1 schema"
```

---

### Task 3: Add device roles and idempotency

**Files:**
- Create: `cloudflare-api/src/auth.ts`
- Create: `cloudflare-api/src/idempotency.ts`
- Create: `cloudflare-api/scripts/bootstrap-supervisor.mjs`
- Test: `cloudflare-api/test/auth.test.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `authenticateDevice(request,env): Promise<{deviceId,label,role}>`.
- `requireSupervisor(device): void`.
- `runIdempotent(env,scope,key,operation): Promise<Response>`.

- [ ] **Step 1: Write failing role/replay tests**

```ts
it('forbids Staff from Supervisor work',async()=>{
  const rawKey='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  const hash=await hashDeviceKey(rawKey);
  await env.DB.prepare("INSERT INTO admin_devices VALUES('s1','Staff',?,'Staff',1,CURRENT_TIMESTAMP,NULL)").bind(hash).run();
  const device=await authenticateDevice(new Request('https://x',{headers:{Authorization:`Device ${rawKey}`}}),env);
  expect(()=>requireSupervisor(device)).toThrow(/Supervisor/);
});
it('replays a completed mutation',async()=>{
  let calls=0; const work=()=>Promise.resolve(Response.json({calls:++calls},{status:201}));
  await runIdempotent(env,'test','same',work); const replay=await runIdempotent(env,'test','same',work);
  expect([calls,replay.status,await replay.json()]).toEqual([1,201,{calls:1}]);
});
```

- [ ] **Step 2: Verify missing modules fail**

Run: `cd cloudflare-api && npm test -- --run test/auth.test.ts`

Expected: FAIL on missing exports.

- [ ] **Step 3: Implement auth/reservation**

Hash raw keys with Web Crypto SHA-256. Accept only `Authorization: Device <base64url key>`, query active devices, update `last_used_at`, return 401 for invalid/revoked, and 403 for role mismatch. `runIdempotent` inserts Processing with `INSERT OR IGNORE`, replays Completed, returns 409 for Processing, stores status/body on success, and removes the reservation on thrown failure; response bodies are limited to 64 KiB. Add `GET /api/admin/session`.

The bootstrap script generates 32 random bytes, base64url key, UUID, and hash; validates a 1–100-character label; and prints a remote D1 insert command plus the raw key exactly once.

- [ ] **Step 4: Verify auth and types**

Run: `cd cloudflare-api && npm test -- --run test/auth.test.ts && npm run typecheck`

Expected: tests PASS; TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src cloudflare-api/scripts cloudflare-api/test/auth.test.ts
git commit -m "feat: enforce device roles and idempotency"
```

---

### Task 4: Add cycle settings and safe R2 primitives

**Files:**
- Create: `cloudflare-api/src/validation.ts`
- Create: `cloudflare-api/src/storage.ts`
- Create: `cloudflare-api/src/routes/settings.ts`
- Create: `cloudflare-api/src/routes/proof.ts`
- Test: `cloudflare-api/test/settings-storage.test.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `parseCycle`, `semesterSlug`, `putVersionedPdf`, `deleteOrQueue`, `drainCleanupQueue`.
- Supervisor-only `POST /api/admin/phase1-proof`, `GET /api/admin/phase1-proof/:token`, and `DELETE /api/admin/phase1-proof/:token`.

- [ ] **Step 1: Write failing cycle/key tests**

```ts
it('routes versioned objects',async()=>{
  const object=await putVersionedPdf(env,'original',{year:2027,semester:'Second',idNumber:'A-1'},new Uint8Array([37,80,68,70,45]));
  expect(object.key).toMatch(/^ipcr\/2027\/2nd-semester\/original\/A-1\/[0-9a-f-]+\.pdf$/);
});
```

- [ ] **Step 2: Verify missing module failure**

Run: `cd cloudflare-api && npm test -- --run test/settings-storage.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement cycle and storage behavior**

Public cycle GET uses exact public CORS. Admin cycle GET/PUT accepts active Staff or Supervisor; PUT validates year 2020–2100 and First/Second, uses idempotency, and records device ID. Keys are `ipcr/<year>/<semester-slug>/<kind>/<ID>/<uuid>.pdf`. R2 metadata is PDF, private/no-store, and user-facing filename `<ID>.pdf`. Failed deletion upserts `object_cleanup`; scheduled cleanup retries 25 keys and records attempts/errors.

The proof POST requires Supervisor, `application/pdf`, `%PDF-`, and at most 12 MiB; it stores `phase1-proof/<uuid>.pdf` and returns only `{token,etag}`. GET resolves that token and streams the private object. DELETE removes it and is called by the proof script in `finally`. Staff receives 403 on all three routes.

- [ ] **Step 4: Verify**

Run: `cd cloudflare-api && npm test -- --run test/settings-storage.test.ts && npm test -- --run`

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src cloudflare-api/test/settings-storage.test.ts
git commit -m "feat: add cycle settings and safe R2 storage"
```

---

### Task 5: Add Gmail SMTP

**Files:**
- Create: `cloudflare-api/src/smtp.ts`
- Test: `cloudflare-api/test/smtp.test.ts`

**Interfaces:**
- `sendGmail(env,{operationId,to,subject,text,attachment?},socketFactory=connect): Promise<void>`.

- [ ] **Step 1: Write a failing injected-socket test**

```ts
it('dot-stuffs and attaches PDF',async()=>{
  const transcript:string[]=[]; const socket=scriptedSmtpSocket(REPLIES,transcript);
  await sendGmail({...env,SMTP_USER:'sender@gmail.com',SMTP_APP_PASSWORD:'app-pass'},{operationId:'approve-1',to:'worker@gmail.com',subject:'Approved',text:'Line\n.starts',attachment:{filename:'A-1.pdf',bytes:new Uint8Array([37,80,68,70])}},socket);
  expect(transcript.join('')).toContain('\r\n..starts\r\n');
  expect(transcript.join('')).toContain('filename="A-1.pdf"');
});
```

- [ ] **Step 2: Verify missing module failure**

Run: `cd cloudflare-api && npm test -- --run test/smtp.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement SMTP state machine**

Use `cloudflare:sockets` `connect({hostname:'smtp.gmail.com',port:465},{secureTransport:'on'})`. Parse multiline replies through greeting, EHLO, AUTH LOGIN, MAIL FROM, RCPT TO, DATA, body, QUIT. Reject CR/LF headers, normalize CRLF, dot-stuff, wrap attachment base64 at 76 characters, close in `finally`, and never log secrets/attachments. Throw `SMTP_FAILED`; retain only a 500-character protocol summary for D1.

- [ ] **Step 4: Verify**

Run: `cd cloudflare-api && npm test -- --run test/smtp.test.ts && npm test -- --run && npm run typecheck`

Expected: all checks PASS.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/smtp.ts cloudflare-api/test/smtp.test.ts
git commit -m "feat: add Gmail SMTP transport"
```

---

### Task 6: Add the localhost companion

**Files:**
- Create: `admin-dashboard/server/index.js`
- Test: `admin-dashboard/server/index.test.js`
- Create: `admin-dashboard/device.example.json`
- Modify: `admin-dashboard/package.json`

**Interfaces:**
- `createCompanion({apiBaseUrl,deviceKey,distDir,fetchImpl}): http.Server`.

- [ ] **Step 1: Write the failing loopback/key-isolation test**

```js
test('binds loopback and keeps key upstream',async()=>{
  let auth; const server=createCompanion({apiBaseUrl:'https://api.test',deviceKey:'secret',distDir:new URL('../dist/',import.meta.url),fetchImpl:async req=>{auth=req.headers.get('Authorization');return Response.json({ok:true})}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r)); const address=server.address();
  assert.equal(address.address,'127.0.0.1'); const response=await fetch(`http://127.0.0.1:${address.port}/api/admin/session`);
  assert.equal(auth,'Device secret'); assert.equal(JSON.stringify(await response.json()).includes('secret'),false);
  await new Promise(r=>server.close(r));
});
```

- [ ] **Step 2: Verify missing server failure**

Run: `cd admin-dashboard && node --test server/index.test.js`

Expected: FAIL.

- [ ] **Step 3: Implement using Node built-ins**

Reject non-loopback peers. Proxy `/api/*`, inject the device header, preserve method/body/Range/Content-Type/Idempotency-Key and streaming responses. Serve normalized files only beneath `dist`, reject traversal, and fall back to `index.html`. Load `.local/device.json` once at start: `{apiBaseUrl,deviceKey,port}`. Add `serve`, `test:server`, and build-then-serve `start` scripts; do not add Express.

- [ ] **Step 4: Verify**

Run: `cd admin-dashboard && npm install && npm run test:server && npm run build`

Expected: test PASS; build exits 0.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/server admin-dashboard/device.example.json admin-dashboard/package.json admin-dashboard/package-lock.json
git commit -m "feat: add localhost admin companion"
```

---

### Task 7: Prove the real PNPKI path

**Files:**
- Create: `admin-dashboard/server/signing.js`
- Test: `admin-dashboard/server/signing.test.js`
- Create: `admin-dashboard/server/prove-pnpki.mjs`
- Modify: `admin-dashboard/package.json`

**Interfaces:**
- `inspectP12`, `signPdf`, `createLongBondPdf`, and memory-only `P12Session`.

- [ ] **Step 1: Write failing geometry/session tests**

```js
test('uses long bond',async()=>assertPdfPageSize(await createLongBondPdf(),612,936));
test('locks password',()=>{const session=new P12Session();session.unlock('memory-only');assert.equal(session.isUnlocked(),true);session.lock();assert.equal(session.isUnlocked(),false)});
```

- [ ] **Step 2: Verify missing module failure**

Run: `cd admin-dashboard && node --test server/signing.test.js`

Expected: FAIL.

- [ ] **Step 3: Implement inspection/signing/proof**

Install `@signpdf/signpdf`, `@signpdf/signer-p12`, `@signpdf/placeholder-pdf-lib`, `@signpdf/utils`, `pdf-lib`, and `node-forge`. Require a matching private key/certificate, valid dates, and digital-signature key use. Use `P12Signer(p12,{passphrase})`, `pdflibAddPlaceholder` with `SUBFILTER_ETSI_CADES_DETACHED`, and `signpdf.sign`. The proof prompts without echo, creates a 612×936 PDF, uploads/downloads through authenticated R2 proof routes, compares SHA-256, prints certificate metadata only, and clears password state in `finally`.

- [ ] **Step 4: Run the hard gate**

Run: `cd admin-dashboard && npm run test:server`, then set `PNPKI_P12_PATH` on the Supervisor PC and run `npm run prove:pnpki`.

Expected: automated tests PASS, R2 hash matches, and Adobe Acrobat validates the signature/page size. If any fails, stop before signature UI work.

- [ ] **Step 5: Commit code only**

```bash
git add admin-dashboard/server admin-dashboard/package.json admin-dashboard/package-lock.json
git commit -m "feat: prove PNPKI signing compatibility"
```

---

### Task 8: Record Phase 1 acceptance

**Files:**
- Create: `docs/phase-1-acceptance.md`

- [ ] **Step 1: Run** `cd cloudflare-api && npm test -- --run && npm run typecheck`, then `cd ../admin-dashboard && npm run test:server && npm run build`.

Expected: all checks PASS.

- [ ] **Step 2: Apply** local and remote `0001_initial.sql` with `wrangler d1 migrations apply ipcrf-db --local` and `--remote`.

Expected: migration applies once in each environment.

- [ ] **Step 3: Record** Supervisor 2xx, Staff 403, revoked-key 401, R2 put/get/replace, authoritative cycle, one SMTP receipt, and localhost binding.

- [ ] **Step 4: Record** certificate subject/serial/validity, R2 SHA-256, Adobe result, and 8.5×13-inch page size; exclude secrets/paths.

- [ ] **Step 5: Commit only a passing gate**

```bash
git add docs/phase-1-acceptance.md
git commit -m "docs: record Phase 1 acceptance"
```

## Primary References

- https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.cloudflare.com/r2/api/workers/workers-api-reference/
- https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/
- https://github.com/vbuch/node-signpdf
