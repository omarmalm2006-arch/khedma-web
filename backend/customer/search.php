<?php

require_once __DIR__ . '/../middleware/auth.php';
requireLogin();

require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

try {

    // 1. استقبال بيانات البحث والفلترة

    $search = isset($_GET['search'])
        ? trim($_GET['search'])
        : '';

    $category_id = isset($_GET['category_id'])
        ? (int) $_GET['category_id']
        : 0;

    $location = isset($_GET['location'])
        ? trim($_GET['location'])
        : '';

    $min_rating = 0;

    if (isset($_GET['min_rating'])) {

        if (!is_numeric($_GET['min_rating'])) {
            http_response_code(400);

            echo json_encode([
                'success' => false,
                'message' => 'قيمة التقييم غير صحيحة.'
            ], JSON_UNESCAPED_UNICODE);

            exit;
        }

        $min_rating = (float) $_GET['min_rating'];

        if ($min_rating < 0 || $min_rating > 5) {
            http_response_code(400);

            echo json_encode([
                'success' => false,
                'message' => 'التقييم يجب أن يكون بين 0 و 5.'
            ], JSON_UNESCAPED_UNICODE);

            exit;
        }
    }


    // 2. تجهيز استعلام العمال المعتمدين ومتوسط التقييم

    $sql = "
        SELECT
            wp.id,
            wp.user_id,
            u.full_name,
            u.phone,
            c.name AS category_name,
            wp.location,
            wp.experience_years,
            wp.bio,
            wp.profile_image,

            COALESCE(r.average_rating, 0) AS average_rating,
            COALESCE(r.reviews_count, 0) AS reviews_count

        FROM worker_profiles wp

        INNER JOIN users u
            ON wp.user_id = u.id

        INNER JOIN categories c
            ON wp.category_id = c.id

        LEFT JOIN (
            SELECT
                worker_id,
                AVG(rating) AS average_rating,
                COUNT(*) AS reviews_count
            FROM reviews
            GROUP BY worker_id
        ) r
            ON r.worker_id = wp.id

        WHERE wp.approval_status = 'approved'
    ";

    $params = [];


    // 3. البحث باسم العامل فقط

    if ($search !== '') {

        $sql .= " AND u.full_name LIKE ?";

        $params[] = "%{$search}%";
    }


    // 4. الفلترة حسب المهنة

    if ($category_id > 0) {

        $sql .= " AND wp.category_id = ?";

        $params[] = $category_id;
    }


    // 5. الفلترة حسب المنطقة

    if ($location !== '') {

        $sql .= " AND wp.location = ?";

        $params[] = $location;
    }


    // 6. الفلترة حسب أقل تقييم

    if ($min_rating > 0) {

        $sql .= " AND COALESCE(r.average_rating, 0) >= ?";

        $params[] = $min_rating;
    }


    // 7. ترتيب النتائج بالأحدث

    $sql .= " ORDER BY wp.created_at DESC";


    // 8. تنفيذ الاستعلام

    $stmt = $pdo->prepare($sql);

    $stmt->execute($params);

    $workers = $stmt->fetchAll(PDO::FETCH_ASSOC);


    // 9. جلب المهن المتاحة لقائمة الفلترة

    $categoriesStmt = $pdo->query("
        SELECT id, name
        FROM categories
        WHERE is_active = 1
        ORDER BY name ASC
    ");

    $categories = $categoriesStmt->fetchAll(PDO::FETCH_ASSOC);


    // 10. جلب المناطق المتاحة للعمال المعتمدين

    $locationsStmt = $pdo->query("
        SELECT DISTINCT location
        FROM worker_profiles
        WHERE approval_status = 'approved'
          AND location IS NOT NULL
          AND location <> ''
        ORDER BY location ASC
    ");

    $locations = $locationsStmt->fetchAll(PDO::FETCH_COLUMN);


    // 11. إرجاع النتائج بصيغة JSON

    echo json_encode([

        'success' => true,

        'count' => count($workers),

        'workers' => $workers,

        'filters' => [
            'categories' => $categories,
            'locations' => $locations
        ]

    ], JSON_UNESCAPED_UNICODE);


} catch (PDOException $e) {

    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([

        'success' => false,

        'message' => 'حدث خطأ أثناء جلب بيانات العمال.'

    ], JSON_UNESCAPED_UNICODE);

}

?>
