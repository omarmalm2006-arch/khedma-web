<?php

session_start();

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../config/db.php";

function respond(int $status, string $message): void
{
    http_response_code($status);

    echo json_encode([
        "success" => $status >= 200 && $status < 300,
        "message" => $message
    ], JSON_UNESCAPED_UNICODE);

    exit;
}


if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    respond(405, "Method not allowed");
}


if (
    empty($_SESSION["logged_in"]) ||
    empty($_SESSION["user_id"]) ||
    ($_SESSION["user_role"] ?? "") !== "customer"
) {
    respond(401, "Please login as a customer first");
}

$input = json_decode(file_get_contents("php://input"), true);

if (!is_array($input)) {
    respond(400, "Invalid JSON data");
}

$workerId = filter_var(
    $input["worker_id"] ?? null,
    FILTER_VALIDATE_INT
);

$rating = filter_var(
    $input["rating"] ?? null,
    FILTER_VALIDATE_INT
);

$comment = trim($input["comment"] ?? "");

if (!$workerId || $workerId <= 0) {
    respond(400, "Invalid worker ID");
}

if ($rating === false || $rating < 1 || $rating > 5) {
    respond(400, "Rating must be between 1 and 5");
}

try {

    
    $stmt = $pdo->prepare("
        SELECT id
        FROM worker_profiles
        WHERE id = ? AND approval_status = 'approved'
        LIMIT 1
    ");

    $stmt->execute([$workerId]);

    if (!$stmt->fetch()) {
        respond(404, "Worker not found");
    }

    
    $stmt = $pdo->prepare("
        INSERT INTO reviews (customer_id, worker_id, rating, comment)
        VALUES (?, ?, ?, ?)
    ");

    $stmt->execute([
        $_SESSION["user_id"],
        $workerId,
        $rating,
        $comment !== "" ? $comment : null
    ]);

    respond(201, "Review added successfully");

} catch (PDOException $e) {

    error_log("Add Review Error: " . $e->getMessage());

    
    if ($e->getCode() === "23000") {
        respond(409, "You have already reviewed this worker");
    }

    respond(500, "Something went wrong. Please try again later");
}