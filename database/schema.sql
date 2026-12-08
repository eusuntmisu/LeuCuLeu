-- Schema LeuCuLeu, Etapa 10. Ruleaza automat la prima pornire a containerului.
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS leuculeu
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE leuculeu;

DROP TABLE IF EXISTS plati;
DROP TABLE IF EXISTS categorii;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  parola_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorii (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE plati (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  categorie_id INT UNSIGNED NULL,
  nume VARCHAR(100) NOT NULL,
  tip ENUM('abonament', 'onetime') NOT NULL DEFAULT 'abonament',
  frecventa ENUM('lunar', 'trimestrial', 'anual', 'none') NOT NULL DEFAULT 'lunar',
  suma DECIMAL(10, 2) NOT NULL,
  data DATE NOT NULL,
  finalizat BOOLEAN NOT NULL DEFAULT FALSE,
  anulat BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_plati_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_plati_categorie
    FOREIGN KEY (categorie_id) REFERENCES categorii (id) ON DELETE SET NULL,
  INDEX idx_plati_user (user_id)
);

INSERT INTO categorii (id, nume) VALUES
  (1, 'Divertisment'),
  (2, 'Sanatate'),
  (3, 'Productivitate'),
  (4, 'Cumparaturi'),
  (5, 'Transport'),
  (6, 'Utilitati');

-- Utilizator demo; autentificarea vine in Etapa 11
INSERT INTO users (id, nume, email, parola_hash)
VALUES (1, 'Utilizator Demo', 'demo@leuculeu.local', 'not-set-until-s11');

INSERT INTO plati (user_id, categorie_id, nume, tip, frecventa, suma, data, finalizat, anulat) VALUES
  (1, 1, 'Spotify Family', 'abonament', 'lunar', 60, '2026-09-12', TRUE, FALSE),
  (1, 1, 'Spotify Family', 'abonament', 'lunar', 60, '2026-10-12', TRUE, FALSE),
  (1, 1, 'Spotify Family', 'abonament', 'lunar', 60, '2026-11-12', TRUE, FALSE),
  (1, 2, 'Abonament Sala', 'abonament', 'lunar', 180, '2026-10-05', TRUE, FALSE),
  (1, 2, 'Abonament Sala', 'abonament', 'lunar', 180, '2026-11-05', FALSE, TRUE),
  (1, 3, 'Licenta GitHub Pro', 'abonament', 'anual', 450, '2026-03-15', TRUE, FALSE),
  (1, 4, 'Cumparaturi Supermarket', 'onetime', 'none', 250.50, '2026-09-28', TRUE, FALSE),
  (1, NULL, 'Asigurare Masina', 'onetime', 'none', 1200, '2026-10-15', TRUE, FALSE),
  (1, 1, 'Netflix', 'abonament', 'lunar', 50, '2026-11-10', FALSE, FALSE);
