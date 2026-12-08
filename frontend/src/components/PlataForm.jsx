import { useState } from "react";
import { FRECVENTE, LUNI, TIPURI } from "../constants.js";
import { dataAzi } from "../lunaHelper.js";
import styles from "./PlataForm.module.css";

const NUME_MAX = 100;
const SUMA_MAX = 1000000;
const AN_MIN = 2020;
const AN_MAX = 2030;

function plataGoala() {
  return { nume: "", tip: "abonament", frecventa: "lunar", suma: "", data: dataAzi(), categorie_id: null, metoda_id: null, finalizat: false };
}

// Folosit la adaugare (pagina cu lista) si la editare (pagina de detaliu)
export default function PlataForm({
  categorii = [],
  metode = [],
  initial,
  onSubmit,
  submitLabel = "Adaugă",
  resetDupaSalvare = true,
  arataStatus = false,
}) {
  const start = initial ?? plataGoala();
  const [anStart, lunaStart, ziStart] = start.data.split("-");

  const [nume, setNume] = useState(start.nume);
  const [tip, setTip] = useState(start.tip);
  const [frecventa, setFrecventa] = useState(start.frecventa);
  const [suma, setSuma] = useState(String(start.suma));
  const [zi, setZi] = useState(String(Number(ziStart)));
  const [luna, setLuna] = useState(lunaStart);
  const [an, setAn] = useState(anStart);
  const [categorieId, setCategorieId] = useState(start.categorie_id ?? null);
  const [metodaId, setMetodaId] = useState(start.metoda_id ?? null);
  const [finalizat, setFinalizat] = useState(start.finalizat);

  const [eroare, setEroare] = useState("");
  const [trimite, setTrimite] = useState(false);

  function handleTipChange(e) {
    const noulTip = e.target.value;
    setTip(noulTip);
    if (noulTip === "onetime") {
      setFrecventa("none");
    } else if (frecventa === "none") {
      setFrecventa("lunar");
    }
  }

  function valideaza() {
    const n = nume.trim();
    if (n === "") return "Numele este obligatoriu.";
    if (n.length > NUME_MAX) return `Numele are maximum ${NUME_MAX} de caractere.`;

    const s = Number(suma);
    if (suma === "" || Number.isNaN(s)) return "Suma este obligatorie.";
    if (s <= 0) return "Suma trebuie să fie un număr pozitiv.";
    if (s > SUMA_MAX) return `Suma poate fi de maximum ${SUMA_MAX} RON.`;

    const a = Number(an);
    if (!Number.isInteger(a) || a < AN_MIN || a > AN_MAX) {
      return `Anul trebuie să fie între ${AN_MIN} și ${AN_MAX}.`;
    }
    const z = Number(zi);
    const zileInLuna = new Date(a, Number(luna), 0).getDate();
    if (!Number.isInteger(z) || z < 1 || z > zileInLuna) {
      return `Ziua trebuie să fie între 1 și ${zileInLuna} pentru luna aleasă.`;
    }

    if (tip === "abonament" && frecventa === "none") {
      return "Alege frecvența abonamentului.";
    }
    return "";
  }

  function reseteaza() {
    const gol = plataGoala();
    setNume(gol.nume);
    setSuma(gol.suma);
    setTip(gol.tip);
    setFrecventa(gol.frecventa);
    setCategorieId(gol.categorie_id);
    setMetodaId(gol.metoda_id);
    setFinalizat(gol.finalizat);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const mesaj = valideaza();
    if (mesaj) {
      setEroare(mesaj);
      return;
    }
    setEroare("");
    setTrimite(true);
    try {
      await onSubmit({
        nume: nume.trim(),
        tip,
        frecventa: tip === "onetime" ? "none" : frecventa,
        suma: Number(suma),
        data: `${an}-${luna}-${String(zi).padStart(2, "0")}`,
        categorie_id: categorieId,
        metoda_id: metodaId,
        finalizat,
      });
      if (resetDupaSalvare) reseteaza();
    } catch (err) {
      setEroare(err.message);
    } finally {
      setTrimite(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate data-testid="form">
      <label>Tip tranzacție
        <select value={tip} onChange={handleTipChange} data-testid="form-tip">
          {TIPURI.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </label>

      <label>Nume / Descriere
        <input
          type="text"
          value={nume}
          onChange={(e) => setNume(e.target.value)}
          placeholder="Ex: Netflix..."
          maxLength={NUME_MAX}
          aria-invalid={Boolean(eroare)}
          data-testid="form-title"
        />
      </label>

      <label>Categorie
        {/* valorile din select sunt text: "" devine null, restul numar */}
        <select
          value={categorieId ?? ""}
          onChange={(e) => setCategorieId(e.target.value === "" ? null : Number(e.target.value))}
          data-testid="form-categorie_id"
        >
          <option value="">Fara categorie</option>
          {categorii.map((c) => (
            <option key={c.id} value={c.id}>{c.nume}</option>
          ))}
        </select>
      </label>

      <label>Metodă de plată
        <select
          value={metodaId ?? ""}
          onChange={(e) => setMetodaId(e.target.value === "" ? null : Number(e.target.value))}
          data-testid="form-metoda_id"
        >
          <option value="">Nespecificată</option>
          {metode.map((m) => (
            <option key={m.id} value={m.id}>{m.nume}</option>
          ))}
        </select>
      </label>

      <label>Data scadenței
        <div className={styles.datePicker}>
          <input type="number" className={styles.day} placeholder="Zi" min="1" max="31" value={zi} onChange={(e) => setZi(e.target.value)} aria-label="Ziua" />
          <select className={styles.month} value={luna} onChange={(e) => setLuna(e.target.value)} aria-label="Luna">
            {LUNI.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
          <input type="number" className={styles.year} placeholder="An" min={AN_MIN} max={AN_MAX} value={an} onChange={(e) => setAn(e.target.value)} aria-label="Anul" />
        </div>
      </label>

      <label>Frecvență (Doar pt. abonamente)
        <select
          value={frecventa}
          onChange={(e) => setFrecventa(e.target.value)}
          disabled={tip === "onetime"}
          data-testid="form-frecventa"
        >
          {FRECVENTE.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      </label>

      <label>Sumă (RON)
        <input
          type="number"
          value={suma}
          onChange={(e) => setSuma(e.target.value)}
          placeholder="Ex: 50"
          min="0"
          step="0.01"
          data-testid="form-suma"
        />
      </label>

      {arataStatus && (
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={finalizat}
            onChange={(e) => setFinalizat(e.target.checked)}
            data-testid="form-finalizat"
          />
          Platit
        </label>
      )}

      {eroare && (
        <p className="error" data-testid="form-error">
          {eroare}
        </p>
      )}

      <button type="submit" className="btn" disabled={trimite} data-testid="form-submit">
        {trimite ? "Se salvează..." : submitLabel}
      </button>
    </form>
  );
}
