# Khedma — Worker Features (Harby), updated for the shared Aiven schema

## Scope from the team task distribution

Harby's assigned work:
- Worker dashboard.
- Update the worker's personal and professional data.
- Add and delete work/portfolio images.
- Ensure a worker can edit only their own profile and images.

The registration request creation and request-status display are Moaz's task. Admin approval/rejection is Team 4's task.

## Important Aiven schema mapping

The shared Aiven database currently has:
- `worker_profiles.id` as the worker profile primary key.
- `worker_profiles.user_id` linking the profile to `users.id`.
- `worker_portfolio_images.worker_id` linking images to `worker_profiles.id` (NOT `users.id`).

The PHP endpoints now resolve the authenticated `$_SESSION['user_id']` to `worker_profiles.id` and use that profile ID for portfolio reads, inserts, counts, and deletes. The browser never supplies the owner ID.

The existing Aiven `worker_profiles` column limits used by this dashboard are:
- `users.full_name`: 120 characters.
- `worker_profiles.location`: 120 characters.
- `worker_profiles.address_details`: 255 characters.
- `worker_profiles.experience_years`: unsigned tinyint; application validation is kept at 0–80 to match worker registration.
- `worker_profiles.bio`: TEXT.
- `worker_profiles.starting_price`: DECIMAL(10,2).

The HTML and PHP validation now agree with these limits.

## Files and repository destinations

Copy these files into the existing `khedma` repository, preserving paths:
- `frontend/worker/worker-dashboard.html`
- `frontend/worker/worker-dashboard.css`
- `frontend/worker/worker-dashboard.js`
- `backend/worker-profile.php`
- `backend/worker-portfolio.php`
- `backend/worker-dashboard-schema.sql`
- `backend/uploads/worker-portfolio/.htaccess`
- `backend/config/db.example.php`
- `.gitignore` (merge only the two ignore rules; do not overwrite existing rules)

The package also includes Moaz's existing `backend/auth/register.php` and `backend/auth/get-request-status.php` unchanged, plus an updated reference SQL schema matching the Aiven definitions observed by the team.

## Aiven connection

1. Copy `backend/config/db.example.php` to `backend/config/db.php`.
2. Put the current database password in local `db.php` only.
3. Put the Aiven CA certificate at `backend/config/ca.pem`.
4. Never commit `db.php`, `ca.pem`, or a real password.
5. Enable PHP extensions `pdo_mysql`, `fileinfo`, and `mbstring` in XAMPP.
6. Ensure Apache can write to `backend/uploads/worker-portfolio/`.
7. Start Apache only; the MySQL database is hosted on Aiven.
8. Run the project through `http://localhost/khedma/`, not by opening HTML directly.

## Do not run SQL against the shared Aiven database yet

The shared database already contains `worker_portfolio_images` with `worker_id` referencing `worker_profiles.id`. The supplied SQL file is a reference for a fresh database. `CREATE TABLE IF NOT EXISTS` will not migrate an existing table and must not be treated as an update script.

## API behavior

- `GET backend/worker-profile.php`: returns the logged-in worker's profile and that profile's portfolio images.
- `POST backend/worker-profile.php`: updates the logged-in worker's name, phone, category, location, address details, experience, bio, and starting price. Requires `X-CSRF-Token`.
- `POST backend/worker-portfolio.php`: supports `action=upload` and `action=delete`; requires `X-CSRF-Token`.
- Upload accepts JPG, PNG, WEBP; maximum 5 MB per image; maximum 12 images per worker.
- Both endpoints require an authenticated worker session.
- Ownership is enforced server-side through the session user ID -> worker profile ID mapping.
- The uploaded file directory denies PHP execution via `.htaccess`.

## Integration dependencies to confirm with the team

The dashboard expects these existing endpoints and session keys:
- `backend/auth/csrf-token.php` returning `csrf_token`.
- `backend/auth/categories.php` returning a `categories` array with `id` and `name`.
- `backend/auth/logout.php` accepting POST and the CSRF header.
- Session keys `logged_in`, `user_id`, `user_role` (`worker`).

The current task package does not include or replace those shared endpoints.

## Testing checklist

1. Sign in as a worker and open `frontend/worker/worker-dashboard.html` through Apache.
2. Confirm profile details and current portfolio load.
3. Update the worker's own profile and confirm the change persists.
4. Upload an allowed image and confirm a row is added with `worker_id = worker_profiles.id`.
5. Delete that image and confirm both its row and local file are removed.
6. Sign in as a second worker and verify they cannot read, update, or delete the first worker's profile/images.
7. Test a file over 5 MB, a disallowed file type, and the 12-image limit.
8. Confirm pending/rejected workers remain hidden from customer search; customer search must filter `approval_status='approved'`.

PHP syntax and JavaScript syntax checks can be run locally. A live Aiven integration test still requires the current credentials and CA certificate.
