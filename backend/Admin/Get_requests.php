<?php

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

// Read-only endpoint: GET only (no CSRF check needed, but it returns the token)
if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);

    exit(json_encode([
        "success" => false,
        "message" => "Method not allowed"
    ], JSON_UNESCAPED_UNICODE));
}

// Shared authentication and authorization ($adminId, $csrfToken)
require_once __DIR__ . "/Check_admin.php";

require_once __DIR__ . "/../config/db.php";

$status = $_GET["status"] ?? "pending";

if (
    !is_string($status) ||
    !in_array($status, ["pending", "approved", "rejected", "all"], true)
) {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid status"
    ], JSON_UNESCAPED_UNICODE));
}

try {

    $stmt = $pdo->prepare(
        "SELECT
            wp.id,
            wp.user_id,
            u.full_name,
            u.email,
            u.phone,
            c.name AS category,
            wp.location,
            wp.address_details,
            wp.experience_years,
            wp.bio,
            wp.starting_price,
            wp.profile_image,
            wp.approval_status,
            wp.admin_note,
            wp.created_at,
            wp.reviewed_at
         FROM worker_profiles wp
         INNER JOIN users u ON u.id = wp.user_id
         LEFT JOIN categories c ON c.id = wp.category_id
         WHERE (? = 'all' OR wp.approval_status = ?)
         ORDER BY wp.created_at DESC"
    );

    $stmt->execute([$status, $status]);

    $requests = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "success" => true,
        "csrf_token" => $csrfToken,
        "data" => $requests
    ], JSON_UNESCAPED_UNICODE);

} catch (PDOException $e) {

    error_log("Get Requests Error: " . $e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Database error"
    ], JSON_UNESCAPED_UNICODE);
}
