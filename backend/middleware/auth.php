<?php

/**
 * Khedma - Shared Authentication, Authorization and CSRF middleware.
 *
 * Include from backend endpoints with:
 * require_once __DIR__ . '/../middleware/auth.php';
 *
 * This file starts the session once, but does not enforce login/role/CSRF
 * automatically. Each endpoint must explicitly call the checks it needs.
 */

if (session_status() === PHP_SESSION_NONE) {
    // Keep authenticated sessions for up to 7 days instead of relying on
    // the hosting provider's short/default PHP session settings.
    $sessionLifetime = 7 * 24 * 60 * 60;

    ini_set('session.gc_maxlifetime', (string) $sessionLifetime);
    ini_set('session.cookie_lifetime', (string) $sessionLifetime);
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_strict_mode', '1');

    $isHttps = (
        !empty($_SERVER['HTTPS']) &&
        strtolower((string) $_SERVER['HTTPS']) !== 'off'
    ) || (int) ($_SERVER['SERVER_PORT'] ?? 0) === 443;

    session_set_cookie_params([
        'lifetime' => $sessionLifetime,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_start();
}

/**
 * Send a consistent JSON response and stop execution.
 * Extra response fields are merged without overriding success/message.
 */
function authJsonResponse(int $statusCode, string $message, array $extra = []): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');

    echo json_encode(
        array_merge($extra, [
            'success' => $statusCode >= 200 && $statusCode < 300,
            'message' => $message,
        ]),
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    exit;
}

/**
 * Ensure that the current session represents a valid logged-in user.
 * Returns the authenticated users.id as a positive integer.
 */
function requireLogin(): int
{
    $loggedIn = $_SESSION['logged_in'] ?? false;
    $userId = filter_var($_SESSION['user_id'] ?? null, FILTER_VALIDATE_INT);

    if ($loggedIn !== true || $userId === false || $userId === null || $userId < 1) {
        authJsonResponse(401, 'You must login first.');
    }

    return (int) $userId;
}

/**
 * Ensure the user is logged in and has the requested role.
 * Example: requireRole('admin');
 */
function requireRole(string $role): int
{
    $userId = requireLogin();

    if ($role === '' || !isset($_SESSION['user_role']) || $_SESSION['user_role'] !== $role) {
        authJsonResponse(403, 'You do not have permission to access this resource.');
    }

    return $userId;
}

/**
 * Return the authenticated user ID after validating the session.
 */
function getAuthenticatedUserId(): int
{
    return requireLogin();
}

/**
 * Get the current session CSRF token, creating one when needed.
 * Useful for endpoints that return a token to an authenticated frontend,
 * such as the Admin requests endpoint.
 */
function getOrCreateCsrfToken(): string
{
    if (
        !isset($_SESSION['csrf_token']) ||
        !is_string($_SESSION['csrf_token']) ||
        $_SESSION['csrf_token'] === ''
    ) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}


/**
 * Validate the CSRF token for a state-changing request.
 *
 * Accepts the token from:
 * 1. X-CSRF-Token request header.
 * 2. csrf_token POST field.
 * 3. Explicit parameter (useful for JSON requests).
 */
function requireCsrfToken($providedToken = null): void
{
    if ($providedToken === null) {
        $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
        $formToken = $_POST['csrf_token'] ?? null;

        if (is_string($headerToken) && $headerToken !== '') {
            $providedToken = $headerToken;
        } elseif (is_string($formToken)) {
            $providedToken = $formToken;
        }
    }

    $sessionToken = $_SESSION['csrf_token'] ?? null;

    if (
        !is_string($providedToken) ||
        $providedToken === '' ||
        !is_string($sessionToken) ||
        $sessionToken === '' ||
        !hash_equals($sessionToken, $providedToken)
    ) {
        authJsonResponse(403, 'Invalid security token. Refresh the page.');
    }
}
