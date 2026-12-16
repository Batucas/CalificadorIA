/* Presentaciones interactivas de AmelIA: motor que dibuja la presentación a partir de sus datos.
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
  const num2 = (x) => Math.max(0, Math.min(100, Number(x) || 0));   // posiciones en % (con punto decimal)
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
  const FORMATOS = { diapositivas: "Diapositivas (una tras otra)", libro: "Libro (páginas que se pasan)", historia: "Historia (se baja con el dedo, como una página web)" };
  const ACOMODOS_TEXTO = ["auto", "lista", "columnas", "numeros", "imagen-derecha", "imagen-izquierda", "fondo"];
  const TEMAS = {
    papel: "Papel (claro, para proyectar)", pizarra: "Pizarra de aula", pixel: "Arcade pixel", pegatinas: "Pegatinas",
    antiguo: "De época (pergamino)", terminal: "Terminal financiero", lamina: "Lámina ilustrada (minimalista)",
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
    const estado = { actual: 0, vistas: new Set([0]), respuestas: {}, enviados: {} };
    /* En vivo (opciones.vivo): «proyector» = la pantalla del docente, con los resultados que llegan; «alumno» = el
       celular del estudiante, que sigue la diapositiva del docente y responde. Sin «vivo» (archivo, Moodle, micrositio)
       las diapositivas para participar se responden igual, pero solo quedan en el dispositivo. */
    const vivo = opciones.vivo || null, rol = vivo ? vivo.rol : "";
    /* Formato: «diapositivas» (una tras otra), «libro» (páginas que se pasan) o «historia» (se baja con el dedo, como una
       página web). En vivo, la historia se muestra como diapositivas, porque el docente marca el paso. */
    let forma = FORMATOS[P.formato] ? P.formato : "diapositivas";
    if (rol && forma === "historia") forma = "diapositivas";
    raiz.className = `pi tema-${tema} formato-${forma}${rol ? ` vivo-${rol}` : ""}`;
    let nTexto = 0;   // para alternar el acomodo de las diapositivas de texto
    /* 2.27.0: logo de la institución del docente (solo imágenes incrustadas, nunca direcciones de afuera) */
    const inst = P.institucion && typeof P.institucion.logo === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(P.institucion.logo) ? P.institucion : null;
    /* 2.32.0: en un PowerPoint que conserva su diseño, las preguntas que se agregan toman los colores del docente */
    const col = P.colores || {}, esColor = (c) => /^#[0-9a-f]{6}$/i.test(c || "");
    if (tema === "papel" && esColor(col.titulo) && esColor(col.principal)) {
      Object.entries({ "--fondo": "#ffffff", "--barra": "#ffffff", "--tenue": "#f4f5f7", "--linea": "#dfe3e8", "--acento": col.titulo, "--resalte": col.titulo, "--c1": col.titulo,
        "--c2": col.principal, "--titulos": "var(--letra)" }).forEach(([k, v]) => raiz.style.setProperty(k, v));
    }
    const logoInst = (clase) => inst ? `<img class="${clase}" src="${inst.logo}" alt="Logo de ${esc(inst.nombre || inst.sigla || "la institución")}">` : "";
    raiz.innerHTML = `<div class="pi-barra"><button class="pi-btn" data-accion="indice">☰ Índice</button>${logoInst("pi-inst")}<span class="marca">${esc(P.materia || "AmelIA")}</span>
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
    const sinResumen = !D.some((d) => d.tipo === "resumen");
    const terminar = () => { if (opciones.alTerminar) opciones.alTerminar(Math.round(100 * Object.values(estado.respuestas).filter(Boolean).length / preguntas.length)); };

    const DIBUJAR = {
      portada(d, el) {
        el.classList.add("pi-portada");
        const fondo = d.imagen && (d.acomodo === "fondo" || (d.acomodo !== "lado" && forma === "historia" && tema !== "lamina"));
        if (fondo) {
          el.classList.add("pi-con-fondo");
          el.style.setProperty("--foto", `url("${img(d.imagen)}")`);
          el.innerHTML = `<div class="pi-fondo-foto"></div>${logoInst("pi-inst-portada")}${d.etiqueta ? `<span class="etiqueta">${esc(d.etiqueta)}</span>` : ""}<h1>${rico(d.titulo || P.titulo || "")}</h1>
            ${d.subtitulo ? `<p class="sub">${rico(d.subtitulo)}</p>` : ""}${forma === "historia" ? `<div class="pi-bajar">Desliza hacia abajo ↓</div>` : `<button class="pi-boton" data-ir="1">Empezar →</button>`}
            ${P.autor ? `<div class="autor">${esc(P.autor)}</div>` : ""}`;
          return;
        }
        el.innerHTML = `${logoInst("pi-inst-portada")}${d.etiqueta ? `<span class="etiqueta">${esc(d.etiqueta)}</span>` : ""}<h1>${rico(d.titulo || P.titulo || "")}</h1>
          ${d.subtitulo ? `<p class="sub">${rico(d.subtitulo)}</p>` : ""}${forma === "historia" ? `<div class="pi-bajar">Desliza hacia abajo ↓</div>` : `<button class="pi-boton" data-ir="1">Empezar →</button>`}
          ${P.autor ? `<div class="autor">${esc(P.autor)}</div>` : ""}${d.imagen ? `<img class="ilus" src="${img(d.imagen)}" alt="" style="border-radius:var(--radio);max-height:60vh;object-fit:contain">` : ILUS[tema] || ""}`;
      },
      texto(d, el) {
        const con = !!d.imagen, k = nTexto++;
        // acomodo: el que eligió el docente o, en «auto», uno que va cambiando para que no todas se vean iguales
        let a = ACOMODOS_TEXTO.includes(d.acomodo) ? d.acomodo : "auto";
        if (a === "auto") a = con ? (forma === "historia" && tema !== "lamina" ? "fondo" : k % 2 ? "imagen-izquierda" : "imagen-derecha") : ["lista", "columnas", "numeros"][k % 3];
        if (!con && a.startsWith("imagen")) a = "lista";
        if (!con && a === "fondo") a = "lista";
        const items = (d.puntos || []).map((p, i) => {
          const sub = /^\s*[-–•]\s*/.test(p);
          return `<li class="pi-caja ${sub ? "n2" : ""}" style="animation-delay:${i * 0.12}s">${a === "numeros" && !sub ? `<span class="num">${String(i + 1).padStart(2, "0")}</span>` : ""}<span>${rico(String(p).replace(/^\s*[-–•]\s*/, ""))}</span></li>`; }).join("");
        if (a === "fondo") {
          el.classList.add("pi-con-fondo");
          el.style.setProperty("--foto", `url("${img(d.imagen)}")`);
          el.innerHTML = `<div class="pi-fondo-foto"></div><div class="pi-panel-fondo">${cabeza(d)}<div class="pi-texto"><ul>${items}</ul></div>${d.nota ? `<div class="pi-nota">${rico(d.nota)}</div>` : ""}</div>`;
          return;
        }
        el.innerHTML = cabeza(d) + `<div class="pi-texto acomodo-${a} ${con ? "con-imagen" : ""}"><ul>${items}</ul>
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
      /* La diapositiva del docente, idéntica, con zonas que se tocan: la zona se ilumina y se abre su explicación. */
      original(d, el) {
        const zs = d.zonas || [];
        el.classList.add("pi-original");
        el.innerHTML = `<div class="pi-hoja" style="--r:${(num(d.ancho, 16) / num(d.alto, 9)).toFixed(4)}">
          ${d.imagen ? `<img src="${img(d.imagen)}" alt="${esc(d.titulo || "Diapositiva")}">` : `<div class="pi-hoja-espera">${esc(d.titulo || "")}<small>Cargando la diapositiva…</small></div>`}
          ${zs.map((z, i) => `<button class="pi-zona" data-z="${i}" style="left:${num2(z.x)}%;top:${num2(z.y)}%;width:${num2(z.w)}%;height:${num2(z.h)}%" aria-label="${esc(z.titulo || "Ver explicación")}"><span class="pi-mas"></span></button>`).join("")}</div>
          <div class="pi-globo" role="dialog" hidden></div>`;
        const globo = el.querySelector(".pi-globo"), hoja = el.querySelector(".pi-hoja");
        const cerrar = () => { globo.hidden = true; hoja.classList.remove("enfocada"); el.querySelectorAll(".pi-zona.on").forEach((b) => b.classList.remove("on")); };
        el.cerrarZona = cerrar;
        el.onclick = (e) => {
          if (e.target.closest(".pi-globo") && !e.target.closest(".pi-cerrar")) return;
          const b = e.target.closest(".pi-zona");
          if (!b || b.classList.contains("on")) { cerrar(); return; }
          cerrar();
          const z = zs[+b.dataset.z], medio = num2(z.y) + num2(z.h) / 2;
          b.classList.add("on", "vista"); hoja.classList.add("enfocada");
          globo.className = "pi-globo " + (num2(z.h) > 48 ? (num2(z.x) + num2(z.w) / 2 < 50 ? "derecha" : "izquierda") : medio < 50 ? "abajo" : "arriba");
          globo.innerHTML = `<button class="pi-cerrar" title="Cerrar">×</button>${z.titulo ? `<h3>${rico(z.titulo)}</h3>` : ""}<p>${rico(z.texto || "")}</p>${z.ejemplo ? `<div class="pi-ejemplo">📌 ${rico(z.ejemplo)}</div>` : ""}`;
          globo.hidden = false; globo.scrollTop = 0;
        };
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
        if (rol === "proyector") {
          el.querySelectorAll(".pi-opcion").forEach((b) => { b.disabled = true; b.insertAdjacentHTML("beforeend", `<b class="pi-cuenta"></b>`); });
          el.querySelector(".pi-pregunta").insertAdjacentHTML("beforeend", `<div class="pi-enviado proyector"></div>`);
          return;
        }
        if (rol === "alumno") {
          el.querySelector(".pi-pregunta").insertAdjacentHTML("beforeend", `<div class="pi-enviado"></div>`);
          el.querySelectorAll(".pi-opcion").forEach((b) => b.onclick = () => enviar(idx, +b.dataset.o));
          return;
        }
        el.querySelectorAll(".pi-opcion").forEach((b) => b.onclick = () => {
          const i = +b.dataset.o, ok = i === +d.correcta;
          if (!(idx in estado.respuestas)) estado.respuestas[idx] = ok;   // cuenta el primer intento
          if (sinResumen && Object.keys(estado.respuestas).length === preguntas.length) terminar();   // sin «Resumen», la nota sale al responder la última
          el.querySelectorAll(".pi-opcion").forEach((x) => { x.disabled = true; if (+x.dataset.o === +d.correcta) x.classList.add("bien"); });
          if (!ok) b.classList.add("mal");
          const r = el.querySelector(".pi-retro");
          r.className = "pi-retro " + (ok ? "bien" : "mal");
          r.innerHTML = (ok ? "✅ ¡Correcto! " : "❌ No es esa. ") + rico(d.explicacion || "");
        });
      },
      votacion(d, el, idx) {
        const ops = d.opciones || [];
        el.innerHTML = `<span class="pi-marcador">🗳️ Votación</span>${cabeza({ titulo: d.titulo || "¿Qué opinas?" })}
          <div class="pi-pregunta pi-caja"><div class="enunciado">${rico(d.enunciado)}</div>
          ${rol === "proyector" ? `<div class="pi-barras-vivo">${ops.map((o, i) => `<div class="pi-bv"><div class="nom"><span class="letra">${"ABCDEF"[i]}</span>${rico(o)}</div>
              <div class="pista"><i style="width:0%"></i></div><b>0</b></div>`).join("")}</div>`
            : `<div class="pi-opciones">${ops.map((o, i) => `<button class="pi-opcion" data-o="${i}"><span class="letra">${"ABCDEF"[i]}</span>${rico(o)}</button>`).join("")}</div>`}
          <div class="pi-enviado"></div></div>`;
        el.querySelectorAll(".pi-opcion").forEach((b) => b.onclick = () => enviar(idx, +b.dataset.o));
      },
      nube(d, el, idx) {
        el.innerHTML = `<span class="pi-marcador">☁️ Nube de palabras</span>${cabeza({ titulo: d.titulo || "En una palabra…" })}
          <div class="pi-pregunta pi-caja"><div class="enunciado">${rico(d.enunciado)}</div>
          ${rol === "proyector" ? `<div class="pi-nube"><span class="pi-espera">Esperando palabras…</span></div>`
            : `<div class="pi-escribir"><input class="pi-entrada" maxlength="30" placeholder="Una o dos palabras" autocomplete="off"><button class="pi-boton">Enviar</button></div>
              <div class="pi-mias"></div><div class="pi-enviado"></div>`}</div>`;
        const inp = el.querySelector(".pi-entrada");
        if (inp) {
          const mandar = () => { const v = inp.value.trim(); if (!v) return; const mias = estado.enviados[idx] || [];
            if (mias.length >= 3) return; enviar(idx, [...mias, v.slice(0, 30)]); inp.value = ""; };
          el.querySelector(".pi-escribir .pi-boton").onclick = mandar;
          inp.onkeydown = (e) => { if (e.key === "Enter") mandar(); };
        }
      },
      escala(d, el, idx) {
        el.innerHTML = `<span class="pi-marcador">📊 Escala</span>${cabeza({ titulo: d.titulo || "Del 1 al 10" })}
          <div class="pi-pregunta pi-caja"><div class="enunciado">${rico(d.enunciado)}</div>
          ${rol === "proyector" ? `<div class="pi-escala-res"><div class="prom"><b>–</b><small>promedio</small></div><div class="hist">${Array.from({ length: 10 }, (_, k) =>
              `<div class="col"><i style="height:0%"></i><span>${k + 1}</span></div>`).join("")}</div></div>`
            : `<div class="pi-escala">${Array.from({ length: 10 }, (_, k) => `<button class="pi-opcion" data-o="${k + 1}">${k + 1}</button>`).join("")}</div>`}
          <div class="pi-extremos"><span>1 · ${esc(d.min_texto || "Nada")}</span><span>${esc(d.max_texto || "Totalmente")} · 10</span></div><div class="pi-enviado"></div></div>`;
        el.querySelectorAll(".pi-escala .pi-opcion").forEach((b) => b.onclick = () => enviar(idx, +b.dataset.o));
      },
      abierta(d, el, idx) {
        el.innerHTML = `<span class="pi-marcador">💬 Pregunta abierta</span>${cabeza({ titulo: d.titulo || "Tu respuesta" })}
          <div class="pi-pregunta pi-caja"><div class="enunciado">${rico(d.enunciado)}</div>
          ${rol === "proyector" ? `<div class="pi-muro"><span class="pi-espera">Esperando respuestas…</span></div>`
            : `<textarea class="pi-entrada" rows="3" maxlength="280" placeholder="Escribe tu respuesta"></textarea><button class="pi-boton pi-mandar">Enviar</button><div class="pi-enviado"></div>`}</div>`;
        const b = el.querySelector(".pi-mandar");
        if (b) b.onclick = () => { const v = el.querySelector(".pi-entrada").value.trim(); if (v) enviar(idx, v.slice(0, 280)); };
      },
      dibujo(d, el, idx) {
        el.innerHTML = `<span class="pi-marcador">✏️ Dibuja tu respuesta</span>${cabeza({ titulo: d.titulo || "Dibuja" })}
          <div class="pi-pregunta pi-caja" style="max-width:1100px"><div class="enunciado">${rico(d.enunciado)}</div>
          ${rol === "proyector" ? `<div class="pi-galeria"><span class="pi-espera">Esperando dibujos…</span></div>`
            : `<div class="pi-lamina"><canvas width="800" height="500"></canvas></div>
              <div class="pi-escribir"><span class="pi-tintas">${["#1d2a44", "#c8553d", "#2f7d4f", "#3f7cc0", "#e0a83a"].map((c, k) => `<button class="${k ? "" : "activo"}" data-c="${c}" style="background:${c}"></button>`).join("")}</span>
                <button class="pi-btn" data-borrar>Borrar</button><button class="pi-boton pi-mandar">Enviar dibujo</button></div><div class="pi-enviado"></div>`}</div>`;
        const cv = el.querySelector("canvas");
        if (!cv) return;
        const ctx = cv.getContext("2d");
        const limpio = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); };
        limpio();
        let color = "#1d2a44", antes = null, trazos = 0;
        const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
        cv.style.touchAction = "none";
        cv.onpointerdown = (e) => { try { cv.setPointerCapture(e.pointerId); } catch { /* nada */ } antes = pt(e); trazos++; };
        cv.onpointermove = (e) => { if (!antes) return; const p2 = pt(e); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
          ctx.beginPath(); ctx.moveTo(...antes); ctx.lineTo(...p2); ctx.stroke(); antes = p2; };
        cv.onpointerup = cv.onpointercancel = () => { antes = null; };
        el.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { color = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("activo", x === b)); });
        el.querySelector("[data-borrar]").onclick = () => { limpio(); trazos = 0; };
        el.querySelector(".pi-mandar").onclick = () => {
          if (!trazos) return;
          const chico = document.createElement("canvas"); chico.width = 400; chico.height = 250;
          chico.getContext("2d").drawImage(cv, 0, 0, 400, 250);
          enviar(idx, chico.toDataURL("image/jpeg", 0.7));
        };
      },
      resumen(d, el) {
        el.innerHTML = cabeza({ titulo: d.titulo || "Para llevarse", bajada: d.bajada || "Lo esencial de hoy." }) +
          `<div class="pi-resumen">${(d.puntos || []).map((p, i) => `<div class="pi-caja" style="animation-delay:${i * 0.15}s">${rico(p)}</div>`).join("")}</div><div class="pi-puntaje-caja"></div>`;
      },
    };

    const diapo = (i) => escenario.querySelector(`.pi-diapo[data-i="${i}"]`);
    /* respuesta del estudiante en una diapositiva para participar (o en una pregunta, en vivo) */
    function enviar(idx, valor) {
      const d = D[idx], el = diapo(idx);
      if (!el) return;
      if (d.tipo === "pregunta" && idx in estado.enviados) return;
      if (vivo && vivo.alResponder && vivo.alResponder(idx, valor) === false) return;
      marcarEnviado(idx, valor);
    }
    function marcarEnviado(idx, valor) {
      const d = D[idx], el = diapo(idx);
      if (!el) return;
      estado.enviados[idx] = valor;
      const caja = el.querySelector(".pi-enviado");
      const enVivo = rol === "alumno";
      if (d.tipo === "votacion" || d.tipo === "pregunta" || d.tipo === "escala") {
        el.querySelectorAll(".pi-opcion").forEach((x) => { x.classList.toggle("elegida", +x.dataset.o === +valor); if (d.tipo === "pregunta") x.disabled = true; });
        if (caja) caja.innerHTML = d.tipo === "pregunta" ? "✅ Respuesta enviada. Espera a que el docente muestre la correcta…"
          : enVivo ? "✅ ¡Enviado! Puedes cambiar tu respuesta mientras el docente esté en esta diapositiva." : "✅ ¡Gracias por responder!";
      } else if (d.tipo === "nube") {
        const mias = el.querySelector(".pi-mias");
        if (mias) mias.innerHTML = (valor || []).map((w) => `<span>${esc(w)}</span>`).join("");
        if (caja) caja.innerHTML = (valor || []).length >= 3 ? "✅ ¡Gracias! Ya enviaste tus 3 palabras." : `✅ Enviada. Puedes mandar ${3 - (valor || []).length} más.`;
        if ((valor || []).length >= 3) el.querySelectorAll(".pi-escribir input, .pi-escribir button").forEach((x) => (x.disabled = true));
      } else if (d.tipo === "abierta") {
        const ta = el.querySelector(".pi-entrada"); if (ta && !ta.value) ta.value = valor || "";
        if (caja) caja.innerHTML = enVivo ? "✅ ¡Enviada! Si la cambias, vuelve a tocar «Enviar»." : "✅ ¡Gracias por responder!";
      } else if (d.tipo === "dibujo") {
        if (caja) caja.innerHTML = enVivo ? "✅ ¡Dibujo enviado! Si lo cambias, vuelve a enviarlo." : "✅ ¡Gracias!";
      }
    }
    /* el docente muestra la respuesta correcta de una pregunta (en el celular de cada estudiante) */
    function marcar(idx, info) {
      const d = D[idx], el = diapo(idx);
      if (!el || d.tipo !== "pregunta") return;
      const mia = estado.enviados[idx], ok = mia !== undefined && +mia === +d.correcta;
      if (mia !== undefined && !(idx in estado.respuestas)) estado.respuestas[idx] = ok;
      el.querySelectorAll(".pi-opcion").forEach((x) => { x.disabled = true; if (+x.dataset.o === +d.correcta) x.classList.add("bien"); else if (+x.dataset.o === +mia) x.classList.add("mal"); });
      const r = el.querySelector(".pi-retro");
      r.className = "pi-retro " + (ok ? "bien" : "mal");
      r.innerHTML = (mia === undefined ? "⏱️ No respondiste a tiempo. " : ok ? `✅ ¡Correcto!${info && info.puntos ? ` +${info.puntos} puntos. ` : " "}` : "❌ No es esa. ") + rico(d.explicacion || "");
      const caja = el.querySelector(".pi-enviado"); if (caja) caja.innerHTML = "";
    }
    /* resultados que llegan en vivo (pantalla del docente) */
    function resultados(idx, r) {
      const d = D[idx], el = diapo(idx);
      if (!el || !r) return;
      const total = r.total || 0;
      if (d.tipo === "votacion") {
        const max = Math.max(1, ...(r.conteos || [0]));
        el.querySelectorAll(".pi-bv").forEach((f, i) => { const c = (r.conteos || [])[i] || 0;
          f.querySelector("i").style.width = `${Math.round(100 * c / max)}%`; f.querySelector("b").textContent = total ? `${c} · ${Math.round(100 * c / total)}%` : "0"; });
      } else if (d.tipo === "pregunta") {
        el.querySelectorAll(".pi-opcion").forEach((x, i) => { const c = (r.conteos || [])[i] || 0; const k = x.querySelector(".pi-cuenta"); if (k) k.textContent = r.revelada ? `${c}` : "";
          x.classList.toggle("bien", !!r.revelada && i === +d.correcta); });
        const env = el.querySelector(".pi-enviado"); if (env) env.innerHTML = r.revelada ? "" : `✋ ${total} ${total === 1 ? "respuesta" : "respuestas"}`;
        const ret = el.querySelector(".pi-retro");
        if (r.revelada) { ret.className = "pi-retro bien"; ret.innerHTML = `✅ Respuesta correcta: <b>${"ABCDEF"[+d.correcta]}</b>. ${rico(d.explicacion || "")}`; }
        else { ret.className = "pi-retro"; ret.innerHTML = ""; }
      } else if (d.tipo === "escala") {
        const max = Math.max(1, ...(r.conteos || [0]));
        el.querySelector(".prom b").textContent = total ? fmt(r.promedio, 1) : "–";
        el.querySelector(".prom small").textContent = total ? `promedio · ${total} ${total === 1 ? "respuesta" : "respuestas"}` : "promedio";
        el.querySelectorAll(".hist .col i").forEach((b, k) => (b.style.height = `${Math.round(100 * ((r.conteos || [])[k] || 0) / max)}%`));
      } else if (d.tipo === "nube") {
        const ps = (r.palabras || []).slice(0, 60), max = Math.max(1, ...ps.map((x) => x[1]));
        const colores = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
        el.querySelector(".pi-nube").innerHTML = ps.length ? ps.map(([w, n], k) => `<span style="font-size:${Math.round(18 + 46 * n / max)}px;color:${colores[k % 5]}" title="${n}">${esc(w)}</span>`).join("")
          : `<span class="pi-espera">Esperando palabras…</span>`;
      } else if (d.tipo === "abierta") {
        el.querySelector(".pi-muro").innerHTML = (r.lista || []).length ? r.lista.map((x) => `<div class="pi-post">${esc(x.texto)}${vivo && vivo.alOcultar ? `<button title="Ocultar" data-ocultar="${esc(x.id)}">×</button>` : ""}</div>`).join("")
          : `<span class="pi-espera">Esperando respuestas…</span>`;
        el.querySelectorAll("[data-ocultar]").forEach((b) => b.onclick = () => vivo.alOcultar(idx, b.dataset.ocultar));
      } else if (d.tipo === "dibujo") {
        el.querySelector(".pi-galeria").innerHTML = (r.lista || []).length ? r.lista.map((x) => `<figure class="pi-cuadro"><img src="${x.img}" alt="Dibujo"><figcaption>${esc(x.nombre || "")}</figcaption></figure>`).join("")
          : `<span class="pi-espera">Esperando dibujos…</span>`;
      }
    }

    D.forEach((d, i) => {
      const el = document.createElement("section");
      el.className = "pi-diapo"; el.dataset.i = i;
      try { (DIBUJAR[d.tipo] || DIBUJAR.texto)(d, el, i); }
      catch (e) { el.innerHTML = `<h2>${esc(d.titulo || "Diapositiva")}</h2><p class="bajada">No pude dibujar esta diapositiva (${esc(e.message)}).</p>`; }
      if (forma === "libro" && i) el.insertAdjacentHTML("beforeend", `<span class="pi-folio">${i}</span>`);
      if (d.imagen && d.credito && d.credito.autor)   // las fotos del banco llevan el nombre de quien la tomó
        el.insertAdjacentHTML("beforeend", `<a class="pi-credito" ${/^https:\/\//.test(d.credito.url || "") ? `href="${esc(d.credito.url)}" target="_blank" rel="noopener"` : ""}>📷 ${esc(d.credito.autor)} · ${esc(d.credito.fuente || "Pexels")}</a>`);
      escenario.appendChild(el);
    });

    const puntos = $(".pi-puntos", raiz), indice = $(".pi-indice", raiz);
    raiz.classList.toggle("larga", D.length > 24);   // con muchas diapositivas, una barra de avance en vez de puntos
    puntos.innerHTML = D.map((d, i) => `<button class="pi-punto" data-p="${i}" title="${esc(d.titulo || "")}"></button>`).join("");
    indice.innerHTML = `<h3>Índice</h3>` + D.map((d, i) => `<button data-p="${i}"><span>${i + 1}</span>${esc(d.tipo === "portada" ? "Portada" : d.titulo || d.enunciado || "Diapositiva")}</button>`).join("");

    let porScroll = false;
    function ir(n) {
      n = Math.max(0, Math.min(D.length - 1, n));
      if (forma === "historia" && !porScroll) { const el = diapo(n); if (el) escenario.scrollTo({ top: el.offsetTop - 10, behavior: "smooth" }); }
      if (n !== estado.actual) { const antes = diapo(estado.actual); if (antes && antes.cerrarZona) antes.cerrarZona(); }
      estado.actual = n; estado.vistas.add(n);
      raiz.classList.toggle("en-original", D[n]?.tipo === "original");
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
      if (rol === "alumno" && b.dataset.accion !== "pantalla") return;   // en vivo manda el docente
      if (b.dataset.ir !== undefined) ir(+b.dataset.ir);
      else if (b.dataset.p !== undefined) { ir(+b.dataset.p); indice.classList.remove("abierto"); }
      else if (b.dataset.accion === "ant") ir(estado.actual - 1);
      else if (b.dataset.accion === "sig") ir(estado.actual + 1);
      else if (b.dataset.accion === "indice") indice.classList.toggle("abierto");
      else if (b.dataset.accion === "pantalla") (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
    });
    document.addEventListener("keydown", (e) => {
      if (velo.classList.contains("abierta")) { if (e.key === "Escape") cerrarVentana(); return; }
      if (rol === "alumno" || !raiz.isConnected) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      const abierta = diapo(estado.actual);
      if (e.key === "Escape" && abierta && abierta.cerrarZona) { abierta.cerrarZona(); return; }
      if (e.key === " " && e.target.closest && e.target.closest(".pi-zona")) return;   // con el teclado, la barra abre la zona elegida
      if (forma === "historia" && ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " "].includes(e.key)) return;   // se baja como una página
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); ir(estado.actual + 1); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); ir(estado.actual - 1); }
      if (e.key === "f" || e.key === "F") $('[data-accion="pantalla"]', raiz).click();
    });
    let x0 = null;
    escenario.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    escenario.addEventListener("touchend", (e) => {
      if (x0 === null || rol === "alumno" || forma === "historia" || e.target.closest("input, canvas, textarea")) { x0 = null; return; }
      const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 60) ir(estado.actual + (dx < 0 ? 1 : -1)); x0 = null;
    });
    if (forma === "historia") {
      // cada sección aparece al llegar a ella; la que más se ve es la «actual» (para el índice y para Moodle)
      const vis = new Map();
      const obs = new IntersectionObserver((ents) => {
        ents.forEach((e) => { vis.set(+e.target.dataset.i, e.intersectionRatio); if (e.isIntersecting) e.target.classList.add("visible"); });
        let mejor = estado.actual, max = -1;
        vis.forEach((r, i) => { if (r > max) { max = r; mejor = i; } });
        if (mejor !== estado.actual && max > 0) { porScroll = true; ir(mejor); porScroll = false; }
      }, { root: escenario, threshold: [0, 0.25, 0.5, 0.75, 1] });
      escenario.querySelectorAll(".pi-diapo").forEach((el) => obs.observe(el));
      const barra = document.createElement("div");
      barra.className = "pi-avance";
      raiz.appendChild(barra);
      escenario.addEventListener("scroll", () => {
        const m = escenario.scrollHeight - escenario.clientHeight;
        barra.style.width = `${m > 0 ? Math.round(100 * escenario.scrollTop / m) : 100}%`;
        if (m > 0 && escenario.scrollTop >= m - 4 && estado.actual !== D.length - 1) { porScroll = true; ir(D.length - 1); porScroll = false; }
      }, { passive: true });
    }
    ir(Math.min(D.length - 1, Math.max(0, opciones.inicio || 0)));
    /* en vivo, las diapositivas del PowerPoint llegan al celular de una en una (para no gastar datos) */
    function ponerImagen(i, src) {
      const el = diapo(i), caja = el && el.querySelector(".pi-hoja-espera");
      if (!caja || !/^data:image\/(jpeg|png|webp);base64,/.test(src || "")) return;
      const im = document.createElement("img"); im.alt = D[i].titulo || "Diapositiva"; im.src = src;
      caja.replaceWith(im);
    }
    const faltaImagen = () => { const el = diapo(estado.actual); return !!(el && el.querySelector(".pi-hoja-espera")); };
    return { ir, estado, resultados, marcar, marcarEnviado, ponerImagen, faltaImagen, actual: () => estado.actual };
  }

  const PARTICIPAR = ["votacion", "nube", "escala", "abierta", "dibujo"];
  window.Presentacion = { crear, TEMAS, PARTICIPAR, FORMATOS };
})();
