import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "../api.js";

const AuthContext = createContext(null);

// Ține utilizatorul curent (cont sau vizitator) și îl face disponibil în toată aplicația
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Cookie-ul e httpOnly, deci JavaScript-ul nu știe dacă există: întreabă mereu serverul
  const [verificare, setVerificare] = useState(true);

  // Modul vizitator se setează sincron, înainte ca paginile să ceară date
  const aplicaUser = useCallback((u) => {
    api.setModVizitator(u?.rol === "vizitator");
    setUser(u);
  }, []);

  const iesireLocala = useCallback(() => aplicaUser(null), [aplicaUser]);

  // La pornire: dacă există o sesiune (cookie), se verifică dacă mai este validă.
  // Așa reîncărcarea paginii păstrează sesiunea.
  useEffect(() => {
    api.setUnauthorizedHandler(iesireLocala);
    api
      .fetchMe()
      .then(aplicaUser)
      .catch(iesireLocala)
      .finally(() => setVerificare(false));
  }, [aplicaUser, iesireLocala]);

  // Întoarce { pas: "2fa" | "configurare-2fa" } dacă e nevoie de codul din Authenticator
  async function login(identificator, parola, tineMinte = false) {
    const rez = await api.login(identificator, parola, tineMinte);
    if (rez.pas) return { pas: rez.pas };
    aplicaUser(rez.user);
    return { pas: null };
  }

  async function verifica2fa(cod) {
    const rez = await api.verifica2fa(cod);
    aplicaUser(rez.user);
  }

  async function register(nume, username, email, parola) {
    const rez = await api.register(nume, username, email, parola);
    aplicaUser(rez.user);
  }

  async function intraCaVizitator() {
    const rez = await api.intraCaVizitator();
    aplicaUser(rez.user);
  }

  async function logout() {
    try {
      await api.logout(); // serverul șterge cookie-ul
    } finally {
      iesireLocala();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        verificare,
        esteVizitator: user?.rol === "vizitator",
        esteAdmin: user?.rol === "admin",
        login,
        verifica2fa,
        register,
        intraCaVizitator,
        logout,
        actualizeazaUser: aplicaUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Hook-ul stă lângă context; regula de lint de mai jos privește doar Fast Refresh
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth trebuie folosit în interiorul <AuthProvider>");
  return ctx;
}
