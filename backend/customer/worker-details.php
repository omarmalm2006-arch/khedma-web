
<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../middleware/auth.php';

// 1. Allow GET requests only

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    authJsonResponse(405, 'Method not allowed');
}

// 2. Allow customers only

// requireRole('customer');

// 3. Connect to database after checking permissions

require_once __DIR__ . '/../config/db.php';

try {

    // 4. Receive worker ID

    $worker_id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);

    if ($worker_id === false || $worker_id === null || $worker_id <= 0) {
        authJsonResponse(400, 'رقم الفني غير صحيح.');
    }

    // 5. Get approved worker details

    $stmt = $pdo->prepare("
        SELECT
            wp.id,
            u.full_name,
            u.phone,
            c.name AS category_name,
            wp.location,
            wp.experience_years,
            wp.bio,
            wp.profile_image
        FROM worker_profiles wp
        INNER JOIN users u ON wp.user_id = u.id
        INNER JOIN categories c ON wp.category_id = c.id
        WHERE wp.id = ?
          AND wp.approval_status = 'approved'
        LIMIT 1
    ");

    $stmt->execute([$worker_id]);

    $worker = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$worker) {
        authJsonResponse(404, 'الفني غير موجود أو لم تتم الموافقة على حسابه.');
    }

    // 6. Get average rating and reviews count

    $ratingStmt = $pdo->prepare("
        SELECT
            AVG(rating) AS average_rating,
            COUNT(*) AS reviews_count
        FROM reviews
        WHERE worker_id = ?
    ");

    $ratingStmt->execute([$worker_id]);

    $ratingData = $ratingStmt->fetch(PDO::FETCH_ASSOC);

    $worker['average_rating'] = round(
        (float) ($ratingData['average_rating'] ?? 0),
        1
    );

    $worker['reviews_count'] = (int) ($ratingData['reviews_count'] ?? 0);

    // 7. Get customer reviews

    $reviewsStmt = $pdo->prepare("
        SELECT
            u.full_name AS customer_name,
            r.rating,
            r.comment,
            r.created_at
        FROM reviews r
        INNER JOIN users u ON r.customer_id = u.id
        WHERE r.worker_id = ?
        ORDER BY r.created_at DESC
    ");

    $reviewsStmt->execute([$worker_id]);

    $worker['reviews'] = $reviewsStmt->fetchAll(PDO::FETCH_ASSOC);

    // 8. Return worker data

    echo json_encode([
        'success' => true,
        'worker' => $worker
    ], JSON_UNESCAPED_UNICODE);

} catch (PDOException $e) {

    error_log("Worker Details Error: " . $e->getMessage());

    authJsonResponse(500, 'حدث خطأ أثناء جلب بيانات الفني.');
}

?>
