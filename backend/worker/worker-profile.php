<?php
declare(strict_types=1);

require_once __DIR__ . '/../middleware/auth.php';

header('Content-Type: application/json; charset=UTF-8');

$userId = requireRole('worker');
require_once __DIR__ . '/../config/db.php';

try {
    $approvalStmt = $pdo->prepare(
        "SELECT id, approval_status FROM worker_profiles WHERE user_id = :user_id LIMIT 1"
    );
    $approvalStmt->execute([':user_id' => $userId]);
    $worker = $approvalStmt->fetch(PDO::FETCH_ASSOC);

    if (!$worker) {
        authJsonResponse(404, 'Worker profile not found.');
    }
    if ($worker['approval_status'] !== 'approved') {
        authJsonResponse(403, 'Your worker account is not approved yet.');
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->prepare(
            "SELECT
                wp.id AS profile_id,
                wp.category_id,
                wp.location,
                wp.address_details,
                wp.experience_years,
                wp.bio,
                wp.approval_status,
                u.full_name,
                u.email,
                u.phone,
                c.name AS category_name
             FROM worker_profiles AS wp
             INNER JOIN users AS u ON u.id = wp.user_id
             LEFT JOIN categories AS c ON c.id = wp.category_id
             WHERE wp.user_id = :user_id
             LIMIT 1"
        );
        $stmt->execute([':user_id' => $userId]);
        $profile = $stmt->fetch(PDO::FETCH_ASSOC);

        authJsonResponse(200, 'Worker profile retrieved successfully.', [
            'data' => $profile
        ]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: GET, POST');
        authJsonResponse(405, 'Method not allowed.');
    }

    requireCsrfToken();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        authJsonResponse(400, 'Invalid request body.');
    }

    $fullName = trim((string) ($input['full_name'] ?? ''));
    $phone = preg_replace('/[\\s-]+/', '', trim((string) ($input['phone'] ?? '')));
    $categoryId = filter_var($input['category_id'] ?? null, FILTER_VALIDATE_INT);
    $location = trim((string) ($input['location'] ?? ''));
    $addressDetails = trim((string) ($input['address_details'] ?? ''));
    $experience = filter_var($input['experience_years'] ?? null, FILTER_VALIDATE_INT);
    $bio = trim((string) ($input['bio'] ?? ''));

    if (mb_strlen($fullName) < 3 || mb_strlen($fullName) > 120) {
        authJsonResponse(422, 'Name must be between 3 and 120 characters.');
    }
    if (!preg_match('/^\\+?[0-9]{10,15}$/D', $phone)) {
        authJsonResponse(422, 'Invalid phone number.');
    }
    if ($categoryId === false || $categoryId === null || $categoryId < 1) {
        authJsonResponse(422, 'Select a valid profession.');
    }
    if ($location === '' || mb_strlen($location) > 120) {
        authJsonResponse(422, 'Enter a valid location.');
    }
    if ($experience === false || $experience === null || $experience < 0 || $experience > 80) {
        authJsonResponse(422, 'Experience must be between 0 and 80 years.');
    }
    if (mb_strlen($addressDetails) > 255 || mb_strlen($bio) > 10000) {
        authJsonResponse(422, 'Address or bio is too long.');
    }

    $categoryStmt = $pdo->prepare(
        'SELECT id FROM categories WHERE id = :id AND is_active = 1 LIMIT 1'
    );
    $categoryStmt->execute([':id' => $categoryId]);
    if (!$categoryStmt->fetchColumn()) {
        authJsonResponse(422, 'Selected profession is unavailable.');
    }

    $pdo->beginTransaction();

    $userStmt = $pdo->prepare(
        'UPDATE users SET full_name = :full_name, phone = :phone WHERE id = :user_id'
    );
    $userStmt->execute([
        ':full_name' => $fullName,
        ':phone' => $phone,
        ':user_id' => $userId
    ]);

    $profileStmt = $pdo->prepare(
        "UPDATE worker_profiles
         SET category_id = :category_id,
             location = :location,
             address_details = :address_details,
             experience_years = :experience_years,
             bio = :bio
         WHERE user_id = :user_id"
    );
    $profileStmt->execute([
        ':category_id' => $categoryId,
        ':location' => $location,
        ':address_details' => $addressDetails === '' ? null : $addressDetails,
        ':experience_years' => $experience,
        ':bio' => $bio === '' ? null : $bio,
        ':user_id' => $userId
    ]);

    $pdo->commit();
    $_SESSION['user_name'] = $fullName;

    authJsonResponse(200, 'Worker profile updated successfully.');
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Worker profile error: ' . $e->getMessage());
    if ($e->getCode() === '23000') {
        authJsonResponse(409, 'Phone number is already in use.');
    }
    authJsonResponse(500, 'Could not process worker profile.');
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Worker profile error: ' . $e->getMessage());
    authJsonResponse(500, 'Unexpected server error.');
}
