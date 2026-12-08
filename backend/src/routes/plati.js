import { Router } from "express";
import { pool } from "../db.js";
import { parseId, valideazaPlata } from "../validation.js";

const router = Router();

// Etapa 11 il inlocuieste cu id-ul din token
const DEMO_USER_ID = 1;

const SELECT_PLATA = `
  SELECT p.id, p.nume, p.tip, p.frecventa, p.suma,
         DATE_FORMAT(p.data, '%Y-%m-%d') AS data,
         p.finalizat, p.anulat, p.categorie_id,
         c.nume AS categorie_nume, p.created_at
  FROM plati p
  LEFT JOIN categorii c ON c.id = p.categorie_id
`;

// MariaDB intoarce BOOLEAN ca 0 sau 1
function mapPlata(row) {
  return { ...row, finalizat: Boolean(row.finalizat), anulat: Boolean(row.anulat) };
}

async function getPlata(id, userId) {
  const [rows] = await pool.query(`${SELECT_PLATA} WHERE p.id = ? AND p.user_id = ?`, [id, userId]);
  return rows.length ? mapPlata(rows[0]) : null;
}

async function loadPlata(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Id invalid" });
    return null;
  }
  const plata = await getPlata(id, DEMO_USER_ID);
  if (!plata) {
    res.status(404).json({ error: "Plata nu exista" });
    return null;
  }
  return plata;
}

router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `${SELECT_PLATA} WHERE p.user_id = ? ORDER BY p.data DESC, p.id DESC`,
    [DEMO_USER_ID]
  );
  res.json(rows.map(mapPlata));
});

router.get("/:id", async (req, res) => {
  const plata = await loadPlata(req, res);
  if (plata) res.json(plata);
});

router.post("/", async (req, res) => {
  const { erori, date } = valideazaPlata(req.body ?? {});
  if (erori.length > 0) {
    return res.status(400).json({ error: erori.join("; ") });
  }
  const [result] = await pool.query(
    `INSERT INTO plati (user_id, categorie_id, nume, tip, frecventa, suma, data, finalizat, anulat)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      DEMO_USER_ID,
      date.categorie_id,
      date.nume,
      date.tip,
      date.frecventa,
      date.suma,
      date.data,
      date.finalizat,
      date.anulat,
    ]
  );
  res.status(201).json(await getPlata(result.insertId, DEMO_USER_ID));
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
    DEMO_USER_ID,
  ]);
  res.json(await getPlata(plata.id, DEMO_USER_ID));
});

router.delete("/:id", async (req, res) => {
  const plata = await loadPlata(req, res);
  if (!plata) return;
  await pool.query("DELETE FROM plati WHERE id = ? AND user_id = ?", [plata.id, DEMO_USER_ID]);
  res.status(204).end();
});

export default router;
