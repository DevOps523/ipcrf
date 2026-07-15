# IPCRF Review, Rejection, and PNPKI Signing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Supervisor original-size PDF review, rejection/resubmission email, arbitrary visible-signature placement, retryable PNPKI preview, final signed storage, approval, and approval email attachment while keeping Staff out of every PDF/review/signing route.

**Architecture:** Supervisor PDF/action routes remain authoritative in the Worker. PDF.js renders private R2 bytes through the localhost proxy; the local Node companion reads the P12/PNG and creates in-memory signed previews. Only Save & Close uploads the signed copy, changes Pending to Approved, and triggers one deterministic Gmail notification.

**Tech Stack:** Existing Worker/D1/R2/SMTP foundation, `pdfjs-dist`, React, Node companion, `pdf-lib`, node-signpdf packages, node-forge.

## Global Constraints

- This plan starts only after the real PNPKI Phase 1 proof passes.
- Staff cannot retrieve original/signed PDF bytes, reject, request resubmission, approve, sign, or access P12 settings; Worker returns 403 even for direct calls.
- PDF MediaBox/CropBox, orientation, rotation, page count, and mixed page sizes remain unchanged.
- Viewer defaults Fit to Width; long-bond height scrolls vertically; zoom/full-screen/page navigation are available.
- Only one cryptographic signature is added; incoming cryptographically signed PDFs were rejected during upload.
- Visible appearance is drawn before the cryptographic signature covers it.
- Original and signed PDFs use separate versioned R2 objects; signing never overwrites the original.
- Wrong placement/failure discards the temporary preview and retries from the preserved original.
- P12 password is prompted on first signing operation per running companion session and never persisted.
- Reject requires a reason and emails after the Rejected transition. Save & Close emails only after signed storage and Approved transition.
- SMTP failure preserves Rejected/Approved state, marks email Failed, and enables Retry Email without repeating the transition/signature.

## File Map

- `cloudflare-api/src/routes/review.ts` — PDF retrieval and Supervisor transitions.
- `cloudflare-api/src/notifications.ts` — deterministic rejection/approval messages and retry.
- `admin-dashboard/server/signing.js` — settings, certificate session, appearance/signing.
- `admin-dashboard/server/signing-routes.js` — local-only unlock/lock/preview/discard/finalize routes.
- `admin-dashboard/src/components/PdfDocument.jsx` — PDF.js original-size renderer.
- `admin-dashboard/src/components/SignatureOverlay.jsx` — placement/resize and normalized/PDF coordinates.
- `admin-dashboard/src/components/PDFViewerModal.jsx` — review state machine/actions/metadata/email status.
- `admin-dashboard/src/components/SettingsPanel.jsx` — Supervisor local PNPKI settings.

---

### Task 1: Add Supervisor-only private PDF retrieval

**Files:**
- Create: `cloudflare-api/src/routes/review.ts`
- Test: `cloudflare-api/test/pdf-access.test.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `GET /api/admin/submissions/:id/pdf?kind=original|signed`.
- Supports `Range`, `If-None-Match`, `ETag`, `Accept-Ranges`, `Content-Range`, and user-facing `<ID>.pdf`.

- [ ] **Step 1: Write failing authorization/version tests**

```ts
it('serves the current original only to Supervisor',async()=>{
  const seeded=await seedPdfSubmission(env,{idNumber:'ID-1'});
  expect((await staff(`/api/admin/submissions/${seeded.id}/pdf?kind=original`)).status).toBe(403);
  const response=await supervisor(`/api/admin/submissions/${seeded.id}/pdf?kind=original`);
  expect([response.status,response.headers.get('etag'),response.headers.get('content-type')]).toEqual([200,`"${seeded.etag}"`,'application/pdf']);
  expect(response.headers.get('content-disposition')).toContain('ID-1.pdf');
});
it('honors byte range for PDF.js',async()=>{
  const seeded=await seedPdfSubmission(env,{idNumber:'ID-2'});
  const response=await supervisor(`/api/admin/submissions/${seeded.id}/pdf?kind=original`,{headers:{Range:'bytes=0-4'}});
  expect([response.status,response.headers.get('accept-ranges')]).toEqual([206,'bytes']);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(PDF_BYTES.slice(0,5));
});
```

- [ ] **Step 2: Verify route failure**

Run: `cd cloudflare-api && npm test -- --run test/pdf-access.test.ts`

Expected: FAIL with 404.

- [ ] **Step 3: Implement retrieval**

Authenticate then call `requireSupervisor` before querying object metadata. Select current original/signed key and ETag from D1; return 404 if no signed copy. Pass request Range/conditional headers into R2 `get`. Set private/no-store, quoted `httpEtag`, PDF content type, inline filename, Accept-Ranges, Content-Length, and Content-Range when partial. Do not return object keys in headers/body.

- [ ] **Step 4: Verify access boundary**

Run: `cd cloudflare-api && npm test -- --run test/pdf-access.test.ts && npm run typecheck`

Expected: tests PASS; TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/review.ts cloudflare-api/src/index.ts cloudflare-api/test/pdf-access.test.ts
git commit -m "feat: serve private PDFs to Supervisor"
```

---

### Task 2: Replace simulated A4 with PDF.js Fit-to-Width rendering

**Files:**
- Create: `admin-dashboard/src/components/PdfDocument.jsx`
- Test: `admin-dashboard/src/components/PdfDocument.test.jsx`
- Modify: `admin-dashboard/src/components/PDFViewerModal.jsx`
- Modify: `admin-dashboard/package.json`

**Interfaces:**
- `PdfDocument({url,etag,onPageMetrics})`.
- `onPageMetrics([{pageIndex,widthPoints,heightPoints,rotation,viewport}])` after load.
- Controls: previous/next, page number, zoom out/in, Fit Width, Full Screen.

- [ ] **Step 1: Write failing long-bond/mixed-page rendering test**

```jsx
it('renders every page at its own ratio and defaults Fit to Width',async()=>{
  mockPdfJs([{width:612,height:792,rotation:0},{width:612,height:936,rotation:0},{width:936,height:612,rotation:90}]);
  render(<PdfDocument url="/api/admin/submissions/s1/pdf?kind=original" etag="v1"/>);
  const pages=await screen.findAllByTestId('pdf-page');
  expect(pages).toHaveLength(3);
  expect(pages[1].style.aspectRatio).toBe('612 / 936');
  expect(screen.getByRole('button',{name:/Fit to Width/}).getAttribute('aria-pressed')).toBe('true');
});
```

- [ ] **Step 2: Verify simulated reviewer fails**

Run: `cd admin-dashboard && npm test -- --run src/components/PdfDocument.test.jsx`

Expected: FAIL because PDF.js component is absent.

- [ ] **Step 3: Implement PDF.js renderer**

Install `pdfjs-dist`. Configure Vite worker via `new URL('pdfjs-dist/build/pdf.worker.mjs',import.meta.url)`. Fetch through same-origin companion with `?v=<encoded ETag>` and PDF.js range support. For each page, use its own viewport/ratio; canvas pixel dimensions include `devicePixelRatio` while CSS width remains container width. Fit Width computes scale per page container. Render all pages in a vertical scroll region; page controls scroll the chosen page into view. Full screen targets only the document pane, hiding the action sidebar. Cancel render tasks/object URLs on unmount/version change.

- [ ] **Step 4: Verify viewer and build**

Run: `cd admin-dashboard && npm test -- --run src/components/PdfDocument.test.jsx && npm run build && npm run lint`

Expected: test/build/lint PASS.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/src/components/PdfDocument.jsx admin-dashboard/src/components/PdfDocument.test.jsx admin-dashboard/src/components/PDFViewerModal.jsx admin-dashboard/package.json admin-dashboard/package-lock.json
git commit -m "feat: render original-size PDFs"
```

---

### Task 3: Implement rejection, request resubmission, and retryable notifications

**Files:**
- Create: `cloudflare-api/src/notifications.ts`
- Test: `cloudflare-api/test/review-actions.test.ts`
- Modify: `cloudflare-api/src/routes/review.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `POST /api/admin/submissions/:id/reject` body `{reason,rowVersion}` only for Pending.
- `POST /api/admin/submissions/:id/request-resubmission` same body only for Approved.
- `POST /api/admin/submissions/:id/retry-email` only when email status Failed.
- `sendCurrentNotification(env,submission): Promise<'Sent'|'Failed'>`.

- [ ] **Step 1: Write failing transition/email tests**

```ts
it('rejects Pending, records reason, and sends once',async()=>{
  const response=await supervisorPost('/api/admin/submissions/p1/reject',{reason:'Page 3 signature is missing.',rowVersion:1},'reject-p1');
  expect(response.status).toBe(200);
  expect(await submission(env.DB,'p1')).toMatchObject({status:'Rejected',rejection_reason:'Page 3 signature is missing.',email_status:'Sent'});
  await supervisorPost('/api/admin/submissions/p1/reject',{reason:'Page 3 signature is missing.',rowVersion:1},'reject-p1');
  expect(fakeSmtp.calls).toBe(1);
});
it('keeps Rejected when SMTP fails and retries without another transition',async()=>{
  fakeSmtp.failOnce();
  await supervisorPost('/api/admin/submissions/p2/reject',{reason:'Wrong template.',rowVersion:1},'reject-p2');
  expect((await submission(env.DB,'p2')).email_status).toBe('Failed');
  await supervisorPost('/api/admin/submissions/p2/retry-email',{},'retry-p2');
  expect((await submission(env.DB,'p2')).email_status).toBe('Sent');
});
```

- [ ] **Step 2: Verify routes fail**

Run: `cd cloudflare-api && npm test -- --run test/review-actions.test.ts`

Expected: FAIL with 404.

- [ ] **Step 3: Implement conditional transitions and message templates**

Require Supervisor, non-empty trimmed reason up to 2000 characters, current row version, and exact current status. Reject conditionally changes Pending→Rejected; request resubmission changes Approved→Rejected while retaining the previous signed object until successful worker replacement. Store deterministic operation ID `<submissionId>:<newRowVersion>:rejection`, `email_kind='Rejection'`, status Pending, then send. Subject includes ID/year/semester. Body includes name, cycle, exact reason, and resubmission instruction; no attachment.

On SMTP success conditionally set Sent/time. On failure set Failed/error and still return 200 with the changed submission. Retry requires Failed and the same operation ID/body; it does not change status/row version. Idempotency prevents duplicate messages.

- [ ] **Step 4: Verify transitions/retries**

Run: `cd cloudflare-api && npm test -- --run test/review-actions.test.ts && npm test -- --run`

Expected: tests PASS; fake SMTP sees one logical message per operation.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/notifications.ts cloudflare-api/src/routes/review.ts cloudflare-api/src/index.ts cloudflare-api/test/review-actions.test.ts
git commit -m "feat: reject submissions and notify workers"
```

---

### Task 4: Add local PNPKI settings and session lock

**Files:**
- Create: `admin-dashboard/server/signing-routes.js`
- Test: `admin-dashboard/server/signing-routes.test.js`
- Modify: `admin-dashboard/server/index.js`
- Modify: `admin-dashboard/server/signing.js`
- Modify: `admin-dashboard/src/components/SettingsPanel.jsx`
- Test: `admin-dashboard/src/components/SettingsPanel.test.jsx`
- Modify: `admin-dashboard/src/api.js`

**Interfaces:**
- Local Supervisor-only routes: `GET/PUT /local/signing/settings`, `POST /local/signing/unlock`, `POST /local/signing/lock`, `GET /local/signing/status`.
- Settings persisted in `.local/signing.json`: P12 path, PNG path, signer name/title, reason, location, contact, default width/height. No password field.
- UI functions are `getSigningSettings`, `saveSigningSettings`, `getSigningStatus`, `unlockSigning`, and `lockSigning`.

- [ ] **Step 1: Write failing persistence/password tests**

```js
test('persists settings but never the password',async()=>{
  const service=createSigningService({settingsPath,tempDir});
  await service.saveSettings(VALID_SETTINGS);
  await service.unlock('p12-password');
  const disk=await readFile(settingsPath,'utf8');
  assert.equal(disk.includes('p12-password'),false);
  assert.equal(service.status().unlocked,true);
  service.lock();
  assert.equal(service.status().unlocked,false);
});
```

- [ ] **Step 2: Verify missing route/service failure**

Run: `cd admin-dashboard && npm run test:server`

Expected: FAIL on missing signing route exports.

- [ ] **Step 3: Implement local settings/session**

Register local signing routes only when `/api/admin/session` reports Supervisor; otherwise return 403. Validate existing readable `.p12|.pfx`; validate the PNG signature/header, maximum 1 MiB, and IHDR color type 4 or 6 so an alpha channel exists; validate signer name 1–150, other text 0–250, and positive default dimensions. Validate P12 certificate using Phase 1 `inspectP12`. Hold password in a private variable/closure only; clear on POST lock, process shutdown, or failed unlock. Do not return P12/PNG bytes or password.

Settings UI is absent for Staff. Supervisor fields match approved settings; password is a separate unlock dialog and is never prefilled. Show Locked/Unlocked and certificate subject/serial/validity.

- [ ] **Step 4: Verify server/UI and inspect disk**

Run: `cd admin-dashboard && npm run test:server && npm test -- --run src/components/SettingsPanel.test.jsx && npm run build`

Expected: tests/build PASS and `.local/signing.json` has no password.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/server admin-dashboard/src/components/SettingsPanel.jsx admin-dashboard/src/components/SettingsPanel.test.jsx admin-dashboard/src/api.js
git commit -m "feat: configure local PNPKI signing"
```

---

### Task 5: Implement zoom-safe signature placement

**Files:**
- Create: `admin-dashboard/src/components/SignatureOverlay.jsx`
- Create: `admin-dashboard/src/signature-placement.js`
- Test: `admin-dashboard/src/signature-placement.test.js`
- Modify: `admin-dashboard/src/components/PdfDocument.jsx`

**Interfaces:**
- Placement `{pageIndex,normalized:{left,top,width,height},pdfRect:{x,y,width,height},page:{width,height,rotation}}`.
- `toPlacement({domRect,canvasRect,viewport,pageIndex})` uses PDF.js `viewport.convertToPdfPoint`.
- Normalized values remain `0..1`; PDF rectangle is within the selected page.

- [ ] **Step 1: Write failing long-bond/rotation/zoom tests**

```js
it.each([
  {page:{width:612,height:936,rotation:0},zoom:1},
  {page:{width:936,height:612,rotation:90},zoom:1.75},
])('produces the same PDF rectangle after zoom',({page,zoom})=>{
  const first=placementFor(page,1,{left:.1,top:.7,width:.35,height:.12});
  const second=placementFor(page,zoom,{left:.1,top:.7,width:.35,height:.12});
  for(const key of ['x','y','width','height'])expect(second.pdfRect[key]).toBeCloseTo(first.pdfRect[key],4);
  expect(inBounds(second.pdfRect,page)).toBe(true);
});
```

- [ ] **Step 2: Verify missing converter failure**

Run: `cd admin-dashboard && npm test -- --run src/signature-placement.test.js`

Expected: FAIL.

- [ ] **Step 3: Implement overlay/conversion**

Overlay starts at configured width/height, can drag/resize within one page, and moves between pages only after explicit selection. Store normalized CSS placement. Convert both rectangle corners from canvas pixels through PDF.js viewport `convertToPdfPoint`; use min coordinates and absolute width/height for `pdfRect`. Recompute from normalized coordinates on zoom/container resize, so the document position is stable. Keyboard arrows move 1 pixel (10 with Shift); resize handle has accessible label; Escape cancels placement.

- [ ] **Step 4: Verify geometry/UI build**

Run: `cd admin-dashboard && npm test -- --run src/signature-placement.test.js && npm run build && npm run lint`

Expected: tests/build/lint PASS.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/src/components/SignatureOverlay.jsx admin-dashboard/src/components/PdfDocument.jsx admin-dashboard/src/signature-placement.js admin-dashboard/src/signature-placement.test.js
git commit -m "feat: place signatures on any PDF page"
```

---

### Task 6: Create retryable signed previews in companion memory

**Files:**
- Test: `admin-dashboard/server/signing-preview.test.js`
- Modify: `admin-dashboard/server/signing.js`
- Modify: `admin-dashboard/server/signing-routes.js`
- Modify: `admin-dashboard/server/index.js`

**Interfaces:**
- `POST /local/signing/previews` body `{submissionId,originalEtag,placement}` returns `{previewToken,certificate,expiresAt}`.
- `GET /local/signing/previews/:token` returns signed PDF bytes.
- `DELETE /local/signing/previews/:token` discards.
- Preview map is memory-only, expires after 15 minutes, and is cleared on process exit.

- [ ] **Step 1: Write failing appearance/original-preservation tests**

```js
test('draws appearance, signs, and leaves original unchanged',async()=>{
  const original=await longBondFixture(); const digest=sha256(original);
  const preview=await service.createPreview({submissionId:'s1',originalBytes:original,originalEtag:'v1',placement:VALID_PLACEMENT});
  assert.equal(sha256(original),digest);
  assert.equal(Buffer.from(preview.bytes).includes(Buffer.from('/ByteRange')),true);
  assert.equal(service.getPreview(preview.token).bytes.length,preview.bytes.length);
  service.discardPreview(preview.token);
  assert.throws(()=>service.getPreview(preview.token),/expired|not found/i);
});
```

- [ ] **Step 2: Verify preview failure**

Run: `cd admin-dashboard && node --test server/signing-preview.test.js`

Expected: FAIL before preview functions exist.

- [ ] **Step 3: Implement visible appearance then crypto signature**

Download the current original through the authenticated companion proxy and require matching ETag. Load with pdf-lib without resizing pages. Validate page index/PDF rectangle against the actual page. Embed transparent PNG. Within the chosen rectangle, draw PNG at left and text at right/below: `Digitally signed by <name>`, title, reason, and local signing date/time; shrink text to fit but never draw outside the box. Add the signature widget over the same rectangle with ETSI.CAdES.detached, then sign with unlocked P12. Capture certificate subject/serial. Store only the temporary signed Buffer/metadata in a Map; retry always fetches/uses the original again. Limit one active preview per submission and total preview memory to 64 MiB; evict expired previews first and return 507 if still exceeded.

- [ ] **Step 4: Verify preview lifecycle**

Run: `cd admin-dashboard && npm run test:server`

Expected: all companion tests PASS; no preview/P12/password files appear on disk.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/server
git commit -m "feat: create retryable signed previews"
```

---

### Task 7: Finalize signed PDF, approve, and send attachment

**Files:**
- Test: `cloudflare-api/test/approval.test.ts`
- Modify: `cloudflare-api/src/routes/review.ts`
- Modify: `cloudflare-api/src/notifications.ts`
- Modify: `admin-dashboard/server/signing-routes.js`

**Interfaces:**
- Worker `POST /api/admin/submissions/:id/approve` multipart: signed PDF, original ETag, rowVersion, certificate subject/serial.
- Local `POST /local/signing/previews/:token/finalize` forwards the preview then discards it only after Worker response.
- Response includes `{status:'Approved',emailStatus:'Sent'|'Failed'}`.

- [ ] **Step 1: Write failing finalize/failure-order tests**

```ts
it('stores signed copy, approves, then emails the signed ID filename',async()=>{
  const response=await approvePending('p1',{signedPdf:SIGNED_PDF,originalEtag:'orig-v1',rowVersion:1},'approve-p1');
  const row=await submission(env.DB,'p1');
  expect(row).toMatchObject({status:'Approved',email_status:'Sent',signer_certificate_subject:'CN=Supervisor'});
  expect(await env.PDFS.get(row.original_object_key)).not.toBeNull();
  expect(await env.PDFS.get(row.signed_object_key)).not.toBeNull();
  expect(fakeSmtp.lastAttachment.filename).toBe(`${row.id_number}.pdf`);
});
it('never approves or emails when signed R2 upload fails',async()=>{
  failNextR2Put(); const response=await approvePending('p2',{signedPdf:SIGNED_PDF,originalEtag:'orig-v1',rowVersion:1},'approve-p2');
  expect(response.status).toBe(500); expect((await submission(env.DB,'p2')).status).toBe('Pending'); expect(fakeSmtp.calls).toBe(0);
});
it('keeps Approved and signed copy when SMTP fails',async()=>{
  fakeSmtp.failOnce(); await approvePending('p3',{signedPdf:SIGNED_PDF,originalEtag:'orig-v1',rowVersion:1},'approve-p3');
  expect(await submission(env.DB,'p3')).toMatchObject({status:'Approved',email_status:'Failed'});
});
```

- [ ] **Step 2: Verify approval route failure**

Run: `cd cloudflare-api && npm test -- --run test/approval.test.ts`

Expected: FAIL with 404.

- [ ] **Step 3: Implement finalization order**

Require Supervisor, Pending, exact row version, unchanged original ETag, PDF header/non-empty/reasonable signed size (maximum 12 MiB), and certificate metadata lengths. Store new signed object. Conditionally update Pending→Approved, signed metadata, certificate metadata, approval timestamp/device, row version, deterministic `<submissionId>:<newRowVersion>:approval` operation, and email Pending. If update loses race, delete/queue only new signed object and return 409. Send approval body with name/rating/cycle and attach bytes as `<ID>.pdf`. SMTP success sets Sent/time; failure sets Failed/error while retaining Approved/signed.

Local finalize disables duplicate calls, forwards multipart using the same idempotency key per preview token, retains preview for recoverable network failure, and discards after a definitive Worker success. Retry Email later uses stored signed R2 bytes and the same operation ID; it never signs again.

- [ ] **Step 4: Verify approval ordering/retry**

Run: `cd cloudflare-api && npm test -- --run test/approval.test.ts && npm test -- --run && cd ../admin-dashboard && npm run test:server`

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/review.ts cloudflare-api/src/notifications.ts cloudflare-api/test/approval.test.ts admin-dashboard/server/signing-routes.js
git commit -m "feat: approve and email signed IPCR PDFs"
```

---

### Task 8: Wire the complete Supervisor reviewer state machine

**Files:**
- Modify: `admin-dashboard/src/components/PDFViewerModal.jsx`
- Modify: `admin-dashboard/src/components/SubmissionsTable.jsx`
- Test: `admin-dashboard/src/components/PDFViewerModal.test.jsx`
- Modify: `admin-dashboard/src/App.jsx`
- Modify: `admin-dashboard/src/api.js`

**Interfaces:**
- Reviewer states: `loading`, `reviewing`, `placing`, `signing`, `preview`, `finalizing`, `approved`, `emailFailed`, `rejecting`, `rejected`.
- `onMutated()` refreshes cards/table instantly after reject, request resubmission, approval, delete, or retry email.
- API functions are `rejectSubmission`, `requestResubmission`, `retryEmail`, `createSigningPreview`, `getSigningPreviewUrl`, `discardSigningPreview`, and `finalizeSigningPreview`.

- [ ] **Step 1: Write failing retry/save/email tests**

```jsx
it('retries placement without changing status and emails only on Save & Close',async()=>{
  render(<PDFViewerModal submission={PENDING} role="Supervisor"/>);
  fireEvent.click(await screen.findByRole('button',{name:/Add Digital Signature/}));
  placeSignature(); fireEvent.click(screen.getByRole('button',{name:/Preview Signature/}));
  await screen.findByText(/Signed preview ready/);
  expect(apiClient.approveSubmission).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:/Retry Placement/}));
  expect(apiClient.discardPreview).toHaveBeenCalled();
  placeSignature(); fireEvent.click(screen.getByRole('button',{name:/Preview Signature/}));
  fireEvent.click(await screen.findByRole('button',{name:/Save & Close IPCR/}));
  await waitFor(()=>expect(apiClient.finalizePreview).toHaveBeenCalledTimes(1));
});
```

- [ ] **Step 2: Verify simulated reviewer fails**

Run: `cd admin-dashboard && npm test -- --run src/components/PDFViewerModal.test.jsx`

Expected: FAIL because reviewer still simulates signing/approval.

- [ ] **Step 3: Implement complete actions**

On open load actual PDF and metadata. Pending: Reject or Add Digital Signature. Approved: show signed/original selector, Request Resubmission, and Retry Email if Failed. Rejected: show reason and Retry Email if Failed; no signing until worker replacement returns it to Pending. Reject/request forms require reason and confirmation.

Add Digital Signature checks local unlock; if locked, prompt password once. Placement→Preview calls local route and swaps viewer URL to preview token. Retry discards preview and returns to preserved original. Save & Close is enabled only for preview; disable while finalizing; on Sent show success then close/refresh; on Failed keep open with Approved state and Retry Email. Display D1 metadata and actual filenames, never object keys. Staff cannot open modal because table hides the control; if invoked with Staff, render Forbidden and make no PDF request.

- [ ] **Step 4: Verify reviewer/build**

Run: `cd admin-dashboard && npm test -- --run src/components/PDFViewerModal.test.jsx && npm test -- --run && npm run build && npm run lint`

Expected: all tests/build/lint PASS.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/src/components/PDFViewerModal.jsx admin-dashboard/src/components/PDFViewerModal.test.jsx admin-dashboard/src/components/SubmissionsTable.jsx admin-dashboard/src/App.jsx admin-dashboard/src/api.js
git commit -m "feat: complete Supervisor PDF review workflow"
```

---

### Task 9: Run complete MVP acceptance

**Files:**
- Create: `docs/mvp-acceptance.md`

- [ ] **Step 1: Run** Worker, companion, React tests/typecheck/lint/build.

Expected: all checks PASS.

- [ ] **Step 2: Verify PDF rendering** with A4, 8.5×13 long bond, legal, portrait, landscape, rotated, mixed-size, and six-plus-page PDFs at Fit Width/full-screen/zoom.

- [ ] **Step 3: Verify roles** from separate Supervisor and Staff computers: Staff can manage users/cycle/submission metadata/delete but direct PDF/reject/approve/sign/device/P12 calls return 403.

- [ ] **Step 4: Verify actions**: rejection email reason; Approved request resubmission; rejected replacement deletes old signed/original after switch; signature placement/retry; Adobe-valid signed R2 round trip; Save & Close sends exactly one attachment; SMTP failures retry without repeated state/signature.

- [ ] **Step 5: Commit acceptance evidence**

```bash
git add docs/mvp-acceptance.md
git commit -m "docs: record complete MVP acceptance"
```

## Primary References

- https://github.com/vbuch/node-signpdf
- https://github.com/vbuch/node-signpdf/issues/250
- https://github.com/mozilla/pdf.js/wiki/setup-pdf.js-in-a-website
- https://developers.cloudflare.com/r2/api/workers/workers-api-reference/
