import styles from "./DesprePage.module.css";

export default function DesprePage() {
  return (
    <section className="panel">
      <h2>Despre LeuCuLeu</h2>
      <p>
        LeuCuLeu este un manager de cheltuieli recurente și abonamente, care îți arată
        cât te costă de fapt, pe an, serviciile pe care le plătești.
      </p>
      <p>
        Poți urmări abonamentele active, poți nota cheltuielile unice și poți marca
        abonamentele anulate, pentru a vedea cât economisești.
      </p>
      <p>
        Aplicația este construită pas cu pas, pe parcursul semestrului, în cadrul
        proiectului de Tehnologii Web.
      </p>
      <p>
        Conturile sunt protejate: parolele se salvează doar ca hash bcrypt, sesiunea este un token
        JWT semnat de server, păstrat într-un cookie httpOnly, iar administratorul folosește
        obligatoriu autentificarea în doi pași (Google / Microsoft Authenticator). Vizitatorii pot
        încerca aplicația pe date demo, fără să modifice baza de date.
      </p>
      <p>Stack: React, Vite, React Router, CSS Modules, Express, MariaDB, JWT, bcrypt.</p>
      <span className={styles.semnatura} aria-hidden="true">
        LeuCuLeu
      </span>
    </section>
  );
}
