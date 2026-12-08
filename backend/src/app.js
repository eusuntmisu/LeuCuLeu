import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import platiRouter from "./routes/plati.js";
import categoriiRouter from "./routes/categorii.js";
import metodeRouter from "./routes/metode.js";
import authRouter from "./routes/auth.js";
import adminRouter from "./routes/admin.js";
import { requireAuth, requireRol } from "./middleware/auth.js";

const app = express();

// CORS: browserul blochează cererile de pe :5173 către :3001
// dacă serverul nu spune explicit că le permite.
// credentials: true -> browserul trimite cookie-ul cu token-ul
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173", credentials: true }));

// Transformă corpul JSON al cererii în req.body
app.use(express.json({ limit: "20kb" }));
// Citește cookie-urile în req.cookies
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Publice: înregistrare, autentificare, vizitator, ieșire
app.use("/auth", authRouter);

// Tot ce e mai jos cere un token valid (cont sau vizitator)
app.use("/plati", requireAuth, platiRouter);
app.use("/categorii", requireAuth, categoriiRouter);
app.use("/metode-plata", requireAuth, metodeRouter);
app.use("/admin", requireAuth, requireRol("admin"), adminRouter);

// Rută necunoscută
app.use((req, res) => {
  res.status(404).json({ error: "Ruta nu există" });
});

// Tratare centralizată a erorilor (Express 5 trimite aici și erorile async).
// Express o recunoaște după cei patru parametri, deci next rămâne chiar dacă nu e folosit.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // cheie straina invalida, de exemplu categorie_id sau metoda_id inexistent
  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    const mesaj = /fk_plati_metoda/.test(err.sqlMessage) ? "Metoda de plata nu exista" : "Categoria nu exista";
    return res.status(400).json({ error: mesaj });
  }
  console.error(err);
  // JSON stricat în corpul cererii vine de la express.json() cu status 400
  const status = err.status || 500;
  const mesaj = err.type === "entity.parse.failed" ? "Corpul cererii nu este JSON valid" : err.message;
  res.status(status).json({ error: status === 500 ? "Eroare internă" : mesaj });
});

export default app;
