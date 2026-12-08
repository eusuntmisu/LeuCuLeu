// TOTP (RFC 6238): codurile de 6 cifre din Google / Microsoft Authenticator.
// Serverul și telefonul au același secret; codul = HMAC(secret, minutul curent / 30 s).
// HMAC-SHA1 este algoritmul standard pe care îl acceptă toate aplicațiile Authenticator;
// aici nu e folosit pentru parole (parolele sunt cu bcrypt), ci doar pentru coduri care expiră în 30 s.
import crypto from "node:crypto";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PAS_SECUNDE = 30;
const CIFRE = 6;

function base32Encode(buf) {
  let biti = 0;
  let valoare = 0;
  let out = "";
  for (const octet of buf) {
    valoare = (valoare << 8) | octet;
    biti += 8;
    while (biti >= 5) {
      out += BASE32[(valoare >>> (biti - 5)) & 31];
      biti -= 5;
    }
  }
  if (biti > 0) out += BASE32[(valoare << (5 - biti)) & 31];
  return out;
}

function base32Decode(text) {
  const curat = text.replace(/=+$/, "").toUpperCase();
  let biti = 0;
  let valoare = 0;
  const out = [];
  for (const ch of curat) {
    const idx = BASE32.indexOf(ch);
    if (idx === -1) throw new Error("Secret TOTP invalid");
    valoare = (valoare << 5) | idx;
    biti += 5;
    if (biti >= 8) {
      out.push((valoare >>> (biti - 8)) & 255);
      biti -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(cheie, contor) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(contor));
  const hmac = crypto.createHmac("sha1", cheie).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const numar = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** CIFRE;
  return String(numar).padStart(CIFRE, "0");
}

// 160 de biți aleatori, ca în recomandarea RFC 4226
export function genereazaSecret() {
  return base32Encode(crypto.randomBytes(20));
}

// Acceptă și codul din intervalul anterior / următor (ceasul telefonului poate fi decalat)
export function verificaCod(secret, cod, fereastra = 1) {
  if (!secret || typeof cod !== "string" || !/^\d{6}$/.test(cod)) return false;
  const cheie = base32Decode(secret);
  const pas = Math.floor(Date.now() / 1000 / PAS_SECUNDE);
  for (let d = -fereastra; d <= fereastra; d++) {
    const asteptat = Buffer.from(hotp(cheie, pas + d));
    if (crypto.timingSafeEqual(asteptat, Buffer.from(cod))) return true;
  }
  return false;
}

// Adresa pe care o conține codul QR scanat de aplicația Authenticator
export function uriOtpauth(secret, cont) {
  const eticheta = encodeURIComponent(`LeuCuLeu:${cont}`);
  return `otpauth://totp/${eticheta}?secret=${secret}&issuer=LeuCuLeu&algorithm=SHA1&digits=${CIFRE}&period=${PAS_SECUNDE}`;
}
