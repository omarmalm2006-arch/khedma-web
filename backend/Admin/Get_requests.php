<?php

// Set JSON response
header("Content-Type: application/json; charset=UTF-8");

// Check admin authentication
require_once __DIR__ . "/Check_admin.php";

// Database connection
require_once __DIR__ . "/../config/db.php";

// Get status filter
$status = $_GET["status"] ?? "pending";

// Validate status
if (
    !is_string($status) ||
    !in_array($status, ["pending", "approved", "rejected"], true)
) {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid status"
    ], JSON_UNESCAPED_UNICODE));
}

try {

    // Fetch worker applications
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
         INNER JOIN users u
            ON u.id = wp.user_id
         LEFT JOIN categories c
            ON c.id = wp.category_id
         WHERE wp.approval_status = ?
         ORDER BY wp.created_at DESC"
    );

    $stmt->execute([$status]);

    $requests = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Return requests and CSRF token
    echo json_encode([
        "success" => true,
        "csrf_token" => $_SESSION["csrf_token"],
        "data" => $requests
    ], JSON_UNESCAPED_UNICODE);

} catch (PDOException $e) {

    // Log database error
    error_log("Get Requests Error: " . $e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Database error"
    ], JSON_UNESCAPED_UNICODE);
}
