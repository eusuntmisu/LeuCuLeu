import { Router } from "express";
import { pool } from "../db.js";
import { parseId } from "../validation.js";

// Toate rutele de aici sunt în spatele lui requireAuth + requireRol("admin") (vezi app.js)
const router = Router();

// GET /admin/statistici: doar totaluri, fără plățile individuale ale altora
router.get("/statistici", async (req, res) => {
  const [[[utilizatori]], [[plati]], [peCategorii], [peMetode], [[autentificari]]] = await Promise.all([
    pool.query(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(activ), 0) AS activi,
             COALESCE(SUM(NOT activ), 0) AS blocati,
             COALESCE(SUM(totp_activ), 0) AS cu_2fa,
             COALESCE(SUM(created_at >= NOW() - INTERVAL 7 DAY), 0) AS noi_7_zile
      FROM users`),
    pool.query(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(suma), 0) AS suma_totala,
             COALESCE(SUM(tip = 'abonament' AND NOT anulat), 0) AS abonamente_active,
             COALESCE(SUM(anulat), 0) AS anulate,
             COALESCE(SUM(CASE WHEN anulat THEN suma ELSE 0 END), 0) AS suma_economisita
      FROM plati`),
    pool.query(`
      SELECT COALESCE(c.nume, 'Fara categorie') AS nume, COUNT(*) AS nr, SUM(p.suma) AS suma
      FROM plati p LEFT JOIN categorii c ON c.id = p.categorie_id
      GROUP BY c.id, c.nume ORDER BY suma DESC`),
    pool.query(`
      SELECT COALESCE(m.nume, 'Nespecificat') AS nume, COUNT(*) AS nr, SUM(p.suma) AS suma
      FROM plati p LEFT JOIN metode_plata m ON m.id = p.metoda_id
      GROUP BY m.id, m.nume ORDER BY suma DESC`),
    pool.query(`
      SELECT COALESCE(SUM(succes), 0) AS reusite, COALESCE(SUM(NOT succes), 0) AS esuate
      FROM jurnal_autentificari WHERE created_at >= NOW() - INTERVAL 1 DAY`),
  ]);
  res.json({
    utilizatori,
    plati,
    pe_categorii: peCategorii,
    pe_metode: peMetode,
    autentificari_24h: autentificari,
  });
});

// GET /admin/utilizatori
router.get("/utilizatori", async (req, res) => {
  const [rows] = await pool.query(`
    SELECT u.id, u.username, u.nume, u.email, u.rol, u.activ, u.totp_activ, u.created_at,
           COUNT(p.id) AS nr_plati
    FROM users u LEFT JOIN plati p ON p.user_id = u.id
    GROUP BY u.id
    ORDER BY u.id`);
  res.json(rows.map((u) => ({ ...u, activ: Boolean(u.activ), totp_activ: Boolean(u.totp_activ) })));
});

// Adminul nu se poate bloca sau șterge singur
async function tintaValida(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Id invalid" });
    return null;
  }
  if (id === req.user.id) {
    res.status(400).json({ error: "Nu îți poți modifica propriul cont de aici" });
    return null;
  }
  const [rows] = await pool.query("SELECT id, rol FROM users WHERE id = ?", [id]);
  if (rows.length === 0) {
    res.status(404).json({ error: "Utilizatorul nu există" });
    return null;
  }
  return rows[0];
}

// PATCH /admin/utilizatori/:id { activ: true | false }
router.patch("/utilizatori/:id", async (req, res) => {
  const tinta = await tintaValida(req, res);
  if (!tinta) return;
  if (typeof req.body?.activ !== "boolean") {
    return res.status(400).json({ error: "activ trebuie să fie true sau false" });
  }
  await pool.query("UPDATE users SET activ = ? WHERE id = ?", [req.body.activ, tinta.id]);
  res.json({ id: tinta.id, activ: req.body.activ });
});

// DELETE /admin/utilizatori/:id (plățile lui se șterg prin ON DELETE CASCADE)
router.delete("/utilizatori/:id", async (req, res) => {
  const tinta = await tintaValida(req, res);
  if (!tinta) return;
  await pool.query("DELETE FROM users WHERE id = ?", [tinta.id]);
  res.status(204).end();
});

// GET /admin/jurnal: ultimele 100 de încercări de autentificare
router.get("/jurnal", async (req, res) => {
  const [rows] = await pool.query(`
    SELECT j.id, j.identificator, j.succes, j.motiv, j.ip, j.created_at, u.username
    FROM jurnal_autentificari j LEFT JOIN users u ON u.id = j.user_id
    ORDER BY j.id DESC LIMIT 100`);
  res.json(rows.map((r) => ({ ...r, succes: Boolean(r.succes) })));
});

export default router;
