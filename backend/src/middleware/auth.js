import jwt from "jsonwebtoken";
import { pool } from "../db.js";

// Token-ul stă într-un cookie httpOnly: JavaScript-ul din pagină nu îl poate citi,
// deci un script injectat (XSS) nu îl poate fura, cum ar putea din localStorage.
export const COOKIE_SESIUNE = "leuculeu_sesiune";
// Token scurt, emis după parolă corectă, care permite DOAR pasul de 2FA
export const COOKIE_2FA = "leuculeu_2fa";

export function optiuniCookie(maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: "strict", // browserul nu trimite cookie-ul din alte site-uri (protecție CSRF)
    secure: process.env.NODE_ENV === "production", // doar HTTPS în producție
    path: "/",
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
  };
}

// Acceptă și antetul "Authorization: Bearer <token>" (pentru curl și verificarea automată),
// dar frontend-ul folosește doar cookie-ul.
function citesteToken(req) {
  const [tip, token] = (req.headers.authorization || "").split(" ");
  if (tip === "Bearer" && token) return token;
  return req.cookies?.[COOKIE_SESIUNE] || null;
}

export function verificaJwt(token) {
  return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
}

// Protejează rutele: fără token valid de sesiune răspunde 401
export async function requireAuth(req, res, next) {
  const token = citesteToken(req);
  if (!token) {
    return res.status(401).json({ error: "Autentificare necesară" });
  }

  let payload;
  try {
    payload = verificaJwt(token);
  } catch {
    return res.status(401).json({ error: "Token invalid sau expirat" });
  }
  // un token de 2FA nu este o sesiune
  if (payload.scop !== "sesiune") {
    return res.status(401).json({ error: "Token invalid sau expirat" });
  }

  if (payload.rol === "vizitator") {
    req.user = { id: null, rol: "vizitator", nume: "Vizitator" };
    return next();
  }

  // Rolul și starea contului se citesc din baza de date la fiecare cerere:
  // un cont blocat sau șters de admin pierde accesul imediat, nu la expirarea token-ului.
  const [rows] = await pool.query(
    "SELECT id, username, nume, email, rol, activ, totp_activ, demo FROM users WHERE id = ?",
    [payload.sub]
  );
  const user = rows[0];
  if (!user || !user.activ) {
    return res.status(401).json({ error: "Sesiunea nu mai este validă" });
  }
  // adminul are voie doar cu o sesiune trecută prin 2FA
  if (user.rol === "admin" && !payload.mfa) {
    return res.status(401).json({ error: "Este necesară autentificarea în doi pași" });
  }

  // Singura sursă de încredere pentru id-ul utilizatorului
  req.user = {
    id: user.id,
    username: user.username,
    nume: user.nume,
    email: user.email,
    rol: user.rol,
    totp_activ: Boolean(user.totp_activ),
    demo: Boolean(user.demo),
  };
  // "Ține-mă minte" ales la autentificare; se păstrează când sesiunea e reemisă
  req.tineMinte = Boolean(payload.tm);
  next();
}

// Se pune după requireAuth: requireRol("admin")
export function requireRol(...roluri) {
  return (req, res, next) => {
    if (!roluri.includes(req.user?.rol)) {
      return res.status(403).json({ error: "Nu ai drepturi pentru această acțiune" });
    }
    next();
  };
}

// Vizitatorul poate doar citi; orice modificare cere cont
export function blocheazaVizitatorLaScriere(req, res, next) {
  if (req.user?.rol === "vizitator" && req.method !== "GET") {
    return res.status(403).json({ error: "Vizitatorii nu pot modifica datele. Creează un cont." });
  }
  next();
}
