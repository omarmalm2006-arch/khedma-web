<?php

header("Content-Type: application/json; charset=UTF-8");

// Allow POST requests only
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);

    exit(json_encode([
        "success" => false,
        "message" => "Method not allowed"
    ], JSON_UNESCAPED_UNICODE));
}

// Check admin authentication
require_once __DIR__ . "/Check_admin.php";

// Database connection
require_once __DIR__ . "/../config/db.php";

// Validate CSRF token
$csrfToken = $_POST["csrf_token"] ?? "";

if (
    !is_string($csrfToken) ||
    !isset($_SESSION["csrf_token"]) ||
    !is_string($_SESSION["csrf_token"]) ||
    !hash_equals($_SESSION["csrf_token"], $csrfToken)
) {
    http_response_code(403);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid CSRF token"
    ], JSON_UNESCAPED_UNICODE));
}

// Get request parameters
$id = $_POST["id"] ?? null;
$decision = $_POST["decision"] ?? null;
$note = $_POST["note"] ?? "";

// Validate worker profile ID
$profileId = filter_var($id, FILTER_VALIDATE_INT);

if (
    $profileId === false ||
    $profileId === null ||
    $profileId <= 0
) {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid worker ID"
    ], JSON_UNESCAPED_UNICODE));
}

// Validate decision
if (
    !is_string($decision) ||
    !in_array($decision, ["pending", "approved", "rejected"], true)
) {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid decision"
    ], JSON_UNESCAPED_UNICODE));
}

// Validate note
if (!is_string($note)) {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "Note must be a string"
    ], JSON_UNESCAPED_UNICODE));
}

// Clean note
$note = trim($note);

// Validate note length
if (mb_strlen($note, "UTF-8") > 500) {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "Note must not exceed 500 characters"
    ], JSON_UNESCAPED_UNICODE));
}

// Require a note when rejecting
if ($decision === "rejected" && $note === "") {
    http_response_code(400);

    exit(json_encode([
        "success" => false,
        "message" => "A note is required when rejecting a worker"
    ], JSON_UNESCAPED_UNICODE));
}

// Get authenticated admin ID
$adminId = filter_var(
    $_SESSION["user_id"],
    FILTER_VALIDATE_INT
);

if (
    $adminId === false ||
    $adminId === null ||
    $adminId <= 0
) {
    http_response_code(403);

    exit(json_encode([
        "success" => false,
        "message" => "Invalid admin session"
    ], JSON_UNESCAPED_UNICODE));
}

try {

    // Start transaction
    $pdo->beginTransaction();

    // Lock worker profile to prevent concurrent updates
    $stmt = $pdo->prepare(
        "SELECT id, approval_status
         FROM worker_profiles
         WHERE id = ?
         FOR UPDATE"
    );

    $stmt->execute([$profileId]);

    $profile = $stmt->fetch(PDO::FETCH_ASSOC);

    // Check if worker profile exists
    if (!$profile) {
        $pdo->rollBack();

        http_response_code(404);

        exit(json_encode([
            "success" => false,
            "message" => "Worker profile not found"
        ], JSON_UNESCAPED_UNICODE));
    }

    // Reject if the worker already has this status
    if ($profile["approval_status"] === $decision) {
        $pdo->rollBack();

        http_response_code(409);

        exit(json_encode([
            "success" => false,
            "message" => "Worker already has this status"
        ], JSON_UNESCAPED_UNICODE));
    }

    // Update worker approval status
    $updateStmt = $pdo->prepare(
        "UPDATE worker_profiles
         SET approval_status = ?,
             admin_note = ?,
             reviewed_by = ?,
             reviewed_at = NOW()
         WHERE id = ?"
    );

    $updateStmt->execute([
        $decision,
        $note === "" ? null : $note,
        $adminId,
        $profileId
    ]);

    // Insert review history
    $reviewStmt = $pdo->prepare(
        "INSERT INTO worker_application_reviews
         (worker_id, admin_id, decision, note)
         VALUES (?, ?, ?, ?)"
    );

    $reviewStmt->execute([
        $profile["id"],
        $adminId,
        $decision,
        $note === "" ? null : $note
    ]);

    // Commit transaction
    $pdo->commit();

    // Return success response
    echo json_encode([
        "success" => true,
        "message" => "Worker status updated successfully",
        "data" => [
            "worker_id" => (int) $profile["id"],
            "approval_status" => $decision
        ]
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {

    // Rollback transaction on failure
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    // Log error without exposing database details
    error_log("Update Worker Status Error: " . $e->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "message" => "Server error"
    ], JSON_UNESCAPED_UNICODE);
}
