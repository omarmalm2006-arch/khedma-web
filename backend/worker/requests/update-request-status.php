<?php
declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    authJsonResponse(405, 'Method not allowed.');
}

$userId = requireRole('worker');
requireCsrfToken();

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    authJsonResponse(400, 'Invalid request body.');
}

$requestId = filter_var($input['request_id'] ?? null, FILTER_VALIDATE_INT);
$newStatus = $input['status'] ?? null;

if ($requestId === false || $requestId === null || $requestId < 1) {
    authJsonResponse(422, 'Invalid request ID.');
}
if (!in_array($newStatus, ['accepted', 'rejected', 'completed'], true)) {
    authJsonResponse(422, 'Invalid request status.');
}

require_once __DIR__ . '/../../config/db.php';

try {
    $workerStmt = $pdo->prepare(
        "SELECT id, approval_status FROM worker_profiles WHERE user_id = :user_id LIMIT 1"
    );
    $workerStmt->execute([':user_id' => $userId]);
    $worker = $workerStmt->fetch(PDO::FETCH_ASSOC);

    if (!$worker) {
        authJsonResponse(404, 'Worker profile not found.');
    }
    if ($worker['approval_status'] !== 'approved') {
        authJsonResponse(403, 'Your worker account is not approved.');
    }

    $requestStmt = $pdo->prepare(
        "SELECT status
         FROM service_requests
         WHERE id = :request_id AND worker_id = :worker_id
         LIMIT 1"
    );
    $requestStmt->execute([
        ':request_id' => $requestId,
        ':worker_id' => (int) $worker['id']
    ]);
    $currentStatus = $requestStmt->fetchColumn();

    if ($currentStatus === false) {
        authJsonResponse(404, 'Request not found.');
    }

    $allowed = (
        $currentStatus === 'pending' &&
        in_array($newStatus, ['accepted', 'rejected'], true)
    ) || (
        $currentStatus === 'accepted' &&
        $newStatus === 'completed'
    );

    if (!$allowed) {
        authJsonResponse(409, 'This request can no longer be updated to that status.');
    }

    $updateStmt = $pdo->prepare(
        "UPDATE service_requests
         SET status = :status
         WHERE id = :request_id AND worker_id = :worker_id AND status = :current_status"
    );
    $updateStmt->execute([
        ':status' => $newStatus,
        ':request_id' => $requestId,
        ':worker_id' => (int) $worker['id'],
        ':current_status' => $currentStatus
    ]);

    if ($updateStmt->rowCount() !== 1) {
        authJsonResponse(409, 'The request was updated by another action. Refresh and try again.');
    }

    authJsonResponse(200, 'Request status updated successfully.', [
        'request_id' => (int) $requestId,
        'status' => $newStatus
    ]);
} catch (PDOException $e) {
    error_log('Worker request update error: ' . $e->getMessage());
    authJsonResponse(500, 'Could not update the request.');
}
