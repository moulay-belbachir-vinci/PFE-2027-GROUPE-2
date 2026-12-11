-- Première migration : schéma initial de KineLine.
-- Chaque migration est exécutée une seule fois par SQLx.


-- Table des utilisateurs de Kineline
CREATE TABLE users (
       id             UUID          PRIMARY KEY,
       first_name     VARCHAR(100)  NOT NULL,
       last_name      VARCHAR(100)  NOT NULL,
       email          VARCHAR(255)  NOT NULL,
       password_hash  TEXT          NOT NULL,
       birth_date     DATE          NOT NULL,
       role           VARCHAR(20)   NOT NULL DEFAULT 'user',
       created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
       updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),

       CONSTRAINT users_email_key  UNIQUE (email),
       CONSTRAINT users_role_check CHECK (role IN ('user', 'student', 'admin'))
);

-- ACTIVITY
CREATE TABLE IF NOT EXISTS activity (
                                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                        name VARCHAR(100) NOT NULL
);

-- SCHEDULE
CREATE TABLE IF NOT EXISTS schedule (
                                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                        activity_id UUID NOT NULL REFERENCES activity(id),

                                        day_of_week SMALLINT NOT NULL,
                                        start_time TIME NOT NULL,
                                        end_time TIME NOT NULL,

                                        active BOOLEAN NOT NULL DEFAULT TRUE,

                                        CHECK (day_of_week BETWEEN 1 AND 7),
                                        CHECK (end_time > start_time),

                                        UNIQUE (activity_id, day_of_week, start_time, end_time)
);

-- CLOSURE
CREATE TABLE IF NOT EXISTS closure (
                                       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                       start_date DATE NOT NULL,
                                       end_date DATE NOT NULL,
                                       reason VARCHAR(150),

                                       CHECK (end_date >= start_date)
);

-- SESSION
CREATE TABLE IF NOT EXISTS session (
                                       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                       schedule_id UUID NOT NULL REFERENCES schedule(id),

                                       start_datetime TIMESTAMP NOT NULL,
                                       end_datetime TIMESTAMP NOT NULL,

                                       capacity INTEGER NOT NULL,
                                       status VARCHAR(20) NOT NULL DEFAULT 'PLANNED',

                                       CHECK (end_datetime > start_datetime),
                                       CHECK (capacity > 0),

                                       UNIQUE (schedule_id, start_datetime)
);