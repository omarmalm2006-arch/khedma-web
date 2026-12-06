<?php

header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/../middleware/auth.php";
require_once __DIR__ . "/../config/db.php";

// 1. السماح بطلب POST فقط (قبل أي فحص تاني)
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    authJsonResponse(405, "Method not allowed");
}

// 2. التأكد إن المستخدم Customer
$userId = requireRole('customer');

// 3. استقبال بيانات الطلب
$input = json_decode(file_get_contents("php://input"), true);

if (!is_array($input)) {
    authJsonResponse(400, "Invalid JSON data");
}

// 4. التحقق من CSRF Token
// لو التوكن مش في الـ body، الدالة بتدور عليه في Header: X-CSRF-Token
$bodyToken = $input["csrf_token"] ?? null;
requireCsrfToken(is_string($bodyToken) && $bodyToken !== "" ? $bodyToken : null);

// 5. التحقق من رقم العامل
$workerId = filter_var($input["worker_id"] ?? null, FILTER_VALIDATE_INT);

if ($workerId === false || $workerId === null || $workerId <= 0) {
    authJsonResponse(400, "Invalid worker ID");
}

// 6. التحقق من التقييم
$rating = filter_var($input["rating"] ?? null, FILTER_VALIDATE_INT);

if ($rating === false || $rating === null || $rating < 1 || $rating > 5) {
    authJsonResponse(400, "Rating must be between 1 and 5");
}

// 7. التحقق من التعليق
$comment = $input["comment"] ?? "";

if (!is_string($comment)) {
    authJsonResponse(400, "Invalid review comment");
}

$comment = trim($comment);

if (mb_strlen($comment) > 1000) {
    authJsonResponse(400, "Review comment is too long");
}

try {

    // 8. التأكد من وجود العامل وأنه معتمد
    $stmt = $pdo->prepare("
        SELECT id
        FROM worker_profiles
        WHERE id = ?
          AND approval_status = 'approved'
        LIMIT 1
    ");
    $stmt->execute([$workerId]);

    if (!$stmt->fetch()) {
        authJsonResponse(404, "Worker not found");
    }

    // 9. إضافة التقييم
    $stmt = $pdo->prepare("
        INSERT INTO reviews (customer_id, worker_id, rating, comment)
        VALUES (?, ?, ?, ?)
    ");

    $stmt->execute([
        $userId,
        $workerId,
        $rating,
        $comment !== "" ? $comment : null
    ]);

    authJsonResponse(201, "Review added successfully");

} catch (PDOException $e) {

    // تقييم مكرر (UNIQUE constraint) - كود MySQL 1062
    if (($e->errorInfo[1] ?? null) === 1062) {
        authJsonResponse(409, "You have already reviewed this worker");
    }

    error_log("Add Review Error: " . $e->getMessage());

    authJsonResponse(500, "Something went wrong. Please try again later");
}