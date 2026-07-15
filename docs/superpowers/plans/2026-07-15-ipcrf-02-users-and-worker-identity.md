# IPCRF Users and Worker Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace mock/local user records with D1 Manage Users and make the Apps Script portal accept only active IDs with authoritative identity autofill.

**Architecture:** User CRUD/search/filter/pagination lives in the Cloudflare Worker. The local React UI calls it only through the localhost companion, while Apps Script calls a narrow public lookup route and treats name, position, and area as read-only server data.

**Tech Stack:** Existing Cloudflare Worker/D1 contract, React 19/Vite, Vitest/Testing Library, Google Apps Script HTML Service, native browser `fetch`.

## Global Constraints

- ID: trimmed, 1–50 characters, letters/numbers/hyphen/underscore only, case-insensitively unique and immutable.
- Full Name: trimmed, required, maximum 150 characters.
- Position: exactly `ML`, `SWA`, or `MRB`.
- Area: one approved municipality from the existing list.
- Delete with no submissions hard-deletes; delete with submissions deactivates.
- Adding an inactive ID restores and updates that record.
- Inactive IDs cannot use the worker portal; historical submissions/PDFs remain visible.
- Staff and Supervisor may manage users; only Supervisor may provision/revoke Staff devices.

## File Map

- `cloudflare-api/src/routes/users.ts` — user CRUD/list/restore.
- `cloudflare-api/src/routes/public.ts` — active ID lookup.
- `cloudflare-api/src/validation.ts` — exact user validators and allowed values.
- `admin-dashboard/src/api.js` — same-origin companion client.
- `admin-dashboard/src/constants.js` — one UI copy of positions/municipalities.
- `admin-dashboard/src/components/UsersPanel.jsx` — server-backed table/form.
- `admin-dashboard/src/components/CycleSettings.jsx` — active cycle editor.
- `admin-dashboard/src/components/DevicesPanel.jsx` — Supervisor Staff-key controls.
- `worker-portal/Code.gs` — HTML template configuration only.
- `worker-portal/Index.html` — ID lookup/autofill and validation.

---

### Task 1: Implement user validation and D1 routes

**Files:**
- Create: `cloudflare-api/src/routes/users.ts`
- Test: `cloudflare-api/test/users.test.ts`
- Modify: `cloudflare-api/src/validation.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `parseUserInput(value): {idNumber,fullName,position,area}`.
- `GET /api/admin/users?search&position&area&active&page&pageSize&sort&direction`.
- `POST /api/admin/users`, `PUT /api/admin/users/:id`, `DELETE /api/admin/users/:id`, `POST /api/admin/users/:id/restore`.
- List result `{items,total,page,pageSize,totalPages}` with fields `{idNumber,fullName,position,area,isActive,createdAt,updatedAt}`.

- [ ] **Step 1: Write failing CRUD/deactivation tests**

```ts
it('creates, searches, paginates, and edits without changing ID',async()=>{
  const created=await admin('/api/admin/users',{method:'POST',key:'user-1',json:{idNumber:'  AbC-1 ',fullName:' Grace User ',position:'ML',area:'PANGLAO'}});
  expect(created.status).toBe(201);
  const list=await admin('/api/admin/users?search=abc&page=1&pageSize=10');
  expect((await list.json()).data.items[0]).toMatchObject({idNumber:'AbC-1',fullName:'Grace User'});
  const edited=await admin('/api/admin/users/AbC-1',{method:'PUT',key:'user-2',json:{fullName:'Grace Updated',position:'SWA',area:'UBAY'}});
  expect((await edited.json()).data.idNumber).toBe('AbC-1');
});

it('hard-deletes only users without submissions and otherwise deactivates',async()=>{
  await seedUserAndSubmission(env.DB,'WITH-HISTORY');
  const response=await admin('/api/admin/users/WITH-HISTORY',{method:'DELETE',key:'user-delete'});
  expect((await response.json()).data).toEqual({mode:'deactivated'});
  expect((await env.DB.prepare("SELECT is_active FROM users WHERE id_number='WITH-HISTORY'").first()).is_active).toBe(0);
});

it('adding an inactive ID restores it',async()=>{
  await seedUser(env.DB,{idNumber:'RESTORE-1',isActive:0});
  const response=await admin('/api/admin/users',{method:'POST',key:'restore-1',json:{idNumber:'restore-1',fullName:'Restored User',position:'MRB',area:'JAGNA'}});
  expect([response.status,(await response.json()).data.isActive]).toEqual([200,true]);
});
```

- [ ] **Step 2: Run and confirm route failures**

Run: `cd cloudflare-api && npm test -- --run test/users.test.ts`

Expected: FAIL with 404 routes.

- [ ] **Step 3: Implement exact list and mutation behavior**

Validate with these patterns and bounds:

```ts
const ID=/^[A-Za-z0-9_-]{1,50}$/;
export const POSITIONS=['ML','SWA','MRB'] as const;
export const MUNICIPALITIES=['ALBURQUERQUE','ALICIA','ANDA','BACLAYON','BATUAN','BIEN UNIDO','BILAR','CANDIJAY','DAUIS','DIMIAO','DUERO','GARCIA HERNANDEZ','GUINDULMAN','JAGNA','LILA','LOAY','LOBOC','MABINI','PANGLAO','PILAR','PRES. CARLOS P. GARCIA','SAN MIGUEL','SIERRA BULLONES','UBAY','VALENCIA'] as const;
```

Use bound parameters only. Search `id_number` and `full_name` with escaped `LIKE`; page size is 10, 25, or 50 and defaults to 10; sort allowlist is ID, full name, position, area, active state, updated date. For create, query by COLLATE NOCASE: active duplicate returns 409; inactive duplicate updates fields and sets active. Update ignores/rejects any body ID. Delete checks `EXISTS submissions`; hard-delete or set inactive accordingly. Restore sets active and returns 404 if absent. Wrap every mutation with `runIdempotent`.

- [ ] **Step 4: Run user and full Worker checks**

Run: `cd cloudflare-api && npm test -- --run test/users.test.ts && npm test -- --run && npm run typecheck`

Expected: all tests PASS; TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/users.ts cloudflare-api/src/validation.ts cloudflare-api/src/index.ts cloudflare-api/test/users.test.ts
git commit -m "feat: add D1 user management"
```

---

### Task 2: Add public active-ID lookup

**Files:**
- Create: `cloudflare-api/src/routes/public.ts`
- Test: `cloudflare-api/test/public-lookup.test.ts`
- Modify: `cloudflare-api/src/index.ts`

**Interfaces:**
- `GET /api/public/users/:id` returns only `{idNumber,fullName,position,area}`.
- Missing, malformed, or inactive IDs return a public-safe 404/422; no Gmail, submission, or device data is exposed.

- [ ] **Step 1: Write failing public-boundary tests**

```ts
it('returns the active identity only',async()=>{
  await seedUser(env.DB,{idNumber:'ID-7',fullName:'Grace M. Virtucio',position:'MRB',area:'LOBOC',isActive:1});
  const response=await SELF.fetch('https://x/api/public/users/id-7',{headers:{Origin:ALLOWED_ORIGIN}});
  expect(await response.json()).toEqual({ok:true,data:{idNumber:'ID-7',fullName:'Grace M. Virtucio',position:'MRB',area:'LOBOC'}});
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ALLOWED_ORIGIN);
});
it('does not disclose inactive users',async()=>{
  await seedUser(env.DB,{idNumber:'OFF-1',isActive:0});
  expect((await SELF.fetch('https://x/api/public/users/OFF-1',{headers:{Origin:ALLOWED_ORIGIN}})).status).toBe(404);
});
```

- [ ] **Step 2: Verify 404 route failure**

Run: `cd cloudflare-api && npm test -- --run test/public-lookup.test.ts`

Expected: FAIL because route is missing.

- [ ] **Step 3: Implement lookup and rate limit**

Normalize/validate the path ID, apply `PUBLIC_LOOKUP_RATE_LIMITER` using `lookup:<CF-Connecting-IP>`, query `is_active=1 COLLATE NOCASE`, return 429 on limit failure, and apply exact-origin CORS to OPTIONS, success, and error responses. Return generic `ID_NOT_FOUND` so inactive and absent IDs are indistinguishable.

- [ ] **Step 4: Verify public boundary**

Run: `cd cloudflare-api && npm test -- --run test/public-lookup.test.ts && npm run typecheck`

Expected: tests PASS; TypeScript exits 0.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/public.ts cloudflare-api/src/index.ts cloudflare-api/test/public-lookup.test.ts
git commit -m "feat: add public worker ID lookup"
```

---

### Task 3: Create the dashboard API client and session/cycle shell

**Files:**
- Create: `admin-dashboard/src/api.js`
- Create: `admin-dashboard/src/constants.js`
- Create: `admin-dashboard/src/components/CycleSettings.jsx`
- Test: `admin-dashboard/src/components/CycleSettings.test.jsx`
- Modify: `admin-dashboard/src/App.jsx`
- Modify: `admin-dashboard/package.json`
- Modify: `admin-dashboard/vite.config.js`

**Interfaces:**
- `api(path,{method,json,body,idempotencyKey}): Promise<T>` throws `ApiClientError` with status/code/fields.
- `getSession()`, `getCycle()`, `updateCycle(cycle)`.
- App exposes `session.role` to children; no raw device key exists in browser code/storage.

- [ ] **Step 1: Write the failing cycle component test**

```jsx
it('lets Staff change the active cycle and shows server field errors',async()=>{
  vi.spyOn(apiClient,'getCycle').mockResolvedValue({year:2026,semester:'First'});
  vi.spyOn(apiClient,'updateCycle').mockResolvedValue({year:2026,semester:'Second'});
  render(<CycleSettings/>);
  await screen.findByDisplayValue('First');
  fireEvent.change(screen.getByLabelText(/Semester/),{target:{value:'Second'}});
  fireEvent.click(screen.getByRole('button',{name:/Save Active Cycle/}));
  expect(await screen.findByText(/Second semester is active/)).toBeTruthy();
});
```

- [ ] **Step 2: Verify component/module failure**

Run: `cd admin-dashboard && npm test -- --run src/components/CycleSettings.test.jsx`

Expected: FAIL before the test dependencies/client exist.

- [ ] **Step 3: Implement the thin client and app shell**

Install `vitest`, `jsdom`, and `@testing-library/react` as dev dependencies; add `test=vitest`. `api()` calls same-origin `/api`, sets JSON headers, generates `crypto.randomUUID()` only for mutations when the caller does not supply a stable retry key, parses the approved envelopes, and preserves `fields` on errors. It must never read/write a device key.

Remove `DEFAULT_USERS`, `DEFAULT_SUBMISSIONS`, localStorage initialization, mock reset, fake download, and manual submission creation from `App.jsx`. On mount load `/api/admin/session`; render role/label; show cycle settings to both roles; hide signing settings for Staff. Keep the existing navigation and CSS.

Until Plan 3 installs the submission API, the Submissions tab renders a plain “Submission dashboard is not enabled in this phase” empty state instead of mock records.

- [ ] **Step 4: Verify UI and build**

Run: `cd admin-dashboard && npm test -- --run src/components/CycleSettings.test.jsx && npm run build && npm run lint`

Expected: test PASS; build/lint exit 0.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/src admin-dashboard/package.json admin-dashboard/package-lock.json admin-dashboard/vite.config.js
git commit -m "feat: connect admin shell to local companion"
```

---

### Task 4: Replace Manage Users local filtering with server results

**Files:**
- Modify: `admin-dashboard/src/components/UsersPanel.jsx`
- Test: `admin-dashboard/src/components/UsersPanel.test.jsx`
- Modify: `admin-dashboard/src/App.jsx`
- Modify: `admin-dashboard/src/api.js`

**Interfaces:**
- `UsersPanel` loads `api.listUsers(query)` and mutates through `createUser`, `updateUser`, `deleteUser`, `restoreUser`.
- UI state contains `items,total,page,pageSize,totalPages`; pagination is not client slicing.
- API functions are `listUsers(query)`, `createUser(input)`, `updateUser(id,input)`, `deleteUser(id)`, and `restoreUser(id)`.

- [ ] **Step 1: Write failing search/delete/restore tests**

```jsx
it('sends filters to the API and explains deactivation',async()=>{
  vi.spyOn(apiClient,'listUsers').mockResolvedValue({items:[ACTIVE_USER],total:1,page:1,pageSize:10,totalPages:1});
  vi.spyOn(apiClient,'deleteUser').mockResolvedValue({mode:'deactivated'});
  render(<UsersPanel/>);
  await screen.findByText(ACTIVE_USER.fullName);
  fireEvent.change(screen.getByPlaceholderText(/Search by name or ID/),{target:{value:'ABC'}});
  await waitFor(()=>expect(apiClient.listUsers).toHaveBeenLastCalledWith(expect.objectContaining({search:'ABC'})));
  fireEvent.click(screen.getByTitle('Delete User'));
  fireEvent.click(screen.getByRole('button',{name:/Confirm/}));
  expect(await screen.findByText(/deactivated because submission history exists/)).toBeTruthy();
});
```

- [ ] **Step 2: Verify old component fails the server contract**

Run: `cd admin-dashboard && npm test -- --run src/components/UsersPanel.test.jsx`

Expected: FAIL because the component still expects array props/local slicing.

- [ ] **Step 3: Implement server-backed UI**

Import one `MUNICIPALITIES`/`POSITIONS` definition from `constants.js`. Debounce search by 300 ms; send dropdowns, active-state filter, sort, page, pageSize. Reset page on filters. Disable ID during edit. Enforce ID/full-name maxlength and pattern in native inputs, while displaying server `fields`. Delete confirmation uses returned `mode`; inactive rows show Restore. When Add receives an inactive-ID restoration response, show “User restored” and reload.

- [ ] **Step 4: Verify users UI**

Run: `cd admin-dashboard && npm test -- --run src/components/UsersPanel.test.jsx && npm run build && npm run lint`

Expected: test/build/lint PASS.

- [ ] **Step 5: Commit**

```bash
git add admin-dashboard/src/components/UsersPanel.jsx admin-dashboard/src/components/UsersPanel.test.jsx admin-dashboard/src/App.jsx admin-dashboard/src/api.js
git commit -m "feat: connect Manage Users to D1"
```

---

### Task 5: Convert the worker portal to authoritative ID autofill

**Files:**
- Modify: `worker-portal/Code.gs`
- Modify: `worker-portal/Index.html`

**Interfaces:**
- Script property `API_BASE_URL` is injected into the HTML template.
- `lookupWorker(id): Promise<{idNumber,fullName,position,area}>` calls `/api/public/users/:id`.
- Valid lookup sets read-only identity; invalid lookup clears it and blocks submit.

- [ ] **Step 1: Add a runnable browser self-check before wiring UI**

```js
function workerIdentitySelfCheck(){
  const state={lookupId:'ABC-1',identity:null};
  applyIdentity(state,'ABC-1',{idNumber:'ABC-1',fullName:'Grace',position:'ML',area:'PANGLAO'});
  console.assert(state.identity.fullName==='Grace');
  applyIdentity(state,'OTHER-2',{idNumber:'ABC-1',fullName:'Stale'});
  console.assert(state.identity.fullName==='Grace','stale lookup must be ignored');
}
```

- [ ] **Step 2: Run the current Apps Script page locally and confirm identity fields are editable**

Run: deploy the current folder to a test Apps Script deployment and enter any ID.

Expected: current page does not lookup D1 and still allows manual identity entry.

- [ ] **Step 3: Implement lookup/autofill**

`Code.gs` keeps only `doGet`: read `API_BASE_URL` from Script Properties, reject missing configuration, assign it to the template, and render. Remove Sheets/Drive functions. In `Index.html`, make Full Name, Position, Area read-only text inputs; mark them `aria-readonly=true`; remove manual position/area listeners. On trimmed valid ID input, debounce 350 ms, clear identity while loading, fetch encoded ID, ignore stale responses, and display “ID not found or inactive” on 404. Submit remains disabled until the last successful lookup ID equals the current normalized input.

Keep Gmail/rating/file values when lookup or network errors occur. The submission implementation itself is Plan 3; at this stage its button may report that identity is valid but submission service is not yet enabled in the test environment.

- [ ] **Step 4: Verify portal identity acceptance**

Run the `workerIdentitySelfCheck()` in browser console, then test active, missing, inactive, malformed, rapid-change, and network-failure IDs in the Apps Script deployment.

Expected: active ID fills exactly; all other cases clear identity and block submit; stale results never overwrite a newer ID.

- [ ] **Step 5: Commit**

```bash
git add worker-portal/Code.gs worker-portal/Index.html
git commit -m "feat: autofill worker identity from D1"
```

---

### Task 6: Add Supervisor-managed Staff device keys

**Files:**
- Create: `cloudflare-api/src/routes/devices.ts`
- Test: `cloudflare-api/test/devices.test.ts`
- Create: `admin-dashboard/src/components/DevicesPanel.jsx`
- Test: `admin-dashboard/src/components/DevicesPanel.test.jsx`
- Modify: `cloudflare-api/src/index.ts`
- Modify: `admin-dashboard/src/App.jsx`
- Modify: `admin-dashboard/src/api.js`

**Interfaces:**
- Supervisor-only `GET /api/admin/devices`, `POST /api/admin/devices`, `DELETE /api/admin/devices/:id`.
- Create returns `{deviceId,label,role:'Staff',rawKey}` once; list never returns key/hash.
- UI functions are `listDevices()`, `createStaffDevice(label)`, and `revokeDevice(id)`.

- [ ] **Step 1: Write failing Worker role test**

```ts
it('lets Supervisor create Staff but forbids Staff',async()=>{
  const created=await supervisor('/api/admin/devices',{method:'POST',key:'device-1',json:{label:'Staff PC 2'}});
  expect((await created.json()).data.rawKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect((await staff('/api/admin/devices',{method:'POST',key:'device-2',json:{label:'Not Allowed'}})).status).toBe(403);
});
```

- [ ] **Step 2: Verify route failure**

Run: `cd cloudflare-api && npm test -- --run test/devices.test.ts`

Expected: FAIL with 404.

- [ ] **Step 3: Implement provisioning/revocation and UI**

Generate 32-byte raw keys, store only SHA-256, require role Staff, and return raw key only from the create response. Revocation sets inactive; prevent revoking the current Supervisor through these routes. UI exists only for Supervisor, requires confirmation, shows the one-time key with Copy, and warns it cannot be recovered. Staff receives no tab/control; Worker still enforces 403.

- [ ] **Step 4: Verify role boundary and build**

Run: `cd cloudflare-api && npm test -- --run test/devices.test.ts && cd ../admin-dashboard && npm test -- --run src/components/DevicesPanel.test.jsx && npm run build`

Expected: Worker/UI tests PASS; build exits 0.

- [ ] **Step 5: Commit**

```bash
git add cloudflare-api/src/routes/devices.ts cloudflare-api/src/index.ts cloudflare-api/test/devices.test.ts admin-dashboard/src/components/DevicesPanel.jsx admin-dashboard/src/components/DevicesPanel.test.jsx admin-dashboard/src/App.jsx admin-dashboard/src/api.js
git commit -m "feat: manage Staff device keys"
```
