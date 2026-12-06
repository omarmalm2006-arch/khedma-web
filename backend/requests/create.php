<?php
declare(strict_types=1);

require_once __DIR__ . '/../middleware/auth.php';
header('Content-Type: application/json; charset=UTF-8');
$customerId = requireRole('customer');
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    authJsonResponse(400, 'Invalid request body.');
}
requireCsrfToken($input['csrf_token'] ?? null);

$workerId = filter_var($input['worker_id'] ?? null, FILTER_VALIDATE_INT);
$serviceName = trim((string)($input['service_name'] ?? ''));
$serviceLocation = trim((string)($input['service_location'] ?? ''));
$description = trim((string)($input['description'] ?? ''));

if ($workerId === false || $workerId === null || $workerId < 1) {
    authJsonResponse(422, 'Select a valid worker.');
}
if ($serviceName === '' || mb_strlen($serviceName) > 150) {
    authJsonResponse(422, 'Enter a valid service name.');
}
if ($serviceLocation === '' || mb_strlen($serviceLocation) > 255) {
    authJsonResponse(422, 'Enter a valid service location.');
}
if (mb_strlen($description) > 5000) {
    authJsonResponse(422, 'The request description is too long.');
}

require_once __DIR__ . '/../config/db.php';

try {
    $workerStmt = $pdo->prepare(
        "SELECT id FROM worker_profiles WHERE id = :worker_id AND approval_status = 'approved' LIMIT 1"
    );
    $workerStmt->execute([':worker_id' => $workerId]);
    if (!$workerStmt->fetchColumn()) {
        authJsonResponse(404, 'The selected worker is unavailable.');
    }

    $stmt = $pdo->prepare(
        "INSERT INTO service_requests
            (client_id, worker_id, service_name, service_location, description, status)
         VALUES
            (:client_id, :worker_id, :service_name, :service_location, :description, 'pending')"
    );
    $stmt->execute([
        ':client_id' => $customerId,
        ':worker_id' => $workerId,
        ':service_name' => $serviceName,
        ':service_location' => $serviceLocation,
        ':description' => $description === '' ? null : $description
    ]);

    authJsonResponse(201, 'Service request created successfully.', ['request_id' => (int)$pdo->lastInsertId()]);
} catch (PDOException $e) {
    error_log('Create request error: ' . $e->getMessage());
    authJsonResponse(500, 'Could not create the service request.');
}
