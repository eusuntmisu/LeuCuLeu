import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { pornesteMotor } from "./craciunMotor.js";
import styles from "./Craciun.module.css";

// Tema de Crăciun din antet: globulețe lângă logo (cu fizică de pendul), ninsoare care
// se adună pe bara de jos a antetului, bulgări, oameni de zăpadă și un brăduț în dreapta.
// Logica interactivă stă în craciunMotor.js; aici sunt doar elementele de pe pagină.
// Tema se pornește explicit din buton, așa că animațiile merg și când "efectele de
// animație" sunt oprite în sistem.

// [poziție din stânga (%), lungimea sforii (px), culoare, mărime (px), întârziere animație (s)]
const GLOBURI = [
  [6, 34, "verde", 26, 0],
  [13, 78, "auriu", 32, 0.6],
  [21, 46, "albastru", 24, 1.2],
  [29, 96, "verde", 30, 0.3],
  [36, 58, "argintiu", 22, 0.9, "interior"],
  [64, 62, "auriu", 24, 0.4, "interior"],
  [71, 100, "albastru", 30, 1.1],
  [79, 44, "verde", 26, 0.2],
  [87, 70, "argintiu", 28, 0.8],
];

const CULORI = {
  verde: ["#bbf7d0", "#16a34a", "#14532d"],
  auriu: ["#fef3c7", "#f59e0b", "#92400e"],
  albastru: ["#bfdbfe", "#2563eb", "#1e3a8a"],
  argintiu: ["#ffffff", "#cbd5e1", "#475569"],
};

function Glob({ culoare, marime }) {
  const [deschis, mijloc, inchis] = CULORI[culoare];
  const id = `glob-${culoare}`;
  return (
    <svg width={marime} height={marime * 1.2} viewBox="0 0 40 48" className={styles.globSvg}>
      <defs>
        <radialGradient id={id} cx="35%" cy="40%" r="65%">
          <stop offset="0%" stopColor={deschis} />
          <stop offset="45%" stopColor={mijloc} />
          <stop offset="100%" stopColor={inchis} />
        </radialGradient>
      </defs>
      <rect x="15" y="1" width="10" height="7" rx="1.5" fill="#d4a017" stroke="#8a6508" strokeWidth="0.8" />
      <circle cx="20" cy="28" r="18" fill={`url(#${id})`} />
      <path d="M5 26 Q20 33 35 26" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />
      <ellipse cx="13" cy="20" rx="4" ry="6" fill="rgba(255,255,255,0.45)" transform="rotate(-25 13 20)" />
    </svg>
  );
}

const Globulete = ({ refuri }) => (
  <div className={styles.globulete}>
    {GLOBURI.map(([stanga, sfoara, culoare, marime, , tip], i) => (
      <div
        key={i}
        ref={(el) => {
          refuri.current[i] = el;
        }}
        className={`${styles.glob} ${tip === "interior" ? styles.interior : ""}`}
        style={{ left: `${stanga}%` }}
      >
        <span className={styles.sfoara} style={{ height: sfoara }} />
        <Glob culoare={culoare} marime={marime} />
      </div>
    ))}
  </div>
);

function Brad() {
  // luminițe: [x, y, culoare, întârziere]
  const lumini = [
    [60, 52, "#fde047", 0], [48, 74, "#f87171", 0.5], [73, 78, "#60a5fa", 1],
    [40, 102, "#fde047", 1.5], [62, 98, "#f87171", 0.3], [82, 108, "#fde047", 0.8],
    [32, 132, "#60a5fa", 1.2], [55, 128, "#fde047", 0.2], [76, 136, "#f87171", 1.7],
    [92, 140, "#60a5fa", 0.6], [45, 150, "#f87171", 1.1], [66, 154, "#60a5fa", 0.4],
  ];
  return (
    <svg className={styles.brad} viewBox="0 0 120 200" aria-hidden="true">
      <defs>
        <linearGradient id="brad-verde" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#065f46" />
          <stop offset="55%" stopColor="#047857" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
        <radialGradient id="stea-lumina">
          <stop offset="0%" stopColor="rgba(253, 224, 71, 0.9)" />
          <stop offset="100%" stopColor="rgba(253, 224, 71, 0)" />
        </radialGradient>
      </defs>

      {/* trunchi */}
      <rect x="52" y="160" width="16" height="22" rx="2" fill="#78350f" />

      {/* cadouri */}
      <rect x="14" y="166" width="26" height="20" rx="2" fill="#dc2626" />
      <rect x="25" y="166" width="4" height="20" fill="#fde047" />
      <rect x="14" y="172" width="26" height="4" fill="#fde047" />
      <rect x="78" y="170" width="22" height="16" rx="2" fill="#2563eb" />
      <rect x="87" y="170" width="4" height="16" fill="#f8fafc" />

      {/* trei etaje de crengi, cu zăpadă pe margini */}
      <path d="M60 22 L92 78 Q76 74 60 80 Q44 74 28 78 Z" fill="url(#brad-verde)" />
      <path d="M60 50 L104 122 Q82 116 60 124 Q38 116 16 122 Z" fill="url(#brad-verde)" />
      <path d="M60 86 L114 166 Q88 158 60 168 Q32 158 6 166 Z" fill="url(#brad-verde)" />
      <path d="M28 78 Q44 74 60 80 Q76 74 92 78 Q76 80 60 85 Q44 80 28 78 Z" fill="#f8fafc" />
      <path d="M16 122 Q38 116 60 124 Q82 116 104 122 Q82 125 60 130 Q38 125 16 122 Z" fill="#f8fafc" />
      <path d="M6 166 Q32 158 60 168 Q88 158 114 166 Q88 170 60 174 Q32 170 6 166 Z" fill="#f8fafc" />

      {/* ghirlandă */}
      <path d="M38 66 Q60 76 80 62" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="1 3" strokeLinecap="round" />
      <path d="M28 110 Q60 124 94 106" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="1 3" strokeLinecap="round" />
      <path d="M18 152 Q60 166 104 148" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="1 3" strokeLinecap="round" />

      {/* luminițe care clipesc */}
      {lumini.map(([x, y, c, d], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill={c} className={styles.lumina} style={{ animationDelay: `${d}s` }} />
      ))}

      {/* stea */}
      <circle cx="60" cy="18" r="16" fill="url(#stea-lumina)" className={styles.stralucire} />
      <path
        d="M60 4 L63.8 13.6 L74 14.2 L66.2 20.6 L68.8 30.6 L60 25 L51.2 30.6 L53.8 20.6 L46 14.2 L56.2 13.6 Z"
        fill="#fde047"
        stroke="#b45309"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Craciun() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const globuriRef = useRef([]);
  const [arataIndiciu, setArataIndiciu] = useState(true);

  useEffect(() => {
    const opreste = pornesteMotor({
      canvas: canvasRef.current,
      overlay: overlayRef.current,
      header: containerRef.current.parentElement,
      globuri: GLOBURI.map(([stanga, sfoara, , marime, intarziere], i) => ({
        el: globuriRef.current[i],
        stanga,
        // de la punctul de prindere până la centrul globului
        lungime: sfoara + marime * 0.7,
        raza: marime * 0.48,
        faza: intarziere * 2,
      })),
    });
    const ceas = setTimeout(() => setArataIndiciu(false), 14000);
    return () => {
      opreste();
      clearTimeout(ceas);
    };
  }, []);

  return (
    <>
      <div ref={containerRef} className={styles.craciun} aria-hidden="true">
        <Globulete refuri={globuriRef} />
        <Brad />
        <canvas ref={canvasRef} className={styles.ninsoare} />
        <p className={`${styles.indiciu} ${arataIndiciu ? "" : styles.ascuns}`}>
          Ține apăsat pe zăpada de jos și plimbă mouse-ul ca să rostogolești un bulgăre.
          Aruncă-l repede spre ecran sau lasă-l ușor jos: trei bulgări unul peste altul fac
          un om de zăpadă. Lovește globurile cu mouse-ul!
        </p>
      </div>
      {/* pe tot ecranul: bulgărele din mână, zborul și petele de zăpadă */}
      {createPortal(<canvas ref={overlayRef} className={styles.ecran} aria-hidden="true" />, document.body)}
    </>
  );
}
