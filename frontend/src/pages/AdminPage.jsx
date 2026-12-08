import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  createCategorie,
  deleteCategorie,
  deleteUtilizator,
  fetchCategorii,
  fetchJurnal,
  fetchStatisticiAdmin,
  fetchUtilizatori,
  setUtilizatorActiv,
  updateCategorie,
} from "../api.js";
import { formatRon } from "../lunaHelper.js";
import styles from "./AdminPage.module.css";

const TABURI = [
  { value: "statistici", label: "Statistici" },
  { value: "utilizatori", label: "Utilizatori" },
  { value: "categorii", label: "Categorii" },
  { value: "jurnal", label: "Jurnal autentificări" },
];

const ETICHETE_MOTIV = {
  ok: "Autentificat",
  ok_2fa: "Autentificat cu 2FA",
  parola_ok_astept_2fa: "Parolă corectă, aștept codul",
  date_gresite: "Date greșite",
  cont_blocat: "Cont blocat",
  "2fa_gresit": "Cod 2FA greșit",
};

const dataOra = (d) => new Date(d).toLocaleString("ro-RO");

// Încarcă date și le reîncarcă la cerere; folosit de fiecare tab
function useDate(fn) {
  const [date, setDate] = useState(null);
  const [eroare, setEroare] = useState("");
  const reincarca = useCallback(() => {
    fn()
      .then((d) => {
        setDate(d);
        setEroare("");
      })
      .catch((err) => setEroare(err.message));
  }, [fn]);
  useEffect(reincarca, [reincarca]);
  return { date, eroare, setEroare, reincarca };
}

function Statistici() {
  const { date: s, eroare } = useDate(fetchStatisticiAdmin);
  if (eroare) return <p className="error">{eroare}</p>;
  if (!s) return <p className="info">Se încarcă...</p>;

  const carduri = [
    { eticheta: "Utilizatori", valoare: s.utilizatori.total, detaliu: `${s.utilizatori.noi_7_zile} noi în ultimele 7 zile` },
    { eticheta: "Conturi active", valoare: s.utilizatori.activi, detaliu: `${s.utilizatori.blocati} blocate` },
    { eticheta: "Cu 2FA activ", valoare: s.utilizatori.cu_2fa, detaliu: `din ${s.utilizatori.total}` },
    { eticheta: "Tranzacții", valoare: s.plati.total, detaliu: `${s.plati.abonamente_active} abonamente active` },
    { eticheta: "Valoare totală", valoare: formatRon(s.plati.suma_totala), detaliu: "toți utilizatorii" },
    { eticheta: "Economisit prin anulare", valoare: formatRon(s.plati.suma_economisita), detaliu: `${s.plati.anulate} anulări` },
    {
      eticheta: "Autentificări 24h",
      valoare: s.autentificari_24h.reusite,
      detaliu: `${s.autentificari_24h.esuate} eșuate`,
    },
  ];

  return (
    <>
      <div className={styles.stats} data-testid="admin-stats">
        {carduri.map((c) => (
          <div key={c.eticheta} className={styles.stat}>
            <span className={styles.statLabel}>{c.eticheta}</span>
            <strong className={styles.statValue}>{c.valoare}</strong>
            <span className={styles.statDetail}>{c.detaliu}</span>
          </div>
        ))}
      </div>
      <p className={styles.nota}>
        Adminul vede doar totaluri; plățile individuale ale utilizatorilor rămân private.
      </p>
      <div className={styles.doua}>
        <TabelGrup titlu="Pe categorii" randuri={s.pe_categorii} total={s.plati.suma_totala} />
        <TabelGrup titlu="Pe metode de plată" randuri={s.pe_metode} total={s.plati.suma_totala} />
      </div>
    </>
  );
}

function TabelGrup({ titlu, randuri, total }) {
  return (
    <div>
      <h3 className={styles.subtitlu}>{titlu}</h3>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nume</th>
              <th className={styles.num}>Nr.</th>
              <th className={styles.num}>Sumă</th>
              <th className={styles.num}>%</th>
            </tr>
          </thead>
          <tbody>
            {randuri.map((r) => (
              <tr key={r.nume}>
                <td>{r.nume}</td>
                <td className={styles.num}>{r.nr}</td>
                <td className={styles.num}>{formatRon(r.suma)}</td>
                <td className={styles.num}>{total > 0 ? Math.round((r.suma / total) * 100) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Utilizatori() {
  const { user } = useAuth();
  const { date: lista, eroare, setEroare, reincarca } = useDate(fetchUtilizatori);

  async function comuta(u) {
    try {
      await setUtilizatorActiv(u.id, !u.activ);
      reincarca();
    } catch (err) {
      setEroare(err.message);
    }
  }

  async function sterge(u) {
    if (!window.confirm(`Ștergi definitiv contul „${u.username}” și toate cele ${u.nr_plati} plăți ale lui?`)) return;
    try {
      await deleteUtilizator(u.id);
      reincarca();
    } catch (err) {
      setEroare(err.message);
    }
  }

  if (!lista && !eroare) return <p className="info">Se încarcă...</p>;
  return (
    <>
      {eroare && <p className="error">{eroare}</p>}
      {lista && (
        <div className={styles.tableWrap}>
          <table className={styles.table} data-testid="admin-users">
            <thead>
              <tr>
                <th>Utilizator</th>
                <th>Nume</th>
                <th>Email</th>
                <th>Rol</th>
                <th>2FA</th>
                <th className={styles.num}>Plăți</th>
                <th>Creat</th>
                <th>Stare</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((u) => {
                const eu = u.id === user.id;
                return (
                  <tr key={u.id} className={u.activ ? "" : styles.blocat}>
                    <td>
                      <strong>{u.username}</strong>
                      {eu && <span className={styles.tu}> (tu)</span>}
                    </td>
                    <td>{u.nume}</td>
                    <td>{u.email}</td>
                    <td>{u.rol === "admin" ? "Admin" : "Utilizator"}</td>
                    <td>{u.totp_activ ? "✓" : "–"}</td>
                    <td className={styles.num}>{u.nr_plati}</td>
                    <td>{new Date(u.created_at).toLocaleDateString("ro-RO")}</td>
                    <td>
                      <span className={u.activ ? styles.activ : styles.inactiv}>{u.activ ? "Activ" : "Blocat"}</span>
                    </td>
                    <td className={styles.actiuni}>
                      <button type="button" className={styles.btnMic} onClick={() => comuta(u)} disabled={eu}>
                        {u.activ ? "Blochează" : "Deblochează"}
                      </button>
                      <button type="button" className="btn-danger" onClick={() => sterge(u)} disabled={eu}>
                        Șterge
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Categorii() {
  const { date: lista, eroare, setEroare, reincarca } = useDate(fetchCategorii);
  const [nou, setNou] = useState("");
  const [editare, setEditare] = useState(null); // { id, nume }

  async function executa(fn) {
    try {
      await fn();
      setEroare("");
      reincarca();
    } catch (err) {
      setEroare(err.message);
    }
  }

  function adauga(e) {
    e.preventDefault();
    if (!nou.trim()) return;
    executa(async () => {
      await createCategorie(nou.trim());
      setNou("");
    });
  }

  function salveaza(e) {
    e.preventDefault();
    executa(async () => {
      await updateCategorie(editare.id, editare.nume.trim());
      setEditare(null);
    });
  }

  function sterge(c) {
    if (!window.confirm(`Ștergi categoria „${c.nume}”? Plățile din ea rămân, fără categorie.`)) return;
    executa(() => deleteCategorie(c.id));
  }

  return (
    <div className={styles.categorii}>
      <form className={styles.inline} onSubmit={adauga}>
        <input
          type="text"
          value={nou}
          onChange={(e) => setNou(e.target.value)}
          placeholder="Categorie nouă"
          maxLength={50}
          aria-label="Nume categorie nouă"
        />
        <button type="submit" className="btn">Adaugă</button>
      </form>
      {eroare && <p className="error">{eroare}</p>}
      {!lista && !eroare && <p className="info">Se încarcă...</p>}
      <ul className={styles.listaCategorii}>
        {lista?.map((c) => (
          <li key={c.id}>
            {editare?.id === c.id ? (
              <form className={styles.inline} onSubmit={salveaza}>
                <input
                  type="text"
                  value={editare.nume}
                  onChange={(e) => setEditare({ ...editare, nume: e.target.value })}
                  maxLength={50}
                  autoFocus
                  aria-label="Nume categorie"
                />
                <button type="submit" className={styles.btnMic}>Salvează</button>
                <button type="button" className={styles.btnMic} onClick={() => setEditare(null)}>Renunță</button>
              </form>
            ) : (
              <>
                <span>{c.nume}</span>
                <span className={styles.actiuni}>
                  <button type="button" className={styles.btnMic} onClick={() => setEditare({ id: c.id, nume: c.nume })}>
                    Redenumește
                  </button>
                  <button type="button" className="btn-danger" onClick={() => sterge(c)}>Șterge</button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Jurnal() {
  const { date: lista, eroare, reincarca } = useDate(fetchJurnal);
  if (eroare) return <p className="error">{eroare}</p>;
  if (!lista) return <p className="info">Se încarcă...</p>;
  return (
    <>
      <button type="button" className={styles.btnMic} onClick={reincarca}>Reîncarcă</button>
      <div className={styles.tableWrap}>
        <table className={styles.table} data-testid="admin-log">
          <thead>
            <tr>
              <th>Data</th>
              <th>Identificator</th>
              <th>Cont</th>
              <th>Rezultat</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((j) => (
              <tr key={j.id}>
                <td>{dataOra(j.created_at)}</td>
                <td>{j.identificator}</td>
                <td>{j.username ?? "–"}</td>
                <td>
                  <span className={j.succes ? styles.activ : styles.inactiv}>{ETICHETE_MOTIV[j.motiv] ?? j.motiv}</span>
                </td>
                <td className={styles.ip}>{j.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function AdminPage() {
  const [tab, setTab] = useState("statistici");
  return (
    <section className="panel">
      <h2>Administrare</h2>
      <div className={styles.taburi} role="tablist">
        {TABURI.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            className={tab === t.value ? styles.tabActiv : styles.tab}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "statistici" && <Statistici />}
      {tab === "utilizatori" && <Utilizatori />}
      {tab === "categorii" && <Categorii />}
      {tab === "jurnal" && <Jurnal />}
    </section>
  );
}
