import { Router } from "express";
import { pool } from "../db.js";
import { requireRol } from "../middleware/auth.js";
import { parseId } from "../validation.js";

const router = Router();
const NUME_MAX = 50;

// Oricine e autentificat (inclusiv vizitatorul) poate citi categoriile
router.get("/", async (req, res) => {
  const [rows] = await pool.query("SELECT id, nume FROM categorii ORDER BY nume");
  res.json(rows);
});

// Restul doar pentru admin
router.use(requireRol("admin"));

function valideazaNume(body) {
  const nume = String(body?.nume ?? "").trim();
  if (!nume) return { eroare: "Numele categoriei este obligatoriu" };
  if (nume.length > NUME_MAX) return { eroare: `Numele are maximum ${NUME_MAX} de caractere` };
  return { nume };
}

function duplicat(err, res) {
  if (err.code === "ER_DUP_ENTRY") {
    res.status(409).json({ error: "Există deja o categorie cu acest nume" });
    return true;
  }
  return false;
}

router.post("/", async (req, res) => {
  const { nume, eroare } = valideazaNume(req.body);
  if (eroare) return res.status(400).json({ error: eroare });
  try {
    const [result] = await pool.query("INSERT INTO categorii (nume) VALUES (?)", [nume]);
    res.status(201).json({ id: result.insertId, nume });
  } catch (err) {
    if (!duplicat(err, res)) throw err;
  }
});

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Id invalid" });
  const { nume, eroare } = valideazaNume(req.body);
  if (eroare) return res.status(400).json({ error: eroare });
  try {
    const [result] = await pool.query("UPDATE categorii SET nume = ? WHERE id = ?", [nume, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: "Categoria nu exista" });
    res.json({ id, nume });
  } catch (err) {
    if (!duplicat(err, res)) throw err;
  }
});

// Plățile din categoria ștearsă rămân, fără categorie (ON DELETE SET NULL)
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Id invalid" });
  const [result] = await pool.query("DELETE FROM categorii WHERE id = ?", [id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: "Categoria nu exista" });
  res.status(204).end();
});

export default router;
