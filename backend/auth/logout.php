
<?php

require_once __DIR__ . "/../middleware/auth.php";

header("Content-Type: application/json; charset=UTF-8");

// Only POST requests are allowed
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    authJsonResponse(405, "Method not allowed.");
}

// Check whether the user is logged in
if (empty($_SESSION["logged_in"])) {
    authJsonResponse(401, "You are not logged in.");
}

// Validate CSRF token
requireCsrfToken();

// Clear all session data
$_SESSION = [];

// Delete the session cookie
if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();

    setcookie(session_name(), "", [
        "expires" => time() - 42000,
        "path" => $params["path"],
        "domain" => $params["domain"],
        "secure" => $params["secure"],
        "httponly" => $params["httponly"],
        "samesite" => $params["samesite"] ?? "Lax"
    ]);
}

// Destroy the session
session_destroy();

authJsonResponse(200, "Logged out successfully.");
