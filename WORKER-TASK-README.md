# Khedma — Team 3 Worker Features

## Implemented worker-side scope

- Worker dashboard and worker profile are separate pages.
- Worker pages live in `frontend/pages/worker/`.
- Worker JavaScript lives in `frontend/js/worker/`.
- Worker CSS lives in `frontend/css/worker/`.
- No price fields or portfolio/gallery UI or worker portfolio upload API.
- Existing Aiven tables and historical portfolio records are not dropped or modified.

## Worker profile

- `GET backend/worker/worker-profile.php`: returns the authenticated, approved worker's own profile.
- `POST backend/worker/worker-profile.php`: updates the authenticated worker's own name, phone, category, location, address details, experience and bio.
- Uses shared middleware `requireRole('worker')` and `requireCsrfToken()` for writes.
- Does not read or write starting_price and does not expose portfolio data.

## Worker service requests API

### GET `backend/worker/requests/get-requests.php`

Returns requests assigned to the authenticated worker profile. Uses `service_requests.worker_id = worker_profiles.id` and joins `client_id = users.id`.

Response request fields include:
- `id`, `service_name`, `service_location`, `status`, `created_at`, `customer_name`.
- `customer_phone` is NULL while pending, rejected or cancelled; it is returned only for accepted/completed requests.

### POST `backend/worker/requests/update-request-status.php`

JSON body:
```json
{"request_id": 123, "status": "accepted"}
```

Allowed transitions:
- pending → accepted
- pending → rejected
- accepted → completed

The endpoint verifies the logged-in worker owns the request and has an approved worker profile. Uses shared role middleware and CSRF protection.

## Database compatibility

Uses the existing Aiven `service_requests` table and existing column names:
- `client_id` → `users.id`
- `worker_id` → `worker_profiles.id`
- `service_name`
- `service_location`
- `status`: pending, accepted, rejected, cancelled, completed

No new request table is created. No existing data, columns, indexes, or foreign keys are removed.

## Customer team integration contract

Customer-side files are not modified by Team 3. The Customer team must:
1. Create requests using the existing `client_id`, `worker_id`, `service_name`, and `service_location` columns, setting status to pending.
2. Provide a customer-owned requests API that lists only the logged-in customer's requests.
3. Return the worker phone only when that customer's request is accepted or completed.
4. Keep phone numbers out of public worker-details responses until an accepted request owned by the logged-in customer exists.
5. Remove portfolio/gallery display and portfolio fields from customer-facing worker details.

## Local setup

The project uses the shared Aiven connection configured in the local, uncommitted `backend/config/db.php`. Never commit database credentials or CA certificates. Run through Apache/XAMPP, not by opening HTML files directly.

## Testing still required

- Run PHP syntax checks on both request endpoints and the profile endpoint.
- Test with an approved worker account and real requests in Aiven.
- Verify a worker cannot see or update another worker's requests.
- Verify phone is absent before acceptance and available after acceptance.
- Verify pending → accepted/rejected and accepted → completed transitions.
- Verify unauthorized roles and missing/invalid CSRF tokens are rejected.
- Customer-side request creation, customer request history, and customer phone visibility remain integration work for the Customer team.
