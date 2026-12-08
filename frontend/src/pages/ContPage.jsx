import { useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import { activeaza2fa, dezactiveaza2fa, genereaza2fa } from "../api.js";
import CodQr from "../components/CodQr.jsx";
import styles from "./ContPage.module.css";
import formStyles from "./AuthForm.module.css";

export default function ContPage() {
  const { user, esteAdmin, actualizeazaUser } = useAuth();
  const [qr, setQr] = useState(null);
  const [cod, setCod] = useState("");
  const [eroare, setEroare] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [trimite, setTrimite] = useState(false);

  async function actiune(fn) {
    setTrimite(true);
    setEroare("");
    setMesaj("");
    try {
      await fn();
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  const incepeActivarea = () => actiune(async () => setQr(await genereaza2fa()));

  function handleActiveaza(e) {
    e.preventDefault();
    actiune(async () => {
      const rez = await activeaza2fa(cod.replace(/\s/g, ""));
      actualizeazaUser(rez.user);
      setQr(null);
      setCod("");
      setMesaj("Autentificarea în doi pași este activă.");
    });
  }

  function handleDezactiveaza(e) {
    e.preventDefault();
    actiune(async () => {
      const rez = await dezactiveaza2fa(cod.replace(/\s/g, ""));
      actualizeazaUser(rez.user);
      setCod("");
      setMesaj("Autentificarea în doi pași a fost dezactivată.");
    });
  }

  const campCod = (
    <label>
      Cod din aplicație
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={cod}
        onChange={(e) => setCod(e.target.value)}
        className={formStyles.cod}
        data-testid="cont-2fa-cod"
      />
    </label>
  );

  return (
    <div className={styles.grid}>
      <section className="panel">
        <h2>Contul meu</h2>
        <dl className={styles.fields}>
          <dt>Nume</dt>
          <dd>{user.nume}</dd>
          <dt>Utilizator</dt>
          <dd>{user.username}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
          <dt>Rol</dt>
          <dd>
            <span className={`${styles.rol} ${esteAdmin ? styles.admin : ""}`}>{esteAdmin ? "Administrator" : "Utilizator"}</span>
          </dd>
        </dl>
      </section>

      <section className="panel" data-testid="cont-2fa">
        <h2>Autentificare în doi pași</h2>
        <p className={styles.status}>
          Stare:{" "}
          <strong className={user.totp_activ ? styles.on : styles.off}>
            {user.totp_activ ? "activă" : "inactivă"}
          </strong>
        </p>
        <p className={formStyles.text}>
          La autentificare, pe lângă parolă, ți se cere și codul de 6 cifre din Google Authenticator sau
          Microsoft Authenticator. Chiar dacă cineva îți află parola, nu poate intra fără telefonul tău.
        </p>

        {mesaj && <p className={styles.succes}>{mesaj}</p>}

        {user.demo && (
          <p className="info" data-testid="cont-2fa-demo">
            Acesta este un cont demo, folosit de mai multe persoane, așa că nu poate activa autentificarea
            în doi pași. Creează-ți un cont propriu ca să o încerci.
          </p>
        )}

        {!user.demo && !user.totp_activ && !qr && (
          <button type="button" className="btn" onClick={incepeActivarea} disabled={trimite}>
            Activează
          </button>
        )}

        {!user.totp_activ && qr && (
          <form className={formStyles.form} onSubmit={handleActiveaza} noValidate>
            <CodQr qr={qr.qr} secret={qr.secret} />
            {campCod}
            {eroare && <p className="error">{eroare}</p>}
            <button type="submit" className="btn" disabled={trimite}>
              Confirmă și activează
            </button>
          </form>
        )}

        {user.totp_activ && esteAdmin && (
          <p className="info">Pentru contul de administrator, autentificarea în doi pași este obligatorie.</p>
        )}

        {user.totp_activ && !esteAdmin && (
          <form className={formStyles.form} onSubmit={handleDezactiveaza} noValidate>
            {campCod}
            {eroare && <p className="error">{eroare}</p>}
            <button type="submit" className="btn-danger" disabled={trimite}>
              Dezactivează
            </button>
          </form>
        )}

        {eroare && !qr && !user.totp_activ && <p className="error">{eroare}</p>}
      </section>
    </div>
  );
}
