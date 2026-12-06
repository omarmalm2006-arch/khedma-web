# Khedma — Worker and Service Request Workflow

## Frontend organization
- Worker pages: `frontend/pages/worker/`
- Shared customer/worker requests page: `frontend/pages/requests.html`
- JavaScript: `frontend/js/`
- CSS: `frontend/style/`
- Worker pages share the same navigation and logout behavior.
- Worker profile and worker dashboard are separate pages.

## Worker profile
- `GET backend/worker/worker-profile.php`: returns the authenticated worker's own profile.
- `POST backend/worker/worker-profile.php`: updates name, phone, profession, location, address details, experience, and bio.
- Uses shared auth middleware and CSRF validation.
- No price or portfolio/gallery fields are exposed or edited by the worker UI/API.

## Service request APIs
### Customer creates a request
`POST backend/requests/create.php`

JSON body:
```json
{
  "worker_id": 12,
  "service_name": "صيانة سباكة",
  "service_location": "مدينة نصر، القاهرة",
  "description": "إصلاح تسريب في المطبخ",
  "csrf_token": "session-csrf-token"
}
```

The customer must be logged in. The selected worker must have an approved profile. New requests start as `pending`.

### Customer or worker lists their own requests
`GET backend/requests/list.php`

- Customer results are scoped to `service_requests.client_id = users.id`.
- Worker results are scoped to the authenticated worker's `worker_profiles.id`.
- Worker access requires an approved worker profile.
- Customer phone and worker phone are returned only when the request is `accepted` or `completed`.

### Worker changes request status
`POST backend/requests/update-status.php`

JSON body:
```json
{"request_id": 123, "status": "accepted", "csrf_token": "session-csrf-token"}
```

Allowed transitions:
- `pending` → `accepted`
- `pending` → `rejected`
- `accepted` → `completed`

The endpoint verifies worker role, approved worker profile, request ownership, and CSRF token. A worker can manage multiple independent requests.

## Customer frontend changes
- Public worker details no longer returns or displays the worker's phone number.
- Direct call and WhatsApp actions are replaced by a service request form.
- Portfolio/gallery display is removed.
- The shared requests page uses the database APIs instead of demo data or localStorage.
- Customer request history shows worker details, service location, status, and contact only after acceptance.

## Database
The existing Aiven `service_requests` table is reused. Existing columns, indexes, foreign keys, and rows are preserved:
- `client_id` → `users.id`
- `worker_id` → `worker_profiles.id`
- `service_name`
- `service_location`
- `status`

One-time migration: `database/migrations/20261206_service_requests_add_description_and_completed.sql`
- Adds nullable `description`.
- Extends the status enum with `completed`, retaining `pending`, `accepted`, `rejected`, and `cancelled`.
- The migration has NOT been executed. Back up the shared Aiven database and verify the column is absent before running it once.

## Local setup and validation
- Use the shared Aiven connection in the local, uncommitted `backend/config/db.php`.
- Never commit database credentials or CA certificates.
- Run through Apache/XAMPP, not by opening HTML files directly.
- Run PHP syntax checks and test all request transitions, ownership boundaries, CSRF handling, phone visibility, and frontend asset paths before merging.
