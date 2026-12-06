<?php

header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate");

/**
 * Small helper to keep the response shape identical to the original:
 * { success: bool, message: string, data?: {...} }
 */
function respond(int $status, bool $success, string $message, ?array $data = null): void
{
    http_response_code($status);

    $body = ["success" => $success, "message" => $message];

    if ($data !== null) {
        $body["data"] = $data;
    }

    exit(json_encode($body, JSON_UNESCAPED_UNICODE));
}

// Only POST requests are allowed
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    respond(405, false, "Method not allowed");
}

// Shared authentication and authorization ($adminId, $csrfToken)
require_once __DIR__ . "/Check_admin.php";

// Validate CSRF token using shared middleware
requireCsrfToken();

require_once __DIR__ . "/../config/db.php";

// Get request data
$id       = filter_input(INPUT_POST, "id", FILTER_VALIDATE_INT);
$decision = $_POST["decision"] ?? null;
$note     = $_POST["note"] ?? "";

// Validate worker profile ID
if ($id === false || $id === null || $id <= 0) {
    respond(400, false, "Invalid worker ID");
}

// Validate decision
if (
    !is_string($decision) ||
    !in_array($decision, ["pending", "approved", "rejected"], true)
) {
    respond(400, false, "Invalid decision");
}

// Validate note
if (!is_string($note)) {
    respond(400, false, "Note must be a string");
}

$note = trim($note);

// Empty notes are stored as NULL (same as the original behavior)
$noteToStore = $note === "" ? null : $note;

if (mb_strlen($note, "UTF-8") > 500) {
    respond(400, false, "Note must not exceed 500 characters");
}

// Rejection requires an admin note
if ($decision === "rejected" && $note === "") {
    respond(400, false, "A note is required when rejecting a worker");
}

try {

    $pdo->beginTransaction();

    // Lock worker profile during review
    $stmt = $pdo->prepare(
        "SELECT id, approval_status
         FROM worker_profiles
         WHERE id = ?
         FOR UPDATE"
    );
    $stmt->execute([$id]);

    $worker = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$worker) {
        $pdo->rollBack();
        respond(404, false, "Worker profile not found");
    }

    // Prevent updating with the same status
    if ($worker["approval_status"] === $decision) {
        $pdo->rollBack();
        respond(409, false, "Worker already has this status");
    }

    // Update worker profile status
    $stmt = $pdo->prepare(
        "UPDATE worker_profiles
         SET
            approval_status = ?,
            admin_note = ?,
            reviewed_by = ?,
            reviewed_at = NOW()
         WHERE id = ?"
    );
    $stmt->execute([$decision, $noteToStore, $adminId, $id]);

    // Save review in audit log
    $stmt = $pdo->prepare(
        "INSERT INTO worker_application_reviews
            (worker_id, admin_id, decision, note)
         VALUES (?, ?, ?, ?)"
    );
    $stmt->execute([$id, $adminId, $decision, $noteToStore]);

    $pdo->commit();

    respond(200, true, "Worker status updated successfully", [
        "worker_id"       => (int) $worker["id"],
        "approval_status" => $decision
    ]);

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log("Update Worker Status Error: " . $e->getMessage());

    respond(500, false, "Server error");
}