<?php
declare(strict_types=1);

require_once __DIR__ . '/../middleware/auth.php';
header('Content-Type: application/json; charset=UTF-8');
$workerUserId = requireRole('worker');
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    authJsonResponse(400, 'Invalid request body.');
}
requireCsrfToken($input['csrf_token'] ?? null);

$requestId = filter_var($input['request_id'] ?? null, FILTER_VALIDATE_INT);
$newStatus = (string)($input['status'] ?? '');
if ($requestId === false || $requestId === null || $requestId < 1) {
    authJsonResponse(422, 'Invalid request ID.');
}
if (!in_array($newStatus, ['accepted', 'rejected', 'completed'], true)) {
    authJsonResponse(422, 'Invalid request status.');
}

require_once __DIR__ . '/../config/db.php';

try {
    $workerStmt = $pdo->prepare(
        "SELECT id FROM worker_profiles WHERE user_id = :user_id AND approval_status = 'approved' LIMIT 1"
    );
    $workerStmt->execute([':user_id' => $workerUserId]);
    $workerId = $workerStmt->fetchColumn();
    if (!$workerId) {
        authJsonResponse(403, 'Approved worker profile required.');
    }

    $requestStmt = $pdo->prepare(
        'SELECT status FROM service_requests WHERE id = :request_id AND worker_id = :worker_id LIMIT 1'
    );
    $requestStmt->execute([':request_id' => $requestId, ':worker_id' => $workerId]);
    $currentStatus = $requestStmt->fetchColumn();
    if ($currentStatus === false) {
        authJsonResponse(404, 'Request not found.');
    }

    $allowed = (
        $currentStatus === 'pending' && in_array($newStatus, ['accepted', 'rejected'], true)
    ) || (
        $currentStatus === 'accepted' && $newStatus === 'completed'
    );
    if (!$allowed) {
        authJsonResponse(409, 'This status transition is not allowed.');
    }

    $update = $pdo->prepare(
        'UPDATE service_requests SET status = :status WHERE id = :request_id AND worker_id = :worker_id AND status = :current_status'
    );
    $update->execute([
        ':status' => $newStatus,
        ':request_id' => $requestId,
        ':worker_id' => $workerId,
        ':current_status' => $currentStatus
    ]);
    if ($update->rowCount() !== 1) {
        authJsonResponse(409, 'The request changed. Refresh and try again.');
    }

    authJsonResponse(200, 'Request status updated successfully.');
} catch (PDOException $e) {
    error_log('Update request status error: ' . $e->getMessage());
    authJsonResponse(500, 'Could not update the request.');
}
