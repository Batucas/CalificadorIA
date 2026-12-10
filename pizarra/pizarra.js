/* AmelIA — Motor de la «Pizarra compartida»: lienzo infinito en SVG con lápiz, resaltador, borrador, figuras,
   flechas que se pegan a las figuras, texto y notas adhesivas. Pensada para dibujar con el mouse: las «formas
   inteligentes» convierten un círculo chueco en uno perfecto, un cuadrado torcido en uno recto y una línea con punta en
   una flecha. Incluye «Ordenar» (alinea e iguala las figuras) y el armado de diagramas que devuelve la IA.

   La usan la app del docente (web/pizarras.js) y la página de los estudiantes en el portal (portal/pizarra), que la
   reciben copiada por construir.bat. Pizarra.Canal conecta a todos en tiempo real por la nube (Supabase Realtime).

   Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";

(function () {
  const NS = "http://www.w3.org/2000/svg";
  const FUENTE = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";
  const COLORES = ["#1f2937", "#2563eb", "#dc2626", "#16a34a", "#ea580c", "#9333ea", "#0891b2", "#ffffff"];
  const RELLENOS = { "": "Sin relleno", "#fef3c7": "Amarillo", "#dbeafe": "Celeste", "#dcfce7": "Verde", "#fee2e2": "Rosado", "#ede9fe": "Lila", "#f3f4f6": "Gris" };
  const NOTAS = ["#fef08a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#fed7aa"];
  const GROSORES = [2, 4, 8];
  const TAMANOS = [14, 18, 24, 32, 40, 56, 72, 96];   // tamaños de letra (texto, notas y texto dentro de figuras)
  /* colores de fondo de la hoja: en los oscuros (como una pizarra verde o negra) se escribe con tiza blanca */
  const FONDOS_COLOR = { "#ffffff": "Blanco", "#fdf8ec": "Crema", "#eef1f5": "Gris claro", "#1e3b2f": "Verde pizarra", "#1b1e24": "Negro", "#13233f": "Azul noche" };
  const esOscuro = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ""); if (!m) return false;
    const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 128; };
  const lineaFondo = (c) => (esOscuro(c) ? "rgba(255,255,255,.16)" : "#e5e7eb");
  const puntoFondo = (c) => (esOscuro(c) ? "rgba(255,255,255,.28)" : "#cbd5e1");
  const FORMAS = ["rect", "elipse", "rombo", "triangulo"];
  const LINEAS = ["linea", "flecha"];
  const r1 = (n) => Math.round(n * 10) / 10;
  const escX = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nuevoId = (pref) => `${pref || "e"}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const copia = (o) => JSON.parse(JSON.stringify(o));

  /* ------------------------------------------------------------------ medir y partir textos */
  const lienzoMedir = document.createElement("canvas").getContext("2d");
  function ancho(texto, tam, negrita) { lienzoMedir.font = `${negrita ? "600 " : ""}${tam}px ${FUENTE}`; return lienzoMedir.measureText(texto).width; }
  function partir(texto, tam, max, negrita) {
    const out = [];
    String(texto || "").split("\n").forEach((par) => {
      const pal = par.split(/\s+/).filter(Boolean);
      if (!pal.length) { out.push(""); return; }
      let lin = "";
      pal.forEach((p) => {
        const prueba = lin ? `${lin} ${p}` : p;
        if (!lin || ancho(prueba, tam, negrita) <= max) lin = prueba;
        else { out.push(lin); lin = p; }
      });
      out.push(lin);
    });
    return out;
  }

  /* ------------------------------------------------------------------ geometría */
  function caja(e) {
    if (e.t === "trazo") {
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      for (let i = 0; i < e.pts.length; i += 2) { x1 = Math.min(x1, e.pts[i]); x2 = Math.max(x2, e.pts[i]); y1 = Math.min(y1, e.pts[i + 1]); y2 = Math.max(y2, e.pts[i + 1]); }
      const g = (e.grosor || 2) / 2;
      return { x: x1 - g, y: y1 - g, w: x2 - x1 + 2 * g, h: y2 - y1 + 2 * g };
    }
    if (LINEAS.includes(e.t)) return { x: Math.min(e.x1, e.x2), y: Math.min(e.y1, e.y2), w: Math.abs(e.x2 - e.x1), h: Math.abs(e.y2 - e.y1) };
    if (e.t === "texto") {
      const lineas = String(e.texto || "").split("\n");
      return { x: e.x, y: e.y, w: Math.max(20, ...lineas.map((l) => ancho(l, e.tam || 24))), h: lineas.length * (e.tam || 24) * 1.25 };
    }
    return { x: Math.min(e.x, e.x + e.w), y: Math.min(e.y, e.y + e.h), w: Math.abs(e.w), h: Math.abs(e.h) };
  }
  const centro = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  /* punto del borde de una figura en dirección a (tx, ty) */
  function borde(e, tx, ty, separa = 4) {
    const b = caja(e), c = centro(b), hw = b.w / 2 + separa, hh = b.h / 2 + separa;
    const dx = tx - c.x, dy = ty - c.y;
    if (!dx && !dy) return c;
    let t;
    if (e.t === "elipse") t = 1 / Math.sqrt((dx / hw) ** 2 + (dy / hh) ** 2);
    else if (e.t === "rombo") t = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
    else t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    t = Math.min(t, 1);
    return { x: c.x + dx * t, y: c.y + dy * t };
  }
  const pegable = (e) => e && (FORMAS.includes(e.t) || e.t === "nota" || e.t === "texto");

  /* ------------------------------------------------------------------ simplificar y reconocer trazos */
  function rdp(p, eps) {   // Ramer–Douglas–Peucker sobre una lista de {x,y}
    if (p.length < 3) return p.slice();
    let max = 0, idx = 0;
    const a = p[0], b = p[p.length - 1];
    for (let i = 1; i < p.length - 1; i++) { const d = distSeg(p[i].x, p[i].y, a.x, a.y, b.x, b.y); if (d > max) { max = d; idx = i; } }
    if (max <= eps) return [a, b];
    return rdp(p.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(p.slice(idx), eps));
  }
  const aPuntos = (pts) => { const o = []; for (let i = 0; i < pts.length; i += 2) o.push({ x: pts[i], y: pts[i + 1] }); return o; };
  const largo = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0);
  function areaPoligono(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return Math.abs(a / 2); }

  /* Devuelve la figura que el trazo quiso dibujar (o null si parece escritura o un dibujo libre). */
  function reconocer(trazo) {
    const p = aPuntos(trazo.pts);
    if (p.length < 4) return null;
    const L = largo(p), b = caja(trazo), diag = Math.hypot(b.w, b.h);
    if (diag < 24) return null;   // muy chico: letra, punto o tilde
    const base = { color: trazo.color, grosor: trazo.grosor, autor: trazo.autor, relleno: "" };
    const ini = p[0], fin = p[p.length - 1], cuerda = Math.hypot(fin.x - ini.x, fin.y - ini.y);
    // línea recta
    if (cuerda / L > 0.93) return { ...base, t: "linea", x1: r1(ini.x), y1: r1(ini.y), x2: r1(fin.x), y2: r1(fin.y) };
    // flecha de un solo trazo: un tramo recto hasta la punta y una «cabeza» corta que vuelve
    let punta = 0, dmax = 0;
    p.forEach((q, i) => { const d = Math.hypot(q.x - ini.x, q.y - ini.y); if (d > dmax) { dmax = d; punta = i; } });
    if (punta >= 1 && punta < p.length - 1) {
      const tramo = p.slice(0, punta + 1), lt = largo(tramo);
      if (dmax / lt > 0.9 && L - lt < 0.6 * lt && dmax > 40) {
        const q = p[punta];
        return { ...base, t: "flecha", x1: r1(ini.x), y1: r1(ini.y), x2: r1(q.x), y2: r1(q.y) };
      }
    }
    // figuras cerradas
    if (cuerda > Math.max(0.22 * L, 30) || L < 80) return null;
    const cerrado = rdp(p.concat([p[0]]), Math.max(6, diag * 0.07)).slice(0, -1);
    const lleno = areaPoligono(p) / (b.w * b.h || 1);
    const caja0 = { x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h) };
    if (b.w < 16 || b.h < 16) return null;
    if (cerrado.length === 3 || (lleno > 0.36 && lleno < 0.6 && cerrado.length <= 5)) {
      // ¿rombo (4 puntas en los lados) o triángulo?
      if (cerrado.length === 4 && lleno < 0.62) return { ...base, ...caja0, t: "rombo" };
      return { ...base, ...caja0, t: "triangulo" };
    }
    if (cerrado.length === 4 && lleno >= 0.4 && lleno < 0.66) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const enLados = cerrado.every((q) => Math.abs(q.x - cx) < b.w * 0.22 || Math.abs(q.y - cy) < b.h * 0.22);
      if (enLados) return { ...base, ...caja0, t: "rombo" };
    }
    if (lleno >= 0.86 || (cerrado.length >= 4 && cerrado.length <= 6 && lleno > 0.8)) return { ...base, ...caja0, t: "rect" };
    if (lleno >= 0.62) return { ...base, ...caja0, t: "elipse" };
    return null;
  }

  /* ------------------------------------------------------------------ dibujar elementos (SVG en texto) */
  function rutaTrazo(pts) {
    if (pts.length <= 2) return `M${pts[0]} ${pts[1]}l0.01 0`;
    if (pts.length === 4) return `M${pts[0]} ${pts[1]}L${pts[2]} ${pts[3]}`;
    let d = `M${pts[0]} ${pts[1]}`;
    for (let i = 2; i < pts.length - 2; i += 2) {
      const mx = (pts[i] + pts[i + 2]) / 2, my = (pts[i + 1] + pts[i + 3]) / 2;
      d += `Q${pts[i]} ${pts[i + 1]} ${r1(mx)} ${r1(my)}`;
    }
    return d + `L${pts[pts.length - 2]} ${pts[pts.length - 1]}`;
  }
  function textoCentrado(texto, b, tam, color) {
    if (!texto) return "";
    const lineas = partir(texto, tam, Math.max(30, b.w - 16));
    const alto = lineas.length * tam * 1.22, y0 = b.y + b.h / 2 - alto / 2 + tam * 0.95;
    return `<text x="${b.x + b.w / 2}" y="${y0}" font-size="${tam}" fill="${color}" text-anchor="middle" font-family="${FUENTE}">${lineas.map((l, i) =>
      `<tspan x="${b.x + b.w / 2}" ${i ? `dy="${tam * 1.22}"` : ""}>${escX(l)}</tspan>`).join("")}</text>`;
  }
  function extremos(e, porId) {
    let a = { x: e.x1, y: e.y1 }, b = { x: e.x2, y: e.y2 };
    const A = e.desde && porId(e.desde), B = e.hasta && porId(e.hasta);
    const cA = A ? centro(caja(A)) : a, cB = B ? centro(caja(B)) : b;
    if (A) a = borde(A, cB.x, cB.y);
    if (B) b = borde(B, cA.x, cA.y, 6);
    return { a, b };
  }
  function svgElemento(e, porId) {
    const g = e.grosor || 2, col = e.color || "#1f2937";
    if (e.t === "trazo") {
      return `<path d="${rutaTrazo(e.pts)}" fill="none" stroke="${col}" stroke-width="${e.resaltador ? g * 4 : g}" stroke-linecap="round" stroke-linejoin="round" ${e.resaltador ? 'opacity=".35"' : ""}/>`;
    }
    if (LINEAS.includes(e.t)) {
      const { a, b } = extremos(e, porId);
      let s = `<line x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}" stroke="${col}" stroke-width="${g}" stroke-linecap="round"/>`;
      if (e.t === "flecha") {
        const ang = Math.atan2(b.y - a.y, b.x - a.x), t = 9 + g * 2.2;
        const p1 = [b.x - t * Math.cos(ang - 0.42), b.y - t * Math.sin(ang - 0.42)], p2 = [b.x - t * Math.cos(ang + 0.42), b.y - t * Math.sin(ang + 0.42)];
        s += `<path d="M${r1(p1[0])} ${r1(p1[1])}L${r1(b.x)} ${r1(b.y)}L${r1(p2[0])} ${r1(p2[1])}z" fill="${col}" stroke="${col}" stroke-width="${g}" stroke-linejoin="round"/>`;
      }
      if (e.texto) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, tam = 15, w = ancho(e.texto, tam) + 10;
        s += `<rect x="${r1(mx - w / 2)}" y="${r1(my - 11)}" width="${r1(w)}" height="22" rx="5" fill="#fff" opacity=".92"/>
          <text x="${r1(mx)}" y="${r1(my + 5)}" font-size="${tam}" text-anchor="middle" fill="${col}" font-family="${FUENTE}" font-style="italic">${escX(e.texto)}</text>`;
      }
      return s;
    }
    if (e.t === "texto") {
      const tam = e.tam || 24;
      return `<text x="${e.x}" y="${e.y + tam * 0.95}" font-size="${tam}" fill="${col}" font-family="${FUENTE}" ${e.negrita ? 'font-weight="700"' : ""}>${String(e.texto || "").split("\n").map((l, i) =>
        `<tspan x="${e.x}" ${i ? `dy="${tam * 1.25}"` : ""}>${escX(l) || " "}</tspan>`).join("")}</text>`;
    }
    const b = caja(e), rel = e.relleno || "none";
    if (e.t === "nota") {
      const tam = e.tam || 18, lineas = partir(e.texto, tam, b.w - 22);
      return `<rect x="${b.x + 3}" y="${b.y + 5}" width="${b.w}" height="${b.h}" rx="4" fill="#000" opacity=".1"/>
        <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4" fill="${e.relleno || NOTAS[0]}"/>
        <text x="${b.x + 11}" y="${b.y + 11 + tam}" font-size="${tam}" fill="#1f2937" font-family="${FUENTE}">${lineas.map((l, i) =>
          `<tspan x="${b.x + 11}" ${i ? `dy="${tam * 1.25}"` : ""}>${escX(l)}</tspan>`).join("")}</text>`;
    }
    let forma;
    if (e.t === "rect") forma = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${Math.min(10, b.w / 6, b.h / 6)}"`;
    else if (e.t === "elipse") forma = `<ellipse cx="${b.x + b.w / 2}" cy="${b.y + b.h / 2}" rx="${b.w / 2}" ry="${b.h / 2}"`;
    else if (e.t === "rombo") forma = `<polygon points="${b.x + b.w / 2},${b.y} ${b.x + b.w},${b.y + b.h / 2} ${b.x + b.w / 2},${b.y + b.h} ${b.x},${b.y + b.h / 2}"`;
    else forma = `<polygon points="${b.x + b.w / 2},${b.y} ${b.x + b.w},${b.y + b.h} ${b.x},${b.y + b.h}"`;
    const tb = e.t === "triangulo" ? { x: b.x + b.w * 0.2, y: b.y + b.h * 0.35, w: b.w * 0.6, h: b.h * 0.6 }
      : e.t === "rombo" ? { x: b.x + b.w * 0.18, y: b.y, w: b.w * 0.64, h: b.h } : b;
    return `${forma} fill="${rel}" stroke="${col}" stroke-width="${g}" stroke-linejoin="round"/>${textoCentrado(e.texto, tb, e.tam || 18, col === "#ffffff" && e.relleno ? "#1f2937" : col)}`;
  }
  function fondoSVG(fondo, id, color) {
    if (fondo === "cuadros") return `<pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${lineaFondo(color)}" stroke-width="1"/></pattern>`;
    if (fondo === "puntos") return `<pattern id="${id}" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="15" cy="15" r="1.6" fill="${puntoFondo(color)}"/></pattern>`;
    if (fondo === "lineas") return `<pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 39.5H40" stroke="${esOscuro(color) ? "rgba(255,255,255,.18)" : "#dbeafe"}" stroke-width="1.2"/></pattern>`;
    return "";
  }

  /* SVG suelto de una hoja (para la miniatura, la imagen PNG y el PDF). */
  function svgHoja(hoja, { ancho: anchoMax = 0, margen = 40, fondo = true } = {}) {
    const els = hoja.elementos || [];
    const mapa = new Map(els.map((e) => [e.id, e])), porId = (id) => mapa.get(id);
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    els.forEach((e) => { const b = caja(e); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); });
    if (!els.length) { x1 = 0; y1 = 0; x2 = 800; y2 = 500; }
    x1 -= margen; y1 -= margen; x2 += margen; y2 += margen;
    const w = Math.max(200, x2 - x1), h = Math.max(120, y2 - y1), esc = anchoMax ? Math.min(1, anchoMax / w) : 1;
    const pat = fondo ? fondoSVG(hoja.fondo, "f", hoja.color) : "", base = fondo ? hoja.color || "#ffffff" : "#ffffff";
    return {
      ancho: Math.round(w * esc), alto: Math.round(h * esc),
      svg: `<svg xmlns="${NS}" width="${Math.round(w * esc)}" height="${Math.round(h * esc)}" viewBox="${r1(x1)} ${r1(y1)} ${r1(w)} ${r1(h)}">
        ${pat ? `<defs>${pat}</defs>` : ""}<rect x="${r1(x1)}" y="${r1(y1)}" width="${r1(w)}" height="${r1(h)}" fill="${base}"/>${pat ? `<rect x="${r1(x1)}" y="${r1(y1)}" width="${r1(w)}" height="${r1(h)}" fill="url(#f)"/>` : ""}
        ${els.map((e) => svgElemento(e, porId)).join("")}</svg>`,
    };
  }
  function pngHoja(hoja, escala = 2) {
    const { svg, ancho: w, alto: h } = svgHoja(hoja);
    const lim = Math.min(escala, 6000 / Math.max(w, h));
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = Math.round(w * lim); c.height = Math.round(h * lim);
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL("image/png"));
      };
      img.onerror = () => mal(new Error("No se pudo crear la imagen."));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }

  /* ------------------------------------------------------------------ diagramas de la IA */
  function armarDiagrama(dg, cx, cy, autor) {
    const tipo = dg.tipo || "mapa";
    const nodos = (dg.nodos || []).filter((n) => n && n.id != null).slice(0, 40);
    const ids = new Set(nodos.map((n) => String(n.id)));
    const enlaces = (dg.enlaces || []).filter((l) => l && ids.has(String(l.desde)) && ids.has(String(l.hasta)) && String(l.desde) !== String(l.hasta));
    const tam = 17, colores = ["#fef3c7", "#dbeafe", "#dcfce7", "#ede9fe", "#fee2e2", "#f3f4f6"];
    const med = {};
    nodos.forEach((n) => {
      const txt = String(n.texto || "").slice(0, 160), w = Math.max(130, Math.min(230, ancho(txt, tam) + 34));
      const lineas = partir(txt, tam, w - 18).length;
      let forma = { inicio: "elipse", fin: "elipse", decision: "rombo", dato: "rect" }[n.forma] || "rect";
      if (tipo === "ciclo") forma = "elipse";
      const extra = forma === "rombo" ? 1.7 : forma === "elipse" ? 1.25 : 1;
      med[n.id] = { n, txt, forma, w: Math.round(w * (forma === "rombo" ? 1.35 : 1)), h: Math.round((lineas * tam * 1.22 + 26) * extra) };
    });
    const pos = {};
    if (tipo === "tiempo") {
      let x = 0;
      nodos.forEach((n, i) => { const m = med[n.id]; pos[n.id] = { x, y: i % 2 ? 70 : -70 - m.h }; x += Math.max(m.w * 0.75, 150); });
    } else if (tipo === "ciclo") {
      const R = Math.max(170, nodos.length * 48);
      nodos.forEach((n, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / nodos.length, m = med[n.id]; pos[n.id] = { x: R * Math.cos(a) * 1.25 - m.w / 2, y: R * Math.sin(a) - m.h / 2 }; });
    } else {
      // por niveles: raíces = sin flechas que lleguen; nivel = camino más largo desde una raíz (sin ciclos)
      const entra = {}, sale = {};
      nodos.forEach((n) => { entra[n.id] = []; sale[n.id] = []; });
      enlaces.forEach((l) => { sale[l.desde].push(String(l.hasta)); entra[l.hasta].push(String(l.desde)); });
      const nivel = {};
      let raices = nodos.filter((n) => !entra[n.id].length).map((n) => String(n.id));
      if (!raices.length && nodos.length) raices = [String(nodos[0].id)];
      const cola = raices.map((r) => [r, 0]), visto = new Set();
      while (cola.length) {
        const [id, nv] = cola.shift();
        if (nivel[id] !== undefined && nivel[id] >= nv) continue;
        if (visto.size > 400) break;
        nivel[id] = nv; visto.add(id);
        sale[id].forEach((h) => { if (nivel[h] === undefined || nivel[h] < nv + 1) if (nv + 1 < nodos.length) cola.push([h, nv + 1]); });
      }
      nodos.forEach((n) => { if (nivel[n.id] === undefined) nivel[n.id] = 0; });
      const filas = [];
      nodos.forEach((n) => { (filas[nivel[n.id]] = filas[nivel[n.id]] || []).push(String(n.id)); });
      const horizontal = tipo === "sinoptico";
      const orden = {};
      filas.forEach((f, k) => {
        if (k) f.sort((a, b) => { const pa = entra[a].map((x) => orden[x] ?? 0), pb = entra[b].map((x) => orden[x] ?? 0);
          return (pa.length ? pa.reduce((s, v) => s + v, 0) / pa.length : 0) - (pb.length ? pb.reduce((s, v) => s + v, 0) / pb.length : 0); });
        f.forEach((id, i) => (orden[id] = i));
      });
      // árbol ordenado: cada nodo bajo su «padre» (el primero del nivel de arriba que apunta a él)
      const padre = {}, hijos = {};
      nodos.forEach((n) => { hijos[n.id] = []; });
      filas.forEach((f) => f.forEach((id) => {
        const cand = entra[id].filter((x) => nivel[x] === nivel[id] - 1).sort((a, b) => orden[a] - orden[b]);
        padre[id] = cand.length ? cand[0] : null;
        if (padre[id] != null) hijos[padre[id]].push(id);
      }));
      const largoDe = (id) => (horizontal ? med[id].h : med[id].w), hueco = horizontal ? 22 : 40, memo = {};
      const tramo = (id) => memo[id] ?? (memo[id] = Math.max(largoDe(id), hijos[id].reduce((s, h) => s + tramo(h) + hueco, -hueco)));
      const centroDe = {};
      const ubicar = (id, ini) => {
        const t2 = tramo(id);
        centroDe[id] = ini + t2 / 2;
        const tot = hijos[id].reduce((s, h) => s + tramo(h) + hueco, -hueco);
        let k = ini + (t2 - tot) / 2;
        hijos[id].forEach((h) => { ubicar(h, k); k += tramo(h) + hueco; });
      };
      let ini = 0;
      filas.flat().filter((id) => padre[id] == null).forEach((id) => { ubicar(id, ini); ini += tramo(id) + hueco * 2; });
      if (horizontal) {
        const colX = []; let x = 0;
        filas.forEach((f, k) => { colX[k] = x; x += Math.max(...f.map((id) => med[id].w)) + 90; });
        nodos.forEach((n) => { const id = String(n.id); pos[id] = { x: colX[nivel[id]], y: centroDe[id] - med[id].h / 2 }; });
      } else {
        const filaY = [], altoF = []; let y = 0;
        filas.forEach((f, k) => { filaY[k] = y; altoF[k] = Math.max(...f.map((id) => med[id].h)); y += altoF[k] + (enlaces.some((l) => l.texto) ? 110 : 80); });
        nodos.forEach((n) => { const id = String(n.id); pos[id] = { x: centroDe[id] - med[id].w / 2, y: filaY[nivel[id]] + (altoF[nivel[id]] - med[id].h) / 2 }; });
      }
    }
    // centrar en (cx, cy)
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    nodos.forEach((n) => { const p = pos[n.id], m = med[n.id]; x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x + m.w); y2 = Math.max(y2, p.y + m.h); });
    const dx = cx - (x1 + x2) / 2, dy = cy - (y1 + y2) / 2;
    const out = [], idDe = {};
    if (dg.titulo) out.push({ id: nuevoId("ia"), t: "texto", x: Math.round(x1 + dx), y: Math.round(y1 + dy - 70), texto: String(dg.titulo).slice(0, 120), tam: 30, negrita: true, color: "#1f2937", autor });
    if (tipo === "tiempo" && nodos.length) out.push({ id: nuevoId("ia"), t: "flecha", x1: Math.round(x1 + dx - 30), y1: Math.round(cy), x2: Math.round(x2 + dx + 40), y2: Math.round(cy), color: "#1f2937", grosor: 4, autor });
    nodos.forEach((n, i) => {
      const m = med[n.id], p = pos[n.id], id = nuevoId("ia");
      idDe[n.id] = id;
      const nv = tipo === "ciclo" || tipo === "tiempo" ? i : Math.round((p.y - y1) / 100);
      out.push({ id, t: m.forma, x: Math.round(p.x + dx), y: Math.round(p.y + dy), w: m.w, h: m.h, texto: m.txt, tam, color: "#1f2937", grosor: 2,
        relleno: colores[(tipo === "sinoptico" ? Math.round((p.x - x1) / 200) : nv) % colores.length], autor });
      if (tipo === "tiempo") out.push({ id: nuevoId("ia"), t: "linea", x1: Math.round(p.x + dx + m.w / 2), y1: Math.round(cy), x2: Math.round(p.x + dx + m.w / 2), y2: Math.round(cy), hasta: id, color: "#94a3b8", grosor: 2, autor });
    });
    const lazos = tipo === "ciclo" ? nodos.map((n, i) => ({ desde: n.id, hasta: nodos[(i + 1) % nodos.length].id })) : enlaces;
    if (nodos.length > 1 || tipo !== "ciclo") lazos.forEach((l) => {
      const a = idDe[l.desde], b = idDe[l.hasta];
      if (!a || !b) return;
      out.push({ id: nuevoId("ia"), t: tipo === "sinoptico" ? "linea" : "flecha", x1: 0, y1: 0, x2: 0, y2: 0, desde: a, hasta: b,
        texto: l.texto ? String(l.texto).slice(0, 40) : "", color: "#334155", grosor: 2, autor });
    });
    return out;
  }

  /* ------------------------------------------------------------------ íconos de la barra */
  const IC = {
    sel: '<path d="M5 3l14 8-6 2-3 6z"/>', mano: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-6.5V4a1.5 1.5 0 0 1 3 0v8m0-6.5a1.5 1.5 0 0 1 3 0V13m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L4.6 15a1.5 1.5 0 0 1 2.5-1.7L8 14.5"/>',
    lapiz: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', resaltador: '<path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
    borrador: '<path d="M7 21h10"/><path d="M5.5 13.5l7-7a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H8.5L5.5 16a1.8 1.8 0 0 1 0-2.5z"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="2"/>', elipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>', rombo: '<path d="M12 3l9 9-9 9-9-9z"/>',
    triangulo: '<path d="M12 4l9 16H3z"/>', linea: '<path d="M5 19L19 5"/>', flecha: '<path d="M5 19L19 5M10 5h9v9"/>',
    texto: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', nota: '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>',
    deshacer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', rehacer: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    menos: '<path d="M5 12h14"/>', mas: '<path d="M12 5v14M5 12h14"/>', ajustar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    chispa: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>', basura: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    formas: '<rect x="3" y="3" width="8" height="8" rx="1"/><circle cx="17" cy="17" r="4"/><path d="M17 3l4 7h-8z"/>',
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ""}</svg>`;
  const NOMBRES = { sel: "Seleccionar y mover (V)", mano: "Mover la vista (barra espaciadora)", lapiz: "Lápiz (P)", resaltador: "Resaltador (H)", borrador: "Borrador (E)",
    formas: "Figuras", rect: "Rectángulo (R)", elipse: "Círculo o elipse (O)", rombo: "Rombo (decisión)", triangulo: "Triángulo", linea: "Línea (L)", flecha: "Flecha (A)",
    texto: "Texto (T)", nota: "Nota adhesiva (N)" };
  const ATAJOS = { v: "sel", p: "lapiz", h: "resaltador", e: "borrador", r: "rect", o: "elipse", l: "linea", a: "flecha", t: "texto", n: "nota" };

  /* ================================================================== el lienzo */
  function crear(raiz, op = {}) {
    const autor = op.autor || "docente";
    const herramientas = op.herramientas || ["sel", "mano", "lapiz", "resaltador", "borrador", "formas", "flecha", "texto", "nota"];
    const S = {
      hojas: [], hoja: null, vista: { x: -60, y: -60, z: 1 }, editable: op.editable !== false, herr: op.herramienta || "lapiz",
      color: COLORES[0], grosor: GROSORES[0], relleno: "", inteligente: op.inteligente !== false, sel: new Set(), deshacer: [], rehacer: [],
      temporales: {}, forma: "rect", ultimaLinea: null, tamTexto: 28, tamNota: 18, tamFigura: 18,
    };
    const porHoja = () => S.hojas.find((h) => h.id === S.hoja) || S.hojas[0];
    const els = () => (porHoja() || { elementos: [] }).elementos;
    let mapa = new Map();
    const reindexar = () => { mapa = new Map(els().map((e) => [e.id, e])); };
    const porId = (id) => mapa.get(id) || els().find((e) => e.id === id);
    const puede = (e) => S.editable && (!op.puedeTocar || op.puedeTocar(e, S.hoja));

    raiz.classList.add("pz");
    raiz.innerHTML = `<svg class="pz-svg"><defs><pattern id="pzf-cuadros" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" style="stroke:var(--pz-linea,#e5e7eb)" stroke-width="1" vector-effect="non-scaling-stroke"/></pattern>
        <pattern id="pzf-puntos" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="15" cy="15" r="1.6" style="fill:var(--pz-punto,#cbd5e1)"/></pattern>
        <pattern id="pzf-lineas" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 39.5H40" style="stroke:var(--pz-raya,#dbeafe)" stroke-width="1.2" vector-effect="non-scaling-stroke"/></pattern></defs>
      <g class="pz-mundo"><rect class="pz-base" x="-100000" y="-100000" width="200000" height="200000" fill="#fff"/><rect class="pz-fondo" x="-100000" y="-100000" width="200000" height="200000"/><g class="pz-capa"></g><g class="pz-temp"></g><g class="pz-vivo"></g><g class="pz-selec"></g></g></svg>
      <div class="pz-barra"></div><div class="pz-estilo"></div>
      <div class="pz-abajo pz-izq"><button data-acc="deshacer" title="Deshacer (Ctrl+Z)">${ico("deshacer")}</button><button data-acc="rehacer" title="Rehacer (Ctrl+Y)">${ico("rehacer")}</button></div>
      <div class="pz-abajo pz-der"><button data-acc="menos" title="Alejar">${ico("menos")}</button><span class="pz-zoom">100%</span><button data-acc="mas" title="Acercar">${ico("mas")}</button><button data-acc="ajustar" title="Ver todo">${ico("ajustar")}</button></div>
      <div class="pz-aviso" hidden></div>`;
    const svg = raiz.querySelector(".pz-svg"), mundo = raiz.querySelector(".pz-mundo"), capa = raiz.querySelector(".pz-capa");
    const temp = raiz.querySelector(".pz-temp"), vivo = raiz.querySelector(".pz-vivo"), selec = raiz.querySelector(".pz-selec"), fondo = raiz.querySelector(".pz-fondo"), base = raiz.querySelector(".pz-base");

    /* ---------------------------------------------- vista */
    function aplicarVista() {
      mundo.setAttribute("transform", `translate(${-S.vista.x * S.vista.z} ${-S.vista.y * S.vista.z}) scale(${S.vista.z})`);
      raiz.querySelector(".pz-zoom").textContent = `${Math.round(S.vista.z * 100)}%`;
      pintarSeleccion();
      if (op.alMoverVista) op.alMoverVista(vistaActual());
    }
    const aMundo = (cx, cy) => { const r = svg.getBoundingClientRect(); return { x: (cx - r.left) / S.vista.z + S.vista.x, y: (cy - r.top) / S.vista.z + S.vista.y }; };
    function zoomEn(f, cx, cy) {
      const r = svg.getBoundingClientRect();
      if (cx === undefined) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
      const antes = aMundo(cx, cy), z = Math.max(0.1, Math.min(6, S.vista.z * f));
      S.vista.z = z;
      S.vista.x = antes.x - (cx - r.left) / z; S.vista.y = antes.y - (cy - r.top) / z;
      aplicarVista();
    }
    function ajustar() {
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      const lista = els();
      if (!lista.length) { S.vista = { x: -40, y: -40, z: Math.min(1, r.width / 900) }; return aplicarVista(); }
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      lista.forEach((e) => { const b = caja(e); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); });
      const m = 60, z = Math.max(0.1, Math.min(2, Math.min(r.width / (x2 - x1 + 2 * m), r.height / (y2 - y1 + 2 * m))));
      S.vista = { z, x: (x1 + x2) / 2 - r.width / 2 / z, y: (y1 + y2) / 2 - r.height / 2 / z };
      aplicarVista();
    }
    function vistaActual() {
      const r = svg.getBoundingClientRect();
      return { x: r1(S.vista.x), y: r1(S.vista.y), w: r1(r.width / S.vista.z), h: r1(r.height / S.vista.z) };
    }
    /* muestra exactamente la zona (x, y, w, h) que ve otro (el docente con «Seguir mi vista») */
    function verZona(v) {
      const r = svg.getBoundingClientRect();
      if (!r.width || !v || !v.w) return;
      const z = Math.max(0.05, Math.min(6, Math.min(r.width / v.w, r.height / v.h)));
      S.vista = { z, x: v.x + v.w / 2 - r.width / 2 / z, y: v.y + v.h / 2 - r.height / 2 / z };
      aplicarVista();
    }

    /* ---------------------------------------------- pintar */
    let pendiente = false;
    function pintar() {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        pendiente = false;
        reindexar();
        const h = porHoja();
        const color = (h && h.color) || "#ffffff", oscuro = esOscuro(color);
        base.setAttribute("fill", color);
        fondo.setAttribute("fill", h && h.fondo && h.fondo !== "blanco" ? `url(#pzf-${h.fondo})` : "transparent");
        raiz.style.setProperty("--pz-linea", lineaFondo(color)); raiz.style.setProperty("--pz-punto", puntoFondo(color));
        raiz.style.setProperty("--pz-raya", oscuro ? "rgba(255,255,255,.18)" : "#dbeafe");
        raiz.style.background = color;
        raiz.classList.toggle("pz-oscuro", oscuro);
        capa.innerHTML = els().map((e) => `<g data-id="${escX(e.id)}">${svgElemento(e, porId)}</g>`).join("");
        pintarVivos();
        pintarSeleccion();
      });
    }
    function pintarVivos() {
      vivo.innerHTML = Object.values(S.temporales).filter((x) => x && x.hoja === S.hoja).map((x) => svgElemento(x.e, porId)).join("");
    }
    function pintarSeleccion() {
      const ids = [...S.sel].filter((id) => mapa.has(id));
      if (!ids.length) { selec.innerHTML = ""; return; }
      const z = S.vista.z, hs = 9 / z;
      let s = "";
      ids.forEach((id) => {
        const e = mapa.get(id), b = caja(e);
        s += `<rect x="${b.x - 4 / z}" y="${b.y - 4 / z}" width="${b.w + 8 / z}" height="${b.h + 8 / z}" fill="none" stroke="#3b82f6" stroke-width="${1.5 / z}" stroke-dasharray="${5 / z} ${4 / z}"/>`;
      });
      if (ids.length === 1 && puede(mapa.get(ids[0]))) {
        const e = mapa.get(ids[0]);
        if (LINEAS.includes(e.t) && !e.desde && !e.hasta) {
          s += [["1", e.x1, e.y1], ["2", e.x2, e.y2]].map(([k, x, y]) => `<circle class="pz-asa" data-asa="p${k}" cx="${x}" cy="${y}" r="${hs * 0.7}" fill="#fff" stroke="#3b82f6" stroke-width="${2 / z}"/>`).join("");
        } else if (FORMAS.includes(e.t) || e.t === "nota" || e.t === "texto") {
          const b = caja(e);
          s += `<rect class="pz-asa" data-asa="esq" x="${b.x + b.w + 4 / z - hs / 2}" y="${b.y + b.h + 4 / z - hs / 2}" width="${hs}" height="${hs}" fill="#fff" stroke="#3b82f6" stroke-width="${2 / z}"/>`;
        }
      }
      selec.innerHTML = s;
    }

    /* ---------------------------------------------- operaciones (local y remoto) */
    function aplicar(o) {
      const h = S.hojas.find((x) => x.id === (o.h || S.hoja));
      if (o.a === "tmp") {
        if (o.e) S.temporales[o.quien || "?"] = { hoja: o.h, e: o.e }; else delete S.temporales[o.quien || "?"];
        if (o.h === S.hoja || !o.e) pintarVivos();
        return;
      }
      if (!h) return;
      if (o.a === "add" || o.a === "upd") {
        const i = h.elementos.findIndex((e) => e.id === o.e.id);
        if (i >= 0) h.elementos[i] = o.e; else if (o.a === "add" || o.e) h.elementos.push(o.e);
        if (o.quien && S.temporales[o.quien] && o.a === "add") delete S.temporales[o.quien];
      } else if (o.a === "del") {
        const fuera = new Set(o.ids || []), buscar = (id) => h.elementos.find((x) => x.id === id) || null;
        h.elementos.forEach((e) => {   // las flechas pegadas a lo que se borra quedan sueltas donde estaban
          if (!LINEAS.includes(e.t) || fuera.has(e.id) || !(fuera.has(e.desde) || fuera.has(e.hasta))) return;
          const p = extremos(e, buscar);
          e.x1 = r1(p.a.x); e.y1 = r1(p.a.y); e.x2 = r1(p.b.x); e.y2 = r1(p.b.y);
          if (fuera.has(e.desde)) delete e.desde;
          if (fuera.has(e.hasta)) delete e.hasta;
        });
        h.elementos = h.elementos.filter((e) => !fuera.has(e.id));
        fuera.forEach((id) => S.sel.delete(id));
      } else if (o.a === "orden") {
        const i = h.elementos.findIndex((e) => e.id === o.id);
        if (i >= 0) { const [e] = h.elementos.splice(i, 1); if (o.arriba) h.elementos.push(e); else h.elementos.unshift(e); }
      } else if (o.a === "vaciar") {
        h.elementos = o.autor ? h.elementos.filter((e) => e.autor !== o.autor) : [];
        if (!o.autor) S.sel.clear();
      }
    }
    function aplicarRemotos(lista) {
      let toca = false;
      lista.forEach((o) => { aplicar(o); if (o.a !== "tmp" && (o.h || S.hoja) === S.hoja) toca = true; });
      if (toca) pintar();
    }
    /* Cambio propio: se aplica, se guarda para deshacer y se avisa afuera (para guardarlo y transmitirlo). */
    function hacer(ops, inversas) {
      ops.forEach((o) => { o.h = o.h || S.hoja; aplicar(o); });
      if (inversas) { S.deshacer.push({ ops: copia(ops), inv: copia(inversas.map((o) => ({ ...o, h: o.h || S.hoja }))) }); S.rehacer = []; if (S.deshacer.length > 200) S.deshacer.shift(); }
      pintar();
      if (op.alCambiar) op.alCambiar(copia(ops));
    }
    const agregar = (e) => hacer([{ a: "add", e }], [{ a: "del", ids: [e.id] }]);
    function cambiar(antes, despues) {
      hacer(despues.map((e) => ({ a: "upd", e })), antes.map((e) => ({ a: "upd", e })));
    }
    function borrar(ids) {
      const lista = els().filter((e) => ids.includes(e.id) && puede(e));
      if (!lista.length) return;
      const pos = Object.fromEntries(lista.map((e) => [e.id, els().indexOf(e)]));
      hacer([{ a: "del", ids: lista.map((e) => e.id) }], lista.sort((a, b) => pos[a.id] - pos[b.id]).map((e) => ({ a: "add", e: copia(e) })));
    }
    function deshacer(rehacerlo) {
      const pila = rehacerlo ? S.rehacer : S.deshacer, otra = rehacerlo ? S.deshacer : S.rehacer;
      const paso = pila.pop();
      if (!paso) return;
      const ops = copia(rehacerlo ? paso.ops : paso.inv);
      if (S.hoja !== ops[0].h && S.hojas.some((h) => h.id === ops[0].h)) irHoja(ops[0].h);
      ops.forEach((o) => aplicar(o));
      otra.push(paso);
      pintar();
      if (op.alCambiar) op.alCambiar(ops);
    }

    /* ---------------------------------------------- buscar bajo el puntero */
    function tocar(p, tol) {
      const lista = els();
      for (let i = lista.length - 1; i >= 0; i--) {
        const e = lista[i];
        if (e.t === "trazo") {
          const g = (e.resaltador ? e.grosor * 4 : e.grosor) / 2 + tol;
          for (let k = 0; k < e.pts.length - 2; k += 2) if (distSeg(p.x, p.y, e.pts[k], e.pts[k + 1], e.pts[k + 2], e.pts[k + 3]) <= g) return e;
          if (e.pts.length === 2 && Math.hypot(p.x - e.pts[0], p.y - e.pts[1]) <= g) return e;
        } else if (LINEAS.includes(e.t)) {
          const { a, b } = extremos(e, porId);
          if (distSeg(p.x, p.y, a.x, a.y, b.x, b.y) <= (e.grosor || 2) / 2 + tol) return e;
        } else {
          const b = caja(e);
          if (p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol) return e;
        }
      }
      return null;
    }
    const figuraEn = (p, salvo) => {
      const lista = els();
      for (let i = lista.length - 1; i >= 0; i--) {
        const e = lista[i];
        if (e.id === salvo || !pegable(e)) continue;
        const b = caja(e), m = 10 / S.vista.z;
        if (p.x >= b.x - m && p.x <= b.x + b.w + m && p.y >= b.y - m && p.y <= b.y + b.h + m) return e;
      }
      return null;
    };
    function pegarLinea(e) {
      const A = figuraEn({ x: e.x1, y: e.y1 }), B = figuraEn({ x: e.x2, y: e.y2 });
      if (A && B && A.id === B.id) return e;
      if (A) e.desde = A.id;
      if (B) e.hasta = B.id;
      return e;
    }

    /* ---------------------------------------------- edición de textos (cuadro sobre el lienzo) */
    let editor = null;
    function editarTexto(e, nuevo) {
      cerrarEditor();
      if (!puede(e) && !nuevo) return;
      const r = svg.getBoundingClientRect(), rr = raiz.getBoundingClientRect();
      const b = LINEAS.includes(e.t) ? (() => { const { a, b: q } = extremos(e, porId); return { x: (a.x + q.x) / 2 - 90, y: (a.y + q.y) / 2 - 16, w: 180, h: 32 }; })() : caja(e);
      const z = S.vista.z, tam = (e.tam || (e.t === "texto" ? 24 : LINEAS.includes(e.t) ? 15 : 18)) * z;
      const ta = document.createElement("textarea");
      ta.className = "pz-editor";
      ta.value = e.texto || "";
      const x = (b.x - S.vista.x) * z + r.left - rr.left, y = (b.y - S.vista.y) * z + r.top - rr.top;
      Object.assign(ta.style, { left: `${x}px`, top: `${y}px`, width: `${Math.max(140, b.w * z + 20)}px`, height: `${Math.max(tam * 1.6, b.h * z)}px`,
        fontSize: `${tam}px`, color: e.color === "#ffffff" ? "#1f2937" : e.color || "#1f2937",
        textAlign: FORMAS.includes(e.t) || LINEAS.includes(e.t) ? "center" : "left", background: e.t === "nota" ? (e.relleno || NOTAS[0]) : "rgba(255,255,255,.92)" });
      if (e.t !== "nota" && esOscuro((porHoja() || {}).color)) {   // en una hoja oscura: cuadro oscuro y letra clara
        ta.style.background = "rgba(15,23,42,.88)";
        ta.style.color = e.color && !esOscuro(e.color) ? e.color : "#ffffff";
      }
      raiz.appendChild(ta);
      const antes = copia(e);
      editor = { ta, e, tam: e.tam, fin() {
        const txt = ta.value.replace(/\s+$/, ""), tamNuevo = editor && editor.tam;
        ta.remove(); editor = null;
        const conTam = (x) => (tamNuevo && tamNuevo !== x.tam ? { ...x, tam: tamNuevo } : x);
        if (nuevo) {
          if (txt.trim()) { agregar(conTam({ ...e, texto: txt })); S.sel = new Set([e.id]); }
          pintar(); pintarEstilo(); return;
        }
        if (txt === (antes.texto || "") && !(tamNuevo && tamNuevo !== antes.tam)) { pintarEstilo(); return; }
        if (e.t === "texto" && !txt.trim()) return borrar([e.id]);
        cambiar([antes], [conTam({ ...copia(e), texto: txt })]);
        pintarEstilo();
      } };
      pintarEstilo();
      ta.addEventListener("keydown", (ev) => {
        ev.stopPropagation();
        if (ev.key === "Escape" || (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); cerrarEditor(); }
      });
      // al tocar la barra de estilo (por ejemplo, el tamaño de letra) el cuadro de texto sigue abierto
      ta.addEventListener("blur", () => setTimeout(() => { if (document.activeElement && estilo.contains(document.activeElement)) return; cerrarEditor(); }, 0));
      if (nuevo && e.t === "texto") ta.style.width = "260px";
      setTimeout(() => { ta.focus(); ta.select(); }, 0);
    }
    function cerrarEditor() { if (editor) editor.fin(); }

    /* ---------------------------------------------- puntero */
    const punteros = new Map();
    let gesto = null, espacio = false;
    const tol = () => 6 / S.vista.z;
    function estiloActual() { return { color: S.color, grosor: S.grosor, autor }; }

    svg.addEventListener("pointerdown", (ev) => {
      if (editor) { cerrarEditor(); if (S.herr === "texto" || S.herr === "nota") return; }
      try { svg.setPointerCapture(ev.pointerId); } catch { /* puntero simulado */ }
      punteros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (punteros.size === 2) {   // dos dedos: mover y acercar; se cancela lo que hacía el primero
        if (gesto && gesto.trazo) { temp.innerHTML = ""; if (op.alTrazoVivo) op.alTrazoVivo(null); }
        const [a, b] = [...punteros.values()];
        gesto = { tipo: "pinza", d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
        return;
      }
      if (punteros.size > 2) return;
      const p = aMundo(ev.clientX, ev.clientY);
      const tactil = ev.pointerType === "touch";
      let h = S.herr;
      if (ev.button === 1 || ev.button === 2 || espacio || h === "mano" || (!S.editable && h !== "sel")) h = "mano";
      if (!S.editable && h === "sel") h = "mano";
      if (h === "mano") { gesto = { tipo: "mano", x: ev.clientX, y: ev.clientY, v: { ...S.vista } }; svg.classList.add("arrastrando"); return; }
      if (h === "lapiz" || h === "resaltador") {
        const e = { id: nuevoId(autor === "docente" ? "d" : "s"), t: "trazo", pts: [r1(p.x), r1(p.y)], ...estiloActual(), ...(h === "resaltador" ? { resaltador: true, color: S.color === "#1f2937" ? "#facc15" : S.color } : {}) };
        gesto = { tipo: "trazo", trazo: e, t0: Date.now(), ultimoEnvio: 0, tactil };
        temp.innerHTML = svgElemento(e);
        return;
      }
      if (h === "borrador") { gesto = { tipo: "borrar", ids: new Set() }; borrarEn(p); return; }
      if (FORMAS.includes(h) || LINEAS.includes(h)) {
        gesto = { tipo: "figura", h, p0: p, e: null };
        return;
      }
      if (h === "texto" || h === "nota") {
        const hit = tocar(p, tol());
        if (hit && (hit.t === h || (h === "texto" && FORMAS.includes(hit.t))) && puede(hit)) { editarTexto(hit); return; }
        const e = h === "texto" ? { id: nuevoId(autor === "docente" ? "d" : "s"), t: "texto", x: r1(p.x), y: r1(p.y - 14), texto: "", tam: S.tamTexto, color: S.color, autor }
          : { id: nuevoId(autor === "docente" ? "d" : "s"), t: "nota", x: r1(p.x - 90), y: r1(p.y - 60), w: 180, h: 140, texto: "", relleno: NOTAS[Math.max(0, NOTAS.indexOf(S.notaColor || NOTAS[0]))], tam: S.tamNota, autor };
        if (h === "nota") { agregar(e); S.sel = new Set([e.id]); pintar(); setTimeout(() => editarTexto(e), 30); }
        else editarTexto(e, true);
        return;
      }
      // seleccionar
      const asa = ev.target.closest && ev.target.closest("[data-asa]");
      if (asa && S.sel.size === 1) {
        const e = porId([...S.sel][0]);
        gesto = { tipo: "asa", asa: asa.dataset.asa, e, antes: copia(e), p0: p };
        return;
      }
      const hit = tocar(p, tol() * (tactil ? 2.5 : 1));
      if (hit) {
        if (ev.shiftKey) { if (S.sel.has(hit.id)) S.sel.delete(hit.id); else S.sel.add(hit.id); }
        else if (!S.sel.has(hit.id)) S.sel = new Set([hit.id]);
        pintarSeleccion(); pintarEstilo();
        const movibles = [...S.sel].map(porId).filter((e) => e && puede(e));
        gesto = { tipo: "mover", p0: p, antes: movibles.map(copia), movido: false };
      } else {
        if (!ev.shiftKey) S.sel.clear();
        if (tactil) { gesto = { tipo: "mano", x: ev.clientX, y: ev.clientY, v: { ...S.vista } }; pintarSeleccion(); pintarEstilo(); return; }
        gesto = { tipo: "marco", p0: p };
        pintarSeleccion(); pintarEstilo();
      }
    });

    function borrarEn(p) {
      const hit = tocar(p, tol() * 2);
      if (hit && puede(hit) && !gesto.ids.has(hit.id)) {
        gesto.ids.add(hit.id);
        const g = capa.querySelector(`[data-id="${CSS.escape(hit.id)}"]`);
        if (g) g.style.opacity = ".2";
      }
    }

    svg.addEventListener("pointermove", (ev) => {
      if (punteros.has(ev.pointerId)) punteros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (!gesto) {
        if (S.herr === "borrador" || (S.herr === "sel" && S.editable)) svg.style.cursor = "";
        return;
      }
      if (gesto.tipo === "pinza") {
        if (punteros.size < 2) return;
        const [a, b] = [...punteros.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        S.vista.x -= (m.x - gesto.m.x) / S.vista.z; S.vista.y -= (m.y - gesto.m.y) / S.vista.z;
        zoomEn(d / (gesto.d || d), m.x, m.y);
        gesto.d = d; gesto.m = m;
        return;
      }
      const p = aMundo(ev.clientX, ev.clientY);
      if (gesto.tipo === "mano") {
        S.vista.x = gesto.v.x - (ev.clientX - gesto.x) / S.vista.z; S.vista.y = gesto.v.y - (ev.clientY - gesto.y) / S.vista.z;
        aplicarVista();
      } else if (gesto.tipo === "trazo") {
        const pts = gesto.trazo.pts, lx = pts[pts.length - 2], ly = pts[pts.length - 1];
        const juntos = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [];
        const eventos = juntos.length ? juntos : [ev];
        eventos.forEach((ce) => { const q = aMundo(ce.clientX, ce.clientY); if (Math.hypot(q.x - lx, q.y - ly) >= 1.2 / S.vista.z) pts.push(r1(q.x), r1(q.y)); });
        temp.innerHTML = svgElemento(gesto.trazo);
        if (op.alTrazoVivo && Date.now() - gesto.ultimoEnvio > 120) { gesto.ultimoEnvio = Date.now(); op.alTrazoVivo({ h: S.hoja, e: gesto.trazo }); }
      } else if (gesto.tipo === "borrar") {
        borrarEn(p);
      } else if (gesto.tipo === "figura") {
        const a = gesto.p0, cuad = ev.shiftKey;
        let e;
        if (LINEAS.includes(gesto.h)) {
          let x2 = p.x, y2 = p.y;
          if (cuad) { const ang = Math.round(Math.atan2(p.y - a.y, p.x - a.x) / (Math.PI / 4)) * (Math.PI / 4), d = Math.hypot(p.x - a.x, p.y - a.y); x2 = a.x + d * Math.cos(ang); y2 = a.y + d * Math.sin(ang); }
          e = { id: "tmp", t: gesto.h, x1: r1(a.x), y1: r1(a.y), x2: r1(x2), y2: r1(y2), ...estiloActual() };
        } else {
          let w = p.x - a.x, h = p.y - a.y;
          if (cuad) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
          e = { id: "tmp", t: gesto.h, x: r1(Math.min(a.x, a.x + w)), y: r1(Math.min(a.y, a.y + h)), w: r1(Math.abs(w)), h: r1(Math.abs(h)), ...estiloActual(), relleno: S.relleno };
        }
        gesto.e = e;
        temp.innerHTML = svgElemento(e, porId);
      } else if (gesto.tipo === "mover") {
        const dx = p.x - gesto.p0.x, dy = p.y - gesto.p0.y;
        if (!gesto.movido && Math.hypot(dx, dy) * S.vista.z < 3) return;
        gesto.movido = true;
        const ids = new Set(gesto.antes.map((e) => e.id));
        gesto.antes.forEach((e0) => {
          const e = porId(e0.id);
          if (!e) return;
          if (e.t === "trazo") e.pts = e0.pts.map((v, i) => r1(v + (i % 2 ? dy : dx)));
          else if (LINEAS.includes(e.t)) {
            e.x1 = r1(e0.x1 + dx); e.y1 = r1(e0.y1 + dy); e.x2 = r1(e0.x2 + dx); e.y2 = r1(e0.y2 + dy);
            if (e0.desde && !ids.has(e0.desde)) delete e.desde;
            if (e0.hasta && !ids.has(e0.hasta)) delete e.hasta;
          } else { e.x = r1(e0.x + dx); e.y = r1(e0.y + dy); }
        });
        capa.innerHTML = els().map((e) => `<g data-id="${escX(e.id)}">${svgElemento(e, porId)}</g>`).join("");
        pintarSeleccion();
      } else if (gesto.tipo === "asa") {
        const e = gesto.e, e0 = gesto.antes;
        if (gesto.asa === "p1") { e.x1 = r1(p.x); e.y1 = r1(p.y); }
        else if (gesto.asa === "p2") { e.x2 = r1(p.x); e.y2 = r1(p.y); }
        else if (e.t === "texto") { const b0 = caja(e0); e.tam = Math.max(10, Math.min(160, Math.round((e0.tam || 24) * Math.max(0.2, (p.y - b0.y) / (b0.h || 1))))); }
        else { e.w = r1(Math.max(20, p.x - e.x)); e.h = r1(Math.max(20, p.y - e.y)); if (ev.shiftKey) e.h = r1(e.w * (e0.h / e0.w)); }
        capa.innerHTML = els().map((x) => `<g data-id="${escX(x.id)}">${svgElemento(x, porId)}</g>`).join("");
        pintarSeleccion();
      } else if (gesto.tipo === "marco") {
        const a = gesto.p0, z = S.vista.z;
        gesto.b = { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) };
        temp.innerHTML = `<rect x="${gesto.b.x}" y="${gesto.b.y}" width="${gesto.b.w}" height="${gesto.b.h}" fill="rgba(59,130,246,.08)" stroke="#3b82f6" stroke-width="${1 / z}"/>`;
      }
    });

    function soltar(ev) {
      punteros.delete(ev.pointerId);
      svg.classList.remove("arrastrando");
      if (!gesto) return;
      if (gesto.tipo === "pinza") { if (punteros.size === 0) gesto = null; return; }
      const g = gesto;
      gesto = null;
      temp.innerHTML = "";
      if (g.tipo === "trazo") {
        if (op.alTrazoVivo) op.alTrazoVivo(null);
        const e = g.trazo;
        let figura = !e.resaltador && S.inteligente ? reconocer(e) : null;
        const simple = rdp(aPuntos(e.pts), 0.7 / S.vista.z);
        if (simple.length >= 2) e.pts = simple.flatMap((q) => [r1(q.x), r1(q.y)]);
        // flecha en dos trazos: una línea recién hecha y una «v» chiquita en una de sus puntas
        const ul = S.ultimaLinea && porId(S.ultimaLinea.id);
        if (!figura && !e.resaltador && S.inteligente && ul && ul.t === "linea" && Date.now() - S.ultimaLinea.t < 4000) {
          const b = caja(e), c = centro(b), lg = Math.hypot(ul.x2 - ul.x1, ul.y2 - ul.y1);
          const d1 = Math.hypot(c.x - ul.x1, c.y - ul.y1), d2 = Math.hypot(c.x - ul.x2, c.y - ul.y2);
          if (Math.hypot(b.w, b.h) < 0.5 * lg && Math.min(d1, d2) < Math.max(36, 0.25 * lg)) {
            const antes = copia(ul), nueva = d2 <= d1 ? { ...copia(ul), t: "flecha" }
              : { ...copia(ul), t: "flecha", x1: ul.x2, y1: ul.y2, x2: ul.x1, y2: ul.y1, desde: ul.hasta, hasta: ul.desde };
            if (!nueva.desde) delete nueva.desde;
            if (!nueva.hasta) delete nueva.hasta;
            S.ultimaLinea = null;
            cambiar([antes], [nueva]);
            return;
          }
        }
        if (figura) {
          figura.id = e.id;
          if (LINEAS.includes(figura.t)) { pegarLinea(figura); if (figura.t === "linea") S.ultimaLinea = { id: figura.id, t: Date.now() }; }
          agregar(figura);
          avisoBreve(`✨ ${{ linea: "Línea", flecha: "Flecha", rect: "Rectángulo", elipse: "Círculo", rombo: "Rombo", triangulo: "Triángulo" }[figura.t]} enderezado · Ctrl+Z para dejarlo a mano`);
        } else agregar(e);
      } else if (g.tipo === "borrar") {
        if (g.ids.size) borrar([...g.ids]);
      } else if (g.tipo === "figura") {
        const e = g.e;
        if (!e) {   // solo un clic: figura de tamaño estándar
          const p = g.p0;
          if (LINEAS.includes(g.h)) return;
          const nueva = { id: nuevoId(autor === "docente" ? "d" : "s"), t: g.h, x: r1(p.x - 80), y: r1(p.y - 50), w: 160, h: g.h === "rect" ? 90 : 100, ...estiloActual(), relleno: S.relleno };
          agregar(nueva); S.sel = new Set([nueva.id]); elegir("sel"); pintar();
          return;
        }
        if (LINEAS.includes(e.t) ? Math.hypot(e.x2 - e.x1, e.y2 - e.y1) < 8 : e.w < 6 || e.h < 6) return;
        e.id = nuevoId(autor === "docente" ? "d" : "s");
        if (LINEAS.includes(e.t)) pegarLinea(e);
        agregar(e);
      } else if (g.tipo === "mover") {
        if (!g.movido) return;
        cambiar(g.antes, g.antes.map((e) => copia(porId(e.id))).filter(Boolean));
      } else if (g.tipo === "asa") {
        cambiar([g.antes], [copia(g.e)]);
      } else if (g.tipo === "marco") {
        if (g.b) els().forEach((e) => { const b = caja(e); if (b.x >= g.b.x && b.y >= g.b.y && b.x + b.w <= g.b.x + g.b.w && b.y + b.h <= g.b.y + g.b.h) S.sel.add(e.id); });
        pintarSeleccion(); pintarEstilo();
      }
    }
    svg.addEventListener("pointerup", soltar);
    svg.addEventListener("pointercancel", soltar);
    svg.addEventListener("contextmenu", (e) => e.preventDefault());
    svg.addEventListener("dblclick", (ev) => {
      if (!S.editable) return;
      const hit = tocar(aMundo(ev.clientX, ev.clientY), tol());
      if (hit && hit.t !== "trazo" && puede(hit)) editarTexto(hit);
      else if (!hit) { const p = aMundo(ev.clientX, ev.clientY); editarTexto({ id: nuevoId(autor === "docente" ? "d" : "s"), t: "texto", x: r1(p.x), y: r1(p.y - 14), texto: "", tam: 24, color: S.color, autor }, true); }
    });
    svg.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      if (ev.ctrlKey || Math.abs(ev.deltaY) >= 40 || ev.deltaMode) zoomEn(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0018)), ev.clientX, ev.clientY);
      else { S.vista.x += ev.deltaX / S.vista.z; S.vista.y += ev.deltaY / S.vista.z; aplicarVista(); }
    }, { passive: false });

    /* ---------------------------------------------- teclado */
    const enUso = () => raiz.isConnected && raiz.offsetParent !== null;
    function tecla(ev) {
      if (!enUso() || editor) return;
      const t = ev.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (document.querySelector(".modal, .velo") && !raiz.contains(t)) return;
      const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      if (ev.key === " ") { espacio = true; svg.classList.add("mano"); ev.preventDefault(); return; }
      if (ctrl && k === "z") { ev.preventDefault(); deshacer(ev.shiftKey); return; }
      if (ctrl && k === "y") { ev.preventDefault(); deshacer(true); return; }
      if (ctrl && k === "a" && S.editable) { ev.preventDefault(); S.sel = new Set(els().filter(puede).map((e) => e.id)); pintarSeleccion(); pintarEstilo(); return; }
      if (ctrl && k === "d" && S.editable) { ev.preventDefault(); duplicar(); return; }
      if ((ev.key === "Delete" || ev.key === "Backspace") && S.sel.size && S.editable) { ev.preventDefault(); borrar([...S.sel]); S.sel.clear(); pintarSeleccion(); pintarEstilo(); return; }
      if (ev.key === "Escape") { S.sel.clear(); pintarSeleccion(); pintarEstilo(); return; }
      if (ev.key === "Enter" && S.sel.size === 1) { const e = porId([...S.sel][0]); if (e && e.t !== "trazo") { ev.preventDefault(); editarTexto(e); } return; }
      if (!ctrl && !ev.altKey && ATAJOS[k] && S.editable) {
        const h = ATAJOS[k];
        if (herramientas.includes(h) || (FORMAS.includes(h) && herramientas.includes("formas"))) elegir(h);
      }
      if (!ctrl && (k === "+" || k === "=")) zoomEn(1.2);
      if (!ctrl && k === "-") zoomEn(1 / 1.2);
    }
    function teclaArriba(ev) { if (ev.key === " ") { espacio = false; svg.classList.remove("mano"); } }
    document.addEventListener("keydown", tecla);
    document.addEventListener("keyup", teclaArriba);

    function duplicar() {
      const lista = [...S.sel].map(porId).filter(Boolean);
      if (!lista.length) return;
      const nuevos = lista.map((e) => {
        const c = copia(e); c.id = nuevoId(autor === "docente" ? "d" : "s"); c.autor = autor;
        if (c.t === "trazo") c.pts = c.pts.map((v) => r1(v + 24));
        else if (LINEAS.includes(c.t)) { c.x1 += 24; c.y1 += 24; c.x2 += 24; c.y2 += 24; delete c.desde; delete c.hasta; }
        else { c.x += 24; c.y += 24; }
        return c;
      });
      hacer(nuevos.map((e) => ({ a: "add", e })), [{ a: "del", ids: nuevos.map((e) => e.id) }]);
      S.sel = new Set(nuevos.map((e) => e.id)); pintar(); pintarEstilo();
    }

    /* ---------------------------------------------- «Ordenar»: alinea filas y columnas e iguala tamaños parecidos */
    function ordenar() {
      let lista = [...S.sel].map(porId).filter((e) => e && (FORMAS.includes(e.t) || e.t === "nota") && puede(e));
      if (lista.length < 2) lista = els().filter((e) => (FORMAS.includes(e.t) || e.t === "nota") && puede(e));
      if (lista.length < 2) { avisoBreve("Dibuja o selecciona al menos dos figuras para ordenarlas."); return false; }
      const antes = lista.map(copia), nuevos = lista.map(copia);
      // 1) igualar tamaños de figuras del mismo tipo que se parecen
      const porTipo = {};
      nuevos.forEach((e) => (porTipo[e.t] = porTipo[e.t] || []).push(e));
      Object.values(porTipo).forEach((g) => {
        const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
        const mw = med(g.map((e) => e.w)), mh = med(g.map((e) => e.h));
        g.forEach((e) => { if (Math.abs(e.w - mw) / mw < 0.4 && Math.abs(e.h - mh) / mh < 0.4) { const c = centro(caja(e)); e.w = mw; e.h = mh; e.x = r1(c.x - mw / 2); e.y = r1(c.y - mh / 2); } });
      });
      // 2) alinear centros en filas y columnas (agrupando los que casi coinciden)
      const agrupar = (clave, tolerancia) => {
        const orden = nuevos.slice().sort((a, b) => clave(a) - clave(b)), grupos = [];
        orden.forEach((e) => { const g = grupos[grupos.length - 1]; if (g && Math.abs(clave(e) - clave(g[g.length - 1])) <= tolerancia) g.push(e); else grupos.push([e]); });
        return grupos.filter((g) => g.length > 1);
      };
      const mh = nuevos.reduce((s, e) => s + e.h, 0) / nuevos.length, mw = nuevos.reduce((s, e) => s + e.w, 0) / nuevos.length;
      agrupar((e) => e.y + e.h / 2, mh * 0.5).forEach((g) => {
        const cy = g.reduce((s, e) => s + e.y + e.h / 2, 0) / g.length;
        g.forEach((e) => (e.y = r1(cy - e.h / 2)));
        // repartir parejo en la fila
        g.sort((a, b) => a.x - b.x);
        const total = g[g.length - 1].x + g[g.length - 1].w - g[0].x, ocupado = g.reduce((s, e) => s + e.w, 0), hueco = (total - ocupado) / (g.length - 1);
        if (hueco > 10) { let x = g[0].x; g.forEach((e) => { e.x = r1(x); x += e.w + hueco; }); }
      });
      agrupar((e) => e.x + e.w / 2, mw * 0.5).forEach((g) => {
        const cx = g.reduce((s, e) => s + e.x + e.w / 2, 0) / g.length;
        g.forEach((e) => (e.x = r1(cx - e.w / 2)));
      });
      // 3) ajustar a una cuadrícula de 10
      nuevos.forEach((e) => { e.x = Math.round(e.x / 10) * 10; e.y = Math.round(e.y / 10) * 10; });
      cambiar(antes, nuevos);
      avisoBreve("✨ Figuras alineadas · Ctrl+Z para deshacer");
      return true;
    }

    /* ---------------------------------------------- barra de herramientas y estilo */
    const barra = raiz.querySelector(".pz-barra"), estilo = raiz.querySelector(".pz-estilo");
    function pintarBarra() {
      if (!S.editable) { barra.innerHTML = `<button class="${S.herr === "sel" || S.herr === "mano" ? "activo" : ""}" data-h="mano" title="Mover la vista">${ico("mano")}</button>`; return; }
      barra.innerHTML = herramientas.map((h) => {
        if (h === "formas") {
          const activa = FORMAS.includes(S.herr);
          return `<div class="pz-grupo"><button class="${activa ? "activo" : ""}" data-h="${S.forma}" title="${NOMBRES[S.forma]}">${ico(S.forma)}</button>
            <div class="pz-sub">${FORMAS.map((f) => `<button data-h="${f}" title="${NOMBRES[f]}" class="${S.herr === f ? "activo" : ""}">${ico(f)}</button>`).join("")}</div></div>`;
        }
        return `<button class="${S.herr === h ? "activo" : ""}" data-h="${h}" title="${NOMBRES[h]}">${ico(h)}</button>`;
      }).join("") + (op.extraBarra || "");
    }
    function pintarEstilo() {
      if (!S.editable) { estilo.innerHTML = ""; estilo.hidden = true; return; }
      const selList = [...S.sel].map(porId).filter((e) => e && puede(e));
      const conSel = selList.length && ["sel", "texto", "nota"].includes(S.herr);
      const dibujo = ["lapiz", "resaltador", "linea", "flecha", "texto", ...FORMAS].includes(S.herr);
      if (!conSel && !dibujo && S.herr !== "nota" && !editor) { estilo.innerHTML = ""; estilo.hidden = true; return; }
      estilo.hidden = false;
      const ref = editor ? editor.e : conSel ? selList[0] : null;
      const colorAct = ref ? (ref.t === "nota" ? ref.relleno : ref.color) : S.herr === "nota" ? S.notaColor || NOTAS[0] : S.color;
      const notas = (ref && ref.t === "nota") || (!ref && S.herr === "nota");
      let s = `<div class="pz-colores">${(notas ? NOTAS : COLORES).map((c) => `<button class="pz-color ${c === colorAct ? "activo" : ""}" data-color="${c}" style="background:${c}" title="Color"></button>`).join("")}</div>`;
      if (!notas) s += `<span class="pz-sep"></span>${GROSORES.map((g, i) => `<button class="pz-grosor ${(ref ? ref.grosor : S.grosor) === g ? "activo" : ""}" data-grosor="${g}" title="${["Fino", "Medio", "Grueso"][i]}"><i style="height:${g}px"></i></button>`).join("")}`;
      const conRelleno = ref ? FORMAS.includes(ref.t) : FORMAS.includes(S.herr);
      if (conRelleno) s += `<span class="pz-sep"></span><select class="pz-relleno" title="Relleno">${Object.entries(RELLENOS).map(([v, n]) => `<option value="${v}" ${(ref ? ref.relleno || "" : S.relleno) === v ? "selected" : ""}>${n}</option>`).join("")}</select>`;
      // tamaño de letra: texto, notas y figuras (su texto de adentro)
      const conLetra = ref ? ["texto", "nota", ...FORMAS].includes(ref.t) : ["texto", "nota", ...FORMAS].includes(S.herr);
      if (conLetra) {
        const tAct = editor && editor.tam ? editor.tam : ref ? ref.tam || (ref.t === "texto" ? 24 : 18) : S.herr === "texto" ? S.tamTexto : S.herr === "nota" ? S.tamNota : S.tamFigura;
        const lista = TAMANOS.includes(tAct) ? TAMANOS : [...TAMANOS, tAct].sort((a, b) => a - b);
        s += `<span class="pz-sep"></span><label class="pz-tam" title="Tamaño de la letra"><span>Aa</span><select class="pz-tamano">${lista.map((v) => `<option value="${v}" ${v === tAct ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
      }
      if (S.herr === "lapiz") s += `<span class="pz-sep"></span><button class="pz-intel ${S.inteligente ? "activo" : ""}" data-intel title="Convierte tus círculos, cuadrados, líneas y flechas dibujados a mano en figuras perfectas">${ico("chispa")} <span class="pz-txt">Formas inteligentes</span></button>`;
      if (conSel) {
        s += `<span class="pz-sep"></span><button data-acc="arriba" title="Traer al frente">⬆</button><button data-acc="abajo" title="Enviar atrás">⬇</button><button data-acc="duplicar" title="Duplicar (Ctrl+D)">⧉</button><button data-acc="borrar" title="Borrar (Supr)">${ico("basura")}</button>`;
      }
      estilo.innerHTML = s;
    }
    function elegir(h) {
      cerrarEditor();
      S.herr = h;
      if (FORMAS.includes(h)) S.forma = h;
      if (h !== "sel") { S.sel.clear(); pintarSeleccion(); }
      svg.dataset.herr = h;
      pintarBarra(); pintarEstilo();
      if (op.alElegir) op.alElegir(h);
    }
    barra.addEventListener("click", (ev) => { const b = ev.target.closest("[data-h]"); if (b) elegir(b.dataset.h); });
    function cambiarSeleccion(fn) {
      const lista = [...S.sel].map(porId).filter((e) => e && puede(e));
      if (!lista.length) return false;
      const antes = lista.map(copia), despues = lista.map((e) => { const c = copia(e); fn(c); return c; });
      cambiar(antes, despues);
      return true;
    }
    estilo.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.color) {
        const c = b.dataset.color;
        const esNota = NOTAS.includes(c) && !COLORES.includes(c);
        if (esNota) S.notaColor = c; else S.color = c;
        cambiarSeleccion((e) => { if (e.t === "nota") { if (esNota) e.relleno = c; } else if (!esNota) e.color = c; });
      } else if (b.dataset.grosor) {
        const g = +b.dataset.grosor;
        S.grosor = g;
        cambiarSeleccion((e) => { if (e.t !== "texto" && e.t !== "nota") e.grosor = g; });
      } else if (b.hasAttribute("data-intel")) S.inteligente = !S.inteligente;
      else if (b.dataset.acc === "borrar") { borrar([...S.sel]); S.sel.clear(); }
      else if (b.dataset.acc === "duplicar") duplicar();
      else if (b.dataset.acc === "arriba" || b.dataset.acc === "abajo") {
        const arriba = b.dataset.acc === "arriba";
        const ops = [...S.sel].map((id) => ({ a: "orden", id, arriba }));
        hacer(ops, null);
      }
      pintarEstilo(); pintarSeleccion();
    });
    estilo.addEventListener("change", (ev) => {
      if (ev.target.classList.contains("pz-tamano")) {
        const v = +ev.target.value;
        if (editor) {   // escribiendo: cambia el cuadro y se guarda al terminar
          editor.tam = v; editor.ta.style.fontSize = `${v * S.vista.z}px`;
          setTimeout(() => editor && editor.ta.focus(), 0);
          return;
        }
        if (S.herr === "texto") S.tamTexto = v; else if (S.herr === "nota") S.tamNota = v; else if (FORMAS.includes(S.herr)) S.tamFigura = v;
        cambiarSeleccion((e) => { if (["texto", "nota", ...FORMAS].includes(e.t)) e.tam = v; });
        return;
      }
      if (!ev.target.classList.contains("pz-relleno")) return;
      const v = ev.target.value;
      S.relleno = v;
      cambiarSeleccion((e) => { if (FORMAS.includes(e.t)) e.relleno = v; });
    });
    raiz.querySelector(".pz-izq").addEventListener("click", (ev) => { const b = ev.target.closest("[data-acc]"); if (b) deshacer(b.dataset.acc === "rehacer"); });
    raiz.querySelector(".pz-der").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-acc]");
      if (!b) return;
      if (b.dataset.acc === "mas") zoomEn(1.25); else if (b.dataset.acc === "menos") zoomEn(0.8); else ajustar();
    });
    let tAviso = null;
    function avisoBreve(txt, ms = 2600) {
      const a = raiz.querySelector(".pz-aviso");
      a.textContent = txt; a.hidden = false;
      clearTimeout(tAviso); tAviso = setTimeout(() => (a.hidden = true), ms);
    }
    const ro = new ResizeObserver(() => aplicarVista());
    ro.observe(svg);

    /* en una hoja oscura el lápiz pasa a blanco (y en una clara, al negro), si estaba en el color de siempre */
    function tizaSegunFondo() {
      const h = porHoja(), oscuro = esOscuro(h && h.color);
      if (oscuro && S.color === COLORES[0]) S.color = "#ffffff";
      else if (!oscuro && S.color === "#ffffff") S.color = COLORES[0];
      pintarEstilo();
    }
    function irHoja(id) {
      cerrarEditor();
      S.hoja = id; S.sel.clear(); S.ultimaLinea = null;
      reindexar(); pintar(); tizaSegunFondo();
      if (op.alCambiarHoja) op.alCambiarHoja(id);
    }

    pintarBarra(); pintarEstilo(); svg.dataset.herr = S.herr; aplicarVista();
    return {
      cargar(hojas, hojaId) { S.hojas = hojas; S.hoja = hojaId || (hojas[0] && hojas[0].id); S.deshacer = []; S.rehacer = []; S.sel.clear(); reindexar(); pintar(); tizaSegunFondo(); },
      hojas: () => S.hojas,
      hojaActual: () => S.hoja,
      irHoja,
      asegurarHoja(meta) {
        let h = S.hojas.find((x) => x.id === meta.id);
        if (!h) { h = { ...meta, elementos: meta.elementos || [] }; S.hojas.push(h); }
        else { const antes = h.color; Object.assign(h, { nombre: meta.nombre, tipo: meta.tipo, fondo: meta.fondo, color: meta.color }); if (antes !== h.color && h.id === S.hoja) tizaSegunFondo(); }
        if (h.id === S.hoja) pintar();
        return h;
      },
      quitarHoja(id) { S.hojas = S.hojas.filter((h) => h.id !== id); if (S.hoja === id) irHoja(S.hojas[0] && S.hojas[0].id); },
      ponerFondo(id, f, color) { const h = S.hojas.find((x) => x.id === id); if (h) { h.fondo = f; if (color !== undefined) h.color = color; if (id === S.hoja) { pintar(); tizaSegunFondo(); } } },
      aplicarRemotos,
      hacer,
      ajustar, verZona, vistaActual, zoomEn,
      ponerEditable(v) { if (S.editable === !!v) return; S.editable = !!v; if (!v) { cerrarEditor(); S.sel.clear(); pintarSeleccion(); } else if (S.herr === "mano") S.herr = "lapiz"; pintarBarra(); pintarEstilo(); svg.dataset.herr = S.editable ? S.herr : "mano"; },
      elegir,
      ordenar,
      deshacer: () => deshacer(false),
      agregarDiagrama(dg) {
        const r = svg.getBoundingClientRect(), c = aMundo(r.left + r.width / 2, r.top + r.height / 2);
        const lista = armarDiagrama(dg, c.x, c.y, autor);
        if (!lista.length) return 0;
        hacer(lista.map((e) => ({ a: "add", e })), [{ a: "del", ids: lista.map((e) => e.id) }]);
        S.sel = new Set(lista.map((e) => e.id));
        elegir("sel");
        S.sel = new Set(lista.map((e) => e.id));
        setTimeout(() => { const v = vistaActual(); let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
          lista.forEach((e) => { if (LINEAS.includes(e.t)) return; const b = caja(e); x1 =Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); });
          if (x1 < v.x || y1 < v.y || x2 > v.x + v.w || y2 > v.y + v.h) verZona({ x: x1 - 80, y: y1 - 110, w: x2 - x1 + 160, h: y2 - y1 + 190 }); }, 30);
        return lista.length;
      },
      vaciar(autorQuitar) {
        const h = porHoja();
        if (!h) return;
        const fuera = h.elementos.filter((e) => !autorQuitar || e.autor === autorQuitar);
        if (!fuera.length) return 0;
        hacer([{ a: "vaciar", autor: autorQuitar || undefined }], fuera.map((e) => ({ a: "add", e: copia(e) })));
        return fuera.length;
      },
      png: (id) => pngHoja(S.hojas.find((h) => h.id === (id || S.hoja))),
      aviso: avisoBreve,
      mensaje(txt) { const a = raiz.querySelector(".pz-aviso"); if (txt) { a.textContent = txt; a.hidden = false; clearTimeout(tAviso); } else a.hidden = true; },
      destruir() { document.removeEventListener("keydown", tecla); document.removeEventListener("keyup", teclaArriba); ro.disconnect(); raiz.innerHTML = ""; },
    };
  }

  /* ================================================================== canal en tiempo real (Supabase Realtime) */
  const RT_URL = "wss://waznmuxboomdezeqvkil.supabase.co/realtime/v1/websocket";
  const RT_REST = "https://waznmuxboomdezeqvkil.supabase.co/realtime/v1/api/broadcast";
  const RT_CLAVE = "sb_publishable_83uAu6FVQOGZLLuDZlUkoA_xDNutKPZ";   // clave pública (solo permite estos canales de difusión)

  /* temas: lista de canales a escuchar. alEvento(tema, evento, datos). alEstado(conectado) */
  function Canal(temas, { alEvento, alEstado } = {}) {
    let ws = null, ref = 1, latido = null, cerrado = false, intento = 0, listo = false, tRe = null;
    let visto = Date.now(), tic = Date.now(), abierto = 0;
    const unidos = new Set();
    function caido() {   // la conexión se cortó: avisa y deja todo listo para volver a unirse
      clearInterval(latido); unidos.clear();
      if (listo) { listo = false; if (alEstado) alEstado(false); }
    }
    function soltar() {   // suelta el socket viejo sin esperar a que se cierre (puede estar «muerto» tras dormir)
      if (!ws) return;
      const v = ws; ws = null;
      v.onopen = v.onmessage = v.onclose = v.onerror = null;
      try { v.close(); } catch { /* nada */ }
    }
    function reiniciar() { if (cerrado) return; soltar(); caido(); clearTimeout(tRe); intento = 0; conectar(); }
    function conectar() {
      if (cerrado) return;
      clearTimeout(tRe); soltar();
      abierto = visto = Date.now();
      const w = ws = new WebSocket(`${RT_URL}?apikey=${RT_CLAVE}&vsn=1.0.0`);
      w.onopen = () => {
        intento = 0; visto = Date.now();
        temas.forEach((t) => w.send(JSON.stringify({ topic: `realtime:${t}`, event: "phx_join", ref: String(ref++), join_ref: "1",
          payload: { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false } } })));
        clearInterval(latido);
        latido = setInterval(() => { if (ws === w && w.readyState === 1) w.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(ref++) })); }, 25000);
      };
      w.onmessage = (m) => {
        visto = Date.now();
        let d; try { d = JSON.parse(m.data); } catch { return; }
        const tema = String(d.topic || "").replace(/^realtime:/, "");
        if (d.event === "phx_reply" && d.payload && d.payload.status === "ok" && temas.includes(tema) && !unidos.has(tema)) {
          unidos.add(tema);
          if (unidos.size === temas.length && !listo) { listo = true; if (alEstado) alEstado(true); }
        } else if (d.event === "broadcast" && d.payload && alEvento) {
          try { alEvento(tema, d.payload.event, d.payload.payload); } catch (e) { console.error(e); }
        }
      };
      w.onclose = () => {
        if (ws !== w) return;
        ws = null; caido();
        if (!cerrado) tRe = setTimeout(conectar, Math.min(10000, 800 * 2 ** intento++));
      };
      w.onerror = () => { try { w.close(); } catch { /* nada */ } };
    }
    /* vigía: si la computadora o el celular se durmieron (receso, tapa cerrada) o la conexión quedó muda, se reconecta sola */
    const vigia = setInterval(() => {
      const ahora = Date.now(), oculto = document.visibilityState === "hidden";
      const durmio = ahora - tic > (oculto ? 150000 : 20000);
      tic = ahora;
      if (cerrado) return;
      if (durmio) { reiniciar(); return; }
      if (ws && ws.readyState === 1 && ahora - visto > (oculto ? 150000 : 60000)) reiniciar();
      else if (ws && ws.readyState === 0 && ahora - abierto > 15000) reiniciar();
    }, 5000);
    const alVolver = () => { if (!cerrado && document.visibilityState === "visible" && (!listo || Date.now() - visto > 30000)) reiniciar(); };
    const alRed = () => { if (!cerrado && !listo) reiniciar(); };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("online", alRed);
    window.addEventListener("pageshow", alVolver);
    function apagar() {
      cerrado = true; clearInterval(vigia); clearTimeout(tRe); clearInterval(latido);
      document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("online", alRed); window.removeEventListener("pageshow", alVolver);
      soltar();
    }
    conectar();
    return {
      /* por el socket (a un tema al que se unió) */
      enviar(tema, evento, datos) {
        if (!ws || ws.readyState !== 1 || !unidos.has(tema)) return false;
        ws.send(JSON.stringify({ topic: `realtime:${tema}`, event: "broadcast", ref: String(ref++), join_ref: "1", payload: { type: "broadcast", event: evento, payload: datos } }));
        return true;
      },
      conectado: () => listo,
      cerrar: apagar,
    };
  }
  /* envío sin unirse al tema (los estudiantes al docente): así solo lo recibe el docente */
  async function enviarA(tema, evento, datos) {
    const r = await fetch(RT_REST, { method: "POST", headers: { apikey: RT_CLAVE, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ topic: tema, event: evento, payload: datos, private: false }] }) });
    if (!r.ok) throw new Error(`No se pudo enviar (${r.status}).`);
  }
  /* parte un estado grande en pedazos que entran en un mensaje (máximo ~250 KB) */
  function trozos(obj, max = 180000) {
    const s = JSON.stringify(obj), out = [];
    for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max));
    return out.length ? out : [""];
  }

  window.Pizarra = { crear, Canal, enviarA, trozos, svgHoja, pngHoja, caja, reconocer, armarDiagrama, nuevoId, COLORES, FONDOS_COLOR, esOscuro };
})();
