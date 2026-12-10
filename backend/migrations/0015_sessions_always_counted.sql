-- Patch to correct the wrongdoing of the NULL possibility

UPDATE formula SET session_count = 40 WHERE session_count IS NULL;
UPDATE subscription SET remaining_sessions = 40 WHERE remaining_sessions IS NULL;

ALTER TABLE formula ALTER COLUMN session_count SET NOT NULL;
ALTER TABLE subscription ALTER COLUMN remaining_sessions SET NOT NULL;