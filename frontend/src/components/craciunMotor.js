// "Motorul" temei de Crăciun: ninsoare, zăpada de pe bară, bulgări, oameni de zăpadă,
// globuri cu fizică de pendul și petele de zăpadă de pe ecran.
// E JavaScript simplu, pe canvas, ca să meargă fluid (60 de cadre pe secundă) fără
// să redeseneze componente React.
//
//  canvas  = acoperă antetul (zăpada, fulgii, oamenii de zăpadă)
//  overlay = acoperă tot ecranul (bulgărele ținut în mână, zborul spre ecran, petele)
//  header  = elementul <header>, care primește evenimentele de mouse
//  globuri = [{ el, stanga (%), lungime (px până la centrul globului), raza, faza }]

const COLOANA = 2; // px, lățimea unei coloane din stratul de zăpadă
const ZAPADA_MAX = 14; // px, cât se depune singură din ninsoare
const ZAPADA_MAX_IMPINSA = 20; // px, cât de înalte pot fi grămezile împinse cu mouse-ul
const PANTA = 1.4; // px de la o coloană la alta: mai abrupt de atât, zăpada alunecă
const ZAPADA_START = 3;
const RAZA_PLUG = 18; // px, "lopata" mouse-ului care dă zăpada la o parte
const R_START = 6; // raza unui bulgăre nou
const R_MAX = 28;
const VITEZA_ARUNCARE = 850; // px/s: peste ea, bulgărele e aruncat spre ecran
const MAX_STIVE = 4;
const INTERACTIVE = "a, button, input, select, textarea, label, img";

const lerp = (a, b, t) => a + (b - a) * t;

// distanța de la punctul (px, py) la segmentul (x0, y0)-(x1, y1)
function distantaLaSegment(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)) : 0;
  return Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy));
}
const limiteaza = (v, min, max) => Math.max(min, Math.min(max, v));

// ---------- desen ----------

function deseneazaBulgare(ctx, x, y, r, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "rgba(15, 23, 42, 0.28)";
  ctx.shadowBlur = Math.max(4, r * 0.35);
  ctx.shadowOffsetY = r * 0.12;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.6, "#eef4fb");
  g.addColorStop(1, "#c3d3e6");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// centrele bilelor dintr-o stivă, de jos în sus
function centreStiva(s) {
  const centre = [];
  let y = s.baza - s.bile[0].r * 0.82;
  centre.push(y);
  for (let k = 1; k < s.bile.length; k++) {
    y -= s.bile[k - 1].r * 0.78 + s.bile[k].r * 0.78;
    centre.push(y);
  }
  return centre;
}

function deseneazaOmDeZapada(ctx, s, t) {
  const centre = centreStiva(s);
  const [jos, mij, sus] = s.bile;
  const [yJ, yM, yS] = centre;
  const x = s.x;

  // mic "pop" când e gata
  const v = s.gata ? t - s.tGata : 99;
  const scara = v < 0.6 ? 1 + 0.12 * Math.sin(v * 18) * (1 - v / 0.6) : 1;
  ctx.save();
  ctx.translate(x, s.baza);
  ctx.scale(scara, scara);
  ctx.translate(-x, -s.baza);

  // mâini (crenguțe), în spatele corpului
  if (s.gata) {
    ctx.strokeStyle = "#6b3f1d";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2, mij.r * 0.1);
    for (const sens of [-1, 1]) {
      const x0 = x + sens * mij.r * 0.8;
      const y0 = yM - mij.r * 0.15;
      const x1 = x + sens * mij.r * 2.05;
      const y1 = yM - mij.r * (sens < 0 ? 0.95 : 0.7);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.moveTo(lerp(x0, x1, 0.65), lerp(y0, y1, 0.65));
      ctx.lineTo(lerp(x0, x1, 0.65) + sens * mij.r * 0.25, lerp(y0, y1, 0.65) - mij.r * 0.4);
      ctx.stroke();
    }
  }

  s.bile.forEach((b, k) => deseneazaBulgare(ctx, x, centre[k], b.r));

  if (s.gata) {
    // nasturi
    ctx.fillStyle = "#1f2937";
    for (const [cy, rr] of [[yM - mij.r * 0.35, mij.r], [yM + mij.r * 0.05, mij.r], [yJ - jos.r * 0.3, jos.r]]) {
      ctx.beginPath();
      ctx.arc(x, cy, Math.max(1.6, rr * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    // fular
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.ellipse(x, yS + sus.r * 0.82, sus.r * 0.98, sus.r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + sus.r * 0.25, yS + sus.r * 0.82, sus.r * 0.3, sus.r * 0.9);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(x + sus.r * 0.25, yS + sus.r * 1.45, sus.r * 0.3, sus.r * 0.12);
    // ochi
    ctx.fillStyle = "#111827";
    for (const sens of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + sens * sus.r * 0.33, yS - sus.r * 0.2, Math.max(1.5, sus.r * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
    // zâmbet
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.arc(x + k * sus.r * 0.17, yS + sus.r * 0.42 - (2 - Math.abs(k)) * sus.r * 0.06, Math.max(1, sus.r * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    // nas de morcov
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(x - sus.r * 0.05, yS - sus.r * 0.02);
    ctx.lineTo(x + sus.r * 0.95, yS + sus.r * 0.12);
    ctx.lineTo(x - sus.r * 0.05, yS + sus.r * 0.24);
    ctx.closePath();
    ctx.fill();
    // pălărie
    const yPalarie = yS - sus.r * 0.78;
    ctx.fillStyle = "#111827";
    ctx.fillRect(x - sus.r * 0.82, yPalarie - sus.r * 0.12, sus.r * 1.64, sus.r * 0.2);
    ctx.fillRect(x - sus.r * 0.55, yPalarie - sus.r * 1.05, sus.r * 1.1, sus.r * 0.95);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(x - sus.r * 0.55, yPalarie - sus.r * 0.36, sus.r * 1.1, sus.r * 0.2);
  }
  ctx.restore();
}

// pată de zăpadă pe ecran ("pleosc"), cu formă neregulată și stropi în jur
function petaNoua(x, y, R) {
  const n = 16;
  return {
    x,
    y,
    R,
    t: 0,
    rotatie: Math.random() * Math.PI * 2,
    contur: Array.from({ length: n }, () => 0.78 + Math.random() * 0.38),
    stropi: Array.from({ length: 7 + Math.floor(Math.random() * 5) }, () => ({
      unghi: Math.random() * Math.PI * 2,
      dist: R * (1.15 + Math.random() * 0.8),
      r: 2 + Math.random() * R * 0.12,
    })),
  };
}

function deseneazaPeta(ctx, p) {
  const t = p.t;
  let scara = 1;
  if (t < 0.1) scara = 0.55 + 0.55 * (t / 0.1);
  else if (t < 0.22) scara = 1.1 - 0.1 * ((t - 0.1) / 0.12);
  const alpha = t > 2.7 ? Math.max(0, 1 - (t - 2.7) / 0.8) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);

  ctx.scale(scara, scara);
  ctx.rotate(p.rotatie);
  ctx.shadowColor = "rgba(30, 41, 59, 0.3)";
  ctx.shadowBlur = 10;

  // stropi în jur
  ctx.fillStyle = "#f8fbff";
  for (const s of p.stropi) {
    ctx.beginPath();
    ctx.arc(Math.cos(s.unghi) * s.dist, Math.sin(s.unghi) * s.dist, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // pata principală: contur neted printr-o curbă prin mijlocul laturilor
  const n = p.contur.length;
  const punct = (i) => {
    const a = (i / n) * Math.PI * 2;
    const k = p.contur[i % n];
    return [Math.cos(a) * p.R * k, Math.sin(a) * p.R * k];
  };
  const g = ctx.createRadialGradient(-p.R * 0.25, -p.R * 0.3, p.R * 0.1, 0, 0, p.R * 1.1);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.7, "#f0f5fb");
  g.addColorStop(1, "#d3e0ef");
  ctx.fillStyle = g;
  ctx.beginPath();
  const [x0, y0] = punct(0);
  const [x1, y1] = punct(1);
  ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2);
  for (let i = 1; i <= n; i++) {
    const [xa, ya] = punct(i);
    const [xb, yb] = punct(i + 1);
    ctx.quadraticCurveTo(xa, ya, (xa + xb) / 2, (ya + yb) / 2);
  }
  ctx.closePath();
  ctx.fill();

  // textură: câteva zone mai luminoase
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * p.R * 0.35, Math.sin(a) * p.R * 0.3, p.R * (0.14 + 0.05 * i), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- motorul ----------

export function pornesteMotor({ canvas, overlay, header, globuri }) {
  const ctx = canvas.getContext("2d");
  const octx = overlay.getContext("2d");
  let w = 0;
  let h = 0;
  let ow = 0;
  let oh = 0;
  let strat = new Float32Array(0);
  let fulgi = [];
  let timp = 0; // secunde de la pornire
  let ultimul = performance.now();
  let cadru = 0;
  let overlayGol = true;

  const particule = []; // bucăți de zăpadă în antet
  const particuleEcran = []; // bucăți de zăpadă pe ecran, la impact
  const stive = []; // oameni de zăpadă în construcție: { x, baza, bile: [{ r }], gata, tGata }
  const cad = []; // bulgări lăsați din mână, care cad: { x, y, vy, r }
  const zboruri = []; // bulgări aruncați spre ecran
  const pete = []; // pete de zăpadă pe ecran
  let bulgare = null; // bulgărele ținut în mână: { x, y, r }

  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, apasat: false, inauntru: false, istoric: [], ultimaMiscare: 0 };
  const pendule = globuri.map((g) => ({ ...g, unghi: 0, viteza: 0, lovitLa: -1 }));

  // ----- dimensiuni -----
  function redimensioneaza() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const vechi = strat;
    w = rect.width;
    h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    strat = new Float32Array(Math.ceil(w / COLOANA) + 1);
    for (let i = 0; i < strat.length; i++) {
      strat[i] = vechi.length
        ? vechi[Math.floor((i / strat.length) * vechi.length)]
        : ZAPADA_START + Math.random() * 1.5;
    }
    const numar = Math.min(170, Math.round(w / 7));
    while (fulgi.length < numar) fulgi.push(fulgNou(false));
    fulgi.length = numar;
    for (const s of stive) s.x = Math.min(s.x, w - 10);

    ow = window.innerWidth;
    oh = window.innerHeight;
    overlay.width = Math.round(ow * dpr);
    overlay.height = Math.round(oh * dpr);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    overlayGol = false;
  }

  function fulgNou(sus = true) {
    return {
      x: Math.random() * w,
      y: sus ? -10 - Math.random() * 40 : Math.random() * h,
      r: 1 + Math.random() * 2.2,
      vy: 0.35 + Math.random() * 0.9,
      faza: Math.random() * Math.PI * 2,
      amplitudine: 0.3 + Math.random() * 0.6,
    };
  }

  const col = (x) => limiteaza(Math.round(x / COLOANA), 0, strat.length - 1);
  const suprafata = (x) => h - strat[col(x)];

  // ----- zăpada de pe bară -----
  function depune(x) {
    const c = col(x);
    for (let d = -4; d <= 4; d++) {
      const i = c + d;
      if (i < 0 || i >= strat.length || strat[i] >= ZAPADA_MAX) continue;
      strat[i] = Math.min(ZAPADA_MAX, strat[i] + 0.55 * Math.exp(-(d * d) / 6));
    }
  }

  // pune zăpada împinsă lângă "lopată", spre exterior
  function depunePeMargine(x0, sens, cantitate) {
    let i = col(x0);
    let pasi = 0;
    while (cantitate > 0.01 && pasi < 40 && i >= 0 && i < strat.length) {
      const loc = ZAPADA_MAX_IMPINSA - strat[i];
      const pune = Math.min(loc, cantitate * 0.35 + 0.15);
      if (pune > 0) {
        strat[i] += pune;
        cantitate -= pune;
      }
      i += sens;
      pasi++;
    }
  }

  // zăpada alunecă de pe marginile prea abrupte, ca grămezile să arate natural
  function relaxeaza() {
    for (let trecere = 0; trecere < 2; trecere++) {
      const spreDreapta = trecere === 0;
      for (let k = 0; k < strat.length - 1; k++) {
        const i = spreDreapta ? k : strat.length - 2 - k;
        const d = strat[i] - strat[i + 1];
        if (Math.abs(d) > PANTA) {
          const muta = ((Math.abs(d) - PANTA) / 2) * Math.sign(d);
          strat[i] -= muta;
          strat[i + 1] += muta;
        }
      }
    }
  }

  function pufuri(x, y, cate, viteza = 1, lista = particule) {
    for (let k = 0; k < cate; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = (80 + Math.random() * 180) * viteza;
      lista.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: 1 + Math.random() * 2.5 * viteza,
        viata: 0.5 + Math.random() * 0.5,
        t: 0,
      });
    }
  }

  // mouse-ul trece prin zăpadă: o dă la o parte
  function ara(mx, my, vx) {
    if (my + RAZA_PLUG < h - ZAPADA_MAX_IMPINSA - 2) return;
    let stanga = 0;
    let dreapta = 0;
    const c0 = col(mx - RAZA_PLUG);
    const c1 = col(mx + RAZA_PLUG);
    for (let i = c0; i <= c1; i++) {
      const dx = i * COLOANA - mx;
      if (Math.abs(dx) >= RAZA_PLUG) continue;
      const jos = my + Math.sqrt(RAZA_PLUG * RAZA_PLUG - dx * dx);
      const limita = Math.max(0, h - jos);
      if (strat[i] > limita) {
        const dif = strat[i] - limita;
        strat[i] = limita;
        if (dx < 0) stanga += dif;
        else dreapta += dif;
      }
    }
    // mișcare rapidă: toată zăpada merge în direcția mișcării
    if (vx > 150) {
      dreapta += stanga;
      stanga = 0;
    } else if (vx < -150) {
      stanga += dreapta;
      dreapta = 0;
    }
    depunePeMargine(mx - RAZA_PLUG, -1, stanga);
    depunePeMargine(mx + RAZA_PLUG, 1, dreapta);
    const total = stanga + dreapta;
    if (total > 1.5) pufuri(mx + Math.sign(vx || 1) * RAZA_PLUG * 0.6, h - 6, Math.min(6, Math.ceil(total / 4)));
  }

  // cea mai groasă zăpadă din jurul cursorului (mouse-ul poate să o fi dat deja la o parte)
  function zapadaInJur(x) {
    let max = 0;
    for (let i = col(x - 40); i <= col(x + 40); i++) max = Math.max(max, strat[i]);
    return max;
  }

  // ----- oameni de zăpadă -----
  function stivaSub(b) {
    for (let k = stive.length - 1; k >= 0; k--) {
      const s = stive[k];
      if (s.gata || s.bile.length >= 3) continue;
      const varf = s.bile[s.bile.length - 1];
      if (Math.abs(s.x - b.x) < varf.r * 0.95 + b.r * 0.3) return s;
    }
    return null;
  }

  function aterizeaza(b) {
    const s = stivaSub(b);
    if (s) {
      s.bile.push({ r: b.r });
      if (s.bile.length === 3) {
        s.gata = true;
        s.tGata = timp;
        const centre = centreStiva(s);
        pufuri(s.x, centre[2], 14, 1.2);
      }
    } else {
      stive.push({ x: limiteaza(b.x, b.r, w - b.r), baza: suprafata(b.x) + 2, bile: [{ r: b.r }], gata: false, tGata: 0 });
      if (stive.length > MAX_STIVE) stive.shift();
    }
    pufuri(b.x, b.y + b.r * 0.6, 6, 0.7);
  }

  // ----- aruncare spre ecran -----
  function arunca(b, vx, vy) {
    const rect = canvas.getBoundingClientRect();
    const x0 = rect.left + b.x;
    const y0 = rect.top + b.y;
    const x1 = limiteaza(x0 + vx * 0.16, 60, ow - 60);
    const y1 = limiteaza(y0 + vy * 0.16 + 80, 60, oh - 60);
    zboruri.push({ x0, y0, x1, y1, r: b.r, t: 0, durata: 0.32 });
  }

  // ----- globurile -----
  function pozitieGlob(p) {
    const px = (p.stanga / 100) * w;
    return [px + p.lungime * Math.sin(p.unghi), p.lungime * Math.cos(p.unghi)];
  }

  function impinge(p, forta) {
    // viteza mouse-ului pe direcția în care se poate mișca globul (tangenta la cerc)
    const tangential = mouse.vx * Math.cos(p.unghi) - mouse.vy * Math.sin(p.unghi);
    p.viteza += forta * (tangential / p.lungime - p.viteza);
  }

  // mouse-ul a trecut prin glob între două evenimente: îl lovește, chiar dacă e rapid
  function lovesteGloburi(x0, y0, x1, y1) {
    for (const p of pendule) {
      if (!p.el.offsetParent || p.lovitLa > timp - 0.15) continue;
      const [bx, by] = pozitieGlob(p);
      const raza = p.raza + (bulgare ? bulgare.r : 8);
      if (distantaLaSegment(bx, by, x0, y0, x1, y1) < raza) {
        impinge(p, mouse.apasat ? 0.85 : 0.45);
        p.lovitLa = timp;
      }
    }
  }

  // ----- evenimente -----
  function pozitie(e) {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  function actualizeazaViteza(x, y) {
    const acum = performance.now();
    mouse.istoric.push({ x, y, t: acum });
    while (mouse.istoric.length > 2 && acum - mouse.istoric[0].t > 90) mouse.istoric.shift();
    const primul = mouse.istoric[0];
    const dt = (acum - primul.t) / 1000;
    if (dt > 0.005) {
      mouse.vx = (x - primul.x) / dt;
      mouse.vy = (y - primul.y) / dt;
    }
    mouse.ultimaMiscare = acum;
  }

  function laApasare(e) {
    if (e.button !== 0 || e.target.closest(INTERACTIVE)) return;
    const [x, y] = pozitie(e);
    mouse.x = x;
    mouse.y = y;
    mouse.istoric = [];
    actualizeazaViteza(x, y);

    // ia înapoi bulgărele de sus al unei stive
    for (let k = stive.length - 1; k >= 0 && !bulgare; k--) {
      const s = stive[k];
      const centre = centreStiva(s);
      const varf = s.bile[s.bile.length - 1];
      if (Math.hypot(x - s.x, y - centre[centre.length - 1]) <= varf.r) {
        bulgare = { x, y, r: varf.r };
        s.bile.pop();
        s.gata = false;
        if (s.bile.length === 0) stive.splice(k, 1);
      }
    }
    // pe zăpadă: începe un bulgăre nou
    if (!bulgare && y >= h - ZAPADA_MAX_IMPINSA - 14 && zapadaInJur(x) > 1.5) {
      bulgare = { x, y, r: R_START };
    }
    mouse.apasat = true;
    header.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }

  function laMiscare(e) {
    const [x, y] = pozitie(e);
    const [px, py] = [mouse.x, mouse.y];
    mouse.inauntru = true;
    mouse.x = x;
    mouse.y = y;
    actualizeazaViteza(x, y);

    if (px > -1e3) lovesteGloburi(px, py, x, y);
    if (!bulgare && px > -1e3) {
      // pași mici, ca să nu sară peste coloane la mișcări rapide
      const pasi = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 6));
      for (let k = 1; k <= pasi; k++) ara(lerp(px, x, k / pasi), lerp(py, y, k / pasi), mouse.vx);
    }

    let cursor = "";
    if (bulgare) cursor = "grabbing";
    else if (!e.target.closest(INTERACTIVE) && y >= h - ZAPADA_MAX_IMPINSA - 14 && y <= h && zapadaInJur(x) > 1.5)
      cursor = "grab";
    header.style.cursor = cursor;
  }

  function laEliberare(e, anulat = false) {
    if (!mouse.apasat) return;
    mouse.apasat = false;
    header.releasePointerCapture?.(e.pointerId);
    if (bulgare) {
      const viteza = Math.hypot(mouse.vx, mouse.vy);
      // bulgărele trebuie să aibă un pic de zăpadă ca să merite aruncat
      if (!anulat && viteza > VITEZA_ARUNCARE && bulgare.r >= R_START + 1) arunca(bulgare, mouse.vx, mouse.vy);
      else cad.push({ ...bulgare, vy: 0 });
      bulgare = null;
    }
    header.style.cursor = "";
  }

  const laAnulare = (e) => laEliberare(e, true);
  const laIesire = () => {
    mouse.inauntru = false;
    if (!mouse.apasat) {
      mouse.x = -1e4;
      mouse.y = -1e4;
    }
  };

  header.addEventListener("pointerdown", laApasare);
  header.addEventListener("pointermove", laMiscare);
  header.addEventListener("pointerup", laEliberare);
  header.addEventListener("pointercancel", laAnulare);
  header.addEventListener("pointerleave", laIesire);
  header.style.touchAction = "pan-y";

  // ----- actualizare + desen, la fiecare cadru -----
  function pas(acum) {
    const dt = Math.min(0.05, (acum - ultimul) / 1000);
    ultimul = acum;
    timp += dt;
    if (acum - mouse.ultimaMiscare > 60) {
      mouse.vx *= 0.7;
      mouse.vy *= 0.7;
    }

    // globurile: pendule cu gravitație, frecare, puțin vânt și lovituri de mouse
    for (const p of pendule) {
      if (!p.el.offsetParent) continue;
      const L = p.lungime;
      const vant = 0.55 * Math.sin(timp * 1.3 + p.faza);
      const acceleratie = -(1800 / L) * Math.sin(p.unghi) - 1.1 * p.viteza + vant;
      p.viteza += acceleratie * dt;

      // contact continuu, când mouse-ul (sau bulgărele) stă lipit de glob
      const [bx, by] = pozitieGlob(p);
      const mx = bulgare ? bulgare.x : mouse.x;
      const my = bulgare ? bulgare.y : mouse.y;
      if (Math.hypot(mx - bx, my - by) < p.raza + (bulgare ? bulgare.r : 8)) impinge(p, mouse.apasat ? 0.25 : 0.1);
      p.viteza = limiteaza(p.viteza, -14, 14);
      p.unghi = limiteaza(p.unghi + p.viteza * dt, -1.5, 1.5);
      p.el.style.transform = `translateX(-50%) rotate(${p.unghi}rad)`;
    }

    // bulgărele din mână: se rostogolește prin zăpadă și crește
    if (bulgare) {
      bulgare.x = limiteaza(mouse.x, 0, w);
      bulgare.y = mouse.y;
      const c = col(bulgare.x);
      if (bulgare.y + bulgare.r >= h - strat[c] - 4 && bulgare.y < h + bulgare.r && bulgare.r < R_MAX) {
        const rata = (5 + Math.abs(mouse.vx) * 0.05) * dt;
        let luat = 0;
        const c0 = col(bulgare.x - bulgare.r * 0.8);
        const c1 = col(bulgare.x + bulgare.r * 0.8);
        for (let i = c0; i <= c1; i++) {
          const ia = Math.min(strat[i], rata);
          strat[i] -= ia;
          luat += ia;
        }
        const arie = Math.PI * bulgare.r * bulgare.r + luat * COLOANA * 3;
        bulgare.r = Math.min(R_MAX, Math.sqrt(arie / Math.PI));
      }
    }

    relaxeaza();

    // bulgări care cad
    for (let k = cad.length - 1; k >= 0; k--) {
      const b = cad[k];
      b.vy += 2600 * dt;
      b.y += b.vy * dt;
      const s = stivaSub(b);
      let jos;
      if (s) {
        const centre = centreStiva(s);
        const varf = s.bile[s.bile.length - 1];
        jos = centre[centre.length - 1] - (varf.r * 0.78 + b.r * 0.78);
      } else {
        jos = suprafata(b.x) + 2 - b.r * 0.82;
      }
      if (b.y >= jos) {
        b.y = jos;
        aterizeaza(b);
        cad.splice(k, 1);
      }
    }

    // ----- desen în antet -----
    ctx.clearRect(0, 0, w, h);

    // fulgi; se feresc de mouse
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    for (const f of fulgi) {
      f.y += f.vy * dt * 60;
      f.x += Math.sin(timp * 1.1 + f.faza) * f.amplitudine * 0.5 * dt * 60;
      if (mouse.inauntru) {
        const dx = f.x - mouse.x;
        const dy = f.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < 60 && d > 0.1) {
          f.x += (dx / d) * (60 - d) * 0.08;
          f.y += (dy / d) * (60 - d) * 0.04;
        }
      }
      if (f.x < 0) f.x += w;
      if (f.x > w) f.x -= w;
      if (f.y + f.r >= suprafata(f.x)) {
        depune(f.x);
        Object.assign(f, fulgNou(true));
        continue;
      }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // stratul de zăpadă de pe bară
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < strat.length; i++) ctx.lineTo(i * COLOANA, h - strat[i]);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = "#f8fafc";
    ctx.shadowColor = "rgba(15, 23, 42, 0.25)";
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowBlur = 0;

    for (const s of stive) deseneazaOmDeZapada(ctx, s, timp);
    for (const b of cad) deseneazaBulgare(ctx, b.x, b.y, b.r);

    for (let k = particule.length - 1; k >= 0; k--) {
      const p = particule[k];
      p.t += dt;
      if (p.t > p.viata) {
        particule.splice(k, 1);
        continue;
      }
      p.vy += 700 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.fillStyle = `rgba(255, 255, 255, ${1 - p.t / p.viata})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // ----- desen pe tot ecranul -----
    const areCeva = bulgare || zboruri.length || pete.length || particuleEcran.length;
    if (areCeva || !overlayGol) {
      octx.clearRect(0, 0, ow, oh);
      overlayGol = !areCeva;
    }
    if (areCeva) {
      const rect = canvas.getBoundingClientRect();

      for (const p of pete) deseneazaPeta(octx, p);

      // bulgărele din mână se desenează aici, ca să nu fie tăiat la marginea antetului
      if (bulgare) deseneazaBulgare(octx, rect.left + bulgare.x, rect.top + bulgare.y, bulgare.r);

      // zborul spre ecran: se apropie (crește) și apoi se lovește
      for (let k = zboruri.length - 1; k >= 0; k--) {
        const z = zboruri[k];
        z.t += dt;
        const p = Math.min(1, z.t / z.durata);
        const e = p * p;
        const x = lerp(z.x0, z.x1, e);
        const y = lerp(z.y0, z.y1, e) - Math.sin(p * Math.PI) * 50;
        const r = z.r * (1 + 2.6 * e);
        deseneazaBulgare(octx, x, y, r);
        if (p >= 1) {
          zboruri.splice(k, 1);
          pete.push(petaNoua(x, y, r * 1.05));
          pufuri(x, y, 18, 1.6, particuleEcran);
        }
      }

      for (let k = pete.length - 1; k >= 0; k--) {
        pete[k].t += dt;
        if (pete[k].t > 3.5) pete.splice(k, 1);
      }

      octx.fillStyle = "#ffffff";
      for (let k = particuleEcran.length - 1; k >= 0; k--) {
        const p = particuleEcran[k];
        p.t += dt;
        if (p.t > p.viata) {
          particuleEcran.splice(k, 1);
          continue;
        }
        p.vy += 900 * dt;
        p.x += p.vx * dt * 1.6;
        p.y += p.vy * dt;
        octx.globalAlpha = 1 - p.t / p.viata;
        octx.beginPath();
        octx.arc(p.x, p.y, p.r * 1.4, 0, Math.PI * 2);
        octx.fill();
      }
      octx.globalAlpha = 1;
    }

    cadru = requestAnimationFrame(pas);
  }

  redimensioneaza();
  const observator = new ResizeObserver(redimensioneaza);
  observator.observe(canvas);
  window.addEventListener("resize", redimensioneaza);
  cadru = requestAnimationFrame(pas);

  return () => {
    cancelAnimationFrame(cadru);
    observator.disconnect();
    window.removeEventListener("resize", redimensioneaza);
    header.removeEventListener("pointerdown", laApasare);
    header.removeEventListener("pointermove", laMiscare);
    header.removeEventListener("pointerup", laEliberare);
    header.removeEventListener("pointercancel", laAnulare);
    header.removeEventListener("pointerleave", laIesire);
    header.style.cursor = "";
    header.style.touchAction = "";
    for (const p of pendule) p.el.style.transform = "";
  };
}
