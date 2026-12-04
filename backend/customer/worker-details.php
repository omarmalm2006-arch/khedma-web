
<?php

require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

try {

    // 1. استقبال رقم الفني

    $worker_id = isset($_GET['id'])
        ? (int) $_GET['id']
        : 0;

    if ($worker_id <= 0) {

        http_response_code(400);

        echo json_encode([
            'success' => false,
            'message' => 'رقم الفني غير صحيح.'
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }


    // 2. جلب بيانات الفني المعتمد

    $sql = "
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

        INNER JOIN users u
            ON wp.user_id = u.id

        INNER JOIN categories c
            ON wp.category_id = c.id

        WHERE wp.id = ?
          AND wp.approval_status = 'approved'

        LIMIT 1
    ";

    $stmt = $pdo->prepare($sql);

    $stmt->execute([$worker_id]);

    $worker = $stmt->fetch(PDO::FETCH_ASSOC);


    // 3. التأكد من وجود الفني واعتماده

    if (!$worker) {

        http_response_code(404);

        echo json_encode([
            'success' => false,
            'message' => 'الفني غير موجود أو لم تتم الموافقة على حسابه.'
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }


    // 4. جلب متوسط التقييم وعدد التقييمات

    $ratingStmt = $pdo->prepare("
        SELECT
            AVG(rating) AS average_rating,
            COUNT(*) AS reviews_count
        FROM reviews
        WHERE worker_id = ?
    ");

    $ratingStmt->execute([$worker_id]);

    $ratingData = $ratingStmt->fetch(PDO::FETCH_ASSOC);

    $worker['average_rating'] = (float) (
        $ratingData['average_rating'] ?? 0
    );

    $worker['reviews_count'] = (int) (
        $ratingData['reviews_count'] ?? 0
    );


    // 5. جلب مراجعات العملاء

    $reviewsStmt = $pdo->prepare("
        SELECT
            u.full_name AS customer_name,
            r.rating,
            r.comment,
            r.created_at

        FROM reviews r

        INNER JOIN users u
            ON r.customer_id = u.id

        WHERE r.worker_id = ?

        ORDER BY r.created_at DESC
    ");

    $reviewsStmt->execute([$worker_id]);

    $worker['reviews'] = $reviewsStmt->fetchAll(PDO::FETCH_ASSOC);


    // 6. جلب صور معرض الأعمال

    $portfolioStmt = $pdo->prepare("
        SELECT
            id,
            image_path,
            caption

        FROM worker_portfolio_images

        WHERE worker_id = ?

        ORDER BY sort_order ASC, created_at DESC
    ");

    $portfolioStmt->execute([$worker_id]);

    $worker['portfolio_images'] = $portfolioStmt->fetchAll(PDO::FETCH_ASSOC);


    // 7. إرجاع بيانات الفني

    echo json_encode([

        'success' => true,

        'worker' => $worker

    ], JSON_UNESCAPED_UNICODE);


} catch (PDOException $e) {

    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([

        'success' => false,

        'message' => 'حدث خطأ أثناء جلب بيانات الفني.'

    ], JSON_UNESCAPED_UNICODE);

}

?>
