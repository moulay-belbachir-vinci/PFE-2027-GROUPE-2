-- S'assurer que les activités existent sur une base neuve
INSERT INTO activity (name)
SELECT v.name
FROM (VALUES ('Aquagym'), ('Aquabike')) AS v(name)
WHERE NOT EXISTS (
    SELECT 1 FROM activity a WHERE a.name = v.name
);

-- AQUAGYM
INSERT INTO schedule (activity_id, day_of_week, start_time, end_time)
SELECT a.id, v.day_of_week, v.start_time::time, v.end_time::time
FROM activity a
CROSS JOIN (VALUES
    -- Lundi
    (1, '13:00', '13:45'),
    (1, '13:45', '14:30'),
    -- Mardi
    (2, '09:45', '10:30'),
    (2, '10:30', '11:15'),
    -- Jeudi
    (4, '10:00', '10:45'),
    (4, '10:45', '11:30')
) AS v(day_of_week, start_time, end_time)
WHERE a.name = 'Aquagym'
ON CONFLICT (activity_id, day_of_week, start_time, end_time) DO NOTHING;

-- AQUABIKE
INSERT INTO schedule (activity_id, day_of_week, start_time, end_time)
SELECT a.id, v.day_of_week, v.start_time::time, v.end_time::time
FROM activity a
CROSS JOIN (VALUES
    -- Lundi
    (1, '18:30', '19:15'),
    (1, '19:30', '20:15'),
    (1, '20:15', '21:00'),
    -- Mercredi
    (3, '17:45', '18:30'),
    (3, '18:30', '19:15'),
    (3, '19:30', '20:15'),
    (3, '20:15', '21:00'),
    -- Vendredi
    (5, '12:30', '13:15'),
    -- Samedi
    (6, '09:00', '09:45'),
    (6, '09:45', '10:30'),
    (6, '10:30', '11:15')
) AS v(day_of_week, start_time, end_time)
WHERE a.name = 'Aquabike'
ON CONFLICT (activity_id, day_of_week, start_time, end_time) DO NOTHING;
