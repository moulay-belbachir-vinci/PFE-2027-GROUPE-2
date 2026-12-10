-- AQUAGYM
INSERT INTO schedule (activity_id, day_of_week, start_time, end_time)
VALUES
-- Lundi
('f07d1e00-8daa-4bd8-98d0-686bf21cf49b', 1, '13:00', '13:45'),
('f07d1e00-8daa-4bd8-98d0-686bf21cf49b', 1, '13:45', '14:30'),

-- Mardi
('f07d1e00-8daa-4bd8-98d0-686bf21cf49b', 2, '09:45', '10:30'),
('f07d1e00-8daa-4bd8-98d0-686bf21cf49b', 2, '10:30', '11:15'),

-- Jeudi
('f07d1e00-8daa-4bd8-98d0-686bf21cf49b', 4, '10:00', '10:45'),
('f07d1e00-8daa-4bd8-98d0-686bf21cf49b', 4, '10:45', '11:30');


-- AQUABIKE
INSERT INTO schedule (activity_id, day_of_week, start_time, end_time)
VALUES
-- Lundi
('bcbbcb33-7429-4025-9091-048d014e2ff4', 1, '18:30', '19:15'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 1, '19:30', '20:15'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 1, '20:15', '21:00'),

-- Mercredi
('bcbbcb33-7429-4025-9091-048d014e2ff4', 3, '17:45', '18:30'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 3, '18:30', '19:15'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 3, '19:30', '20:15'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 3, '20:15', '21:00'),

-- Vendredi
('bcbbcb33-7429-4025-9091-048d014e2ff4', 5, '12:30', '13:15'),

-- Samedi
('bcbbcb33-7429-4025-9091-048d014e2ff4', 6, '09:00', '09:45'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 6, '09:45', '10:30'),
('bcbbcb33-7429-4025-9091-048d014e2ff4', 6, '10:30', '11:15');