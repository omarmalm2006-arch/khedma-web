<?php

/**
 * Shared admin guard for the Admin endpoints.
 *
 * Provides, after being included:
 *   $adminId   (int)    authenticated admin's users.id
 *   $csrfToken (string) current session CSRF token
 */

require_once __DIR__ . '/../middleware/auth.php';

$adminId = requireRole('admin');

$csrfToken = getOrCreateCsrfToken();
