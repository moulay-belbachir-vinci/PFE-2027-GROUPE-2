-- Première migration : schéma initial de KineLine.
-- Chaque migration est exécutée une seule fois par SQLx.

-- ACTIVITE
CREATE TABLE IF NOT EXISTS activite (
                                        id SERIAL PRIMARY KEY,
                                        nom VARCHAR(100) NOT NULL
);

-- HORAIRE
CREATE TABLE IF NOT EXISTS horaire (
                                       id SERIAL PRIMARY KEY,
                                       activite_id INTEGER NOT NULL REFERENCES activite(id),

                                       jour_semaine SMALLINT NOT NULL,
                                       heure_debut TIME NOT NULL,
                                       heure_fin TIME NOT NULL,

                                       active BOOLEAN NOT NULL DEFAULT TRUE,

                                       CHECK (jour_semaine BETWEEN 1 AND 7),
                                       CHECK (heure_fin > heure_debut),

                                       UNIQUE (activite_id, jour_semaine, heure_debut, heure_fin)
);

-- FERMETURE
CREATE TABLE IF NOT EXISTS fermeture (
                                         id SERIAL PRIMARY KEY,
                                         date_debut DATE NOT NULL,
                                         date_fin DATE NOT NULL,
                                         motif VARCHAR(150),

                                         CHECK (date_fin >= date_debut)
);

-- SEANCE
CREATE TABLE IF NOT EXISTS seance (
                                      id SERIAL PRIMARY KEY,
                                      horaire_id INTEGER NOT NULL REFERENCES horaire(id),

                                      date_heure_debut TIMESTAMP NOT NULL,
                                      date_heure_fin TIMESTAMP NOT NULL,

                                      capacite INTEGER NOT NULL,
                                      statut VARCHAR(20) NOT NULL DEFAULT 'PREVUE',

                                      CHECK (date_heure_fin > date_heure_debut),
                                      CHECK (capacite > 0),

                                      UNIQUE (horaire_id, date_heure_debut)
);