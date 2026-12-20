# WBBVET University — API Documentation

Base URL (development): `http://localhost:5000/api`
Base URL (production, same origin): `https://<your-domain>/api`

All endpoints are mounted under `/api`. Authentication uses HTTP-only cookies (or `Authorization: Bearer <accessToken>`
for API clients). All request and response bodies are JSON unless stated otherwise (file uploads use `multipart/form-data`;
exports/PDFs return binary streams).

- [1. Conventions](#1-conventions)
- [2. Authentication & sessions](#2-authentication--sessions)
- [3. Student portal](#3-student-portal)
- [4. Students](#4-students)
- [5. Courses](#5-courses)
- [6. Study centres](#6-study-centres)
- [7. Examinations](#7-examinations)
- [8. Results](#8-results)
- [9. Notices](#9-notices)
- [10. Documents](#10-documents)
- [11. Website content](#11-website-content)
- [12. Dashboard](#12-dashboard)
- [13. Reports](#13-reports)
- [14. Users & roles](#14-users--roles)
- [15. Settings (grading scale)](#15-settings-grading-scale)
- [16. Activity logs](#16-activity-logs)
- [17. Public API](#17-public-api)
- [18. Permissions reference](#18-permissions-reference)
- [19. Enumerations](#19-enumerations)

---

## 1. Conventions

### Response envelope

Success:

```json
{ "success": true, "message": "Optional message", "data": { }, "meta": { } }
```

- `data` is omitted for responses with no payload (e.g. some deletes).
- `meta` is present on paginated lists: `{ "total": 42, "page": 1, "limit": 15, "totalPages": 3, "hasNextPage": true, "hasPrevPage": false }`.

Error:

```json
{ "success": false, "message": "Human readable message", "errors": [ { "field": "email", "message": "Enter a valid email" } ] }
```

`errors` is included for validation failures, import failures and some conflicts.

### Status codes

| Code | Meaning |
| --- | --- |
| `200` | OK |
| `201` | Created |
| `302` | Redirect (public document download → file URL) |
| `400` | Bad request (business rule failure, invalid file type, missing upload) |
| `401` | Not authenticated / session revoked / token expired |
| `403` | Authenticated but not permitted (role, centre scope, deactivated student) |
| `404` | Resource not found (also used for out-of-scope centre resources) |
| `409` | Conflict (duplicate unique value, editing a published result, import hitting a published sheet) |
| `415` | Unsupported media type (rare; upload validation normally returns `400`) |
| `422` | Validation failed (`errors: [{field, message}]`) or import validation failed (`errors: [{row, enrollmentNo, message}]`) |
| `429` | Rate limit exceeded |
| `500` | Unexpected server error |

### Authentication cookies

| Cookie | Audience | Lifetime | Notes |
| --- | --- | --- | --- |
| `wbbvet_at` | Admin/staff | `ACCESS_TOKEN_TTL` (default 30 min) | JWT access token, HTTP-only |
| `wbbvet_rt` | Admin/staff | `REFRESH_TOKEN_TTL` (default 7 days) | Rotating refresh token, HTTP-only, stored hashed in `sessions` |
| `wbbvet_student_at` | Student portal | 7 days | Separate JWT for students; cannot access admin endpoints |

Every authenticated admin request also checks that its backing session has not been revoked. Use
`POST /api/auth/refresh` to obtain a new access token when it expires (the Axios client does this automatically).

### Pagination, sorting, search

List endpoints accept `page` (default 1), `limit` (defaults vary: 10–50, max 200), `sort` (field name) and
`order` (`asc` | `desc`). Search parameters are case-insensitive and regex-escaped. Supported sort fields are
listed per endpoint where relevant.

### Rate limits (disabled when `NODE_ENV=test`)

| Limiter | Scope | Limit |
| --- | --- | --- |
| API | all `/api` requests | 1000 / 15 min / IP |
| Auth | login, forgot/reset password, student login | 15 failed attempts / 15 min / IP |
| Public results | result check, verify, PDF | 40 / 15 min / IP |
| Uploads | all multipart upload endpoints | 100 / hour / IP |

### Date & time formats

Dates in request bodies should be ISO-8601 (`YYYY-MM-DD` or full ISO timestamp). Responses return ISO strings.

---

## 2. Authentication & sessions

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public (auth limiter) | Sign in with email + password; sets `wbbvet_at` + `wbbvet_rt` |
| `POST` | `/api/auth/refresh` | Refresh cookie | Rotate refresh token and issue new access token |
| `POST` | `/api/auth/logout` | Public | Revoke current session (from refresh cookie) and clear cookies |
| `POST` | `/api/auth/forgot-password` | Public (auth limiter) | Generate reset token; logs reset URL; returns it only outside production |
| `POST` | `/api/auth/reset-password` | Public (auth limiter) | Set a new password using a reset token; revokes all sessions |
| `GET` | `/api/auth/me` | Authenticated | Current user profile |
| `POST` | `/api/auth/change-password` | Authenticated | Change password; revokes other sessions and re-issues cookies |
| `PATCH` | `/api/auth/profile` | Authenticated | Update own name, phone, designation, avatar |
| `GET` | `/api/auth/sessions` | Authenticated | List active sessions (current session flagged) |
| `DELETE` | `/api/auth/sessions/:id` | Authenticated | Revoke one of own sessions |
| `POST` | `/api/auth/logout-all` | Authenticated | Revoke all sessions (including current) and clear cookies |

### POST `/api/auth/login`

```json
{ "email": "admin@wbbvet.ac.in", "password": "Admin@12345" }
```

Response `200`:

```json
{
  "success": true,
  "message": "Signed in successfully",
  "data": {
    "user": {
      "id": "…", "name": "University Administrator", "email": "admin@wbbvet.ac.in",
      "role": "super_admin", "roleLabel": "Super Admin", "designation": "…", "phone": "",
      "avatar": "", "isActive": true, "permissions": ["dashboard:view", "…"],
      "lastLoginAt": "…", "createdAt": "…"
    }
  }
}
```

Errors: `401` invalid credentials or inactive account, `422` validation.

### POST `/api/auth/refresh`

No body. Uses the `wbbvet_rt` cookie. Rotates the refresh token (old token becomes invalid) and returns
`{ user }` plus fresh cookies. `401` if the refresh token is missing, expired, revoked or reused.

### POST `/api/auth/forgot-password`

```json
{ "email": "staff@wbbvet.ac.in" }
```

Always returns `200` with a generic message (no account enumeration). Outside production, `data` contains
`{ resetToken, resetUrl }` where `resetUrl = ${CLIENT_URL}/reset-password/<token>`. The same URL is written to
the server log. Tokens expire after 1 hour.

### POST `/api/auth/reset-password`

```json
{ "token": "<raw reset token>", "password": "NewPassword@123" }
```

`200` on success; `400` if the token is invalid/expired; `422` for weak passwords. All existing sessions are revoked.

### POST `/api/auth/change-password`

```json
{ "currentPassword": "OldPassword@123", "newPassword": "NewPassword@123" }
```

`400` if the current password is wrong or the new password equals the current one; `422` for password rule
violations. A new session is issued and all other sessions are revoked.

### PATCH `/api/auth/profile`

`multipart/form-data` (optional fields): `name`, `phone`, `designation`, `image` (avatar file: jpg/jpeg/png/webp).
Returns `{ message, data: { user } }`.

### GET `/api/auth/sessions`

Returns `{ data: { sessions: [{ id, userAgent, ip, current, lastUsedAt, createdAt, expiresAt }] } }`.

---

## 3. Student portal

Student portal endpoints use the separate `wbbvet_student_at` cookie. A student can only ever read their own
published results.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/student/login` | Sign in with `enrollmentNo` + `password` (auth limiter) |
| `POST` | `/api/student/logout` | Clear student cookie |
| `GET` | `/api/student/me` | Current student profile |
| `PATCH` | `/api/student/profile` | Update `email`, `mobile`, `address`, `image` (photo) |
| `POST` | `/api/student/change-password` | Change portal password |
| `GET` | `/api/student/results` | Own published result summaries |
| `GET` | `/api/student/results/:id` | Own published result with subjects (404 otherwise) |
| `GET` | `/api/student/results/:id/pdf` | Download own marksheet PDF (published only) |
| `GET` | `/api/student/notices` | Published, non-expired notices (latest 50) |
| `GET` | `/api/student/documents` | Active documents for download |

### POST `/api/student/login`

```json
{ "enrollmentNo": "WBB2026001", "password": "14052004" }
```

- If the student has never set a password, the password is the date of birth in `DDMMYYYY` format.
- Response `data`: `{ student: { id, fullName, enrollmentNo, fatherName, motherName, dob, gender, email, mobile, address, photo, course, centre, session, admissionDate, status, mustChangePassword, lastLoginAt }, usingDefaultPassword: true|false }`.
- Errors: `401` invalid enrollment/password, `403` student is `inactive` or `cancelled`.

### PATCH `/api/student/profile`

`multipart/form-data`. Allowed fields: `email`, `mobile`, `address` (JSON string or object with `line1`, `line2`, `city`, `district`, `state`, `pincode` — pincode must be 5–6 digits), `image` (photo).
Any other fields (e.g. `fullName`, `enrollmentNo`, `course`, `centre`) are ignored. Returns `{ message, data: { student } }`.

### POST `/api/student/change-password`

```json
{ "currentPassword": "14052004", "newPassword": "NewPass@123" }
```

The new password must be at least 8 characters and contain letters and digits (`400` otherwise). After changing,
`mustChangePassword` is cleared.

### GET `/api/student/results`

Returns `{ data: { results: [ { _id, examSessionName, academicYear, term, termLabel, totalMax, totalObtained, percentage, grade, status, verificationId, issueDate, courseName, subjects } ] } }` — only `isPublished: true` sheets of the logged-in student.

### GET `/api/student/results/:id`

Returns `{ data: { result } }` with full marksheet fields (including `studentName`, `enrollmentNo`, `fatherName`, `courseName`, `centreName`, `subjects[]`, `publishedAt`). `404` if not found, not published, or belongs to another student.

---

## 4. Students

All routes require an authenticated staff user. Centre Managers are automatically scoped to the students of the
centre(s) they manage (`req.centreIds`), and attempts to access other centres return `403`/`404`.

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/students` | `students:read` | Paginated list with filters |
| `GET` | `/api/students/filter-options` | `students:read` | `{ sessions, courses, centres }` for filter dropdowns |
| `GET` | `/api/students/stats` | `students:read` | Totals and breakdowns (by course, centre, status, gender, session) |
| `GET` | `/api/students/import-template` | `students:import` | Download Excel import template (`.xlsx`) |
| `GET` | `/api/students/export` | `students:export` | Export filtered students to Excel (`.xlsx`) |
| `POST` | `/api/students/import` | `students:import` | Bulk import from CSV/XLSX (`multipart`, field `file`) |
| `POST` | `/api/students` | `students:write` | Create a student |
| `GET` | `/api/students/:id` | `students:read` | Student detail + result history summaries |
| `PUT` | `/api/students/:id` | `students:write` | Update a student |
| `DELETE` | `/api/students/:id` | `students:write` | Delete, or deactivate when `?mode=deactivate` or the student has results |
| `POST` | `/api/students/:id/files` | `students:write` | Upload `photo` (1) and/or `documents` (up to 10) |
| `DELETE` | `/api/students/:id/documents/:docId` | `students:write` | Remove one uploaded document |
| `POST` | `/api/students/:id/reset-password` | `students:write` | Reset portal password (`{ password }` or empty → reset to DOB default) |

### GET `/api/students`

Query: `search` (name, enrollment no, email, mobile, father's name), `course`, `centre`, `session`, `status`, `gender`,
`page`, `limit` (default 15, max 200), `sort` (`fullName`, `enrollmentNo`, `createdAt`, `admissionDate`), `order`.

Response `data.students[]` includes populated `course` and `centre` summaries.

### POST `/api/students`

```json
{
  "enrollmentNo": "WBB2026101",
  "fullName": "Riya Das",
  "fatherName": "Sanjay Das",
  "motherName": "Mitali Das",
  "dob": "2004-05-14",
  "gender": "Female",
  "email": "riya.das@example.com",
  "mobile": "9876543210",
  "course": "<course ObjectId>",
  "centre": "<centre ObjectId>",
  "session": "July 2026",
  "admissionDate": "2026-07-01",
  "status": "active",
  "address": { "line1": "Village / Ward 5", "city": "Berhampore", "district": "Murshidabad", "state": "West Bengal", "pincode": "742101" }
}
```

- Required: `enrollmentNo` (unique, stored uppercase), `fullName`, `fatherName`, `motherName`, `dob` (ISO date), `gender`, `email`, `mobile`, `course`, `centre`, `session`.
- `status` ∈ `active` | `inactive` | `graduated` | `cancelled` (default `active`).
- `409` if the enrollment number already exists; `400` if the course/centre does not exist; `422` validation.
- Centre Manager: `centre` must be one of their centres (`403` otherwise).

### PUT `/api/students/:id`

Accepts any subset of the create fields (full validation rules apply to provided fields). Changing `enrollmentNo`
checks uniqueness. Returns `{ message, data: { student } }`.

### DELETE `/api/students/:id`

- Without `mode=deactivate` and with **no** result records → permanently deleted (`{ deleted: true }`).
- With `mode=deactivate` **or** when the student has results → status is set to `cancelled` (`{ deactivated: true }`).
  Cancelled students cannot sign in to the portal and cannot have new results entered.

### POST `/api/students/:id/files`

`multipart/form-data`: `photo` (single image, jpg/jpeg/png/webp) and/or `documents` (up to 10 files; PDF, Word, Excel, CSV, TXT or images). Optional `label` field is applied to uploaded documents. Returns the updated student.

### POST `/api/students/import`

`multipart/form-data` with `file` (`.csv`, `.xlsx`, `.xls`). Columns (flexible header aliases are supported; the
import template uses these exact headers):

`Enrollment No, Full Name, Father's Name, Mother's Name, Date of Birth (YYYY-MM-DD), Gender, Email, Mobile, Address, City, District, State, Pincode, Course Code, Centre Code, Admission Session, Admission Date (YYYY-MM-DD), Status`

- All rows are validated first. If **any** row fails, nothing is created and the response is `422`:
  ```json
  { "success": false, "message": "Import failed with 2 error(s). No students were created.", "errors": [ { "row": 3, "enrollmentNo": "WBBIMP002", "message": "…" } ] }
  ```
- `row` is the spreadsheet row number (header = 1). Duplicate enrollment numbers inside the file or already in the
  database are reported as errors.
- On success: `{ message, data: { count, students: [...] } }`.

### GET `/api/students/export`

Same filters as the list (no pagination). Returns an `.xlsx` attachment with all matching students.

---

## 5. Courses

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/courses` | `courses:read` | Paginated list with `studentCount` and `activeStudents` |
| `POST` | `/api/courses` | `courses:write` | Create a course |
| `GET` | `/api/courses/:id` | `courses:read` | Course detail with `subjects[]` and `studentCount` |
| `PUT` | `/api/courses/:id` | `courses:write` | Update a course (full payload) |
| `DELETE` | `/api/courses/:id` | `courses:write` | Delete, or deactivate when students exist or `?mode=deactivate` |

Query for list: `search`, `level`, `status` (`active` | `inactive`), `featured=true`, `page`, `limit` (default 50), `sort` (`name`, `code`, `createdAt`, `fees`), `order`.

Create/update payload:

```json
{
  "name": "Diploma in Information Technology", "code": "DIT100", "level": "Diploma",
  "durationMonths": 24, "structure": "semester", "totalTerms": 4,
  "eligibility": "Passed Class 10 or equivalent.", "description": "…",
  "syllabus": "Optional syllabus text", "fees": 24000, "seats": 60,
  "isActive": true, "isFeatured": true, "order": 0
}
```

`level` ∈ `Certificate` | `Diploma` | `Advanced Diploma` | `Undergraduate` | `Postgraduate`; `structure` ∈ `semester` | `year`.
`409` on duplicate name or code. A syllabus PDF can be attached as `syllabusFile` (multipart).

---

## 6. Study centres

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/centres` | `centres:read` | Paginated list with manager and student counts (Centre Manager: own centres only) |
| `GET` | `/api/centres/managers` | `centres:read` | Users who can be assigned as Centre Managers |
| `GET` | `/api/centres/stats` | `centres:read` | `{ totalStudents, byCentre[], byCourse[] }` |
| `POST` | `/api/centres` | `centres:write` | Create a centre |
| `GET` | `/api/centres/:id` | `centres:read` | Detail: `{ centre, students[], courses[], results[] }` |
| `PUT` | `/api/centres/:id` | `centres:write` | Update (full payload) |
| `DELETE` | `/api/centres/:id` | `centres:write` | Delete, or deactivate when students exist or `?mode=deactivate` |

Create/update payload:

```json
{
  "name": "Berhampore Study Centre", "code": "CTR001",
  "address": { "line1": "12 Station Road", "line2": "", "city": "Berhampore", "district": "Murshidabad", "state": "West Bengal", "pincode": "742101" },
  "contactPerson": "Centre Head", "phone": "03482 123456", "email": "ctr001@wbbvet.ac.in",
  "manager": "<user ObjectId or null>", "capacity": 120, "isActive": true
}
```

`results[]` in the detail response is an aggregation: `{ _id: { published: Boolean, status: String }, count: Number }`.

---

## 7. Examinations

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/exams/sessions` | `exams:read` | Paginated examination sessions with `resultCount`, `publishedCount` |
| `POST` | `/api/exams/sessions` | `exams:write` | Create session |
| `PUT` | `/api/exams/sessions/:id` | `exams:write` | Update session |
| `DELETE` | `/api/exams/sessions/:id` | `exams:write` | Delete, or deactivate when results exist or `?mode=deactivate` |
| `GET` | `/api/exams/subjects` | `exams:read` | Paginated subjects |
| `POST` | `/api/exams/subjects` | `exams:write` | Create subject |
| `PUT` | `/api/exams/subjects/:id` | `exams:write` | Update subject |
| `DELETE` | `/api/exams/subjects/:id` | `exams:write` | Delete, or deactivate when referenced by results or `?mode=deactivate` |
| `GET` | `/api/exams/schedules` | `exams:read` | Paginated exam schedules (populated session, course, subject, centre) |
| `POST` | `/api/exams/schedules` | `exams:write` | Create schedule entry |
| `PUT` | `/api/exams/schedules/:id` | `exams:write` | Update schedule entry |
| `DELETE` | `/api/exams/schedules/:id` | `exams:write` | Delete schedule entry |

### Examination session payload

```json
{
  "name": "Semester Examination — December 2026", "code": "DEC2026", "academicYear": "2026-27",
  "startDate": "2026-12-01", "endDate": "2026-12-20", "resultPublishDate": "2026-12-28", "isActive": true
}
```

`code` is unique (uppercase). `endDate` must be on/after `startDate`.

### Subject payload

```json
{
  "name": "Computer Fundamentals", "code": "DIT101", "course": "<course ObjectId>", "term": 1,
  "maxMarks": 100, "minMarks": 33, "internalMax": 20, "externalMax": 80, "credits": 4, "isActive": true
}
```

Unique per `(course, code)`; `minMarks <= maxMarks`; `term` 1–12. Subjects belong to a course and term; result entry
only accepts subjects of the student's course and the selected term.

### Schedule payload

```json
{
  "examSession": "<session ObjectId>", "course": "<course ObjectId>", "term": 1,
  "subject": "<subject ObjectId>", "examDate": "2026-12-02", "startTime": "10:00 AM",
  "durationMinutes": 120, "centre": "<centre ObjectId or null>", "notes": "…"
}
```

Unique per `(examSession, course, term, subject)` → `409` on duplicates.

Query parameters: sessions (`search`, `status`, `page`, `limit`, `sort`, `order`); subjects (`search`, `course`, `term`, `status`, `page`, `limit`); schedules (`examSession`, `course`, `centre`, `term`, `page`, `limit`).

---

## 8. Results

All `/api/results/*` routes require an authenticated staff user. Centre Managers are scoped to results of their centres.

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/results` | `results:read` | Paginated list (without `subjects`/`revisions`) |
| `GET` | `/api/results/summary` | `results:read` | Aggregated totals: total, published, unpublished, pass/fail/backlog/absent/withheld counts, passPercentage, avgPercentage |
| `GET` | `/api/results/export` | `results:read` | Export filtered results to Excel |
| `GET` | `/api/results/import-template` | `results:import` | Download Excel import template |
| `POST` | `/api/results/import` | `results:import` | Bulk import (multipart `file`, optional `note`) |
| `GET` | `/api/results/entry-context` | `results:write` | Subjects, defaults and existing sheet for manual entry |
| `POST` | `/api/results/entry` | `results:write` | Create or update a draft result sheet |
| `POST` | `/api/results/publish` | `results:publish` | Publish selected sheets |
| `POST` | `/api/results/unpublish` | `results:publish` | Unpublish selected sheets |
| `GET` | `/api/results/:id/pdf` | `results:read` | Download marksheet PDF (published only) |
| `GET` | `/api/results/:id` | `results:read` | Full result sheet with `subjects[]`, `revisions[]`, populated `publishedBy`/`enteredBy` |
| `PUT` | `/api/results/:id` | `results:write` | Update a draft sheet |
| `DELETE` | `/api/results/:id` | `results:delete` | Delete an unpublished sheet |

### List query parameters

`search` (enrollment no, student name, father's name), `examSession`, `course`, `centre`, `term`, `status`
(`PASS` | `FAIL` | `BACKLOG` | `ABSENT` | `WITHHELD`), `academicYear`, `isPublished` (`true` | `false`), `page`,
`limit` (default 15), `sort` (`createdAt`, `percentage`, `enrollmentNo`, `studentName`, `updatedAt`), `order`.
The same filters apply to `/summary` and `/export`.

### GET `/api/results/entry-context`

Query: `studentId`, `examSessionId`, `term`.

Response `data`:

```json
{
  "student": { "_id": "…", "fullName": "…", "enrollmentNo": "…", "course": { "…": "…" }, "centre": { "…": "…" } },
  "session": { "_id": "…", "name": "…", "code": "DEC2026" },
  "term": 1, "termLabel": "Semester 1",
  "subjects": [ { "_id": "…", "code": "DIT101", "name": "Computer Fundamentals", "maxMarks": 100, "minMarks": 33, "internalMax": 20, "externalMax": 80, "credits": 4 } ],
  "existing": null
}
```

`termLabel` is `Semester N` for semester-structure courses and `Year N` for year-structure courses.
Errors: `400` invalid/out-of-range term, `403` student outside the centre manager's scope, `404` not found.

### POST `/api/results/entry`

```json
{
  "studentId": "<ObjectId>", "examSessionId": "<ObjectId>", "term": 1,
  "subjects": [
    { "subjectId": "<ObjectId>", "internalMarks": 18, "externalMarks": 60 },
    { "subjectId": "<ObjectId>", "internalMarks": 15, "externalMarks": 50, "absent": false, "withheld": false, "note": "" }
  ],
  "note": "Optional note stored in the revision history"
}
```

- Marks may be supplied as `internalMarks` + `externalMarks` (when the subject defines internal/external maxima)
  or as `obtainedMarks`.
- Every subject must belong to the student's course and the selected term; duplicate `subjectId`s are rejected (`400`).
- The server computes per-subject totals, pass/fail/absent/withheld status, and overall `totalMax`, `totalObtained`,
  `percentage`, `grade`, `gradePoint` and `status`, using the current grading scale.
- `status`: `PASS` (all subjects passed), `BACKLOG` (failed in 1–2 subjects), `FAIL` (failed in more than two),
  `ABSENT` (all subjects absent), `WITHHELD`.
- `422` on invalid marks (e.g. internal marks above internal maximum); `400` for wrong term/subject; `409` if the sheet is published.
- Creates (`201`, revision `created`) or updates (`200`, revision `updated`) the sheet. Returns `{ message, data: { result } }`.

### PUT `/api/results/:id`

```json
{ "subjects": [ { "subjectId": "…", "internalMarks": 18, "externalMarks": 60 } ], "note": "Corrected marks" }
```

Replaces rows for the submitted subjects (other previously entered subjects are retained), recalculates totals and
appends a revision with `before`/`after` snapshots. `409` if the result is published.

### POST `/api/results/publish` and `/api/results/unpublish`

Target selection (one of):

```json
{ "ids": ["<resultId>", "…"], "note": "Approved by Examination Controller" }
```

```json
{ "examSession": "<ObjectId>", "course": "<ObjectId optional>", "term": 1, "centre": "<ObjectId optional>", "note": "…" }
```

- Publish sets `isPublished: true`, `publishedAt`, `publishedBy`, `issueDate` and appends a revision. Sheets without
  subjects cannot be published (`400`). Only unpublished sheets are affected; if none match → `400`.
- Unpublish sets `isPublished: false` and appends a revision; only published sheets are affected.
- Response `data`: `{ published, sheets: [ids] }` or `{ unpublished, sheets: [ids] }`.

### POST `/api/results/import`

`multipart/form-data`: `file` (`.csv`, `.xlsx`, `.xls`) and optional `note`.

Template columns: `Enrollment No, Exam Session Code, Term, Subject Code, Subject Name, Max Marks, Min Marks, Internal Max, External Max, Internal Marks, External Marks, Obtained Marks, Absent (Y/N), Withheld (Y/N), Remarks`.
Only `Enrollment No`, `Exam Session Code`, `Term`, `Subject Code` and marks are required (subject name/max/min columns
are optional and ignored if provided — the subject master defines maxima/minima).

Validation (all rows first, nothing is written on failure) → `422`:

```json
{
  "success": false,
  "message": "Import validation failed with 2 error(s)",
  "errors": [
    { "row": 4, "enrollmentNo": "WBB2026008", "message": "Internal marks cannot exceed internal maximum (20)" },
    { "row": 6, "enrollmentNo": "WBB2026008", "message": "Duplicate row for CBW101 in the same session and term" }
  ]
}
```

Checks include: unknown student/session/subject, subject not belonging to the student's course or term, term out of
range, marks out of bounds, duplicate rows in the file.

Apply phase: validated rows are grouped per student + session + term and saved as **unpublished drafts** (existing
drafts are updated with a `bulk_import_update` revision). If any target sheet is already **published**, the import
aborts with `409` and every change made earlier in the same import is **rolled back** to the pre-import state.

Success `200`:

```json
{ "success": true, "message": "Import successful: 2 result sheet(s) and 4 subject entries saved as unpublished drafts", "data": { "sheets": 2, "subjects": 4, "applied": [ { "enrollmentNo": "…", "sessionCode": "DEC2026", "term": 1, "subjects": 2 } ] } }
```

### GET `/api/results/:id/pdf`

Returns `application/pdf` for a **published** result (`400` if unpublished, `404` if out of scope). The PDF includes
university branding, student/course/centre details, subject-wise marks table, totals, percentage, grade, result
status, issue date, a signature block and a QR code encoding `${CLIENT_URL}/verify-result/<verificationId>`.

---

## 9. Notices

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/notices` | `notices:read` | Paginated list (all notices, incl. drafts) |
| `POST` | `/api/notices` | `notices:write` | Create notice (JSON or multipart with `file` attachment) |
| `GET` | `/api/notices/:id` | `notices:read` | Get a notice |
| `PUT` | `/api/notices/:id` | `notices:write` | Update notice (JSON or multipart) |
| `DELETE` | `/api/notices/:id` | `notices:write` | Delete notice and its attachment |

Query: `search` (title, summary, content), `category`, `status` (`published` | `draft`), `page`, `limit` (default 15),
`sort` (`publishDate`, `createdAt`, `title`, `expiryDate`), `order`.

Create/update fields (multipart or JSON):

| Field | Type | Notes |
| --- | --- | --- |
| `title` | string, required | Max 240 chars; slug is generated automatically and kept unique |
| `content` | string, required | Full notice body |
| `category` | string | `Admission` (default when omitted is `General`) · `Examination` · `Results` · `Recruitment` · `General` · `Academic` |
| `summary` | string | Max 500 chars |
| `publishDate` | ISO date | Defaults to now; public listing only shows notices with `publishDate <= now` |
| `expiryDate` | ISO date | Optional; once passed the notice is hidden from the public |
| `isPublished` | boolean | Defaults to `true` on create |
| `isPinned` | boolean | Pinned notices are listed first |
| `file` | file | Optional attachment (PDF/Word/Excel/CSV/TXT/image) stored in `attachment { url, publicId, originalName, size }` |
| `removeAttachment` | boolean | On update, set `true` to delete the existing attachment |

---

## 10. Documents

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/documents` | `documents:read` | Paginated list |
| `POST` | `/api/documents` | `documents:write` | Upload a document (multipart, required `file`) |
| `PUT` | `/api/documents/:id` | `documents:write` | Update metadata and optionally replace `file` |
| `DELETE` | `/api/documents/:id` | `documents:write` | Delete document and stored file |

Query: `search` (title, description), `category`, `status` (`active` | `inactive`), `page`, `limit` (default 15),
`sort` (`createdAt`, `title`, `downloads`), `order`.

Multipart fields: `file` (required on create), `title` (required), `category` (default `Other Documents`),
`description` (max 600 chars), `isActive` (boolean, default `true`).

Categories: `Admission Forms`, `Examination Forms`, `Syllabus`, `Academic Regulations`, `University Notifications`,
`Circulars`, `Other Documents`.

`document.file` = `{ url, publicId, originalName, mimeType, size }`; `downloads` counts public downloads.

---

## 11. Website content

All routes require `content:read` (GET) or `content:write` (POST/PUT/DELETE).

### Pages

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/content/pages` | List all pages |
| `PUT` | `/api/content/pages/:key` | Create/update a page by key |

Page keys: `about`, `history`, `vision-mission`, `admission`, `examination`, `contact`, `academic-calendar-intro`.

```json
{
  "title": "About WBBVET University", "subtitle": "…", "body": "…", "heroImage": "https://…",
  "sections": [ { "heading": "Our Mandate", "body": "…", "items": ["…", "…"] } ]
}
```

`title` is required. Returns `{ message, data: { page } }`.

### People & leadership

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/content/people` | List (optional `?type=`) |
| `POST` | `/api/content/people` | Create (multipart or JSON; image field `image` or `photo` URL string) |
| `PUT` | `/api/content/people/:id` | Update (multipart or JSON) |
| `DELETE` | `/api/content/people/:id` | Delete |

Fields: `type` ∈ `administration` | `academic_council` | `chancellor` | `vice_chancellor` (required), `name` (required),
`designation` (required), `qualification`, `bio`, `message`, `email`, `phone`, `photo` (URL or uploaded `image`),
`order`, `isActive`.

### FAQs

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/content/faqs` | List |
| `POST` | `/api/content/faqs` | Create — `{ question, answer, category?, order?, isActive? }` |
| `PUT` | `/api/content/faqs/:id` | Update (full payload) |
| `DELETE` | `/api/content/faqs/:id` | Delete |

### Gallery

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/content/gallery` | List (`data.items`) |
| `POST` | `/api/content/gallery` | Create (multipart, required `image` jpg/jpeg/png/webp; `title` required, `category`, `caption`, `order`, `isActive`) |
| `PUT` | `/api/content/gallery/:id` | Update (multipart optional `image`) |
| `DELETE` | `/api/content/gallery/:id` | Delete |

`category` ∈ `Campus` | `Events` | `Academics` | `Examination` | `Students` | `Other`.

### Academic calendar events

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/content/calendar` | List (`data.events`) |
| `POST` | `/api/content/calendar` | Create — `{ title, startDate, endDate?, category?, description?, isActive? }` |
| `PUT` | `/api/content/calendar/:id` | Update (full payload) |
| `DELETE` | `/api/content/calendar/:id` | Delete |

### Important links

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/content/links` | List (`data.links`) |
| `POST` | `/api/content/links` | Create — `{ label, url, description?, order?, isActive? }` (`url` must be a full URL with protocol) |
| `PUT` | `/api/content/links/:id` | Update (full payload) |
| `DELETE` | `/api/content/links/:id` | Delete |

---

## 12. Dashboard

### GET `/api/dashboard`

Permission: `dashboard:view`. Centre Managers see statistics scoped to their centre(s).

```json
{
  "data": {
    "stats": {
      "totalStudents": 8, "activeStudents": 8, "totalCourses": 4, "activeCourses": 4,
      "totalCentres": 3, "activeCentres": 3, "totalExaminations": 1,
      "publishedResults": 2, "pendingResults": 2, "notices": 6
    },
    "latestAdmissions": [ { "_id": "…", "fullName": "…", "enrollmentNo": "…", "course": { "name": "…", "code": "…" }, "centre": { "name": "…", "code": "…" }, "createdAt": "…" } ],
    "recentActivities": [ { "_id": "…", "action": "…", "module": "…", "description": "…", "user": { "name": "…" }, "createdAt": "…" } ],
    "latestResults": [ { "_id": "…", "studentName": "…", "enrollmentNo": "…", "courseName": "…", "termLabel": "…", "percentage": 71.5, "grade": "B+", "status": "PASS", "publishedAt": "…" } ],
    "charts": {
      "admissionsTrend": [ { "label": "Jul 26", "admissions": 8 } ],
      "studentsByCourse": [ { "name": "…", "code": "…", "count": 4 } ],
      "resultsByStatus": [ { "status": "PASS", "count": 4 } ]
    }
  }
}
```

`admissionsTrend` always contains the last 6 months.

---

## 13. Reports

All require `reports:read`. Centre Managers only receive data for their own centre(s).

| Method | Path | Response |
| --- | --- | --- |
| `GET` | `/api/reports/centres` | `{ data: { rows: [ { centreId, name, code, city, totalStudents, active, inactive, graduated } ] } }` |
| `GET` | `/api/reports/centres/export` | `.xlsx` workbook of the centre-wise report |
| `GET` | `/api/reports/results` | Result analysis (see below) |
| `GET` | `/api/reports/results/export` | `.xlsx` examination report |
| `GET` | `/api/reports/results/pdf` | PDF examination report |
| `GET` | `/api/reports/admissions` | `{ data: { total, bySession: [{ session, count }], byCourse: [{ name, code, count }], byCentre: [{ name, code, count }] } }` |

Query for the result report/export/PDF: `examSession`, `course`, `term`, `centre`.

`GET /api/reports/results` response:

```json
{
  "data": {
    "summary": { "total": 4, "published": 2, "pass": 4, "fail": 0, "backlog": 0, "absent": 0, "withheld": 0, "avgPercentage": 55.2, "passPercentage": 100 },
    "gradeDistribution": [ { "grade": "A+", "count": 1 } ],
    "subjectStats": [ { "code": "DIT101", "name": "Computer Fundamentals", "appeared": 4, "passed": 4, "avgMarks": 67.5, "passPercentage": 100 } ],
    "toppers": [ { "_id": "…", "enrollmentNo": "…", "studentName": "…", "courseName": "…", "termLabel": "Semester 1", "percentage": 71.5, "grade": "B+", "status": "PASS" } ],
    "session": { "_id": "…", "name": "…", "code": "DEC2026", "academicYear": "2026-27" }
  }
}
```

Query for `/api/reports/admissions`: `from`, `to` (filters on `admissionDate`).

---

## 14. Users & roles

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/roles` | `users:read` | Available roles with labels and permission lists |
| `GET` | `/api/users` | `users:read` | Paginated staff list (no password hashes) |
| `POST` | `/api/users` | `users:write` | Create staff account |
| `PUT` | `/api/users/:id` | `users:write` | Update name/email/role/phone/designation/isActive |
| `PATCH` | `/api/users/:id/toggle` | `users:write` | Activate/deactivate (revokes sessions on deactivate) |
| `POST` | `/api/users/:id/reset-password` | `users:write` | Set a new password (≥ 8 chars) and revoke all sessions |
| `DELETE` | `/api/users/:id` | `users:write` | Delete account and its sessions |

Query: `search` (name, email, phone), `role`, `status` (`active` | `inactive`), `page`, `limit` (default 15),
`sort` (`name`, `email`, `createdAt`, `lastLoginAt`), `order`.

Create payload:

```json
{ "name": "New Staff", "email": "newstaff@wbbvet.ac.in", "role": "result_manager", "password": "Staff@12345", "phone": "9800000000", "designation": "Result Manager" }
```

Rules:

- Roles: `super_admin`, `admin`, `exam_controller`, `result_manager`, `centre_manager`, `content_manager`.
- Password must meet the password policy (min 8 chars, letters and numbers) → `422`.
- Only a Super Admin can create or modify a Super Admin; an Admin cannot create/escalate to `super_admin`,
  modify, deactivate or delete a Super Admin (`403`).
- You cannot delete your own account (`400`); the last active Super Admin cannot be deactivated or deleted (`400`).
- Duplicate email → `409`.

---

## 15. Settings (grading scale)

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/settings/grades` | `exams:read` | Current grade scale |
| `PUT` | `/api/settings/grades` | `settings:write` (Super Admin) | Replace the grade scale |
| `POST` | `/api/settings/grades/reset` | `settings:write` (Super Admin) | Reset to defaults |

```json
{
  "grades": [
    { "grade": "A+", "minPercentage": 85, "maxPercentage": 100, "gradePoint": 10 },
    { "grade": "A", "minPercentage": 75, "maxPercentage": 84.99, "gradePoint": 9 },
    { "grade": "B+", "minPercentage": 65, "maxPercentage": 74.99, "gradePoint": 8 },
    { "grade": "B", "minPercentage": 55, "maxPercentage": 64.99, "gradePoint": 7 },
    { "grade": "C", "minPercentage": 45, "maxPercentage": 54.99, "gradePoint": 6 },
    { "grade": "D", "minPercentage": 33, "maxPercentage": 44.99, "gradePoint": 5 },
    { "grade": "F", "minPercentage": 0, "maxPercentage": 32.99, "gradePoint": 0 }
  ]
}
```

Validation (`400`): non-empty array, unique grade names, numeric values, `0 <= min <= max <= 100`, grade point 0–10,
no overlapping ranges. Changes apply to results computed from that point onward (existing published results are not
recomputed automatically).

Default scale: `A+ ≥ 85`, `A ≥ 75`, `B+ ≥ 65`, `B ≥ 55`, `C ≥ 45`, `D ≥ 33`, `F < 33`; pass mark per subject comes from
the subject's `minMarks` (default 33% of `maxMarks`).

---

## 16. Activity logs

| Method | Path | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/api/logs` | `logs:read` | Paginated audit log |
| `GET` | `/api/logs/filters` | `logs:read` | `{ modules: [...], actions: [...] }` distinct values for filters |

Query: `search` (description, action, module), `module`, `action`, `user` (user ObjectId), `from`, `to` (`YYYY-MM-DD`),
`page`, `limit` (default 20).

Log entries include `{ _id, user: { name, email, role }, action, module, description, meta, ip, userAgent, createdAt }`.
Examples of actions: `student_create`, `student_update`, `student_delete`, `student_deactivate`, `students_import`,
`result_create`, `result_update`, `result_delete`, `results_publish`, `results_unpublish`, `results_import`,
`notice_create`, `document_upload`, `user_create`, `user_password_reset`, `grade_scale_update`, `password_change`.

---

## 17. Public API

No authentication. Only published/active content is exposed. Sensitive fields are never returned.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/public/config` | `{ university, publicResultsEnabled, storage }` |
| `GET` | `/api/public/home` | Home page bundle: `{ notices, courses, links, about, gallery, stats: { students, courses, centres }, university }` |
| `GET` | `/api/public/site` | Full site bundle: `{ pages, people, faqs, gallery, events, links, university, pageKeys }` |
| `GET` | `/api/public/pages/:key` | A single editable page (`404` if unknown key) |
| `GET` | `/api/public/courses` | Active courses; query `featured=true`, `level` |
| `GET` | `/api/public/courses/:id` | Active course detail (incl. `syllabus`, `syllabusFile`) |
| `GET` | `/api/public/centres` | Active study centres |
| `GET` | `/api/public/people` | Active people; query `type` |
| `GET` | `/api/public/faqs` | Active FAQs ordered by `order` |
| `GET` | `/api/public/gallery` | Active gallery items (`data.items`) |
| `GET` | `/api/public/calendar` | Active calendar events ordered by `startDate` |
| `GET` | `/api/public/links` | Active important links |
| `GET` | `/api/public/notices` | Published, non-expired notices (content stripped). Query: `category`, `search`, `page`, `limit` (default 10) |
| `GET` | `/api/public/notices/:idOrSlug` | Published notice detail by ID or slug (`404` for drafts/expired) |
| `GET` | `/api/public/documents` | Active documents; query `category`, `search` |
| `GET` | `/api/public/documents/:id/download` | `302` redirect to the stored file (increments `downloads`); `404` if inactive/unknown |
| `GET` | `/api/public/exam-sessions` | Active examination sessions |
| `GET` | `/api/public/schedules` | Exam schedules; query `examSession`, `course`, `term` |
| `GET` | `/api/public/results/options` | `{ sessions, courses, pairs: [{ session, course }] }` — only sessions/courses that have published results |
| `POST` | `/api/public/results/check` | Public result lookup (rate-limited) |
| `GET` | `/api/public/results/verify/:verificationId` | Verify a marksheet by verification ID (rate-limited) |
| `GET` | `/api/public/results/verify/:verificationId/pdf` | Download marksheet PDF by verification ID (published only, rate-limited) |

### POST `/api/public/results/check`

```json
{ "examSession": "<session ObjectId>", "course": "<course ObjectId>", "enrollmentNo": "WBB2026001" }
```

Response `data.results[]` (sanitized — no email, mobile, DOB, internal IDs or revision data):

```json
{
  "id": "…", "studentName": "Priya Sharma", "fatherName": "Rajesh Sharma", "enrollmentNo": "WBB2026001",
  "courseName": "Diploma in Information Technology", "centreName": "Berhampore Study Centre",
  "examSessionName": "Semester Examination — December 2026", "academicYear": "2026-27",
  "term": 1, "termLabel": "Semester 1",
  "subjects": [ { "subjectCode": "DIT101", "subjectName": "Computer Fundamentals", "maxMarks": 100, "minMarks": 33, "internalMax": 20, "externalMax": 80, "internalMarks": 18, "externalMarks": 72, "obtainedMarks": 90, "grade": "A+", "status": "PASS" } ],
  "totalMax": 250, "totalObtained": 214, "percentage": 85.6, "grade": "A+", "status": "PASS",
  "verificationId": "WBBVET-XXXXX-XXXXX", "issueDate": "…"
}
```

Errors: `400` missing fields, `404` no published result for the details, `403` if public results are disabled.

### GET `/api/public/results/verify/:verificationId`

Invalid/unknown/unpublished → `200` with `{ valid: false, message: "…" }`. Valid →

```json
{
  "valid": true, "verificationId": "WBBVET-XXXXX-XXXXX", "studentName": "…", "enrollmentNo": "…",
  "courseName": "…", "centreName": "…", "examSessionName": "…", "academicYear": "…", "termLabel": "Semester 1",
  "totalMax": 200, "totalObtained": 130, "percentage": 65, "grade": "B+", "status": "PASS",
  "issueDate": "…", "publishedAt": "…"
}
```

---

## 18. Permissions reference

| Permission | Super Admin | Admin | Exam Controller | Result Manager | Centre Manager | Content Manager |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `dashboard:view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `students:read` | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| `students:write` | ✓ | ✓ | – | – | ✓ | – |
| `students:import` | ✓ | ✓ | – | – | ✓ | – |
| `students:export` | ✓ | ✓ | ✓ | – | ✓ | – |
| `courses:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `courses:write` | ✓ | ✓ | – | – | – | – |
| `centres:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `centres:write` | ✓ | ✓ | – | – | – | – |
| `centres:all` | ✓ | ✓ | – | – | – | – |
| `exams:read` | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| `exams:write` | ✓ | ✓ | ✓ | – | – | – |
| `results:read` | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| `results:write` | ✓ | ✓ | ✓ | ✓ | – | – |
| `results:import` | ✓ | ✓ | ✓ | ✓ | – | – |
| `results:publish` | ✓ | ✓ | ✓ | – | – | – |
| `results:delete` | ✓ | ✓ | ✓ | – | – | – |
| `notices:read` | ✓ | ✓ | ✓ | – | ✓ | ✓ |
| `notices:write` | ✓ | ✓ | – | – | – | ✓ |
| `documents:read` | ✓ | ✓ | – | – | – | ✓ |
| `documents:write` | ✓ | ✓ | – | – | – | ✓ |
| `content:read` | ✓ | ✓ | ✓ | – | – | ✓ |
| `content:write` | ✓ | ✓ | – | – | – | ✓ |
| `users:read` / `users:write` | ✓ | ✓ | – | – | – | – |
| `logs:read` | ✓ | ✓ | – | – | – | – |
| `reports:read` | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| `settings:write` | ✓ | – | – | – | – | – |

The `permissions` array of the signed-in user is returned by `POST /api/auth/login` and `GET /api/auth/me`.
Centre Managers are additionally scoped in database queries to the centre(s) where `Centre.manager = user._id`.

---

## 19. Enumerations

| Enum | Values |
| --- | --- |
| Roles | `super_admin`, `admin`, `exam_controller`, `result_manager`, `centre_manager`, `content_manager` |
| Student status | `active`, `inactive`, `graduated`, `cancelled` |
| Gender | `Male`, `Female`, `Other` |
| Course level | `Certificate`, `Diploma`, `Advanced Diploma`, `Undergraduate`, `Postgraduate` |
| Course structure | `semester`, `year` |
| Result status | `PASS`, `FAIL`, `BACKLOG`, `ABSENT`, `WITHHELD` |
| Subject status | `PASS`, `FAIL`, `ABSENT`, `WITHHELD` |
| Notice categories | `Admission`, `Examination`, `Results`, `Recruitment`, `General`, `Academic` |
| Document categories | `Admission Forms`, `Examination Forms`, `Syllabus`, `Academic Regulations`, `University Notifications`, `Circulars`, `Other Documents` |
| Person types | `administration`, `academic_council`, `chancellor`, `vice_chancellor` |
| Gallery categories | `Campus`, `Events`, `Academics`, `Examination`, `Students`, `Other` |
| Page keys | `about`, `history`, `vision-mission`, `admission`, `examination`, `contact`, `academic-calendar-intro` |
| Upload fields | People/gallery/avatar: `image`; notice/document attachment: `file`; student files: `photo` (1) + `documents` (≤10); imports: `file` |

### Verification ID format

`WBBVET-XXXXX-XXXXX` where each `X` is an uppercase alphanumeric character. It is generated when a result sheet is
first created, is unique across all results and is embedded in the marksheet QR code.
