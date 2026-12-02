<?php

declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

function workerProfileRespond(int $code, array $payload): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function workerProfileRequireUser(): int
{
    if (empty($_SESSION['logged_in']) || empty($_SESSION['user_id'])) {
        workerProfileRespond(401, ['success' => false, 'message' => 'يجب تسجيل الدخول أولاً.']);
    }
    if (($_SESSION['user_role'] ?? '') !== 'worker') {
        workerProfileRespond(403, ['success' => false, 'message' => 'هذه الصفحة متاحة للعامل فقط.']);
    }
    return (int) $_SESSION['user_id'];
}

function workerProfileRequireCsrf(): void
{
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $saved = $_SESSION['csrf_token'] ?? '';
    if (!is_string($sent) || !is_string($saved) || $saved === '' || !hash_equals($saved, $sent)) {
        workerProfileRespond(403, ['success' => false, 'message' => 'انتهت صلاحية الطلب. حدّث الصفحة وحاول مرة أخرى.']);
    }
}

$userId = workerProfileRequireUser();
require_once __DIR__ . '/../config/db.php';

try {
    // Check worker approval status before allowing profile access.
    $approvalStmt = $pdo->prepare("
        SELECT approval_status
        FROM worker_profiles
        WHERE user_id = :user_id
        LIMIT 1
    ");

    $approvalStmt->execute([':user_id' => $userId]);
    $approvalStatus = $approvalStmt->fetchColumn();

    if ($approvalStatus === false) {
        workerProfileRespond(404, [
            'success' => false,
            'message' => 'Worker profile not found.'
        ]);
    }

    if ($approvalStatus !== 'approved') {
        workerProfileRespond(403, [
            'success' => false,
            'message' => 'Your account is not approved yet.'
        ]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->prepare("
            SELECT wp.id AS profile_id, wp.category_id, wp.location, wp.address_details,
                   wp.experience_years, wp.bio, wp.starting_price, wp.approval_status,
                   u.full_name, u.email, u.phone, c.name AS category_name
            FROM worker_profiles AS wp
            INNER JOIN users AS u ON u.id = wp.user_id
            LEFT JOIN categories AS c ON c.id = wp.category_id
            WHERE wp.user_id = :user_id
            LIMIT 1
        ");
        $stmt->execute([':user_id' => $userId]);
        $profile = $stmt->fetch();

        if (!$profile) {
            workerProfileRespond(404, ['success' => false, 'message' => 'لم يتم العثور على ملف العامل.']);
        }

        // Aiven: worker_portfolio_images.worker_id references worker_profiles.id.
        $imagesStmt = $pdo->prepare("
            SELECT wpi.id, wpi.image_path, wpi.caption, wpi.sort_order, wpi.created_at
            FROM worker_portfolio_images AS wpi
            INNER JOIN worker_profiles AS wp ON wp.id = wpi.worker_id
            WHERE wp.user_id = :user_id
            ORDER BY wpi.sort_order ASC, wpi.created_at DESC, wpi.id DESC
        ");
        $imagesStmt->execute([':user_id' => $userId]);
        $profile['portfolio'] = $imagesStmt->fetchAll();

        workerProfileRespond(200, ['success' => true, 'data' => $profile]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: GET, POST');
        workerProfileRespond(405, ['success' => false, 'message' => 'طريقة الطلب غير مسموحة.']);
    }

    workerProfileRequireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        workerProfileRespond(400, ['success' => false, 'message' => 'بيانات غير صحيحة.']);
    }

    $fullName = trim((string)($input['full_name'] ?? ''));
    $phone = preg_replace('/[\s-]+/', '', trim((string)($input['phone'] ?? '')));
    $categoryId = filter_var($input['category_id'] ?? null, FILTER_VALIDATE_INT);
    $location = trim((string)($input['location'] ?? ''));
    $addressDetails = trim((string)($input['address_details'] ?? ''));
    $experience = filter_var($input['experience_years'] ?? null, FILTER_VALIDATE_INT);
    $bio = trim((string)($input['bio'] ?? ''));
    $price = trim((string)($input['starting_price'] ?? ''));

    if (mb_strlen($fullName) < 3 || mb_strlen($fullName) > 120) {
        workerProfileRespond(422, ['success' => false, 'message' => 'اكتب اسماً صحيحاً من 3 إلى 120 حرفاً.']);
    }
    if (!preg_match('/^\+?[0-9]{10,15}$/D', $phone)) {
        workerProfileRespond(422, ['success' => false, 'message' => 'رقم الهاتف غير صحيح.']);
    }
    if (!$categoryId || $categoryId < 1) {
        workerProfileRespond(422, ['success' => false, 'message' => 'اختر المهنة.']);
    }
    if ($location === '' || mb_strlen($location) > 120) {
        workerProfileRespond(422, ['success' => false, 'message' => 'اكتب المنطقة بشكل صحيح.']);
    }
    if ($experience === false || $experience < 0 || $experience > 80) {
        workerProfileRespond(422, ['success' => false, 'message' => 'سنوات الخبرة يجب أن تكون بين 0 و80.']);
    }
    if (mb_strlen($addressDetails) > 255 || mb_strlen($bio) > 2000) {
        workerProfileRespond(422, ['success' => false, 'message' => 'العنوان يجب ألا يتجاوز 255 حرفاً والنبذة 2000 حرف.']);
    }
    if ($price !== '' && (
        !is_numeric($price) || !is_finite((float)$price) ||
        (float)$price < 0 || (float)$price > 99999999.99
    )) {
        workerProfileRespond(422, ['success' => false, 'message' => 'سعر بداية الخدمة غير صحيح.']);
    }

    $existsStmt = $pdo->prepare('SELECT id FROM worker_profiles WHERE user_id = :user_id LIMIT 1');
    $existsStmt->execute([':user_id' => $userId]);
    if (!$existsStmt->fetchColumn()) {
        workerProfileRespond(404, ['success' => false, 'message' => 'ملف العامل غير موجود.']);
    }

    $categoryStmt = $pdo->prepare('SELECT id FROM categories WHERE id = :id AND is_active = 1 LIMIT 1');
    $categoryStmt->execute([':id' => $categoryId]);
    if (!$categoryStmt->fetchColumn()) {
        workerProfileRespond(422, ['success' => false, 'message' => 'المهنة المختارة غير متاحة.']);
    }

    $pdo->beginTransaction();

    $userStmt = $pdo->prepare('UPDATE users SET full_name = :full_name, phone = :phone WHERE id = :user_id');
    $userStmt->execute([':full_name' => $fullName, ':phone' => $phone, ':user_id' => $userId]);

    $profileStmt = $pdo->prepare("
        UPDATE worker_profiles
        SET category_id = :category_id, location = :location, address_details = :address_details,
            experience_years = :experience_years, bio = :bio, starting_price = :starting_price
        WHERE user_id = :user_id
    ");
    $profileStmt->execute([
        ':category_id' => $categoryId,
        ':location' => $location,
        ':address_details' => ($addressDetails === '' ? null : $addressDetails),
        ':experience_years' => $experience,
        ':bio' => ($bio === '' ? null : $bio),
        ':starting_price' => ($price === '' ? null : $price),
        ':user_id' => $userId
    ]);

    $pdo->commit();
    $_SESSION['user_name'] = $fullName;
    workerProfileRespond(200, ['success' => true, 'message' => 'تم حفظ بياناتك بنجاح.']);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Worker profile error: ' . $e->getMessage());
    if ($e->getCode() === '23000') {
        workerProfileRespond(409, ['success' => false, 'message' => 'رقم الهاتف مستخدم بالفعل.']);
    }
    workerProfileRespond(500, ['success' => false, 'message' => 'حدث خطأ أثناء التعامل مع قاعدة البيانات.']);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Worker profile error: ' . $e->getMessage());
    workerProfileRespond(500, ['success' => false, 'message' => 'حدث خطأ غير متوقع.']);
}
