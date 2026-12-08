import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import MeniuJocuri from "./jocuri/MeniuJocuri.jsx";
import NavIcon from "./NavIcon.jsx";
import Craciun from "./Craciun.jsx";
import styles from "./Layout.module.css";

const CHEIE_CRACIUN = "leuculeu_craciun";

// Tema de Crăciun e o preferință a acestui browser, ținută în localStorage
function craciunInitial() {
  try {
    return localStorage.getItem(CHEIE_CRACIUN) === "1";
  } catch {
    return false;
  }
}

function temaInitiala() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function navClass({ isActive }) {
  return isActive ? `${styles.link} ${styles.active}` : styles.link;
}

export default function Layout() {
  const [tema, setTema] = useState(temaInitiala);
  const [clickuriLogo, setClickuriLogo] = useState(0);
  const [craciun, setCraciun] = useState(craciunInitial);

  // culorile roșii ale temei de Crăciun se aplică pe toată pagina (vezi index.css)
  useEffect(() => {
    if (craciun) document.documentElement.dataset.craciun = "";
    else delete document.documentElement.dataset.craciun;
  }, [craciun]);
  const { user, esteVizitator, esteAdmin, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  function handleCraciun() {
    const nou = !craciun;
    setCraciun(nou);
    try {
      localStorage.setItem(CHEIE_CRACIUN, nou ? "1" : "0");
    } catch {
      // fără localStorage (mod privat): tema merge, doar nu se ține minte
    }
  }

  function handleTema() {
    const noua = tema === "dark" ? "light" : "dark";
    setTema(noua);
    document.documentElement.dataset.theme = noua;
  }

  return (
    <>
      <header className={craciun ? `${styles.header} ${styles.festiv}` : styles.header}>
        {craciun && <Craciun />}

        <div className={styles.toggles}>
          <button
            className={styles.themeToggle}
            onClick={handleTema}
            aria-label={tema === "dark" ? "Treci pe modul luminos" : "Treci pe modul întunecat"}
            title={tema === "dark" ? "Mod întunecat (click pentru luminos)" : "Mod luminos (click pentru întunecat)"}
            data-testid="theme-toggle"
          >
            {tema === "dark" ? (
              <svg key="luna" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="currentColor" />
              </svg>
            ) : (
              <svg key="soare" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4.5" fill="currentColor" />
                <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </g>
              </svg>
            )}
          </button>

          <button
            className={craciun ? `${styles.themeToggle} ${styles.toggleActiv}` : styles.themeToggle}
            onClick={handleCraciun}
            aria-pressed={craciun}
            aria-label={craciun ? "Oprește tema de Crăciun" : "Pornește tema de Crăciun"}
            title={craciun ? "Tema de Crăciun (click pentru oprire)" : "Tema de Crăciun"}
            data-testid="christmas-toggle"
          >
            {/* glob de Crăciun */}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1.5v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <rect x="9.5" y="3.5" width="5" height="3" rx="0.8" fill="currentColor" />
              <circle cx="12" cy="14.5" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M5 13.2q7 3.2 14 0" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="9" cy="17.2" r="1" fill="currentColor" />
              <circle cx="12" cy="18" r="1" fill="currentColor" />
              <circle cx="15" cy="17.2" r="1" fill="currentColor" />
            </svg>
          </button>
        </div>

        <img
          src="/leuculeu.png"
          alt="LeuCuLeu Logo"
          className={styles.logo}
          onClick={() => setClickuriLogo((prev) => prev + 1)}
        />

        <nav className={styles.nav} data-testid="nav">
          {user && (
            <>
              <NavLink to="/" end className={navClass}>
                <NavIcon nume="plati" /> Plăți
              </NavLink>
              <NavLink to="/pe-luna" className={navClass}>
                <NavIcon nume="luna" /> Pe lună
              </NavLink>
            </>
          )}
          <NavLink to="/despre" className={navClass}>
            <NavIcon nume="despre" /> Despre
          </NavLink>
          {esteAdmin && (
            <NavLink to="/admin" className={navClass}>
              <NavIcon nume="admin" /> Admin
            </NavLink>
          )}
          {user ? (
            <>
              {esteVizitator ? (
                <span className={`${styles.link} ${styles.user}`} data-testid="user-name">
                  <NavIcon nume="vizitator" /> Vizitator
                </span>
              ) : (
                <NavLink to="/cont" className={navClass} title="Contul meu" data-testid="user-name">
                  <NavIcon nume="cont" /> {user.nume}
                </NavLink>
              )}
              <button type="button" className={styles.link} onClick={handleLogout} data-testid="logout">
                <NavIcon nume="logout" /> Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navClass}>
                <NavIcon nume="login" /> Autentificare
              </NavLink>
              <NavLink to="/register" className={navClass}>
                <NavIcon nume="register" /> Cont nou
              </NavLink>
            </>
          )}
        </nav>
      </header>

      {esteVizitator && (
        <div className={styles.banner} role="status" data-testid="guest-banner">
          Ești în <strong>modul vizitator</strong>: poți adăuga, bifa și șterge orice, dar nimic nu se
          salvează. La reîncărcare datele revin la forma demo.{" "}
          <Link to="/register">Creează un cont</Link> ca să-ți păstrezi plățile.
        </div>
      )}

      {clickuriLogo >= 5 && <MeniuJocuri onClose={() => setClickuriLogo(0)} />}

      <main className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>LeuCuLeu · Proiect Tehnologii Web</footer>
    </>
  );
}
