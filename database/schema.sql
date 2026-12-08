-- Schema LeuCuLeu, Etapa 11. Ruleaza automat la prima pornire a containerului.
-- Resetare: docker compose down -v, apoi docker compose up -d
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS leuculeu
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE leuculeu;

DROP TABLE IF EXISTS jurnal_autentificari;
DROP TABLE IF EXISTS plati;
DROP TABLE IF EXISTS metode_plata;
DROP TABLE IF EXISTS categorii;
DROP TABLE IF EXISTS users;

-- Utilizatorii cu cont. Vizitatorii NU au rand aici: primesc doar un token de vizitator.
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(30) NOT NULL UNIQUE,
  nume VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  parola_hash VARCHAR(255) NOT NULL,          -- bcrypt, niciodata parola in clar
  rol ENUM('admin', 'utilizator') NOT NULL DEFAULT 'utilizator',
  activ BOOLEAN NOT NULL DEFAULT TRUE,         -- FALSE = cont blocat de admin
  totp_secret VARCHAR(64) NULL,                -- secretul Google Authenticator (base32)
  totp_activ BOOLEAN NOT NULL DEFAULT FALSE,   -- 2FA confirmat cu un cod corect
  demo BOOLEAN NOT NULL DEFAULT FALSE,         -- cont demo comun: nu poate activa 2FA
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorii (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE metode_plata (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE plati (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  categorie_id INT UNSIGNED NULL,
  metoda_id INT UNSIGNED NULL,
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
  CONSTRAINT fk_plati_metoda
    FOREIGN KEY (metoda_id) REFERENCES metode_plata (id) ON DELETE SET NULL,
  INDEX idx_plati_user (user_id)
);

-- Fiecare incercare de autentificare (reusita sau nu); o vede doar adminul
CREATE TABLE jurnal_autentificari (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,                   -- NULL daca identificatorul nu exista
  identificator VARCHAR(255) NOT NULL,         -- ce a scris in campul de login
  succes BOOLEAN NOT NULL,
  motiv VARCHAR(50) NOT NULL,                  -- ok, date_gresite, cont_blocat, 2fa_gresit ...
  ip VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_jurnal_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  INDEX idx_jurnal_data (created_at)
);

INSERT INTO categorii (id, nume) VALUES
  (1, 'Divertisment'),
  (2, 'Sanatate'),
  (3, 'Productivitate'),
  (4, 'Cumparaturi'),
  (5, 'Transport'),
  (6, 'Utilitati');

INSERT INTO metode_plata (id, nume) VALUES
  (1, 'Card'),
  (2, 'Cash'),
  (3, 'Transfer bancar'),
  (4, 'Debit direct');

-- Conturi (hash bcrypt, cost 10):
--   misu  / misu@gmail.com         parola: sunt misu   (admin, 2FA se configureaza la primul login)
--   ana   / ana@leuculeu.local     parola: parola123
--   bogdan/ bogdan@leuculeu.local  parola: parola123
-- ana si bogdan sunt conturi demo comune: daca cineva le-ar activa 2FA, ceilalti n-ar mai putea intra
INSERT INTO users (id, username, nume, email, parola_hash, rol, demo) VALUES
  (1, 'misu', 'Misu', 'misu@gmail.com',
   '$2b$10$U47D6lnHsxMzPbkx2apFbO1l4gB50oP9DdPRnDb8x5WQ0ZZl73wpW', 'admin', FALSE),
  (2, 'ana', 'Ana Demo', 'ana@leuculeu.local',
   '$2b$10$T6kKQ.kG8TjIY9JycBn.xu8K2r070T3xDjJNl2AAjmlLFfl3eBTwu', 'utilizator', TRUE),
  (3, 'bogdan', 'Bogdan Demo', 'bogdan@leuculeu.local',
   '$2b$10$T6kKQ.kG8TjIY9JycBn.xu8K2r070T3xDjJNl2AAjmlLFfl3eBTwu', 'utilizator', TRUE);

-- Date diferite pentru fiecare utilizator, ca separarea sa se vada
INSERT INTO plati (user_id, categorie_id, metoda_id, nume, tip, frecventa, suma, data, finalizat, anulat) VALUES
  (2, 1, 1, 'Spotify Family', 'abonament', 'lunar', 60, '2026-09-12', TRUE, FALSE),
  (2, 1, 1, 'Spotify Family', 'abonament', 'lunar', 60, '2026-10-12', TRUE, FALSE),
  (2, 1, 1, 'Spotify Family', 'abonament', 'lunar', 60, '2026-11-12', TRUE, FALSE),
  (2, 2, 4, 'Abonament Sala', 'abonament', 'lunar', 180, '2026-10-05', TRUE, FALSE),
  (2, 2, 4, 'Abonament Sala', 'abonament', 'lunar', 180, '2026-11-05', FALSE, TRUE),
  (2, 3, 1, 'Licenta GitHub Pro', 'abonament', 'anual', 450, '2026-03-15', TRUE, FALSE),
  (2, 4, 2, 'Cumparaturi Supermarket', 'onetime', 'none', 250.50, '2026-09-28', TRUE, FALSE),
  (3, 5, 3, 'Asigurare Masina', 'onetime', 'none', 1200, '2026-10-15', TRUE, FALSE),
  (3, 1, 1, 'Netflix', 'abonament', 'lunar', 50, '2026-11-10', FALSE, FALSE),
  (3, 6, 4, 'Factura curent', 'onetime', 'none', 210, '2026-11-20', FALSE, FALSE);
