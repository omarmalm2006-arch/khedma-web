-- Khedma: extend the existing service_requests table.
-- BACK UP the shared Aiven database before applying this one-time migration.
-- This migration does not drop or rename existing columns, indexes, rows, or foreign keys.
-- Run only after confirming the description column is not already present.

ALTER TABLE service_requests
    ADD COLUMN description TEXT NULL AFTER service_location;

ALTER TABLE service_requests
    MODIFY COLUMN status
        ENUM('pending', 'accepted', 'rejected', 'cancelled', 'completed')
        NOT NULL DEFAULT 'pending';
