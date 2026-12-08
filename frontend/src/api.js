// Toate cererile HTTP stau aici; componentele nu apelează fetch direct.
import * as sandbox from "./sandbox.js";

export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

// Token-ul JWT NU se ține în localStorage: serverul îl pune într-un cookie httpOnly,
// pe care JavaScript-ul nu îl poate citi. Browserul îl trimite singur, datorită lui
// credentials: "include".

// AuthProvider înregistrează aici o funcție de ieșire din cont, pentru 401
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// În modul vizitator, modificările de plăți se fac doar în memoria browserului
let modVizitator = false;
export function setModVizitator(activ) {
  if (modVizitator && !activ) sandbox.reseteaza();
  modVizitator = activ;
}

// Funcție comună: trimite JSON și aruncă eroare dacă răspunsul nu este 2xx
export async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!res.ok) {
    // API-ul propriu răspunde cu { error: "..." }
    const body = await res.json().catch(() => ({}));
    // Sesiune expirată sau invalidă pe o rută protejată: ieșire din cont
    if (res.status === 401 && !path.startsWith("/auth/")) {
      onUnauthorized();
    }
    throw new Error(body.error || `Eroare server: ${res.status}`);
  }
  // 204 No Content nu are corp
  return res.status === 204 ? null : res.json();
}

function post(path, body) {
  return request(path, { method: "POST", body: body ? JSON.stringify(body) : undefined });
}

// ---------- Autentificare ----------

// identificator = emailul SAU numele de utilizator
// tineMinte = true: sesiunea rămâne 30 de zile, și după închiderea browserului
export function login(identificator, parola, tineMinte = false) {
  return post("/auth/login", { email: identificator, parola, tineMinte });
}

export function register(nume, username, email, parola) {
  return post("/auth/register", { nume, username, email, parola });
}

export function intraCaVizitator() {
  return post("/auth/vizitator");
}

export function logout() {
  return post("/auth/logout");
}

export function fetchMe() {
  return request("/auth/me");
}

// 2FA în timpul autentificării (după parolă)
export function configurare2fa() {
  return post("/auth/2fa/configurare");
}

export function verifica2fa(cod) {
  return post("/auth/2fa/verifica", { cod });
}

// 2FA din pagina Cont
export function genereaza2fa() {
  return post("/auth/cont/2fa");
}

export function activeaza2fa(cod) {
  return post("/auth/cont/2fa/activeaza", { cod });
}

export function dezactiveaza2fa(cod) {
  return post("/auth/cont/2fa/dezactiveaza", { cod });
}

// ---------- Plăți ----------

export function fetchPlati() {
  if (modVizitator) return sandbox.lista(request);
  return request("/plati");
}

export function fetchPlata(id) {
  if (modVizitator) return sandbox.gaseste(request, id);
  return request(`/plati/${id}`);
}

export function createPlata(plata) {
  if (modVizitator) return sandbox.adauga(request, plata);
  return request("/plati", { method: "POST", body: JSON.stringify(plata) });
}

export function updatePlata(id, changes) {
  if (modVizitator) return sandbox.modifica(request, id, changes);
  return request(`/plati/${id}`, { method: "PATCH", body: JSON.stringify(changes) });
}

export function deletePlata(id) {
  if (modVizitator) return sandbox.sterge(request, id);
  return request(`/plati/${id}`, { method: "DELETE" });
}

// ---------- Liste fixe ----------

export function fetchCategorii() {
  return request("/categorii");
}

export function fetchMetode() {
  return request("/metode-plata");
}

// ---------- Admin ----------

export function createCategorie(nume) {
  return post("/categorii", { nume });
}

export function updateCategorie(id, nume) {
  return request(`/categorii/${id}`, { method: "PATCH", body: JSON.stringify({ nume }) });
}

export function deleteCategorie(id) {
  return request(`/categorii/${id}`, { method: "DELETE" });
}

export function fetchStatisticiAdmin() {
  return request("/admin/statistici");
}

export function fetchUtilizatori() {
  return request("/admin/utilizatori");
}

export function setUtilizatorActiv(id, activ) {
  return request(`/admin/utilizatori/${id}`, { method: "PATCH", body: JSON.stringify({ activ }) });
}

export function deleteUtilizator(id) {
  return request(`/admin/utilizatori/${id}`, { method: "DELETE" });
}

export function fetchJurnal() {
  return request("/admin/jurnal");
}
