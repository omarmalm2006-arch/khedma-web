<?php
declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    authJsonResponse(405, 'Method not allowed.');
}

$userId = requireRole('worker');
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

    $stmt = $pdo->prepare(
        "SELECT
            sr.id,
            sr.service_name,
            sr.service_location,
            sr.status,
            sr.created_at,
            u.full_name AS customer_name,
            CASE
                WHEN sr.status IN ('accepted', 'completed') THEN u.phone
                ELSE NULL
            END AS customer_phone
        FROM service_requests AS sr
        INNER JOIN users AS u ON u.id = sr.client_id
        WHERE sr.worker_id = :worker_id
        ORDER BY sr.created_at DESC, sr.id DESC"
    );
    $stmt->execute([':worker_id' => (int) $worker['id']]);

    authJsonResponse(200, 'Requests retrieved successfully.', [
        'requests' => $stmt->fetchAll(PDO::FETCH_ASSOC)
    ]);
} catch (PDOException $e) {
    error_log('Worker requests list error: ' . $e->getMessage());
    authJsonResponse(500, 'Could not retrieve service requests.');
}
