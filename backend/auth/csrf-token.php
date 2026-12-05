
<?php

require_once __DIR__ . "/../middleware/auth.php";

header("Content-Type: application/json; charset=UTF-8");

// Generate or retrieve the CSRF token
$csrfToken = getOrCreateCsrfToken();

// Return the token to the frontend
echo json_encode([
    "success" => true,
    "csrf_token" => $csrfToken
], JSON_UNESCAPED_UNICODE);
