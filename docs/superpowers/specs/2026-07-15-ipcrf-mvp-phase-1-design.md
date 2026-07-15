# IPCRF Complete MVP and Phase 1 Design

**Date:** 2026-07-15

**Status:** Approved design, awaiting written-spec review

**Projects:** worker-portal, admin-dashboard, cloudflare-api, local signing companion

## 1. Purpose

Build a shared IPCRF submission and review system with:

- A Google Apps Script worker portal.
- A locally run administration application.
- Cloudflare D1 as the authoritative database.
- Cloudflare R2 as private PDF storage.
- Gmail SMTP notifications.
- PNPKI P12 digital signing by one Supervisor device.

The complete MVP is described first. Phase 1 is then defined as the cloud, security, storage, and signing-compatibility foundation on which the remaining phases depend.

## 2. Current State

The current worker portal saves records to Google Sheets and files to Google Drive. The current React administration dashboard uses localStorage, mock records, and a simulated A4 document.

The production flow replaces these temporary implementations. Google Sheets, Google Drive, the localStorage database, mock submissions, and the simulated A4 sheet are not production data sources.

## 3. Scope

### 3.1 Included

- Manage Users CRUD, search, filters, sorting, safe deletion, restoration, and pagination.
- Worker ID lookup and authoritative autofill.
- Manual Gmail and IPCR rating entry.
- Original PDF upload with a 10 MiB maximum.
- Active year and semester configuration.
- Semester-separated records, files, cards, and tables.
- Submission search, filters, pagination, status priority, editing, deletion, and live refresh.
- Original-size PDF review for long-bond and other page sizes.
- Rejection reason and Gmail notification.
- Rejected resubmission with safe file replacement.
- One Supervisor PNPKI P12 cryptographic signature.
- Free placement and resizing of a visible signature appearance.
- Signed-PDF preview, retry, finalization, storage, and approval email attachment.
- Device-key authentication with Supervisor and Staff Admin roles.

### 3.2 Deliberately excluded from this MVP

- Worker accounts, passwords, PINs, or OTP verification. Worker access is ID-only as approved.
- Multiple sequential cryptographic signatures. Worker PDFs may contain handwritten or scanned signatures but must not already contain a cryptographic PDF signature.
- Cloud storage of PNPKI P12 files or P12 passwords.
- Permanent P12-password storage.
- Automated RFC 3161 timestamping, OCSP/CRL embedding, and long-term validation.
- WebSocket synchronization. Admin tables poll every five seconds.
- A full historical audit-event ledger. The MVP stores current status, action timestamps, device identity, and email state.

## 4. Architecture

### 4.1 Google Apps Script worker portal

Google Apps Script hosts the worker-facing HTML. The browser calls public Cloudflare Worker endpoints directly with CORS enabled only for the configured Apps Script deployment origins.

The portal:

- Looks up a worker by ID.
- Displays Full Name, Position, and Area as read-only values.
- Accepts Gmail, IPCR Rating, and PDF input.
- Displays field-level validation and server errors.
- Submits multipart binary data without base64 conversion.

### 4.2 Local administration application

The React dashboard remains local and is served through a small Node.js companion bound only to 127.0.0.1.

The companion:

- Holds that computer's raw device key outside the browser bundle.
- Proxies authenticated requests to the Cloudflare Worker.
- Provides local-only PNPKI signing functions on the Supervisor device.
- Reads the configured P12 and signature-image files.
- Keeps the P12 password only in process memory for the running session.
- Is not reachable from another computer.

Staff Admin devices run the same local application without access to PDF or signing endpoints. Only the Supervisor device has PNPKI configuration.

### 4.3 Cloudflare Worker API

The Cloudflare Worker is the authoritative backend. It owns:

- Public and admin route authorization.
- Server-side validation.
- D1 queries and transactions.
- R2 upload, retrieval, replacement, and deletion.
- Status-transition rules.
- Gmail SMTP delivery and retry state.
- Period assignment.
- Role enforcement.

No browser is trusted to choose worker identity fields, status, year, semester, R2 keys, permissions, or email state.

### 4.4 D1

D1 stores Manage Users, submissions, active-cycle settings, admin devices, statuses, file metadata, signer metadata, and email state.

### 4.5 R2

The R2 bucket is private. PDFs are retrieved only through authorized API routes. Public bucket URLs are not used.

### 4.6 Gmail SMTP

Gmail SMTP credentials are Worker secrets. Rejection emails contain the rejection reason. Approval emails contain the approval message and attach the signed PDF.

## 5. Roles and Device Security

There is no login screen. Permissions are assigned to a device key.

### 5.1 Supervisor

Exactly one active Supervisor device is created during secure system setup. It can:

- Perform every Staff Admin action.
- Open original and signed PDFs.
- Reject submissions.
- Request resubmission of an Approved record.
- Configure local PNPKI signing.
- Place, preview, retry, and finalize signatures.
- Approve and email signed PDFs.
- Create, revoke, and replace Staff Admin device keys.

If the Supervisor computer is replaced, the old key is revoked and a new Supervisor key is bootstrapped through the secure setup command.

### 5.2 Staff Admin

Any number of Staff Admin devices may be registered. Staff Admins can:

- Manage users.
- View dashboard cards and submission metadata.
- Search, filter, sort, and paginate.
- Edit permitted submission metadata and delete submissions.
- Change the active year and semester.

Staff Admins cannot:

- Open original or signed PDFs.
- Reject, approve, or sign.
- Access P12/signature settings.
- Create Supervisor keys or change device roles.

The UI hides forbidden controls, and the Worker independently returns a forbidden response for direct API attempts.

### 5.3 Device-key storage

Each device has a unique random key. D1 stores only its hash, label, role, active state, creation date, and last-used date. The raw key remains in that computer's local companion configuration.

Revoking one device does not affect other devices.

## 6. D1 Data Model

### 6.1 users

- id_number: normalized, case-insensitive primary identifier.
- full_name.
- position: one allowed position code.
- area: one allowed assignment-area value.
- is_active.
- created_at.
- updated_at.

The ID is immutable after creation. A duplicate ID is rejected case-insensitively.

### 6.2 system_settings

One authoritative row stores:

- active_year.
- active_semester: First or Second.
- updated_at.
- updated_by_device_id.

Changing this setting affects future worker uploads only. It does not move or relabel existing submissions.

### 6.3 submissions

- submission_id: server-generated unique identifier.
- id_number: worker identifier.
- full_name_snapshot.
- position_snapshot.
- area_snapshot.
- gmail.
- rating_scaled: integer from 100000 through 500000, displayed with five decimal places.
- year.
- semester.
- status: Pending, Approved, or Rejected.
- rejection_reason.
- rejected_at.
- approved_at.
- last_action_device_id.
- original_object_key, size, ETag, and upload time.
- signed_object_key, size, ETag, and signing time.
- signer_certificate_subject and certificate serial number.
- email_status: NotRequired, Pending, Sent, or Failed.
- email_sent_at.
- created_at.
- updated_at.
- row_version for concurrent-update protection.

The combination of id_number, year, and semester is unique.

### 6.4 admin_devices

- device_id.
- label.
- key_hash.
- role: Supervisor or Staff.
- is_active.
- created_at.
- last_used_at.

## 7. R2 Object Layout

Objects use versioned internal keys so a failed replacement cannot destroy the current PDF:

    ipcr/<year>/<semester>/original/<ID>/<upload-id>.pdf
    ipcr/<year>/<semester>/signed/<ID>/<signature-id>.pdf

The semester path segment is always the server-generated slug 1st-semester or 2nd-semester.

The administration viewer and email attachment use the user-facing filename <ID>.pdf. D1, not a guessed object path, identifies the current object.

After a successful replacement:

1. D1 switches to the new original object key.
2. Any old signed object becomes inactive and is deleted.
3. The old original object is deleted.
4. rejection_reason, rejected_at, signed-object fields, signer fields, approved_at, email_status, and email_sent_at are cleared.

Deletion never happens before the new original is validated and stored.

## 8. Validation

Validation runs in the browser for immediate feedback and again in the Cloudflare Worker as the authority.

### 8.1 Manage Users

- ID is required, trimmed, 1 to 50 characters, limited to letters, numbers, hyphens, and underscores, and unique case-insensitively.
- Full Name is required, trimmed, and limited to 150 characters.
- Position must be one configured position value.
- Area must be one configured municipality.

### 8.2 Worker submission

- ID must match an active user.
- Browser-supplied name, position, and area are ignored; the Worker copies them from D1.
- Gmail is required, limited to 254 characters, and must end in @gmail.com.
- IPCR Rating must be exactly five decimal places from 1.00000 through 5.00000.
- PDF must be non-empty and no larger than 10 MiB.
- File extension, MIME type, and PDF header must all indicate PDF.
- PDFs containing an existing cryptographic signature field or ByteRange signature are rejected.
- Year and semester always come from system_settings.

### 8.3 Signature configuration

- P12 file is required on the Supervisor computer.
- Signature-image file is a transparent PNG with a 1 MiB maximum.
- Signer display name is required and limited to 150 characters.
- Signer title, reason, location, and contact fields are each limited to 250 characters.
- P12 password must successfully unlock a matching certificate and private key.
- Certificate must be within its validity period and permit digital signing.
- The P12 password is never persisted.

## 9. Period Behavior

Two separate controls avoid accidental routing changes:

- Active Submission Cycle in settings controls where future worker submissions go.
- Dashboard Cycle Filter controls which period the cards and table display.

When the active cycle changes to a semester with no submissions, its cards show zero and its table is empty. Selecting a previous semester immediately shows its existing cards and records. No files or records are moved.

The four cards are:

- Total Submissions.
- Pending.
- Approved.
- Rejected.

The Average IPCR Rating card is removed.

## 10. Manage Users Workflow

### 10.1 Add

Admin enters ID Number, Full Name, Position, and Area. The Worker validates and creates the record.

### 10.2 Search, filter, and paginate

Search matches ID and Full Name. Dropdowns filter Position, Area, and active state. Results are paginated by the API.

### 10.3 Edit

Full Name, Position, and Area may be changed. The immutable ID remains disabled.

Existing submission snapshots do not change. Future submissions and resubmissions use the current active user record.

### 10.4 Delete and restore

If a user has no submissions, deletion permanently removes the user row.

If a user has any submission, Delete User changes is_active to false:

- Existing D1 submissions remain.
- Original and signed R2 PDFs remain.
- Historical tables remain visible.
- Worker lookup and submission are blocked.
- The admin can restore the user.

Adding an inactive ID restores that existing record instead of creating a duplicate. Restoring a user does not change prior submissions or PDFs.

## 11. Worker Submission Workflow

1. Worker enters an ID.
2. Portal requests the public lookup endpoint.
3. No match or inactive match clears autofill, displays an error, and blocks submission.
4. A valid match fills Full Name, Position, and Area as read-only.
5. Worker enters Gmail and IPCR Rating.
6. Worker selects a PDF.
7. Client validates all inputs.
8. Worker submits multipart data.
9. Worker API repeats validation and reads the active cycle.
10. A unique D1 constraint prevents a second record for the same ID and cycle.
11. Worker uploads the original PDF to a versioned R2 key.
12. Worker creates the D1 row with Pending status.
13. Portal displays the worker ID, cycle, and successful submission confirmation.

Pending and Approved records block another worker upload for that cycle.

## 12. Admin Dashboard Workflow

The dashboard polls every five seconds and refreshes on window focus.

Search matches worker ID and Full Name. Filters include status, position, area, year, and semester. The API performs filtering and pagination.

Default order is:

1. Pending.
2. Approved.
3. Rejected.

Within each status, newest submissions appear first.

The ID column displays the worker's ID Number, not the internal submission ID.

For Pending and Rejected records, Staff Admins and the Supervisor may edit Gmail and IPCR Rating. Worker identity snapshots are read-only; identity corrections are made in Manage Users and apply to future submissions or resubmissions. Approved records are locked until the Supervisor requests resubmission.

Permanent submission deletion requires confirmation and deletes the D1 row plus its current original and signed R2 objects.

## 13. PDF Review

The current simulated A4 HTML sheet is removed. The Supervisor viewer uses PDF.js to render the actual R2 file.

Behavior:

- Default zoom is Fit to Width.
- Long-bond height scrolls vertically.
- A4, legal, long-bond, landscape, portrait, mixed-page sizes, and multi-page files retain their PDF MediaBox and CropBox dimensions.
- Zoom, page navigation, and full-screen controls are available.
- Full-screen hides the action sidebar temporarily.
- File-version URLs or ETags prevent stale PDFs after resubmission.

Staff Admins cannot call the PDF retrieval endpoint.

## 14. Rejection and Resubmission

### 14.1 Reject

Only the Supervisor can reject.

1. Supervisor opens and reviews the PDF.
2. Supervisor selects Reject.
3. Rejection reason is required.
4. Worker conditionally changes Pending to Rejected. Approved records use the separate Request Resubmission action.
5. Gmail SMTP sends the reason.
6. The card and table update.

If SMTP fails, status remains Rejected, email_status becomes Failed, and Retry Email is available.

### 14.2 Approved-record resubmission

Request Resubmission changes an Approved record to Rejected and records the required changes. The previous signed PDF remains available to the Supervisor until a replacement original succeeds.

### 14.3 Worker resubmission

1. Worker enters the active ID and receives current Manage Users autofill.
2. Worker enters Gmail and revised rating manually.
3. Only a Rejected record accepts the replacement.
4. New PDF is fully validated and uploaded under a new original object key.
5. D1 switches to the new original and status becomes Pending.
6. Rejection reason, signature metadata, approval metadata, and email state are cleared.
7. Old signed and original objects are deleted only after the new state succeeds.

## 15. PNPKI Signing

### 15.1 Compatibility gate

Before the full signing interface is built, Phase 1 must prove that the actual PNPKI P12 works with:

- @signpdf/signpdf.
- @signpdf/signer-p12.
- @signpdf/placeholder-pdf-lib.
- pdf-lib.
- node-forge.

The placeholder uses the ETSI.CAdES.detached subfilter. A signed long-bond sample must validate in Adobe Acrobat after the PNPKI trust chain is installed. The signature must remain valid after upload to and download from R2.

If the real PNPKI certificate does not pass this proof, signature UI implementation stops and the incompatibility is reported. The system must not mark a document Approved using an unverified signing path.

### 15.2 Local settings

Supervisor settings include:

- P12 file path.
- Transparent handwritten-signature PNG path.
- Signer display name.
- Signer title.
- Reason.
- Location/contact information.
- Default visible-signature width and height.

The first signing operation in a running session asks for the P12 password. A successful unlock keeps the password only in Node process memory. Closing the companion, manually locking it, or restarting the computer clears it.

### 15.3 Placement and preview

1. Supervisor clicks Add Digital Signature.
2. PDF.js overlays a movable and resizable box.
3. Supervisor chooses any page and position.
4. Placement is stored as page-relative normalized coordinates so zoom does not alter the final position.
5. The local companion loads the original PDF with pdf-lib.
6. It draws the signature PNG plus signer name, title, reason, and signing date.
7. It creates a visible signature widget over the appearance.
8. @signpdf applies the PNPKI cryptographic signature.
9. A temporary signed PDF is returned for preview.

The visible appearance and cryptographic signature are separate operations. The cryptographic signature covers the final drawn appearance.

If placement is wrong or signing fails, the temporary copy is discarded and the Supervisor retries from the preserved original.

### 15.4 Final approval

Save & Close IPCR performs the final action:

1. Disable the button to prevent double submission.
2. Upload the previewed signed PDF under a new signed object key.
3. Conditionally change Pending to Approved.
4. Save signer and certificate metadata.
5. Set email_status to Pending.
6. Send the approval email with <ID>.pdf attached.
7. Set email_status to Sent and email_sent_at.
8. Close the reviewer and refresh the cards/table.

If signing, R2 upload, or D1 approval fails, no approval email is sent and the record does not become Approved.

If SMTP fails after approval, the signed PDF and Approved status remain valid. email_status becomes Failed, the reviewer stays open, and Retry Email sends the same approval notification without signing again.

## 16. Email

### 16.1 Rejection

- Recipient: submission Gmail.
- Subject includes worker ID and cycle.
- Body includes worker name, cycle, rejection reason, and resubmission instruction.
- No PDF attachment.

### 16.2 Approval

- Trigger: Save & Close IPCR after signed PDF storage and D1 approval.
- Recipient: submission Gmail.
- Subject includes worker ID and cycle.
- Body includes worker name, rating, cycle, and approval confirmation.
- Attachment: signed <ID>.pdf.

Each notification has a deterministic operation ID. Repeated clicks and network retries cannot send duplicate email. Retry Email is allowed only while email_status is Failed.

## 17. API Boundary

### 17.1 Public routes

- Read active cycle.
- Look up an active worker by ID.
- Create or replace a validated worker submission.

Public responses expose only the fields required for worker autofill and confirmation. Public routes are rate-limited.

### 17.2 Admin routes

Device-key authentication is required for:

- User CRUD, search, filters, restore, and pagination.
- Submission search, filters, pagination, edit, and delete.
- Dashboard counts.
- Cycle settings.
- Reject, request-resubmission, and email retry.
- Device management.

Supervisor authorization is additionally required for:

- Original and signed PDF retrieval.
- Reject and request resubmission.
- Signed-PDF upload and final approval.
- Signing and certificate-related operations.
- Staff-device provisioning and revocation.

### 17.3 Local companion routes

Local routes bind to 127.0.0.1 only and cover:

- Lock and unlock P12 for the running session.
- Validate signature settings.
- Prepare a signed preview.
- Discard a signed preview.
- Proxy final signed-PDF submission.

## 18. Consistency and Error Handling

- Every mutating request uses an idempotency key.
- D1 unique constraints stop duplicate users and duplicate submissions per cycle.
- row_version or status predicates stop conflicting actions by multiple admins.
- Invalid device keys return Unauthorized.
- Valid keys with insufficient roles return Forbidden.
- Missing records return Not Found.
- Wrong status transitions return Conflict.
- Oversized PDFs return Payload Too Large.
- Invalid file types return Unsupported Media Type.
- Validation errors return field-specific messages.
- Browser buttons remain disabled while a mutation is in flight.
- Temporary R2 objects are deleted when the related D1 mutation fails.
- Current D1 object pointers switch only after new objects exist.
- Old objects are deleted after the pointer switch and are retried as background cleanup if deletion fails.
- Signed and replacement PDFs use version-specific retrieval URLs to prevent stale caches.
- Frontends preserve entered Gmail/rating after recoverable network errors.

## 19. Testing and Acceptance

### 19.1 Automated checks

- User validation, uniqueness, CRUD, deactivation, restoration, search, filters, and pagination.
- Active-cycle routing and independent dashboard filters.
- Valid, missing, inactive, and malformed ID lookup.
- Gmail and five-decimal rating validation.
- PDF header, MIME, extension, empty-file, existing-signature, and 10 MiB checks.
- One-submission-per-ID-per-cycle constraint.
- Pending, Rejected, Approved, request-resubmission, and replacement transitions.
- R2 switch-before-delete behavior.
- Status priority and newest-first sorting.
- Four card counts for each selected cycle.
- Supervisor and Staff Admin permission boundaries.
- Device revocation.
- Idempotent submission, rejection, approval, and email retry.
- SMTP success and failure.
- Signed-copy deletion after successful replacement.
- P12 wrong password, expired certificate, invalid certificate, and signing failure.
- Placement-coordinate conversion on long-bond, rotated, and multi-page PDFs.

### 19.2 Manual acceptance

- First-semester upload appears in first-semester cards/table.
- Switching to an empty second semester shows zero cards and an empty table.
- Switching the dashboard filter back restores first-semester records.
- Six-page and longer PDFs render with original page sizes at Fit to Width.
- Staff Admin cannot retrieve a PDF even by calling the API directly.
- Supervisor places a visible signature on a chosen page and retries placement.
- Actual PNPKI P12 signature validates in Adobe Acrobat.
- Signed PDF remains valid after R2 round-trip.
- Save & Close IPCR sends one approval email with the signed PDF attached.
- Rejection sends the reason.
- SMTP failure can be retried without duplicate status changes or messages.
- Rejected resubmission replaces the active original, deletes the stale signed copy, and returns to Pending.

## 20. Delivery Phases

### Phase 1: Foundation and compatibility

- Create the Cloudflare Worker project.
- Create D1 migrations.
- Create and bind the private R2 bucket.
- Implement shared validation and error contracts.
- Implement active-cycle settings.
- Implement device-key authentication and Supervisor/Staff authorization.
- Implement safe R2 upload and D1 pointer-switch primitives.
- Implement Gmail SMTP connectivity and retry metadata.
- Create the localhost admin companion skeleton.
- Complete the real PNPKI P12 compatibility proof.
- Leave automated checks for these behaviors.

### Phase 2: Manage Users and worker identity

- Replace localStorage users with D1.
- Complete Manage Users CRUD, deactivate/restore, search, filters, and pagination.
- Complete worker ID lookup and authoritative autofill.

### Phase 3: Submission and dashboard

- Replace Google Sheets/Drive submission code.
- Complete validated multipart R2 upload.
- Complete cycle-specific submissions, cards, table, filters, sorting, pagination, editing, deletion, and polling.

### Phase 4: Review, rejection, and email

- Replace the simulated A4 document with PDF.js.
- Complete original-size PDF viewing.
- Complete Supervisor rejection, request-resubmission, replacement, and Gmail notifications.

### Phase 5: PNPKI signing and final approval

- Complete local signature settings.
- Complete arbitrary placement, signed preview, retry, final storage, approval, and signed-PDF email attachment.

## 21. Phase 1 Acceptance Gate

Phase 1 is complete only when all of the following are demonstrated:

1. D1 migrations create all required tables and constraints.
2. A private R2 object can be safely uploaded, referenced from D1, retrieved, replaced, and cleaned up.
3. Public and admin validation errors use the documented contract.
4. A Supervisor key succeeds, a Staff key is forbidden from Supervisor routes, and a revoked key fails.
5. Active year/semester is read authoritatively by the Worker.
6. Gmail SMTP sends a test message and records failure/retry state.
7. The local companion binds only to 127.0.0.1 and keeps the P12 password in memory only.
8. The actual PNPKI P12 signs a long-bond PDF through the selected @signpdf packages.
9. Adobe Acrobat validates the signature after R2 upload/download.
10. Automated Phase 1 checks pass.

No worker-portal or dashboard feature may bypass the Worker API, D1, R2, device roles, or the approved status transitions.
