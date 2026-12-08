import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { configurare2fa } from "../api.js";
import CodQr from "../components/CodQr.jsx";
import styles from "./AuthForm.module.css";

export default function LoginPage() {
  const { user, login, verifica2fa, intraCaVizitator } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identificator, setIdentificator] = useState("");
  const [parola, setParola] = useState("");
  const [tineMinte, setTineMinte] = useState(false);
  const [cod, setCod] = useState("");
  // "parola" -> "2fa" (cod din aplicație) sau "configurare-2fa" (QR + cod, prima dată)
  const [pas, setPas] = useState("parola");
  const [qr, setQr] = useState(null);
  const [eroare, setEroare] = useState("");
  const [trimite, setTrimite] = useState(false);

  // Pagina pe care utilizatorul a încercat să o deschidă înainte de redirecționare
  const destinatie = location.state?.from?.pathname || "/";

  // Adminul la primul login: serverul generează secretul și trimite codul QR
  useEffect(() => {
    if (pas !== "configurare-2fa") return;
    let ignore = false;
    configurare2fa()
      .then((date) => !ignore && setQr(date))
      .catch((err) => !ignore && setEroare(err.message));
    return () => {
      ignore = true;
    };
  }, [pas]);

  // vizitatorul poate trece oricând la un cont adevărat
  if (user && user.rol !== "vizitator") return <Navigate to={destinatie} replace />;

  async function handleParola(e) {
    e.preventDefault();
    if (!identificator.trim() || !parola) {
      setEroare("Completează utilizatorul (sau email-ul) și parola.");
      return;
    }
    setTrimite(true);
    setEroare("");
    try {
      const rez = await login(identificator.trim(), parola, tineMinte);
      if (rez.pas) {
        setPas(rez.pas);
        setParola("");
      } else {
        navigate(destinatie, { replace: true });
      }
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  async function handleCod(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(cod.replace(/\s/g, ""))) {
      setEroare("Codul are 6 cifre.");
      return;
    }
    setTrimite(true);
    setEroare("");
    try {
      await verifica2fa(cod.replace(/\s/g, ""));
      navigate(destinatie, { replace: true });
    } catch (err) {
      setEroare(err.message);
      setCod("");
      // token-ul de 2FA a expirat: se reia de la parolă
      if (/expirat/.test(err.message)) setPas("parola");
    } finally {
      setTrimite(false);
    }
  }

  async function handleVizitator() {
    setTrimite(true);
    setEroare("");
    try {
      await intraCaVizitator();
      navigate(destinatie, { replace: true });
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  function inapoi() {
    setPas("parola");
    setCod("");
    setQr(null);
    setEroare("");
  }

  if (pas !== "parola") {
    return (
      <section className={`panel ${styles.wrap}`}>
        <h2>Autentificare în doi pași</h2>
        {pas === "configurare-2fa" ? (
          <>
            <p className={styles.text}>
              Contul de administrator are nevoie de autentificare în doi pași. Scanează codul cu{" "}
              <strong>Google Authenticator</strong> sau <strong>Microsoft Authenticator</strong>, apoi
              scrie codul de 6 cifre afișat în aplicație.
            </p>
            {qr ? <CodQr qr={qr.qr} secret={qr.secret} /> : !eroare && <p className="info">Se generează codul QR...</p>}
          </>
        ) : (
          <p className={styles.text}>Deschide aplicația Authenticator și scrie codul de 6 cifre pentru LeuCuLeu.</p>
        )}
        <form className={styles.form} onSubmit={handleCod} noValidate>
          <label>
            Cod din aplicație
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={cod}
              onChange={(e) => setCod(e.target.value)}
              className={styles.cod}
              autoFocus
              data-testid="login-2fa"
            />
          </label>
          {eroare && <p className="error" data-testid="login-error">{eroare}</p>}
          <button type="submit" className="btn" disabled={trimite} data-testid="login-2fa-submit">
            {trimite ? "Se verifică..." : "Confirmă"}
          </button>
        </form>
        <button type="button" className={styles.link} onClick={inapoi}>
          ← Înapoi
        </button>
      </section>
    );
  }

  return (
    <section className={`panel ${styles.wrap}`}>
      <h2>Autentificare</h2>
      <form className={styles.form} onSubmit={handleParola} noValidate>
        <label>
          Utilizator sau email
          <input
            type="text"
            value={identificator}
            onChange={(e) => setIdentificator(e.target.value)}
            autoComplete="username"
            data-testid="login-email"
          />
        </label>
        <label>
          Parolă
          <input
            type="password"
            value={parola}
            onChange={(e) => setParola(e.target.value)}
            autoComplete="current-password"
            data-testid="login-password"
          />
        </label>
        <label className={styles.bifa}>
          <input
            type="checkbox"
            checked={tineMinte}
            onChange={(e) => setTineMinte(e.target.checked)}
            data-testid="login-remember"
          />
          Ține-mă minte
          <span className={styles.bifaNota}>30 de zile, pe acest dispozitiv</span>
        </label>
        {eroare && <p className="error" data-testid="login-error">{eroare}</p>}
        <button type="submit" className="btn" disabled={trimite} data-testid="login-submit">
          {trimite ? "Se verifică..." : "Intră în cont"}
        </button>
      </form>

      <div className={styles.sau}>sau</div>
      <button
        type="button"
        className={styles.vizitator}
        onClick={handleVizitator}
        disabled={trimite}
        data-testid="login-guest"
      >
        Intră ca vizitator
      </button>
      <p className={styles.demo}>
        Vizitatorul vede date demo și poate încerca orice, dar nimic nu se salvează.
      </p>

      <p className={styles.alt}>
        Nu ai cont? <Link to="/register">Creează unul</Link>
      </p>
      <p className={styles.demo}>Cont demo: ana / parola123</p>
    </section>
  );
}
