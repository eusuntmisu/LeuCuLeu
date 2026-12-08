import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { pool } from "../db.js";
import {
  COOKIE_2FA,
  COOKIE_SESIUNE,
  optiuniCookie,
  requireAuth,
  requireRol,
  verificaJwt,
} from "../middleware/auth.js";
import { genereazaSecret, uriOtpauth, verificaCod } from "../totp.js";
import { esteBlocat, inregistreazaEsec, reseteaza } from "../limitator.js";

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9_.]{3,30}$/;
const PAROLA_MIN = 8;
const PAROLA_MAX = 72; // bcrypt ignoră ce trece de 72 de octeți
const BCRYPT_COST = 10;
const DURATA_2FA = "5m";
const MESAJ_LOGIN_GRESIT = "Utilizator/email sau parolă greșită";
// Hash fals: la un cont inexistent tot se face o comparație bcrypt, ca timpul de răspuns
// să nu dezvăluie dacă emailul există
const HASH_FALS = bcrypt.hashSync("nu-exista-un-astfel-de-cont", BCRYPT_COST);

// ---------- token-uri și cookie-uri ----------

function msPanaLa(token) {
  return jwt.decode(token).exp * 1000 - Date.now();
}

// tineMinte = false: token de 2h și cookie de sesiune (dispare când se închide browserul)
// tineMinte = true:  token de 30 de zile și cookie păstrat tot atâtea zile
function creeazaSesiune(res, user, { mfa = false, tineMinte = false } = {}) {
  const durata = tineMinte
    ? process.env.JWT_REMEMBER_EXPIRES_IN || "30d"
    : process.env.JWT_EXPIRES_IN || "2h";
  const token = jwt.sign(
    { sub: user.id, email: user.email, rol: user.rol, mfa, tm: tineMinte, scop: "sesiune" },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: durata }
  );
  res.clearCookie(COOKIE_2FA, optiuniCookie());
  res.cookie(COOKIE_SESIUNE, token, optiuniCookie(tineMinte ? msPanaLa(token) : undefined));
  return token;
}

function creeazaPas2fa(res, user, tineMinte) {
  const token = jwt.sign({ sub: user.id, tm: tineMinte, scop: "2fa" }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: DURATA_2FA,
  });
  res.cookie(COOKIE_2FA, token, optiuniCookie(msPanaLa(token)));
}

// Hash-ul parolei și secretul 2FA nu pleacă niciodată către client
function userPublic(user) {
  return {
    id: user.id,
    username: user.username,
    nume: user.nume,
    email: user.email,
    rol: user.rol,
    totp_activ: Boolean(user.totp_activ),
    demo: Boolean(user.demo),
  };
}

async function jurnal(req, { userId = null, identificator, succes, motiv }) {
  await pool.query(
    "INSERT INTO jurnal_autentificari (user_id, identificator, succes, motiv, ip) VALUES (?, ?, ?, ?, ?)",
    [userId, String(identificator).slice(0, 255), succes, motiv, req.ip ?? null]
  );
}

// Din email: "Ion.Pop@x.ro" -> "ion.pop", apoi "ion.pop2" dacă e ocupat
async function usernameDinEmail(email) {
  let baza = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 25);
  if (baza.length < 3) baza = `user${baza}`;
  for (let i = 0; i < 1000; i++) {
    const candidat = i === 0 ? baza : `${baza}${i + 1}`;
    const [rows] = await pool.query("SELECT 1 FROM users WHERE username = ?", [candidat]);
    if (rows.length === 0) return candidat;
  }
  return `${baza}${Date.now()}`;
}

// Utilizatorul din cookie-ul de 2FA (după parolă corectă, înainte de cod)
async function userDinPas2fa(req) {
  const token = req.cookies?.[COOKIE_2FA];
  if (!token) return null;
  try {
    const payload = verificaJwt(token);
    if (payload.scop !== "2fa") return null;
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? AND activ = TRUE", [payload.sub]);
    if (!rows[0]) return null;
    return { ...rows[0], tineMinte: Boolean(payload.tm) };
  } catch {
    return null;
  }
}

// Conturile demo sunt folosite de mai multe persoane: 2FA le-ar bloca pentru ceilalți
function refuzaDemo(req, res) {
  if (!req.user.demo) return false;
  res.status(403).json({ error: "Conturile demo nu pot activa autentificarea în doi pași" });
  return true;
}

async function qrPentru(user, secret) {
  const uri = uriOtpauth(secret, user.email);
  return { secret, uri, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) };
}

// ---------- înregistrare / autentificare ----------

// POST /auth/register  { nume, username?, email, parola }
// username e opțional pentru compatibilitate cu verificarea automată; formularul îl cere.
router.post("/register", async (req, res) => {
  const nume = String(req.body?.nume ?? "").trim();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const parola = String(req.body?.parola ?? "");
  const usernameTrimis = String(req.body?.username ?? "").trim().toLowerCase();

  if (!nume) return res.status(400).json({ error: "Numele este obligatoriu" });
  if (nume.length > 100) return res.status(400).json({ error: "Numele are maximum 100 de caractere" });
  if (!EMAIL_RE.test(email) || email.length > 255) return res.status(400).json({ error: "Email invalid" });
  if (usernameTrimis && !USERNAME_RE.test(usernameTrimis)) {
    return res.status(400).json({
      error: "Numele de utilizator are 3-30 caractere: litere mici, cifre, punct sau _",
    });
  }
  if (parola.length < PAROLA_MIN) {
    return res.status(400).json({ error: `Parola trebuie să aibă minimum ${PAROLA_MIN} caractere` });
  }
  if (Buffer.byteLength(parola) > PAROLA_MAX) {
    return res.status(400).json({ error: `Parola are maximum ${PAROLA_MAX} de caractere` });
  }

  const username = usernameTrimis || (await usernameDinEmail(email));
  const parolaHash = await bcrypt.hash(parola, BCRYPT_COST);
  try {
    // rolul nu vine niciodată de la client: orice cont nou e "utilizator"
    const [result] = await pool.query(
      "INSERT INTO users (username, nume, email, parola_hash, rol) VALUES (?, ?, ?, ?, 'utilizator')",
      [username, nume, email, parolaHash]
    );
    const user = { id: result.insertId, username, nume, email, rol: "utilizator", totp_activ: false };
    const token = creeazaSesiune(res, user);
    res.status(201).json({ token, user: userPublic(user) });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      const mesaj = /username/.test(err.sqlMessage)
        ? "Numele de utilizator este deja folosit"
        : "Există deja un cont cu acest email";
      return res.status(409).json({ error: mesaj });
    }
    throw err;
  }
});

// POST /auth/login  { email | username | identificator, parola, tineMinte? }
// Câmpul acceptă fie emailul, fie numele de utilizator.
router.post("/login", async (req, res) => {
  const tineMinte = req.body?.tineMinte === true;
  const identificator = String(
    req.body?.identificator ?? req.body?.email ?? req.body?.username ?? ""
  )
    .trim()
    .toLowerCase();
  const parola = String(req.body?.parola ?? "");
  const cheieLimita = `login:${req.ip}:${identificator}`;

  if (esteBlocat(cheieLimita)) {
    return res.status(429).json({ error: "Prea multe încercări. Încearcă din nou peste 15 minute." });
  }

  const [rows] = await pool.query(
    "SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1",
    [identificator, identificator]
  );
  const user = rows[0];

  // Același mesaj pentru cont inexistent și pentru parolă greșită
  const ok = await bcrypt.compare(parola, user ? user.parola_hash : HASH_FALS);
  if (!user || !ok) {
    inregistreazaEsec(cheieLimita);
    await jurnal(req, { userId: user?.id, identificator, succes: false, motiv: "date_gresite" });
    return res.status(401).json({ error: MESAJ_LOGIN_GRESIT });
  }
  reseteaza(cheieLimita);

  if (!user.activ) {
    await jurnal(req, { userId: user.id, identificator, succes: false, motiv: "cont_blocat" });
    return res.status(403).json({ error: "Contul este blocat. Contactează administratorul." });
  }

  // Adminul are 2FA obligatoriu; ceilalți doar dacă l-au activat
  if (user.totp_activ || user.rol === "admin") {
    creeazaPas2fa(res, user, tineMinte);
    await jurnal(req, { userId: user.id, identificator, succes: true, motiv: "parola_ok_astept_2fa" });
    return res.json({ pas: user.totp_activ ? "2fa" : "configurare-2fa" });
  }

  const token = creeazaSesiune(res, user, { tineMinte });
  await jurnal(req, { userId: user.id, identificator, succes: true, motiv: "ok" });
  res.json({ token, user: userPublic(user) });
});

// POST /auth/vizitator: sesiune de doar citire, fără cont în baza de date
router.post("/vizitator", (req, res) => {
  const token = jwt.sign({ sub: "vizitator", rol: "vizitator", scop: "sesiune" }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "2h",
  });
  res.clearCookie(COOKIE_2FA, optiuniCookie());
  res.cookie(COOKIE_SESIUNE, token, optiuniCookie(msPanaLa(token)));
  res.json({ user: { id: null, nume: "Vizitator", rol: "vizitator" } });
});

// POST /auth/logout
router.post("/logout", (req, res) => {
  res.clearCookie(COOKIE_SESIUNE, optiuniCookie());
  res.clearCookie(COOKIE_2FA, optiuniCookie());
  res.status(204).end();
});

// GET /auth/me (verifică token-ul și întoarce utilizatorul curent)
router.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

// ---------- 2FA în timpul autentificării (după parolă) ----------

// POST /auth/2fa/configurare: adminul la primul login primește codul QR
router.post("/2fa/configurare", async (req, res) => {
  const user = await userDinPas2fa(req);
  if (!user) return res.status(401).json({ error: "Sesiunea de autentificare a expirat. Reia autentificarea." });
  if (user.totp_activ) return res.status(409).json({ error: "2FA este deja configurat" });

  // păstrează secretul dacă pagina e reîncărcată, ca un QR deja scanat să rămână valabil
  const secret = user.totp_secret || genereazaSecret();
  if (!user.totp_secret) {
    await pool.query("UPDATE users SET totp_secret = ? WHERE id = ?", [secret, user.id]);
  }
  res.json(await qrPentru(user, secret));
});

// POST /auth/2fa/verifica { cod }: codul din aplicație -> sesiune completă
router.post("/2fa/verifica", async (req, res) => {
  const user = await userDinPas2fa(req);
  if (!user) return res.status(401).json({ error: "Sesiunea de autentificare a expirat. Reia autentificarea." });

  const cheieLimita = `2fa:${user.id}`;
  if (esteBlocat(cheieLimita)) {
    return res.status(429).json({ error: "Prea multe coduri greșite. Încearcă din nou peste 15 minute." });
  }

  const cod = String(req.body?.cod ?? "").replace(/\s/g, "");
  if (!verificaCod(user.totp_secret, cod)) {
    inregistreazaEsec(cheieLimita);
    await jurnal(req, { userId: user.id, identificator: user.email, succes: false, motiv: "2fa_gresit" });
    return res.status(401).json({ error: "Cod incorect" });
  }
  reseteaza(cheieLimita);

  if (!user.totp_activ) {
    await pool.query("UPDATE users SET totp_activ = TRUE WHERE id = ?", [user.id]);
    user.totp_activ = 1;
  }
  const token = creeazaSesiune(res, user, { mfa: true, tineMinte: user.tineMinte });
  await jurnal(req, { userId: user.id, identificator: user.email, succes: true, motiv: "ok_2fa" });
  res.json({ token, user: userPublic(user) });
});

// ---------- 2FA din pagina Cont (utilizator deja autentificat) ----------

const doarCuCont = [requireAuth, requireRol("admin", "utilizator")];

// POST /auth/cont/2fa: generează un secret nou și întoarce QR-ul
router.post("/cont/2fa", doarCuCont, async (req, res) => {
  if (refuzaDemo(req, res)) return;
  if (req.user.totp_activ) return res.status(409).json({ error: "2FA este deja activ" });
  const secret = genereazaSecret();
  await pool.query("UPDATE users SET totp_secret = ? WHERE id = ?", [secret, req.user.id]);
  res.json(await qrPentru(req.user, secret));
});

// POST /auth/cont/2fa/activeaza { cod }
router.post("/cont/2fa/activeaza", doarCuCont, async (req, res) => {
  if (refuzaDemo(req, res)) return;
  const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
  const user = rows[0];
  if (user.totp_activ) return res.status(409).json({ error: "2FA este deja activ" });
  if (!verificaCod(user.totp_secret, String(req.body?.cod ?? "").replace(/\s/g, ""))) {
    return res.status(400).json({ error: "Cod incorect" });
  }
  await pool.query("UPDATE users SET totp_activ = TRUE WHERE id = ?", [user.id]);
  user.totp_activ = 1;
  creeazaSesiune(res, user, { mfa: true, tineMinte: req.tineMinte });
  res.json({ user: userPublic(user) });
});

// POST /auth/cont/2fa/dezactiveaza { cod }: adminul nu poate renunța la 2FA
router.post("/cont/2fa/dezactiveaza", doarCuCont, async (req, res) => {
  if (req.user.rol === "admin") {
    return res.status(403).json({ error: "Pentru admin, 2FA este obligatoriu" });
  }
  const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
  const user = rows[0];
  if (!user.totp_activ) return res.status(409).json({ error: "2FA nu este activ" });
  if (!verificaCod(user.totp_secret, String(req.body?.cod ?? "").replace(/\s/g, ""))) {
    return res.status(400).json({ error: "Cod incorect" });
  }
  await pool.query("UPDATE users SET totp_activ = FALSE, totp_secret = NULL WHERE id = ?", [user.id]);
  user.totp_activ = 0;
  res.json({ user: userPublic(user) });
});

export default router;
