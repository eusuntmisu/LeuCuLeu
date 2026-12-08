import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

router.get("/", async (req, res) => {
  const [rows] = await pool.query("SELECT id, nume FROM categorii ORDER BY nume");
  res.json(rows);
});

export default router;
