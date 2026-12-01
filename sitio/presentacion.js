/* Presentaciones interactivas del Calificador IA: motor que dibuja la presentación a partir de sus datos.
   Lo usan la vista previa de la app, el archivo HTML descargado y el paquete SCORM para Moodle (sin internet).
   Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // texto enriquecido mínimo: **negrita** y saltos de línea (el resto se escapa)
  const rico = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/&lt;b&gt;(.*?)&lt;\/b&gt;/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const fmt = (n, dec = 0) => {
    if (n === null || n === undefined || isNaN(n)) return "";
    const [e, f] = Math.abs(n).toFixed(dec).split(".");
    return (n < 0 ? "−" : "") + e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (f ? "," + f : "");
  };
  const num = (x, d = 0) => { const v = Number(String(x ?? "").replace(/\./g, "").replace(",", ".")); return isFinite(v) ? v : d; };

  /* ---------------------------------------------------------------- decoraciones de cada diseño */
  const ILUS = {
    papel: `<svg class="ilus" viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="170" fill="#f3ecdd"/>
      <line x1="60" y1="320" x2="350" y2="320" stroke="#1d2a44" stroke-width="4"/><line x1="60" y1="320" x2="60" y2="70" stroke="#1d2a44" stroke-width="4"/>
      <line x1="60" y1="210" x2="340" y2="210" stroke="#3f7cc0" stroke-width="6" stroke-dasharray="10 8"/>
      <line x1="60" y1="210" x2="340" y2="110" stroke="#c8553d" stroke-width="7" stroke-linecap="round"/>
      <line x1="60" y1="320" x2="340" y2="80" stroke="#5b8c6e" stroke-width="7" stroke-linecap="round"/>
      <circle cx="200" cy="160" r="14" fill="#e0a83a" stroke="#fff" stroke-width="4"/></svg>`,
    pizarra: `<svg class="ilus" viewBox="0 0 400 400" aria-hidden="true" fill="none" stroke="#f4f1e4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".9">
      <path d="M60 320 L60 70 M60 320 L340 320"/><path d="M70 300 C140 290 180 180 330 90" stroke="#ffe38a"/>
      <path d="M90 120 h40 M110 100 v40" stroke="#8fd3ff"/><circle cx="290" cy="250" r="34" stroke="#ff8a7a"/><path d="M270 250 h40 M290 230 v40" stroke="#ff8a7a"/>
      <text x="150" y="380" fill="#f4f1e4" stroke="none" font-size="30" font-family="Segoe Print, cursive">x + y = ?</text></svg>`,
    pixel: `<svg class="ilus" viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="4" y="40" width="10" height="24" fill="#3d378a"/><rect x="16" y="30" width="12" height="34" fill="#5a4fd1"/><rect x="30" y="20" width="10" height="44" fill="#3d378a"/>
      <rect x="42" y="34" width="14" height="30" fill="#5a4fd1"/><rect x="18" y="34" width="2" height="2" fill="#ffd23f"/><rect x="22" y="40" width="2" height="2" fill="#ffd23f"/>
      <rect x="32" y="26" width="2" height="2" fill="#5ef2d6"/><rect x="36" y="32" width="2" height="2" fill="#5ef2d6"/><rect x="46" y="38" width="2" height="2" fill="#ff3e8a"/>
      <rect x="50" y="44" width="2" height="2" fill="#ff3e8a"/><rect x="8" y="46" width="2" height="2" fill="#ffd23f"/>
      <rect x="26" y="6" width="12" height="12" fill="#ff3e8a"/><rect x="28" y="4" width="8" height="16" fill="#ff3e8a"/><rect x="24" y="8" width="16" height="8" fill="#ff3e8a"/>
      <rect x="30" y="8" width="2" height="2" fill="#fff"/></svg>`,
    pegatinas: `<svg class="ilus" viewBox="0 0 400 400" aria-hidden="true">
      <path d="M90 90 C150 30 300 40 330 120 C370 210 330 330 220 340 C110 350 30 280 50 190 C58 150 70 110 90 90Z" fill="#2b6fd6" stroke="#111" stroke-width="6"/>
      <circle cx="200" cy="200" r="88" fill="#fffdf6" stroke="#111" stroke-width="6"/>
      <path d="M150 170 q50 -60 100 0 q-30 40 -50 20 q-30 30 -50 -20z" fill="#2fa36b" stroke="#111" stroke-width="4"/>
      <path d="M140 230 q60 30 120 0" fill="none" stroke="#111" stroke-width="5" stroke-linecap="round"/>
      <g transform="translate(300 70) rotate(14)"><path d="M0 -52 L14 -18 L50 -24 L24 4 L40 38 L4 22 L-24 50 L-20 14 L-52 0 L-18 -14Z" fill="#ffcf33" stroke="#111" stroke-width="5"/>
      <text x="0" y="6" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="16" fill="#111">¡RETO!</text></g></svg>`,
    antiguo: `<svg class="ilus" viewBox="0 0 400 400" aria-hidden="true" fill="none">
      <g stroke="#c98a45" stroke-width="10" opacity=".85"><circle cx="290" cy="300" r="70" stroke-dasharray="22 12"/><circle cx="290" cy="300" r="40"/></g>
      <circle cx="190" cy="190" r="140" fill="rgba(120,80,40,.35)" stroke="#d8a868" stroke-width="8"/>
      <circle cx="190" cy="190" r="118" stroke="#8a5424" stroke-width="3"/>
      <g fill="#f3e3c3" font-family="Palatino Linotype, Georgia, serif" font-size="26" text-anchor="middle">
        <text x="190" y="92">XII</text><text x="286" y="198">III</text><text x="190" y="300">VI</text><text x="94" y="198">IX</text></g>
      <path d="M190 190 L190 110 M190 190 L245 215" stroke="#2b1d10" stroke-width="8" stroke-linecap="round"/><circle cx="190" cy="190" r="10" fill="#2b1d10"/></svg>`,
    terminal: `<svg class="ilus" viewBox="0 0 400 300" aria-hidden="true">
      <g stroke="#22324f" stroke-width="1">${[60, 120, 180, 240].map((y) => `<line x1="20" y1="${y}" x2="390" y2="${y}"/>`).join("")}</g>
      ${[[40, 200, 160, 230, 1], [80, 180, 140, 200, 1], [120, 150, 120, 190, 1], [160, 170, 130, 180, 0], [200, 130, 100, 160, 1], [240, 110, 80, 140, 1], [280, 120, 90, 135, 0], [320, 80, 50, 110, 1], [360, 60, 40, 90, 1]]
        .map(([x, a, b, c, up]) => `<line x1="${x}" y1="${b - 10}" x2="${x}" y2="${c + 12}" stroke="${up ? "#39d98a" : "#ff5c5c"}" stroke-width="2"/>
        <rect x="${x - 9}" y="${Math.min(a, c)}" width="18" height="${Math.abs(c - a) + 8}" fill="${up ? "#39d98a" : "#ff5c5c"}"/>`).join("")}
      <polyline points="40,210 120,175 200,140 280,120 360,70" fill="none" stroke="#ffb547" stroke-width="3"/></svg>`,
  };
  const FONDO = {
    pixel: `<svg class="deco" viewBox="0 0 100 60" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
      ${Array.from({ length: 40 }, (_, i) => `<rect x="${(i * 37) % 100}" y="${(i * 23) % 60}" width=".5" height=".8" fill="${["#ffd23f", "#5ef2d6", "#ff3e8a", "#fff"][i % 4]}" opacity=".5"/>`).join("")}</svg>`,
    pegatinas: `<svg class="deco" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M-5 50 C5 40 15 44 18 54 C20 62 4 66 -5 60Z" fill="#2b6fd6" stroke="#000" stroke-width=".5"/>
      <path d="M92 -4 C104 0 104 14 96 16 C88 18 84 6 92 -4Z" fill="#d93a3a" stroke="#000" stroke-width=".5"/>
      <circle cx="96" cy="52" r="5" fill="#ffcf33" stroke="#000" stroke-width=".5"/></svg>`,
    antiguo: `<svg class="deco" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#e2b35c" opacity=".12">
      <circle cx="92" cy="54" r="12" stroke-width="2" stroke-dasharray="3 2"/><circle cx="92" cy="54" r="6" stroke-width="1.5"/>
      <circle cx="6" cy="6" r="9" stroke-width="2" stroke-dasharray="3 2"/></svg>`,
    pizarra: `<svg class="deco" viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#fff" opacity=".07" stroke-width=".6" stroke-linecap="round">
      <path d="M4 8 q6 -4 12 0 t12 0"/><path d="M80 50 l6 6 m0 -6 l-6 6"/><circle cx="90" cy="10" r="4"/></svg>`,
  };
  const TEMAS = {
    papel: "Papel (claro, para proyectar)", pizarra: "Pizarra de aula", pixel: "Arcade pixel", pegatinas: "Pegatinas",
    antiguo: "De época (pergamino)", terminal: "Terminal financiero",
  };

  /* ---------------------------------------------------------------- gráficos */
  function grafico(d, el) {
    const tipo = d.modelo || "punto_equilibrio";
    if (tipo === "barras") return graficoBarras(d, el);
    if (tipo === "linea") return graficoLinea(d, el);
    const m = d.parametros || {}, cf = num(m.costo_fijo, 1000), p = num(m.precio, 10), cv = num(m.costo_variable, 5);
    const mon = m.moneda || "Bs", uni = m.unidad || "unidades";
    const pe = p > cv ? cf / (p - cv) : 0;
    const xMax = num(m.maximo) > 0 ? num(m.maximo) : Math.max(10, Math.round(pe * 1.5 / 10) * 10 || 100);
    const W = 640, H = 400, x0 = 70, y0 = 350, yMax = Math.max(p * xMax, cf + cv * xMax) * 1.05;
    const X = (q) => x0 + (q / xMax) * (W - x0 - 20), Y = (v) => y0 - (v / yMax) * (y0 - 20);
    const ct = (q) => cf + cv * q, it = (q) => p * q;
    const marcas = [0, xMax / 3, xMax * 2 / 3, xMax];
    const yMarcas = [0, yMax / 2.1, yMax / 1.05].map((v) => Math.round(v / 1000) * 1000);
    const pos = { fijo: [X(xMax * 0.12), Y(cf)], equilibrio: [X(pe), Y(it(pe))],
      perdida: [X(pe * 0.45), Y((it(pe * 0.45) + ct(pe * 0.45)) / 2)],
      ganancia: [X(pe + (xMax - pe) * 0.42), Y((it(pe + (xMax - pe) * 0.42) + ct(pe + (xMax - pe) * 0.42)) / 2)] };
    const puntos = (d.puntos || []).filter((x) => pos[x.donde]);
    el.innerHTML = cabeza(d) + `<div class="pi-grafico">
      <div class="pi-lienzo pi-caja"><svg viewBox="0 0 ${W} ${H}">
        <polygon points="${X(0)},${Y(0)} ${X(pe)},${Y(it(pe))} ${X(0)},${Y(ct(0))}" style="fill:var(--fondo-mal)"/>
        <polygon points="${X(pe)},${Y(it(pe))} ${X(xMax)},${Y(it(xMax))} ${X(xMax)},${Y(ct(xMax))}" style="fill:var(--fondo-bien)"/>
        ${marcas.map((q) => `<line x1="${X(q)}" y1="${y0}" x2="${X(q)}" y2="20" style="stroke:var(--linea)" opacity=".5"/><text x="${X(q)}" y="${y0 + 22}" text-anchor="middle" font-size="13" style="fill:var(--suave)">${fmt(q)}</text>`).join("")}
        ${yMarcas.map((v) => `<text x="${x0 - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" style="fill:var(--suave)">${v >= 1000 ? fmt(v / 1000) + "k" : fmt(v)}</text>`).join("")}
        <line x1="${x0}" y1="${y0}" x2="${W - 10}" y2="${y0}" style="stroke:var(--tinta)" stroke-width="2"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="14" style="stroke:var(--tinta)" stroke-width="2"/>
        <line x1="${X(0)}" y1="${Y(cf)}" x2="${X(xMax)}" y2="${Y(cf)}" style="stroke:var(--c5)" stroke-width="3" stroke-dasharray="8 6"/>
        <line x1="${X(0)}" y1="${Y(ct(0))}" x2="${X(xMax)}" y2="${Y(ct(xMax))}" style="stroke:var(--c2)" stroke-width="4"/>
        <line x1="${X(0)}" y1="${Y(0)}" x2="${X(xMax)}" y2="${Y(it(xMax))}" style="stroke:var(--c4)" stroke-width="4"/>
        <text x="${X(xMax) - 4}" y="${Y(it(xMax)) - 8}" text-anchor="end" font-size="14" font-weight="700" style="fill:var(--c4)">Ingreso total</text>
        <text x="${X(xMax * 0.04)}" y="${Y(ct(xMax * 0.04)) - 12}" font-size="14" font-weight="700" style="fill:var(--c2)">Costo total</text>
        <text x="${X(xMax * 0.6)}" y="${Y(cf) + 20}" font-size="13" font-weight="600" style="fill:var(--c5)">Costo fijo</text>
        <text x="${W / 2}" y="${H - 4}" text-anchor="middle" font-size="13" style="fill:var(--suave)">${esc(uni)}</text>
        <line class="cursor" y1="${y0}" y2="20" style="stroke:var(--c3)" stroke-width="3"/>
        <circle class="cIng" r="7" style="fill:var(--c4)" stroke="#fff" stroke-width="3"/><circle class="cCos" r="7" style="fill:var(--c2)" stroke="#fff" stroke-width="3"/>
      </svg>${puntos.map((x, i) => `<button class="pi-hot" data-h="${i}">${i + 1}</button>`).join("")}</div>
      <div class="pi-control pi-caja" style="padding:20px 22px"><label>${esc(uni[0].toUpperCase() + uni.slice(1))}: <span class="vq"></span></label>
        <input type="range" class="rq" min="0" max="${xMax}" step="${Math.max(1, Math.round(xMax / 90))}" value="${Math.round(pe * 0.66)}">
        <div class="pi-lectura"><div class="pi-cifra"><span>Ingresos</span><b class="vi"></b></div><div class="pi-cifra"><span>Costo total</span><b class="vc"></b></div>
          <div class="pi-cifra total"><span>Utilidad</span><b class="vu"></b></div></div>
        <div class="pi-estado"></div>${puntos.length ? `<div class="pi-explica">Toca los puntos del gráfico 👆</div>` : ""}</div></div>`;
    ubicar(el, puntos.map((x) => pos[x.donde]), W, H);
    const pintar = () => {
      const q = +el.querySelector(".rq").value, u = it(q) - ct(q);
      el.querySelector(".vq").textContent = fmt(q);
      el.querySelector(".vi").textContent = `${mon} ${fmt(it(q))}`; el.querySelector(".vc").textContent = `${mon} ${fmt(ct(q))}`;
      el.querySelector(".vu").textContent = (u < 0 ? `− ${mon} ` : `${mon} `) + fmt(Math.abs(u));
      const e = el.querySelector(".pi-estado"), cerca = Math.abs(u) < Math.max(1, (p - cv) * xMax / 180);
      e.className = "pi-estado " + (cerca ? "equilibrio" : u < 0 ? "perdida" : "ganancia");
      e.textContent = cerca ? "⚖️ Punto de equilibrio: ni gana ni pierde" : u < 0 ? "📉 Pierde dinero" : "📈 Gana dinero";
      const c = el.querySelector(".cursor"); c.setAttribute("x1", X(q)); c.setAttribute("x2", X(q));
      const a = el.querySelector(".cIng"), b = el.querySelector(".cCos");
      a.setAttribute("cx", X(q)); a.setAttribute("cy", Y(it(q))); b.setAttribute("cx", X(q)); b.setAttribute("cy", Y(ct(q)));
    };
    el.querySelector(".rq").oninput = pintar; pintar();
    hotspots(el, puntos);
  }

  function graficoBarras(d, el) {
    const cats = (d.parametros?.categorias || []).slice(0, 8);
    const mx = Math.max(1, ...cats.map((c) => num(c.valor)));
    const W = 640, H = 400, x0 = 40, y0 = 340, ancho = (W - x0 - 20) / Math.max(1, cats.length);
    const pal = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
    el.innerHTML = cabeza(d) + `<div class="pi-grafico"><div class="pi-lienzo pi-caja"><svg viewBox="0 0 ${W} ${H}">
      <line x1="${x0}" y1="${y0}" x2="${W - 10}" y2="${y0}" style="stroke:var(--tinta)" stroke-width="2"/>
      ${cats.map((c, i) => { const h = (num(c.valor) / mx) * (y0 - 50), x = x0 + i * ancho + ancho * 0.15;
        return `<g class="pi-barra-g" data-b="${i}" style="cursor:pointer"><rect x="${x}" y="${y0 - h}" width="${ancho * 0.7}" height="${h}" rx="6" style="fill:${pal[i % 5]}">
          <animate attributeName="height" from="0" to="${h}" dur=".7s"/><animate attributeName="y" from="${y0}" to="${y0 - h}" dur=".7s"/></rect>
          <text x="${x + ancho * 0.35}" y="${y0 - h - 10}" text-anchor="middle" font-size="15" font-weight="700" style="fill:var(--tinta)">${fmt(num(c.valor), num(c.valor) % 1 ? 1 : 0)}${esc(d.parametros?.unidad || "")}</text>
          <text x="${x + ancho * 0.35}" y="${y0 + 22}" text-anchor="middle" font-size="13" style="fill:var(--suave)">${esc(c.nombre)}</text></g>`; }).join("")}
      </svg></div><div><div class="pi-explica">${cats.some((c) => c.texto) ? "Toca cada barra para ver qué significa 👆" : esc(d.parametros?.nota || "")}</div></div></div>`;
    el.querySelectorAll(".pi-barra-g").forEach((g) => g.onclick = () => {
      const c = cats[+g.dataset.b];
      el.querySelector(".pi-explica").innerHTML = `<b>${esc(c.nombre)}: ${fmt(num(c.valor), num(c.valor) % 1 ? 1 : 0)}${esc(d.parametros?.unidad || "")}</b><br>${rico(c.texto || "")}`;
    });
  }

  function graficoLinea(d, el) {
    const pts = (d.parametros?.puntos || []).slice(0, 24), ys = pts.map((p) => num(p.y));
    const mn = Math.min(0, ...ys), mx = Math.max(1, ...ys);
    const W = 640, H = 400, x0 = 60, y0 = 340, X = (i) => x0 + (i / Math.max(1, pts.length - 1)) * (W - x0 - 30), Y = (v) => y0 - ((v - mn) / (mx - mn || 1)) * (y0 - 40);
    const marcas = (d.puntos || []).map((p) => ({ ...p, i: Math.max(0, Math.min(pts.length - 1, num(p.indice))) }));
    el.innerHTML = cabeza(d) + `<div class="pi-grafico"><div class="pi-lienzo pi-caja"><svg viewBox="0 0 ${W} ${H}">
      <line x1="${x0}" y1="${y0}" x2="${W - 10}" y2="${y0}" style="stroke:var(--tinta)" stroke-width="2"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="20" style="stroke:var(--tinta)" stroke-width="2"/>
      <polyline points="${pts.map((p, i) => `${X(i)},${Y(num(p.y))}`).join(" ")}" fill="none" style="stroke:var(--c2)" stroke-width="4" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
        <animate attributeName="stroke-dashoffset" from="1" to="0" dur="1.4s" fill="freeze"/></polyline>
      ${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(num(p.y))}" r="5" style="fill:var(--c2)"/>${pts.length <= 12 || i % 2 === 0 ? `<text x="${X(i)}" y="${y0 + 20}" text-anchor="middle" font-size="12" style="fill:var(--suave)">${esc(p.x)}</text>` : ""}`).join("")}
      ${[mn, (mn + mx) / 2, mx].map((v) => `<text x="${x0 - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" style="fill:var(--suave)">${fmt(v, Math.abs(mx) < 10 ? 1 : 0)}</text>`).join("")}
      <text x="${x0 + 6}" y="16" font-size="13" font-weight="700" style="fill:var(--c2)">${esc(d.parametros?.serie || "")}</text>
      </svg>${marcas.map((x, i) => `<button class="pi-hot" data-h="${i}">${i + 1}</button>`).join("")}</div>
      <div><div class="pi-explica">${marcas.length ? "Toca los puntos del gráfico 👆" : esc(d.parametros?.nota || "")}</div></div></div>`;
    ubicar(el, marcas.map((x) => [X(x.i), Y(num(pts[x.i]?.y)) - 22]), W, H);
    hotspots(el, marcas);
  }

  function ubicar(el, posiciones, W, H) {
    const svg = el.querySelector("svg"), lienzo = el.querySelector(".pi-lienzo");
    const poner = () => {
      const r = svg.getBoundingClientRect(), base = lienzo.getBoundingClientRect();
      if (!r.width) return;
      el.querySelectorAll(".pi-hot").forEach((h) => { const [px, py] = posiciones[+h.dataset.h] || [0, 0];
        h.style.left = `${r.left - base.left + px / W * r.width}px`; h.style.top = `${r.top - base.top + py / H * r.height}px`; });
    };
    if (window.ResizeObserver) new ResizeObserver(poner).observe(svg);
    setTimeout(poner, 50);
  }
  function hotspots(el, puntos) {
    el.querySelectorAll(".pi-hot").forEach((h) => h.onclick = () => {
      h.classList.add("visto");
      const p = puntos[+h.dataset.h];
      el.querySelector(".pi-explica").innerHTML = (p.titulo ? `<b>${esc(p.titulo)}:</b> ` : "") + rico(p.texto);
    });
  }

  /* ---------------------------------------------------------------- tipos de diapositiva */
  const cabeza = (d) => `<h2>${rico(d.titulo || "")}</h2>${d.bajada ? `<p class="bajada">${rico(d.bajada)}</p>` : `<div style="height:22px"></div>`}`;

  function crear(P, raiz, opciones = {}) {
    const D = P.diapositivas || [];
    const tema = TEMAS[P.tema] ? P.tema : "papel";
    const img = (n) => n ? (String(n).startsWith("data:") ? n : (opciones.baseImagen || "") + n) : "";
    const estado = { actual: 0, vistas: new Set([0]), respuestas: {} };
    raiz.className = `pi tema-${tema}`;
    raiz.innerHTML = `<div class="pi-barra"><button class="pi-btn" data-accion="indice">☰ Índice</button><span class="marca">${esc(P.materia || "Calificador IA")}</span>
        <span class="titulo">${esc(P.titulo || "")}</span><button class="pi-btn" data-accion="pantalla">⛶ Pantalla completa</button></div>
      <div class="pi-escenario">${FONDO[tema] || ""}</div>
      <div class="pi-pie"><button class="pi-nav" data-accion="ant" title="Anterior (←)">‹</button><div class="pi-puntos"></div><span class="pi-contador"></span>
        <button class="pi-nav" data-accion="sig" title="Siguiente (→)">›</button></div>
      <nav class="pi-indice"></nav>
      <div class="pi-velo"><div class="pi-ventana"><button class="pi-cerrar" title="Cerrar">×</button><div class="pi-ventana-cuerpo"></div></div></div>`;
    const escenario = $(".pi-escenario", raiz), velo = $(".pi-velo", raiz);
    const abrirVentana = (html) => { $(".pi-ventana-cuerpo", raiz).innerHTML = html; velo.classList.add("abierta"); };
    const cerrarVentana = () => velo.classList.remove("abierta");
    $(".pi-cerrar", raiz).onclick = cerrarVentana;
    velo.onclick = (e) => { if (e.target === velo) cerrarVentana(); };
    const preguntas = D.map((d, i) => d.tipo === "pregunta" ? i : -1).filter((i) => i >= 0);

    const DIBUJAR = {
      portada(d, el) {
        el.classList.add("pi-portada");
        el.innerHTML = `${d.etiqueta ? `<span class="etiqueta">${esc(d.etiqueta)}</span>` : ""}<h1>${rico(d.titulo || P.titulo || "")}</h1>
          ${d.subtitulo ? `<p class="sub">${rico(d.subtitulo)}</p>` : ""}<button class="pi-boton" data-ir="1">Empezar →</button>
          ${P.autor ? `<div class="autor">${esc(P.autor)}</div>` : ""}${d.imagen ? `<img class="ilus" src="${img(d.imagen)}" alt="" style="border-radius:var(--radio);max-height:60vh;object-fit:contain">` : ILUS[tema] || ""}`;
      },
      texto(d, el) {
        const con = !!d.imagen;
        el.innerHTML = cabeza(d) + `<div class="pi-texto ${con ? "con-imagen" : ""}"><ul>${(d.puntos || []).map((p, i) => {
          const sub = /^\s*[-–•]\s*/.test(p);
          return `<li class="pi-caja ${sub ? "n2" : ""}" style="animation-delay:${i * 0.12}s">${rico(String(p).replace(/^\s*[-–•]\s*/, ""))}</li>`; }).join("")}</ul>
          ${con ? `<img class="pi-foto pi-caja" src="${img(d.imagen)}" alt="">` : ""}</div>${d.nota ? `<div class="pi-nota">${rico(d.nota)}</div>` : ""}`;
      },
      tarjetas(d, el) {
        const ts = d.tarjetas || [];
        el.innerHTML = cabeza(d) + `<div class="pi-tarjetas">${ts.map((t, i) => `
          <button class="pi-tarjeta pi-caja" data-t="${i}"><span class="abrir">Abrir</span><span class="emoji">${esc(t.emoji || "💡")}</span><h3>${rico(t.titulo)}</h3><p>${rico(t.resumen || "")}</p></button>`).join("")}</div>`;
        el.querySelectorAll(".pi-tarjeta").forEach((b) => b.onclick = () => {
          const t = ts[+b.dataset.t];
          b.classList.add("vista");
          abrirVentana(`<span style="font-size:46px">${esc(t.emoji || "💡")}</span><h3>${rico(t.titulo)}</h3><p>${rico(t.texto || "")}</p>${t.ejemplo ? `<div class="pi-ejemplo">📌 ${rico(t.ejemplo)}</div>` : ""}`);
        });
      },
      pestanas(d, el) {
        const ps = d.pestanas || [];
        el.innerHTML = cabeza(d) + `<div class="pi-pestanas">${ps.map((p, i) => `<button class="pi-pestana ${i ? "" : "activa"}" data-p="${i}">${esc(p.nombre)}</button>`).join("")}</div>
          ${ps.map((p, i) => { const cif = (p.cifras || []).filter((c) => c && (c.etiqueta || c[0]));
            return `<div class="pi-panel pi-caja ${i ? "" : "activo"} ${cif.length ? "" : "sin-cifras"}" data-panel="${i}"><div><p>${rico(p.texto || "")}</p></div>
            ${cif.length ? `<div class="pi-cifras">${cif.map((c) => { const [a, b, t] = Array.isArray(c) ? c : [c.etiqueta, c.valor, c.total];
              return `<div class="pi-cifra ${t ? "total" : ""}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`; }).join("")}</div>` : ""}</div>`; }).join("")}`;
        el.querySelectorAll(".pi-pestana").forEach((b) => b.onclick = () => {
          el.querySelectorAll(".pi-pestana").forEach((x) => x.classList.toggle("activa", x === b));
          el.querySelectorAll(".pi-panel").forEach((x) => x.classList.toggle("activo", x.dataset.panel === b.dataset.p));
        });
      },
      pasos(d, el) {
        let n = 0;
        const ps = d.pasos || [];
        el.innerHTML = cabeza(d) + `<div class="pi-pasos"><div>${ps.map((p, i) => `
          <div class="pi-paso pi-caja" data-paso="${i}"><span class="n">${i + 1}</span><div><div class="f">${rico(p.formula || p.f || "")}</div><div class="e">${rico(p.explicacion || p.e || "")}</div></div></div>`).join("")}
          <button class="pi-boton pi-btn-paso">Siguiente paso</button></div>
          ${d.resultado?.numero ? `<div class="pi-resultado"><div class="num">${esc(d.resultado.numero)}</div><div>${rico(d.resultado.texto || "")}</div></div>` : "<div></div>"}</div>`;
        const b = el.querySelector(".pi-btn-paso"), res = el.querySelector(".pi-resultado");
        b.onclick = () => {
          if (n >= ps.length) { n = 0; el.querySelectorAll(".pi-paso").forEach((x) => x.classList.remove("visible")); res?.classList.remove("visible"); b.textContent = "Siguiente paso"; b.classList.remove("claro"); return; }
          el.querySelector(`[data-paso="${n++}"]`).classList.add("visible");
          if (n === ps.length) { res?.classList.add("visible"); b.textContent = "Volver a empezar"; b.classList.add("claro"); }
        };
      },
      grafico,
      proceso(d, el) {
        const hs = d.hitos || [];
        el.innerHTML = cabeza(d) + `<div class="pi-linea">${hs.map((h, i) => `
          <button class="pi-hito" data-h="${i}"><div class="bola">${esc(h.icono || i + 1)}</div><b>${esc(h.nombre)}</b>${h.fecha ? `<small>${esc(h.fecha)}</small>` : ""}</button>`).join("")}</div><div class="pi-det"></div>`;
        const ver = (i) => {
          el.querySelectorAll(".pi-hito").forEach((x) => { x.classList.toggle("activo", +x.dataset.h === i); if (+x.dataset.h === i) x.classList.add("visto"); });
          el.querySelector(".pi-det").innerHTML = hs[i] ? `<div class="pi-detalle pi-caja"><h3>${esc(hs[i].icono || "")} ${esc(hs[i].nombre)}</h3>${rico(hs[i].texto || "")}</div>` : "";
        };
        el.querySelectorAll(".pi-hito").forEach((b) => b.onclick = () => ver(+b.dataset.h));
        ver(0);
      },
      comparacion(d, el) {
        el.innerHTML = cabeza(d) + `<div class="pi-comparar">${(d.columnas || []).slice(0, 3).map((c) => `
          <div class="pi-columna pi-caja"><h3>${esc(c.nombre)}</h3><ul>${(c.puntos || []).map((p) => `<li>${rico(p)}</li>`).join("")}</ul></div>`).join("")}</div>`;
      },
      imagen(d, el) {
        const ps = d.puntos || [];
        el.innerHTML = cabeza(d) + `<div class="pi-imagen"><div class="marco pi-caja pi-lienzo">${d.imagen ? `<img src="${img(d.imagen)}" alt="">` : `<div style="padding:60px;text-align:center;color:var(--suave)">Sin imagen</div>`}
          ${ps.map((p, i) => `<button class="pi-hot" data-h="${i}" style="left:${num(p.x, 50)}%;top:${num(p.y, 50)}%">${i + 1}</button>`).join("")}</div>
          <div><div class="pi-explica">${ps.length ? "Toca los puntos de la imagen 👆" : rico(d.nota || "")}</div></div></div>`;
        hotspots(el, ps);
      },
      destacado(d, el) {
        el.classList.add("pi-destacado");
        el.innerHTML = `${d.titulo ? `<h2>${rico(d.titulo)}</h2>` : ""}<div class="grande">${esc(d.numero || "")}</div><div class="frase">${rico(d.texto || "")}</div>${d.fuente ? `<div class="fuente">${esc(d.fuente)}</div>` : ""}`;
      },
      pregunta(d, el, idx) {
        const n = preguntas.indexOf(idx) + 1;
        el.innerHTML = `<span class="pi-marcador">🧠 Pregunta ${n} de ${preguntas.length}</span>${cabeza({ titulo: d.titulo || "Repaso" })}
          <div class="pi-pregunta pi-caja"><div class="enunciado">${rico(d.enunciado)}</div><div class="pi-opciones">${(d.opciones || []).map((o, i) => `
          <button class="pi-opcion" data-o="${i}"><span class="letra">${"ABCDEF"[i]}</span>${rico(o)}</button>`).join("")}</div><div class="pi-retro"></div></div>`;
        el.querySelectorAll(".pi-opcion").forEach((b) => b.onclick = () => {
          const i = +b.dataset.o, ok = i === +d.correcta;
          if (!(idx in estado.respuestas)) estado.respuestas[idx] = ok;   // cuenta el primer intento
          el.querySelectorAll(".pi-opcion").forEach((x) => { x.disabled = true; if (+x.dataset.o === +d.correcta) x.classList.add("bien"); });
          if (!ok) b.classList.add("mal");
          const r = el.querySelector(".pi-retro");
          r.className = "pi-retro " + (ok ? "bien" : "mal");
          r.innerHTML = (ok ? "✅ ¡Correcto! " : "❌ No es esa. ") + rico(d.explicacion || "");
        });
      },
      resumen(d, el) {
        el.innerHTML = cabeza({ titulo: d.titulo || "Para llevarse", bajada: d.bajada || "Lo esencial de hoy." }) +
          `<div class="pi-resumen">${(d.puntos || []).map((p, i) => `<div class="pi-caja" style="animation-delay:${i * 0.15}s">${rico(p)}</div>`).join("")}</div><div class="pi-puntaje-caja"></div>`;
      },
    };

    D.forEach((d, i) => {
      const el = document.createElement("section");
      el.className = "pi-diapo"; el.dataset.i = i;
      try { (DIBUJAR[d.tipo] || DIBUJAR.texto)(d, el, i); }
      catch (e) { el.innerHTML = `<h2>${esc(d.titulo || "Diapositiva")}</h2><p class="bajada">No pude dibujar esta diapositiva (${esc(e.message)}).</p>`; }
      escenario.appendChild(el);
    });

    const puntos = $(".pi-puntos", raiz), indice = $(".pi-indice", raiz);
    puntos.innerHTML = D.map((d, i) => `<button class="pi-punto" data-p="${i}" title="${esc(d.titulo || "")}"></button>`).join("");
    indice.innerHTML = `<h3>Índice</h3>` + D.map((d, i) => `<button data-p="${i}"><span>${i + 1}</span>${esc(d.tipo === "portada" ? "Portada" : d.titulo || d.enunciado || "Diapositiva")}</button>`).join("");

    function ir(n) {
      n = Math.max(0, Math.min(D.length - 1, n));
      estado.actual = n; estado.vistas.add(n);
      escenario.querySelectorAll(".pi-diapo").forEach((el) => { const i = +el.dataset.i; el.classList.toggle("activa", i === n); el.classList.toggle("antes", i < n); });
      puntos.querySelectorAll(".pi-punto").forEach((p) => { const i = +p.dataset.p; p.classList.toggle("activo", i === n); p.classList.toggle("hecho", estado.vistas.has(i) && i !== n); });
      indice.querySelectorAll("button").forEach((b) => b.classList.toggle("activo", +b.dataset.p === n));
      $(".pi-contador", raiz).textContent = `${n + 1} / ${D.length}`;
      $('[data-accion="ant"]', raiz).disabled = n === 0; $('[data-accion="sig"]', raiz).disabled = n === D.length - 1;
      if (D[n]?.tipo === "resumen") {
        const total = preguntas.length, bien = Object.values(estado.respuestas).filter(Boolean).length, faltan = total - Object.keys(estado.respuestas).length;
        const caja = escenario.querySelector(`.pi-diapo[data-i="${n}"] .pi-puntaje-caja`);
        if (caja) caja.innerHTML = total ? `<div class="pi-puntaje">Preguntas de repaso: <b>${bien} / ${total}</b>${faltan ? ` (te faltan ${faltan})` : ""}</div>` : "";
        if (total && !faltan && opciones.alTerminar) opciones.alTerminar(Math.round(100 * bien / total));
      }
      if (opciones.alCambiar) opciones.alCambiar(n);
    }

    raiz.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ir],[data-p],[data-accion]");
      if (!b || !raiz.contains(b)) return;
      if (b.dataset.ir !== undefined) ir(+b.dataset.ir);
      else if (b.dataset.p !== undefined) { ir(+b.dataset.p); indice.classList.remove("abierto"); }
      else if (b.dataset.accion === "ant") ir(estado.actual - 1);
      else if (b.dataset.accion === "sig") ir(estado.actual + 1);
      else if (b.dataset.accion === "indice") indice.classList.toggle("abierto");
      else if (b.dataset.accion === "pantalla") (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
    });
    document.addEventListener("keydown", (e) => {
      if (velo.classList.contains("abierta")) { if (e.key === "Escape") cerrarVentana(); return; }
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); ir(estado.actual + 1); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); ir(estado.actual - 1); }
      if (e.key === "f" || e.key === "F") $('[data-accion="pantalla"]', raiz).click();
    });
    let x0 = null;
    escenario.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    escenario.addEventListener("touchend", (e) => {
      if (x0 === null || e.target.closest("input")) { x0 = null; return; }
      const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 60) ir(estado.actual + (dx < 0 ? 1 : -1)); x0 = null;
    });
    ir(Math.min(D.length - 1, Math.max(0, opciones.inicio || 0)));
    return { ir, estado };
  }

  window.Presentacion = { crear, TEMAS };
})();
