<?php

require_once __DIR__ . '/../middleware/auth.php';

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

// Check HTTP method
if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    header("Allow: GET");
    authJsonResponse(405, "Method not allowed.");
}

// Authenticate and authorize worker
$userId = requireRole('worker');

try {

    // Connect to database
    require_once __DIR__ . "/../config/db.php";

    // Get logged-in worker data
    $sql = "
        SELECT
            wp.id AS profile_id,
            wp.approval_status,
            wp.location,
            wp.address_details,
            wp.experience_years,
            wp.starting_price,
            wp.admin_note,
            wp.created_at,

            u.full_name,
            u.phone,

            c.name AS category_name

        FROM worker_profiles wp

        INNER JOIN users u
            ON wp.user_id = u.id

        INNER JOIN categories c
            ON wp.category_id = c.id

        WHERE wp.user_id = :user_id

        LIMIT 1
    ";

    $stmt = $pdo->prepare($sql);

    $stmt->execute([
        ":user_id" => $userId
    ]);

    $worker = $stmt->fetch(PDO::FETCH_ASSOC);

    // Check if worker profile exists
    if (!$worker) {
        authJsonResponse(404, "Worker profile not found.");
    }

    // Return worker request data
    http_response_code(200);

    echo json_encode([
        "success" => true,
        "data" => [
            "request_number" => "REQ-" . $worker["profile_id"],
            "status" => $worker["approval_status"],

            "name" => $worker["full_name"],
            "job" => $worker["category_name"],
            "phone" => $worker["phone"],

            "location" => $worker["location"],
            "address_details" => $worker["address_details"],

            "experience_years" => $worker["experience_years"],
            "starting_price" => $worker["starting_price"],

            "admin_note" => $worker["admin_note"],
            "created_at" => $worker["created_at"]
        ]
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
} catch (PDOException $e) {

    error_log($e->getMessage());

    authJsonResponse(500, "Internal server error.");
} catch (Throwable $e) {

    error_log($e->getMessage());

    authJsonResponse(500, "Something went wrong. Please try again.");
}
