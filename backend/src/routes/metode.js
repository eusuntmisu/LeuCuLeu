import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

// GET /metode-plata: Card, Cash, Transfer bancar, Debit direct
router.get("/", async (req, res) => {
  const [rows] = await pool.query("SELECT id, nume FROM metode_plata ORDER BY id");
  res.json(rows);
});

export default router;
