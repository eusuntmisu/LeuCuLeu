import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaPlata } from "../validation.js";
import { blocheazaVizitatorLaScriere } from "../middleware/auth.js";
import { PLATI_DEMO } from "../demoData.js";

const router = Router();

// Regula de proprietate: fiecare interogare filtrează după req.user.id,
// adică după id-ul din token, niciodată după un user_id trimis de client.

// Toate rutele de aici sunt deja în spatele lui requireAuth (vezi app.js).
// Vizitatorul primește doar GET, pe datele demo.
router.use(blocheazaVizitatorLaScriere);

const SELECT_PLATA = `
  SELECT p.id, p.nume, p.tip, p.frecventa, p.suma,
         DATE_FORMAT(p.data, '%Y-%m-%d') AS data,
         p.finalizat, p.anulat, p.categorie_id,
         c.nume AS categorie_nume,
         p.metoda_id, m.nume AS metoda_nume,
         p.created_at
  FROM plati p
  LEFT JOIN categorii c ON c.id = p.categorie_id
  LEFT JOIN metode_plata m ON m.id = p.metoda_id
`;

// MariaDB intoarce BOOLEAN ca 0 sau 1
function mapPlata(row) {
  return { ...row, finalizat: Boolean(row.finalizat), anulat: Boolean(row.anulat) };
}

async function getPlata(id, userId) {
  const [rows] = await pool.query(`${SELECT_PLATA} WHERE p.id = ? AND p.user_id = ?`, [id, userId]);
  return rows.length ? mapPlata(rows[0]) : null;
}

// Datele demo, cu numele categoriilor și metodelor luate din baza de date
async function platiDemo() {
  const [[categorii], [metode]] = await Promise.all([
    pool.query("SELECT id, nume FROM categorii"),
    pool.query("SELECT id, nume FROM metode_plata"),
  ]);
  const numeCategorie = new Map(categorii.map((c) => [c.id, c.nume]));
  const numeMetoda = new Map(metode.map((m) => [m.id, m.nume]));
  return PLATI_DEMO.map((p) => ({
    ...p,
    categorie_id: numeCategorie.has(p.categorie_id) ? p.categorie_id : null,
    categorie_nume: numeCategorie.get(p.categorie_id) ?? null,
    metoda_nume: numeMetoda.get(p.metoda_id) ?? null,
  })).sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
}

async function loadPlata(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Id invalid" });
    return null;
  }
  const plata =
    req.user.rol === "vizitator"
      ? (await platiDemo()).find((p) => p.id === id) ?? null
      : await getPlata(id, req.user.id);
  // 404 și pentru plata altui utilizator: nu confirmăm nici măcar că există
  if (!plata) {
    res.status(404).json({ error: "Plata nu exista" });
    return null;
  }
  return plata;
}

router.get("/", async (req, res) => {
  if (req.user.rol === "vizitator") return res.json(await platiDemo());
  const [rows] = await pool.query(
    `${SELECT_PLATA} WHERE p.user_id = ? ORDER BY p.data DESC, p.id DESC`,
    [req.user.id]
  );
  res.json(rows.map(mapPlata));
});

router.get("/:id", async (req, res) => {
  const plata = await loadPlata(req, res);
  if (plata) res.json(plata);
});

router.post("/", async (req, res) => {
  // un user_id trimis în corp este ignorat: valideazaPlata păstrează doar câmpurile cunoscute
  const { erori, date } = valideazaPlata(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const [result] = await pool.query(
    `INSERT INTO plati (user_id, categorie_id, metoda_id, nume, tip, frecventa, suma, data, finalizat, anulat)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      date.categorie_id,
      date.metoda_id,
      date.nume,
      date.tip,
      date.frecventa,
      date.suma,
      date.data,
      date.finalizat,
      date.anulat,
    ]
  );
  res.status(201).json(await getPlata(result.insertId, req.user.id));
});

router.patch("/:id", async (req, res) => {
  const plata = await loadPlata(req, res);
  if (!plata) return;

  const { erori, date } = valideazaPlata(req.body ?? {}, { partial: true, existenta: plata });
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }

  // numele coloanelor vin din cheile acceptate de valideazaPlata, nu din ce trimite clientul
  const coloane = Object.keys(date);
  if (coloane.length === 0) {
    return res.status(400).json({ error: "Nimic de actualizat" });
  }
  const set = coloane.map((col) => `${col} = ?`).join(", ");
  await pool.query(`UPDATE plati SET ${set} WHERE id = ? AND user_id = ?`, [
    ...coloane.map((col) => date[col]),
    plata.id,
    req.user.id,
  ]);
  res.json(await getPlata(plata.id, req.user.id));
});

router.delete("/:id", async (req, res) => {
  const plata = await loadPlata(req, res);
  if (!plata) return;
  await pool.query("DELETE FROM plati WHERE id = ? AND user_id = ?", [plata.id, req.user.id]);
  res.status(204).end();
});

export default router;
