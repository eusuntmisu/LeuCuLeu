// Limitare simplă, în memorie, a încercărilor eșuate (parolă sau cod 2FA ghicit prin încercări).
// Se resetează la repornirea serverului; pentru proiect este suficient.
const MAX_ESECURI = 10;
const FEREASTRA_MS = 15 * 60 * 1000;

const esecuri = new Map(); // cheie -> { n, pana }

export function esteBlocat(cheie) {
  const e = esecuri.get(cheie);
  if (!e) return false;
  if (Date.now() > e.pana) {
    esecuri.delete(cheie);
    return false;
  }
  return e.n >= MAX_ESECURI;
}

export function inregistreazaEsec(cheie) {
  const e = esecuri.get(cheie);
  if (!e || Date.now() > e.pana) {
    esecuri.set(cheie, { n: 1, pana: Date.now() + FEREASTRA_MS });
  } else {
    e.n += 1;
  }
}

export function reseteaza(cheie) {
  esecuri.delete(cheie);
}
