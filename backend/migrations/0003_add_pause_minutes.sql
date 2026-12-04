ALTER TABLE schedule
    ADD COLUMN pause_minutes SMALLINT NULL DEFAULT NULL;

ALTER TABLE schedule
    ADD CONSTRAINT check_pause_minutes
        CHECK (pause_minutes IS NULL OR pause_minutes >= 0);