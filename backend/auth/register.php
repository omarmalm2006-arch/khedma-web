
<?php

require_once __DIR__ . "/../middleware/auth.php";

header("Content-Type: application/json; charset=UTF-8");

// 1. Allow POST requests only
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    authJsonResponse(405, "Method not allowed.");
}

// 2. Validate CSRF token
requireCsrfToken();

// 3. Get raw input data
$raw = [
    "full_name" => $_POST["full_name"] ?? "",
    "email" => $_POST["email"] ?? "",
    "phone" => $_POST["phone"] ?? "",
    "password" => $_POST["password"] ?? "",
    "confirm_password" => $_POST["confirm_password"] ?? "",
    "role" => $_POST["role"] ?? "customer",

    "category_id" => $_POST["category_id"] ?? "",
    "location" => $_POST["location"] ?? "",
    "experience_years" => $_POST["experience_years"] ?? "0",
    "national_id" => $_POST["national_id"] ?? "",
    "bio" => $_POST["bio"] ?? ""
];

// Validate input types
foreach ($raw as $value) {
    if (!is_string($value)) {
        authJsonResponse(422, "Invalid input data.");
    }
}

// Clean input data
$fullName = trim($raw["full_name"]);
$email = strtolower(trim($raw["email"]));
$phone = trim($raw["phone"]);

$password = $raw["password"];
$confirmPassword = $raw["confirm_password"];

$role = $raw["role"];

$categoryId = $raw["category_id"];
$location = trim($raw["location"]);
$experience = $raw["experience_years"];

$nationalId = trim($raw["national_id"]);
$bio = trim($raw["bio"]);

// 4. Validate basic required fields
if (
    $fullName === "" ||
    $email === "" ||
    $phone === "" ||
    $password === "" ||
    $confirmPassword === ""
) {
    authJsonResponse(422, "Please fill in all required fields.");
}

// Full name validation
if (
    mb_strlen($fullName) < 3 ||
    mb_strlen($fullName) > 120
) {
    authJsonResponse(422, "Name must be between 3 and 120 characters.");
}

// Email validation
if (
    strlen($email) > 190 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL)
) {
    authJsonResponse(422, "Please enter a valid email address.");
}

// Phone validation
if (!preg_match('/^\+?[0-9]{10,15}$/D', $phone)) {
    authJsonResponse(422, "Please enter a valid phone number.");
}

// Password validation
if (strlen($password) < 8) {
    authJsonResponse(422, "Password must be at least 8 characters.");
}

if (
    !preg_match('/[A-Za-z]/', $password) ||
    !preg_match('/[0-9]/', $password)
) {
    authJsonResponse(422, "Password must contain letters and numbers.");
}

// Confirm password
if ($password !== $confirmPassword) {
    authJsonResponse(422, "Passwords do not match.");
}

// 5. Validate role
// Public registration cannot create admin accounts.
if (!in_array($role, ["customer", "worker"], true)) {
    authJsonResponse(422, "Invalid account type.");
}

// 6. Validate worker information
if ($role === "worker") {

    // Category validation
    if (
        !ctype_digit($categoryId) ||
        (int)$categoryId < 1
    ) {
        authJsonResponse(422, "Please select a valid service category.");
    }

    // Location validation
    if (
        $location === "" ||
        mb_strlen($location) > 120
    ) {
        authJsonResponse(422, "Please enter your location.");
    }

    // Experience validation
    if (
        !ctype_digit($experience) ||
        (int)$experience > 80
    ) {
        authJsonResponse(422, "Invalid experience years.");
    }

    // Egyptian National ID validation
    if ($nationalId === "") {
        authJsonResponse(422, "National ID is required for workers.");
    }

    if (!preg_match('/^[0-9]{14}$/D', $nationalId)) {
        authJsonResponse(
            422,
            "National ID must contain exactly 14 digits."
        );
    }

    // Bio validation
    if (mb_strlen($bio) > 10000) {
        authJsonResponse(422, "Bio is too long.");
    }
}

// 7. Hash password
$passwordHash = password_hash(
    $password,
    PASSWORD_DEFAULT
);

if ($passwordHash === false) {
    authJsonResponse(500, "Could not secure the password.");
}

// 8. Database connection
require_once __DIR__ . "/../config/db.php";

// 9. Database operations
$db = null;

try {

    // Reuse PDO connection from db.php
    $db = $pdo;

    // Start transaction
    $db->beginTransaction();

    // 10. Check worker category
    if ($role === "worker") {

        $categoryQuery = "
            SELECT id
            FROM categories
            WHERE id = :category_id
              AND is_active = 1
            LIMIT 1
        ";

        $categoryStmt = $db->prepare($categoryQuery);

        $categoryStmt->execute([
            ":category_id" => (int)$categoryId
        ]);

        if (!$categoryStmt->fetch()) {

            $db->rollBack();

            authJsonResponse(422, "Selected category is not available.");
        }
    }

    // 11. Check if email already exists
    $emailStmt = $db->prepare("
        SELECT id
        FROM users
        WHERE email = :email
        LIMIT 1
    ");

    $emailStmt->execute([
        ":email" => $email
    ]);

    if ($emailStmt->fetch()) {
        $db->rollBack();
        authJsonResponse(409, "Email is already registered.");
    }

    // 12. Check if phone already exists
    $phoneStmt = $db->prepare("
        SELECT id
        FROM users
        WHERE phone = :phone
        LIMIT 1
    ");

    $phoneStmt->execute([
        ":phone" => $phone
    ]);

    if ($phoneStmt->fetch()) {
        $db->rollBack();
        authJsonResponse(409, "Phone number is already registered.");
    }

    // 13. Check if national ID already exists (workers only)
    if ($role === "worker") {

        $nationalIdStmt = $db->prepare("
            SELECT user_id
            FROM worker_profiles
            WHERE national_id = :national_id
            LIMIT 1
        ");

        $nationalIdStmt->execute([
            ":national_id" => $nationalId
        ]);

        if ($nationalIdStmt->fetch()) {
            $db->rollBack();
            authJsonResponse(409, "National ID is already registered.");
        }
    }

    // 14. Insert user
    $userQuery = "
        INSERT INTO users
        (
            full_name,
            email,
            phone,
            password_hash,
            role
        )
        VALUES
        (
            :full_name,
            :email,
            :phone,
            :password_hash,
            :role
        )
    ";

    $userStmt = $db->prepare($userQuery);

    $userStmt->execute([
        ":full_name" => $fullName,
        ":email" => $email,
        ":phone" => $phone,
        ":password_hash" => $passwordHash,
        ":role" => $role
    ]);

    // Get new user ID
    $userId = (int)$db->lastInsertId();

    // 15. Insert worker profile
    if ($role === "worker") {

        $workerQuery = "
            INSERT INTO worker_profiles
            (
                user_id,
                category_id,
                national_id,
                location,
                experience_years,
                bio
            )
            VALUES
            (
                :user_id,
                :category_id,
                :national_id,
                :location,
                :experience_years,
                :bio
            )
        ";

        $workerStmt = $db->prepare($workerQuery);

        $workerStmt->execute([
            ":user_id" => $userId,
            ":category_id" => (int)$categoryId,
            ":national_id" => $nationalId,
            ":location" => $location,
            ":experience_years" => (int)$experience,
            ":bio" => $bio === "" ? null : $bio
        ]);
    }

    // 16. Commit transaction
    $db->commit();

    // 17. Success response
    authJsonResponse(201, "Account created successfully.", [

        "user" => [
            "id" => $userId,
            "full_name" => $fullName,
            "email" => $email,
            "role" => $role
        ],

        "approval_status" => $role === "worker"
            ? "pending"
            : null

    ]);

} catch (PDOException $e) {

    // Rollback transaction if needed
    if ($db !== null && $db->inTransaction()) {
        $db->rollBack();
    }

    // Duplicate entry fallback
    if (
        $e->getCode() === "23000" &&
        isset($e->errorInfo[1]) &&
        (int)$e->errorInfo[1] === 1062
    ) {
        error_log($e->getMessage());

        authJsonResponse(
            409,
            "An account field is already registered. Please check your email, phone, and national ID."
        );
    }

    error_log($e->getMessage());

    authJsonResponse(500, "Something went wrong. Please try again.");

} catch (Throwable $e) {

    if ($db !== null && $db->inTransaction()) {
        $db->rollBack();
    }

    error_log($e->getMessage());

    authJsonResponse(500, "Something went wrong. Please try again.");
}
