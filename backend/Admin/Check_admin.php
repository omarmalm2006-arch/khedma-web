<?php

// Start session
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Set JSON response
header("Content-Type: application/json; charset=UTF-8");

// Check login
if (
    !isset($_SESSION["user_id"]) ||
    ($_SESSION["logged_in"] ?? false) !== true
) {
    http_response_code(401);

    exit(json_encode([
        "success" => false,
        "message" => "Unauthorized"
    ], JSON_UNESCAPED_UNICODE));
}

// Check admin role
if (($_SESSION["user_role"] ?? "") !== "admin") {
    http_response_code(403);

    exit(json_encode([
        "success" => false,
        "message" => "Forbidden: Admin access only"
    ], JSON_UNESCAPED_UNICODE));
}

// Validate admin ID
$adminId = filter_var(
    $_SESSION["user_id"],
    FILTER_VALIDATE_INT
);

if ($adminId === false || $adminId === null || $adminId <= 0) {
    http_response_code(403);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid admin session"
    ], JSON_UNESCAPED_UNICODE));
}

// Generate CSRF token if it does not exist
if (
    !isset($_SESSION["csrf_token"]) ||
    !is_string($_SESSION["csrf_token"])
) {
    $_SESSION["csrf_token"] = bin2hex(random_bytes(32));
}