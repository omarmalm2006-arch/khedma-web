<?php
declare(strict_types=1);

require_once __DIR__ . '/../middleware/auth.php';
header('Content-Type: application/json; charset=UTF-8');
$userId = requireLogin();
$role = $_SESSION['user_role'] ?? '';
if (!in_array($role, ['customer', 'worker'], true)) {
    authJsonResponse(403, 'Requests are available to customers and workers.');
}
require_once __DIR__ . '/../config/db.php';

try {
    if ($role === 'customer') {
        $sql = "SELECT
                    sr.id, sr.service_name, sr.service_location,
                    sr.description, sr.status, sr.created_at, sr.updated_at,
                    u.full_name AS worker_name,
                    c.name AS worker_profession,
                    CASE WHEN sr.status IN ('accepted', 'completed') THEN u.phone ELSE NULL END AS worker_phone
                FROM service_requests sr
                INNER JOIN worker_profiles wp ON wp.id = sr.worker_id
                INNER JOIN users u ON u.id = wp.user_id
                LEFT JOIN categories c ON c.id = wp.category_id
                WHERE sr.client_id = :user_id
                ORDER BY sr.created_at DESC";
    } else {
        $approvalStmt = $pdo->prepare("SELECT id FROM worker_profiles WHERE user_id = :user_id AND approval_status = 'approved' LIMIT 1");
        $approvalStmt->execute([':user_id' => $userId]);
        if (!$approvalStmt->fetchColumn()) {
            authJsonResponse(403, 'Approved worker profile required.');
        }
        $sql = "SELECT
                    sr.id, sr.service_name, sr.service_location,
                    sr.description, sr.status, sr.created_at, sr.updated_at,
                    client.full_name AS customer_name,
                    CASE WHEN sr.status IN ('accepted', 'completed') THEN client.phone ELSE NULL END AS customer_phone
                FROM service_requests sr
                INNER JOIN worker_profiles wp ON wp.id = sr.worker_id
                INNER JOIN users client ON client.id = sr.client_id
                WHERE wp.user_id = :user_id
                ORDER BY sr.created_at DESC";
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':user_id' => $userId]);
    authJsonResponse(200, 'Requests retrieved successfully.', ['data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
} catch (PDOException $e) {
    error_log('Requests list error: ' . $e->getMessage());
    authJsonResponse(500, 'Could not retrieve requests.');
}
