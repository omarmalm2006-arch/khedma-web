-- Khedma worker portfolio table reference, aligned with the EXISTING Aiven schema.
-- The shared Aiven database already has this table. Do NOT run this to alter it.
-- CREATE TABLE IF NOT EXISTS does not change an existing table.
-- Use only for a fresh database after approval from the backend team.

CREATE TABLE IF NOT EXISTS worker_portfolio_images (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    worker_id BIGINT UNSIGNED NOT NULL,
    image_path VARCHAR(500) NOT NULL,
    caption VARCHAR(180) NULL,
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_portfolio_worker_sort (worker_id, sort_order),
    CONSTRAINT fk_portfolio_worker
        FOREIGN KEY (worker_id) REFERENCES worker_profiles (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
