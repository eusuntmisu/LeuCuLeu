// "Cutia cu nisip" a vizitatorului: datele demo vin de la server (GET /plati, cu token de vizitator),
// apoi adăugarea, bifarea, editarea și ștergerea se fac DOAR aici, în memorie.
// Serverul refuză oricum orice modificare de la un vizitator (403).
// La reîncărcarea paginii sau la ieșire, totul revine la datele demo.

let stare = null; // { plati, categorii, metode, urmatorulId }
let incarcare = null;

function reseteaza() {
  stare = null;
  incarcare = null;
}
export { reseteaza };

async function asiguraDate(request) {
  if (stare) return stare;
  if (!incarcare) {
    incarcare = Promise.all([request("/plati"), request("/categorii"), request("/metode-plata")])
      .then(([plati, categorii, metode]) => {
        stare = { plati, categorii, metode, urmatorulId: 100000 };
        return stare;
      })
      .finally(() => {
        incarcare = null;
      });
  }
  return incarcare;
}

function cuNume(s, plata) {
  return {
    ...plata,
    categorie_nume: s.categorii.find((c) => c.id === plata.categorie_id)?.nume ?? null,
    metoda_nume: s.metode.find((m) => m.id === plata.metoda_id)?.nume ?? null,
  };
}

function cauta(s, id) {
  const plata = s.plati.find((p) => p.id === Number(id));
  if (!plata) throw new Error("Plata nu exista");
  return plata;
}

const copie = (p) => ({ ...p });

export async function lista(request) {
  const s = await asiguraDate(request);
  return s.plati.map(copie);
}

export async function gaseste(request, id) {
  const s = await asiguraDate(request);
  return copie(cauta(s, id));
}

export async function adauga(request, date) {
  const s = await asiguraDate(request);
  const plata = cuNume(s, {
    tip: "abonament",
    frecventa: "lunar",
    finalizat: false,
    anulat: false,
    categorie_id: null,
    metoda_id: null,
    ...date,
    id: s.urmatorulId++,
    created_at: new Date().toISOString(),
  });
  s.plati = [plata, ...s.plati];
  return copie(plata);
}

export async function modifica(request, id, modificari) {
  const s = await asiguraDate(request);
  const actualizata = cuNume(s, { ...cauta(s, id), ...modificari });
  s.plati = s.plati.map((p) => (p.id === actualizata.id ? actualizata : p));
  return copie(actualizata);
}

export async function sterge(request, id) {
  const s = await asiguraDate(request);
  cauta(s, id);
  s.plati = s.plati.filter((p) => p.id !== Number(id));
  return null;
}
