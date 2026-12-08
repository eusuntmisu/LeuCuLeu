// Datele pe care le vede vizitatorul. Nu stau în baza de date și nu se modifică niciodată pe server:
// vizitatorul se poate "juca" cu ele doar în memoria browserului (vezi frontend/src/sandbox.js).
// [nume, tip, frecventa, suma, data, finalizat, anulat, categorie_id, metoda_id]
const RANDURI = [
  ["Spotify Premium", "abonament", "lunar", 26, "2026-01-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-02-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-03-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-04-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-05-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-06-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-07-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-08-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-09-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-10-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-11-08", true, false, 1, 1],
  ["Spotify Premium", "abonament", "lunar", 26, "2026-12-08", false, false, 1, 1],
  ["Abonament Sala", "abonament", "lunar", 150, "2026-07-01", true, false, 2, 4],
  ["Abonament Sala", "abonament", "lunar", 150, "2026-08-01", true, false, 2, 4],
  ["Abonament Sala", "abonament", "lunar", 150, "2026-09-01", true, false, 2, 4],
  ["Abonament Sala", "abonament", "lunar", 150, "2026-10-01", false, true, 2, 4],
  ["Internet + TV", "abonament", "trimestrial", 135, "2026-03-20", true, false, 6, 4],
  ["Internet + TV", "abonament", "trimestrial", 135, "2026-06-20", true, false, 6, 4],
  ["Internet + TV", "abonament", "trimestrial", 135, "2026-09-20", true, false, 6, 4],
  ["Licenta Office 365", "abonament", "anual", 349, "2026-02-14", true, false, 3, 1],
  ["Factura curent", "onetime", "none", 185.4, "2026-10-22", true, false, 6, 3],
  ["Factura curent", "onetime", "none", 212.75, "2026-11-22", false, false, 6, 3],
  ["Cumparaturi Kaufland", "onetime", "none", 320.5, "2026-11-03", true, false, 4, 1],
  ["Cumparaturi Kaufland", "onetime", "none", 287.9, "2026-12-02", true, false, 4, 2],
  ["Bilet tren Bucuresti-Brasov", "onetime", "none", 74, "2026-08-15", true, false, 5, 1],
  ["Revizie masina", "onetime", "none", 890, "2026-05-30", true, false, 5, 3],
  ["Cadou ziua mamei", "onetime", "none", 250, "2026-04-11", true, false, 4, 2],
];

export const PLATI_DEMO = RANDURI.map(
  ([nume, tip, frecventa, suma, data, finalizat, anulat, categorie_id, metoda_id], i) => ({
    id: i + 1,
    nume,
    tip,
    frecventa,
    suma,
    data,
    finalizat,
    anulat,
    categorie_id,
    metoda_id,
    created_at: `${data}T09:00:00.000Z`,
  })
);
