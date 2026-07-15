# IPCRF Submissions and Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store validated worker PDFs in R2/D1 and replace the dashboard’s mock submissions with cycle-specific cards, server filtering, status-priority pagination, editing, deletion, polling, and safe rejected resubmission.

**Architecture:** The public Worker route validates multipart data, copies identity from D1, reads the active cycle, and creates/replaces a versioned original object. Admin list/count/edit/delete routes serve both roles through the localhost companion; React owns only view/filter state and polls every five seconds.

**Tech Stack:** Existing Worker/D1/R2 foundation, multipart `FormData`, React/Vite, Vitest/Testing Library, Apps Script browser fetch.

## Global Constraints

- Gmail is required, maximum 254 characters, and ends in `@gmail.com` case-insensitively.
- Rating is exactly five decimals from `1.00000` to `5.00000`, stored as integer `100000..500000`.
- PDF is non-empty, maximum `10 * 1024 * 1024` bytes, `.pdf`, MIME `application/pdf`, and begins `%PDF-`.
- PDFs matching `/ByteRange`, whitespace-tolerant `/FT ... /Sig`, or whitespace-tolerant `/Type ... /Sig` markers are rejected in the MVP.
- Server ignores browser identity fields and copies active D1 user values.
- Year/semester always come from `system_settings`.
- One row per ID/year/semester. Pending/Approved reject another upload; Rejected permits safe replacement.
- A new original is stored before D1 points to it; old original/signed objects are deleted only after the pointer switch.
- Successful replacement returns status to Pending and clears rejection, signing, approval, and email metadata.
- Default table ordering is Pending, Approved, Rejected, then newest first.
- The dashboard has exactly four cards: Total, Pending, Approved, Rejected.

## File Map

- `cloudflare-api/src/routes/submissions.ts` — public submit/resubmit and admin list/count/edit/delete.
- `cloudflare-api/src/pdf-validation.ts` — byte/file checks.
- `cloudflare-api/test/submissions-*.test.ts` — upload, replacement, query, and cleanup checks.
- `worker-portal/Index.html` — raw multipart submission.
- `admin-dashboard/src/components/StatsCards.jsx` — four counts.
- `admin-dashboard/src/components/SubmissionsTable.jsx` — server list/filter/page/actions.
- `admin-dashboard/src/components/EditModal.jsx` — Gmail/rating-only edit.
- `admin-dashboard/src/App.jsx` — cycle filter, five-second refresh, focus refresh.

---

### Task 1: Implement PDF and submission field validation

**Files:**
- Create: `cloudflare-api/src/pdf-validation.ts`
- Test: `cloudflare-api/test/submission-validation.test.ts`
- Modify: `cloudflare-api/src/validation.ts`

**Interfaces:**
- `parseGmail(value): string`.
- `parseRating(value): {display:string;scaled:number}`.
- `validatePdf(file): Promise<Uint8Array>`.
- `hasExistingSignature(bytes): boolean`.

- [ ] **Step 1: Write the failing boundary table**

```ts
it.each([
  ['1.00000',100000],['4.11234',411234],['5.00000',500000],
])('accepts exact rating %s', (input,scaled)=>expect(parseRating(input).scaled).toBe(scaled));

it.each(['1','4.12','0.99999','5.00001','1.000000','NaN'])('rejects rating %s',input=>expect(()=>parseRating(input)).toThrow());

it('checks PDF type, size, header, and signatures',async()=>{
  await expect(validatePdf(new File([new Uint8Array([37,80,68,70,45])],'a.pdf',{type:'application/pdf'}))).resolves.toBeDefined();
  await expect(validatePdf(new File([new Uint8Array([37,80,68,70,45,...new TextEncoder().encode('/ByteRange')])],'a.pdf',{type:'application/pdf'}))).rejects.toThrow(/signed/);
  await expect(validatePdf(new File([new Uint8Array(0)],'a.pdf',{type:'application/pdf'}))).rejects.toThrow(/empty/);
});
```

- [ ] **Step 2: Verify missing functions fail**

Run: `cd cloudflare-api && npm test -- --run test/submission-validation.test.ts`

Expected: FAIL on missing module/exports.

- [ ] **Step 3: Implement exact parsers**

Use `/^[A-Za-z0-9._%+-]+@gmail\.com$/i` after trim and length check. Rating uses `/^[1-5]\.\d{5}$/`, range check, and `Number(integerPart)*100000+Number(fraction)` without floating-point storage.

For the PDF, check `file.name.toLowerCase().endsWith('.pdf')`, exact MIME, `0 < size <= 10485760`, and the first five bytes. Decode bytes as Latin-1 and use a regular expression that matches `/ByteRange` or `/FT`/`/Type` followed by any PDF whitespace and `/Sig`; never convert the upload to base64. Return field errors under `gmail`, `rating`, or `pdf` with status 422; return 413 for size and 415 for type/header.

```ts
const SIGNATURE_MARKER = /\/ByteRange\b|\/(?:FT|Type)[\x00\x09\x0A\x0C\x0D\x20]*\/Sig\b/;
```

- [ ] **Step 4: Verify validation**

Run: `cd cloudflare-api && npm test -- --run test/submission-validation.test.ts && npm run typecheck`

Expected: all cases PASS.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/pdf-validation.ts cloudflare-api/src/validation.ts cloudflare-api/test/submission-validation.test.ts
git commit -m "feat: validate worker submission fields"
```

---

### Task 2: Implement initial public submission

**Files:**
- Create: `cloudflare-api/src/routes/submissions.ts`
- Test: `cloudflare-api/test/submission-create.test.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `POST /api/public/submissions` multipart fields `idNumber`, `gmail`, `rating`, `pdf`.
- Returns `{submissionId,idNumber,year,semester,status:'Pending',replaced:false}`.

- [ ] **Step 1: Write failing authoritative-identity/cycle test**

```ts
it('ignores browser identity and creates Pending in the active cycle',async()=>{
  await seedUser(env.DB,{idNumber:'ID-9',fullName:'Authoritative Name',position:'ML',area:'PANGLAO',isActive:1});
  await setCycle(env.DB,2026,'First');
  const form=validSubmissionForm({idNumber:'ID-9',fullName:'Forged Name'});
  const response=await publicPost('/api/public/submissions',form,'submit-1');
  expect(response.status).toBe(201);
  const row=await env.DB.prepare("SELECT full_name_snapshot,status,year,semester,original_object_key FROM submissions WHERE id_number='ID-9'").first();
  expect(row).toMatchObject({full_name_snapshot:'Authoritative Name',status:'Pending',year:2026,semester:'First'});
  expect(await env.PDFS.get(row.original_object_key)).not.toBeNull();
});

it('blocks a duplicate Pending record',async()=>{
  await createPendingSubmission(env,'ID-9',2026,'First');
  expect((await publicPost('/api/public/submissions',validSubmissionForm({idNumber:'ID-9'}),'submit-2')).status).toBe(409);
});
```

- [ ] **Step 2: Verify route failure**

Run: `cd cloudflare-api && npm test -- --run test/submission-create.test.ts`

Expected: FAIL with 404.

- [ ] **Step 3: Implement create flow**

Apply submit rate limiting, exact-origin CORS, idempotency, `request.formData()`, and Task 1 validation. Read active user and cycle in D1; ignore any other form fields. Generate `submissionId=crypto.randomUUID()`, store R2 original under the server-derived key, then insert D1 snapshots/status/object metadata. On unique conflict return 409 `SUBMISSION_EXISTS`; on D1 failure delete the newly stored object or queue it. Return no R2 key/public URL.

- [ ] **Step 4: Verify create and cleanup**

Run: `cd cloudflare-api && npm test -- --run test/submission-create.test.ts && npm test -- --run`

Expected: tests PASS; no orphan object remains after forced D1 failure.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/submissions.ts cloudflare-api/src/index.ts cloudflare-api/test/submission-create.test.ts
git commit -m "feat: store Pending worker submissions"
```

---

### Task 3: Implement rejected resubmission with switch-before-delete

**Files:**
- Test: `cloudflare-api/test/submission-replace.test.ts`
- Modify: `cloudflare-api/src/routes/submissions.ts`

**Interfaces:**
- Same public POST route returns `replaced:true` when the active-cycle row is Rejected.
- Conditional update uses `submission_id`, `status='Rejected'`, and prior `row_version`.

- [ ] **Step 1: Write failing replacement/data-loss tests**

```ts
it('switches to new original, clears review state, then removes old objects',async()=>{
  const old=await seedRejectedWithSignedObjects(env,{idNumber:'ID-9',year:2026,semester:'First'});
  const response=await publicPost('/api/public/submissions',validSubmissionForm({idNumber:'ID-9',pdfBytes:PDF_V2}),'replace-1');
  expect((await response.json()).data.replaced).toBe(true);
  const row=await submission(env.DB,old.submissionId);
  expect(row).toMatchObject({status:'Pending',rejection_reason:null,signed_object_key:null,approved_at:null,email_status:'NotRequired'});
  expect(row.original_object_key).not.toBe(old.originalKey);
  expect(await env.PDFS.get(row.original_object_key)).not.toBeNull();
  expect(await env.PDFS.get(old.originalKey)).toBeNull();
  expect(await env.PDFS.get(old.signedKey)).toBeNull();
});

it('keeps old pointers/objects when conditional update loses a race',async()=>{
  const old=await seedRejectedWithSignedObjects(env,{idNumber:'RACE-1',year:2026,semester:'First'});
  forceRowVersionConflictOnce();
  const response=await publicPost('/api/public/submissions',validSubmissionForm({idNumber:'RACE-1'}),'replace-race');
  expect(response.status).toBe(409);
  expect(await env.PDFS.get(old.originalKey)).not.toBeNull();
});
```

- [ ] **Step 2: Verify current duplicate behavior fails replacement test**

Run: `cd cloudflare-api && npm test -- --run test/submission-replace.test.ts`

Expected: FAIL because Rejected still conflicts.

- [ ] **Step 3: Implement safe replacement**

When a row exists: Pending/Approved return 409; Rejected accepts. Validate/store new original first. Run one conditional D1 update that replaces identity snapshots, Gmail/rating, original metadata; sets Pending; increments row version; and nulls rejection timestamps/reason, signed fields, signer fields, approval timestamp, last action, email kind/operation/error/sent time while setting email state NotRequired. If `meta.changes!==1`, remove only the new object and return 409. After success call `deleteOrQueue` for old original/signed keys.

- [ ] **Step 4: Verify replacement ordering**

Run: `cd cloudflare-api && npm test -- --run test/submission-replace.test.ts && npm test -- --run`

Expected: both replacement tests and full suite PASS.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/submissions.ts cloudflare-api/test/submission-replace.test.ts
git commit -m "feat: safely replace rejected submissions"
```

---

### Task 4: Add admin counts, list, edit, and delete routes

**Files:**
- Test: `cloudflare-api/test/submission-admin.test.ts`
- Modify: `cloudflare-api/src/routes/submissions.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `GET /api/admin/submissions/counts?year&semester` returns `{total,pending,approved,rejected}`.
- `GET /api/admin/submissions?...` returns paginated metadata, never PDF bytes/keys.
- `PUT /api/admin/submissions/:id` accepts `{gmail,rating,rowVersion}` only.
- `DELETE /api/admin/submissions/:id` permanently deletes row and queues both object keys atomically.

- [ ] **Step 1: Write failing counts/order/edit/delete tests**

```ts
it('orders Pending, Approved, Rejected then newest',async()=>{
  await seedStatuses(env.DB,['Rejected','Pending','Approved','Pending']);
  const data=(await (await admin('/api/admin/submissions?year=2026&semester=First&page=1&pageSize=10')).json()).data;
  expect(data.items.map(item=>item.status)).toEqual(['Pending','Pending','Approved','Rejected']);
});
it('counts only selected cycle',async()=>{
  const data=(await (await admin('/api/admin/submissions/counts?year=2026&semester=Second')).json()).data;
  expect(data).toEqual({total:0,pending:0,approved:0,rejected:0});
});
it('locks Approved edits',async()=>expect((await admin('/api/admin/submissions/approved-1',{method:'PUT',key:'edit-1',json:{gmail:'new@gmail.com',rating:'4.00000',rowVersion:1}})).status).toBe(409));
```

- [ ] **Step 2: Verify missing route failures**

Run: `cd cloudflare-api && npm test -- --run test/submission-admin.test.ts`

Expected: FAIL with 404.

- [ ] **Step 3: Implement query/mutation rules**

Require year/semester. Search ID/name; filter status/position/area; page size 10/25/50. Use bound SQL and default `ORDER BY CASE status WHEN 'Pending' THEN 1 WHEN 'Approved' THEN 2 ELSE 3 END, datetime(created_at) DESC`. List ID column data as `idNumber`; include rowVersion/emailStatus/rejectionReason but exclude object keys.

Edit only Pending/Rejected, condition on row version, validate Gmail/rating, increment version. Delete reads keys, uses D1 batch to insert cleanup rows and delete the submission, then tries R2 deletes and removes successful queue rows. Both roles can edit/delete; all mutations use idempotency.

- [ ] **Step 4: Verify admin routes**

Run: `cd cloudflare-api && npm test -- --run test/submission-admin.test.ts && npm run typecheck`

Expected: tests PASS; TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/submissions.ts cloudflare-api/src/index.ts cloudflare-api/test/submission-admin.test.ts
git commit -m "feat: add submission dashboard API"
```

---

### Task 5: Send raw multipart data from the Apps Script portal

**Files:**
- Modify: `worker-portal/Index.html`

**Interfaces:**
- `submitIpcr({identity,gmail,rating,file,idempotencyKey})` posts native `FormData` to `/api/public/submissions`.
- Success displays ID, year, semester, status, and whether this was a resubmission.

- [ ] **Step 1: Add a runnable form-construction self-check**

```js
function submissionFormSelfCheck(){
  const form=buildSubmissionForm({idNumber:'ABC-1',gmail:'worker@gmail.com',rating:'4.11234',file:new File(['%PDF-1.7'],'ABC-1.pdf',{type:'application/pdf'})});
  console.assert(form.get('idNumber')==='ABC-1');
  console.assert(form.get('pdf') instanceof File);
  console.assert(!form.has('fullName')&&!form.has('position')&&!form.has('area'));
}
```

- [ ] **Step 2: Verify old base64/Apps Script submission path remains**

Run: `rg -n "base64|google\.script\.run|processSubmission" worker-portal/Index.html worker-portal/Code.gs`

Expected: matches identify the old production path.

- [ ] **Step 3: Replace submission code**

Keep the selected `File`, not a Data URL. Browser validation repeats exact Gmail/rating/extension/MIME/non-empty/10 MiB checks and requires current valid lookup. Build native FormData with only ID, Gmail, rating, PDF. Reuse one generated idempotency key after recoverable network errors; generate a new key only after success or deliberate form change. Do not set multipart Content-Type manually. Map server `fields` beside inputs; preserve Gmail/rating/file on recoverable failures. Success shows current cycle and Pending; resubmission text explains the replacement is pending review.

- [ ] **Step 4: Verify portal submission acceptance**

Run self-check, then Apps Script acceptance for valid initial, duplicate Pending, duplicate Approved, rejected replacement, inactive ID, invalid Gmail/rating/type/header/empty/over-10-MiB/existing-signature PDFs.

Expected: only valid initial or Rejected replacement succeeds; no base64 request is sent.

- [ ] **Step 5: Commit**

```bash
git add worker-portal/Index.html
git commit -m "feat: upload worker PDFs to R2"
```

---

### Task 6: Replace dashboard mocks with cycle-specific live data

**Files:**
- Modify: `admin-dashboard/src/App.jsx`
- Modify: `admin-dashboard/src/components/StatsCards.jsx`
- Modify: `admin-dashboard/src/components/SubmissionsTable.jsx`
- Modify: `admin-dashboard/src/components/EditModal.jsx`
- Test: `admin-dashboard/src/components/SubmissionsDashboard.test.jsx`
- Modify: `admin-dashboard/src/api.js`

**Interfaces:**
- `App` owns dashboard cycle `{year,semester}` and a refresh counter.
- `StatsCards({counts})` renders four values.
- `SubmissionsTable({cycle,role,refreshToken,onMutated})` owns search/filter/page and calls server list.
- API functions are `getSubmissionCounts(cycle)`, `listSubmissions(query)`, `updateSubmission(id,input)`, and `deleteSubmission(id)`.

- [ ] **Step 1: Write failing cards/filter/role tests**

```jsx
it('shows empty Second semester and restores First semester data',async()=>{
  mockCounts({First:{total:3,pending:2,approved:1,rejected:0},Second:{total:0,pending:0,approved:0,rejected:0}});
  render(<SubmissionsDashboard session={{role:'Staff'}}/>);
  await screen.findByText('3');
  fireEvent.change(screen.getByLabelText(/Dashboard Semester/),{target:{value:'Second'}});
  await waitFor(()=>expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(4));
  fireEvent.change(screen.getByLabelText(/Dashboard Semester/),{target:{value:'First'}});
  expect(await screen.findByText('3')).toBeTruthy();
});
it('never renders review controls for Staff',async()=>{render(<SubmissionsDashboard session={{role:'Staff'}}/>);await screen.findByText(/Pending/);expect(screen.queryByTitle(/Review PDF/)).toBeNull()});
```

- [ ] **Step 2: Verify mock dashboard fails**

Run: `cd admin-dashboard && npm test -- --run src/components/SubmissionsDashboard.test.jsx`

Expected: FAIL because cards/table still use local arrays and Staff sees the eye control.

- [ ] **Step 3: Implement live dashboard**

Remove Average card and all quick approve/reject controls. Add Dashboard Year/Semester selectors separate from Active Cycle settings. Fetch counts/list for selected cycle. Debounce search 300 ms; send status/position/area/page/pageSize; use server order as returned. Display `idNumber`, not submission UUID. Add Previous/Next and bounded page buttons. Edit modal makes identity read-only and submits only Gmail/rating/rowVersion; disable edit for Approved. Delete has explicit permanent confirmation and reloads counts/table.

For Supervisor only, leave one Review PDF action hook for Plan 4; Staff receives no eye button. Poll by incrementing refresh every five seconds and on `window.focus`; clear interval/listener on unmount. Disable mutation buttons while in flight; show email Failed status without enabling email retry yet.

- [ ] **Step 4: Verify UI and production build**

Run: `cd admin-dashboard && npm test -- --run src/components/SubmissionsDashboard.test.jsx && npm run build && npm run lint`

Expected: tests/build/lint PASS.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/src/App.jsx admin-dashboard/src/components/StatsCards.jsx admin-dashboard/src/components/SubmissionsTable.jsx admin-dashboard/src/components/EditModal.jsx admin-dashboard/src/components/SubmissionsDashboard.test.jsx admin-dashboard/src/api.js
git commit -m "feat: show live cycle submission dashboard"
```

---

### Task 7: Run submission/dashboard acceptance

**Files:**
- Create: `docs/submission-dashboard-acceptance.md`

- [ ] **Step 1: Run** `cd cloudflare-api && npm test -- --run && npm run typecheck`, then dashboard tests/build/lint.

Expected: all checks PASS.

- [ ] **Step 2: Submit** one First-semester PDF; verify Pending is first and all four First cards.

- [ ] **Step 3: Switch** active cycle to Second; submit none; verify Second dashboard zero/empty and First data returns when filter changes back.

- [ ] **Step 4: Reject-seed then resubmit** in the test database; verify new original pointer, Pending, cleared metadata, and old original/signed objects absent or queued.

- [ ] **Step 5: Commit evidence**

```bash
git add docs/submission-dashboard-acceptance.md
git commit -m "docs: record submission dashboard acceptance"
```
