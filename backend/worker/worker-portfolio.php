<?php

declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

function workerPortfolioRespond(int $code, array $payload): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (empty($_SESSION['logged_in']) || empty($_SESSION['user_id'])) {
    workerPortfolioRespond(401, ['success' => false, 'message' => 'يجب تسجيل الدخول أولاً.']);
}

if (($_SESSION['user_role'] ?? '') !== 'worker') {
    workerPortfolioRespond(403, ['success' => false, 'message' => 'هذه العملية متاحة للعامل فقط.']);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    workerPortfolioRespond(405, ['success' => false, 'message' => 'طريقة الطلب غير مسموحة.']);
}

$sentToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
$savedToken = $_SESSION['csrf_token'] ?? '';

if (
    !is_string($sentToken) ||
    !is_string($savedToken) ||
    $savedToken === '' ||
    !hash_equals($savedToken, $sentToken)
) {
    workerPortfolioRespond(403, ['success' => false, 'message' => 'انتهت صلاحية الطلب. حدّث الصفحة وحاول مرة أخرى.']);
}

require_once __DIR__ . '/../config/db.php';

$userId = (int) $_SESSION['user_id'];
$uploadDir = __DIR__ . '/../uploads/worker-portfolio';
$publicPrefix = '../../backend/uploads/worker-portfolio/';

try {
    // Check worker approval status before allowing portfolio operations.
    $approvalStmt = $pdo->prepare("
        SELECT approval_status
        FROM worker_profiles
        WHERE user_id = :user_id
        LIMIT 1
    ");

    $approvalStmt->execute([':user_id' => $userId]);
    $approvalStatus = $approvalStmt->fetchColumn();

    if ($approvalStatus === false) {
        workerPortfolioRespond(404, [
            'success' => false,
            'message' => 'Worker profile not found.'
        ]);
    }

    if ($approvalStatus !== 'approved') {
        workerPortfolioRespond(403, [
            'success' => false,
            'message' => 'Your account is not approved yet.'
        ]);
    }

    // Resolve the worker_profiles.id from the authenticated users.id.
    // Aiven's worker_portfolio_images.worker_id references worker_profiles.id.
    $profileStmt = $pdo->prepare(
        'SELECT id FROM worker_profiles WHERE user_id = :user_id LIMIT 1'
    );

    $profileStmt->execute([':user_id' => $userId]);
    $workerProfileId = (int) $profileStmt->fetchColumn();

    if ($workerProfileId < 1) {
        workerPortfolioRespond(404, ['success' => false, 'message' => 'ملف العامل غير موجود.']);
    }

    $action = $_POST['action'] ?? '';

    if ($action === 'upload') {
        if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
            workerPortfolioRespond(400, ['success' => false, 'message' => 'اختر صورة أولاً.']);
        }

        $file = $_FILES['image'];

        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            workerPortfolioRespond(400, ['success' => false, 'message' => 'تعذر رفع الصورة. تأكد من حجمها وحاول مرة أخرى.']);
        }

        if (!is_uploaded_file($file['tmp_name']) || $file['size'] < 1 || $file['size'] > 5 * 1024 * 1024) {
            workerPortfolioRespond(422, ['success' => false, 'message' => 'الحد الأقصى لحجم الصورة 5 ميجابايت.']);
        }

        if (!class_exists('finfo')) {
            workerPortfolioRespond(500, ['success' => false, 'message' => 'امتداد fileinfo غير مفعل في PHP.']);
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);

        $allowed = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp'
        ];

        if (!isset($allowed[$mime]) || @getimagesize($file['tmp_name']) === false) {
            workerPortfolioRespond(422, ['success' => false, 'message' => 'الصيغ المسموحة: JPG وPNG وWEBP فقط.']);
        }

        $countStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM worker_portfolio_images WHERE worker_id = :worker_id'
        );

        $countStmt->execute([':worker_id' => $workerProfileId]);

        if ((int) $countStmt->fetchColumn() >= 12) {
            workerPortfolioRespond(422, ['success' => false, 'message' => 'يمكنك إضافة 12 صورة كحد أقصى.']);
        }

        if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
            workerPortfolioRespond(500, ['success' => false, 'message' => 'تعذر تجهيز مجلد الصور.']);
        }

        $fileName = bin2hex(random_bytes(16)) . '.' . $allowed[$mime];
        $destination = $uploadDir . DIRECTORY_SEPARATOR . $fileName;

        if (!move_uploaded_file($file['tmp_name'], $destination)) {
            workerPortfolioRespond(500, ['success' => false, 'message' => 'فشل حفظ الصورة.']);
        }

        $relativePath = $publicPrefix . $fileName;

        try {
            $insert = $pdo->prepare(
                'INSERT INTO worker_portfolio_images (worker_id, image_path) VALUES (:worker_id, :image_path)'
            );

            $insert->execute([
                ':worker_id' => $workerProfileId,
                ':image_path' => $relativePath
            ]);
        } catch (Throwable $e) {
            @unlink($destination);
            throw $e;
        }

        workerPortfolioRespond(201, [
            'success' => true,
            'message' => 'تمت إضافة الصورة بنجاح.',
            'image' => [
                'id' => (int) $pdo->lastInsertId(),
                'image_path' => $relativePath
            ]
        ]);
    }

    if ($action === 'delete') {
        $imageId = filter_var($_POST['image_id'] ?? null, FILTER_VALIDATE_INT);

        if (!$imageId || $imageId < 1) {
            workerPortfolioRespond(422, ['success' => false, 'message' => 'الصورة المطلوبة غير صحيحة.']);
        }

        // Both lookup and deletion are scoped to this worker's profile id.
        $find = $pdo->prepare(
            'SELECT image_path FROM worker_portfolio_images
             WHERE id = :id AND worker_id = :worker_id LIMIT 1'
        );

        $find->execute([
            ':id' => $imageId,
            ':worker_id' => $workerProfileId
        ]);

        $image = $find->fetch();

        if (!$image) {
            workerPortfolioRespond(404, ['success' => false, 'message' => 'الصورة غير موجودة أو لا تملك صلاحية حذفها.']);
        }

        $delete = $pdo->prepare(
            'DELETE FROM worker_portfolio_images WHERE id = :id AND worker_id = :worker_id'
        );

        $delete->execute([
            ':id' => $imageId,
            ':worker_id' => $workerProfileId
        ]);

        // Only delete a basename inside this worker-portfolio upload directory.
        $fileName = basename((string) $image['image_path']);
        $filePath = $uploadDir . DIRECTORY_SEPARATOR . $fileName;

        if (is_file($filePath)) {
            @unlink($filePath);
        }

        workerPortfolioRespond(200, ['success' => true, 'message' => 'تم حذف الصورة بنجاح.']);
    }

    workerPortfolioRespond(400, ['success' => false, 'message' => 'عملية غير معروفة.']);
} catch (PDOException $e) {
    error_log('Worker portfolio error: ' . $e->getMessage());
    workerPortfolioRespond(500, ['success' => false, 'message' => 'حدث خطأ أثناء حفظ الصور.']);
} catch (Throwable $e) {
    error_log('Worker portfolio error: ' . $e->getMessage());
    workerPortfolioRespond(500, ['success' => false, 'message' => 'حدث خطأ غير متوقع.']);
}
