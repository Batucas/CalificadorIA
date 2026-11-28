/* Escape rooms del Calificador IA: motor que dibuja la sala, los candados y la puerta a partir de sus datos.
   Lo usan la vista previa de la app, el archivo descargado, el paquete SCORM y la página de los equipos en vivo.
   Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
(function () {
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const rico = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/&lt;b&gt;(.*?)&lt;\/b&gt;/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const sinTildes = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9Ñ]/g, "");
  const TIPO_TXT = { numero: "Candado de números", opcion: "Candado de símbolos", ordenar: "Candado de orden", palabra: "Candado de letras", interruptores: "Panel de verdadero o falso" };

  /* ---------------------------------------------------------------- escenarios: sala, puerta y 5 lugares para candados */
  const LUGARES = [[80, 330, 75], [280, 170, 95], [715, 60, 70], [880, 300, 105], [1050, 110, 60]];   // x, y, centro de la etiqueta
  const caja = (c1, c2, perilla) => `<rect x="0" y="0" width="150" height="150" rx="10" fill="${c1}" stroke="#111" stroke-width="5"/>
    <rect x="14" y="14" width="122" height="122" rx="6" fill="${c2}" stroke="#222" stroke-width="3"/>
    <circle cx="75" cy="75" r="30" fill="#222" stroke="${perilla}" stroke-width="5"/><circle cx="75" cy="75" r="8" fill="${perilla}"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="75" y1="49" x2="75" y2="43" stroke="${perilla}" stroke-width="2" transform="rotate(${i * 30} 75 75)"/>`).join("")}
    <rect x="120" y="58" width="10" height="34" rx="3" fill="${perilla}"/>`;
  const panel = (c1, a, b) => `<rect x="0" y="0" width="120" height="170" rx="8" fill="${c1}" stroke="#111" stroke-width="5"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="20" y="${18 + i * 36}" width="80" height="24" rx="12" fill="#15171a"/><circle cx="${i % 2 ? 86 : 34}" cy="${30 + i * 36}" r="10" fill="${i % 2 ? b : a}"/>`).join("")}`;
  const pantalla = (marco, fondo, texto, color) => `<rect x="-20" y="150" width="240" height="18" fill="${marco}" stroke="#111" stroke-width="4"/>
    <rect x="30" y="20" width="150" height="104" rx="8" fill="#cfc6b2" stroke="#333" stroke-width="4"/><rect x="44" y="32" width="122" height="78" fill="${fondo}"/>
    <text x="105" y="66" text-anchor="middle" font-size="14" fill="${color}" font-family="Consolas">${texto}</text><text x="105" y="88" text-anchor="middle" font-size="16" fill="${color}" font-family="Consolas">_ _ _ _ _</text>
    <rect x="90" y="124" width="30" height="16" fill="#aaa18c"/><rect x="40" y="138" width="130" height="14" rx="3" fill="#bdb49c" stroke="#333" stroke-width="2"/>`;
  const ESCENARIOS = {
    epoca: {
      nombre: "Oficina de época", sala: "La oficina", objetos: ["Caja fuerte", "Libro mayor", "Reloj", "Computadora", "Panel"],
      fondo: `<defs><linearGradient id="erPared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4d30"/><stop offset="1" stop-color="#4a321e"/></linearGradient>
        <pattern id="erPiso" width="80" height="22" patternUnits="userSpaceOnUse"><rect width="80" height="22" fill="#3a2716"/><rect width="80" height="2" fill="#2a1c10"/><rect x="38" y="2" width="2" height="20" fill="#2a1c10"/></pattern>
        <radialGradient id="erLuz" cx=".5" cy=".2" r=".7"><stop offset="0" stop-color="#ffd68c" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
        <rect width="1200" height="480" fill="url(#erPared)"/><rect y="480" width="1200" height="140" fill="url(#erPiso)"/>
        ${Array.from({ length: 14 }, (_, i) => `<rect x="${i * 90}" y="0" width="2" height="480" fill="#000" opacity=".08"/>`).join("")}<rect y="470" width="1200" height="12" fill="#2a1c10"/>`,
      luz: `<rect width="1200" height="620" fill="url(#erLuz)" pointer-events="none"/>`,
      puerta: `<rect x="520" y="200" width="160" height="282" fill="#4a2e18" stroke="#24160b" stroke-width="6"/><rect x="540" y="222" width="120" height="110" fill="none" stroke="#2e1d10" stroke-width="4"/>
        <rect x="540" y="350" width="120" height="110" fill="none" stroke="#2e1d10" stroke-width="4"/><rect x="640" y="330" width="26" height="40" rx="4" fill="#c9b27a"/><circle cx="653" cy="360" r="4" fill="#2b1d10"/>`,
      dibujos: [caja("#4a4f57", "#5c626b", "#c9b27a"),
        `<rect x="0" y="0" width="190" height="190" fill="#5a3a22" stroke="#2e1d10" stroke-width="5"/><rect x="0" y="62" width="190" height="8" fill="#2e1d10"/><rect x="0" y="128" width="190" height="8" fill="#2e1d10"/>
         ${[[10, 8, "#7a2e1d"], [30, 8, "#2d4d6b"], [48, 8, "#5d7a3a"], [66, 8, "#8a5424"], [86, 8, "#7a2e1d"], [104, 8, "#3b3b5e"], [14, 74, "#2d4d6b"], [34, 74, "#8a5424"], [56, 74, "#5d7a3a"], [130, 74, "#7a2e1d"], [150, 74, "#2d4d6b"]]
           .map(([x, y, c]) => `<rect x="${x}" y="${y}" width="16" height="52" fill="${c}" stroke="#1d130a" stroke-width="2"/>`).join("")}
         <g transform="translate(70 138) rotate(-8)"><rect width="86" height="46" rx="3" fill="#8a1f1f" stroke="#3e0d0d" stroke-width="3"/><rect x="6" y="4" width="74" height="38" fill="none" stroke="#e2b35c" stroke-width="2"/></g>`,
        `<rect x="20" y="0" width="100" height="250" rx="10" fill="#6b4226" stroke="#2e1d10" stroke-width="5"/><circle cx="70" cy="70" r="48" fill="#f3e3c3" stroke="#c98a45" stroke-width="7"/>
         ${["XII", "III", "VI", "IX"].map((t, i) => `<text x="${70 + [0, 34, 0, -34][i]}" y="${70 + [-26, 5, 36, 5][i]}" text-anchor="middle" font-size="13" fill="#2b1d10" font-family="Georgia">${t}</text>`).join("")}
         <line x1="70" y1="70" x2="70" y2="38" stroke="#2b1d10" stroke-width="4" stroke-linecap="round"/><line x1="70" y1="70" x2="92" y2="80" stroke="#2b1d10" stroke-width="3" stroke-linecap="round"/>
         <rect x="45" y="140" width="50" height="90" rx="6" fill="#3b2414"/><line x1="70" y1="140" x2="70" y2="200" stroke="#c98a45" stroke-width="3"/><circle cx="70" cy="205" r="14" fill="#e2b35c"/>`,
        pantalla("#5a3a22", "#163326", "CONTRASEÑA:", "#6dff9c"), panel("#3b3f45", "#a1361b", "#5d7a3a")],
    },
    laboratorio: {
      nombre: "Laboratorio secreto (pixel)", sala: "El laboratorio", objetos: ["Gabinete", "Estante de tubos", "Microscopio", "Terminal", "Tablero eléctrico"],
      fondo: `<rect width="1200" height="480" fill="#141a3d"/>${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 40}" y="0" width="2" height="480" fill="#1e2757"/>`).join("")}
        ${Array.from({ length: 12 }, (_, i) => `<rect x="0" y="${i * 40}" width="1200" height="2" fill="#1e2757"/>`).join("")}
        <rect y="480" width="1200" height="140" fill="#0b0f26"/>${Array.from({ length: 15 }, (_, i) => `<rect x="${i * 80}" y="480" width="78" height="38" fill="${i % 2 ? "#121838" : "#0e1330"}"/>`).join("")}
        <rect y="470" width="1200" height="10" fill="#5ef2d6" opacity=".6"/>
        ${[[60, 40], [180, 90], [990, 50], [1120, 120], [460, 60]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="6" fill="#ff4f9a"/>`).join("")}`,
      luz: `<rect width="1200" height="620" fill="#5ef2d6" opacity=".03" pointer-events="none"/>`,
      puerta: `<rect x="520" y="200" width="160" height="282" fill="#232c66" stroke="#5ef2d6" stroke-width="5"/><line x1="600" y1="200" x2="600" y2="482" stroke="#5ef2d6" stroke-width="3"/>
        <rect x="560" y="300" width="80" height="30" fill="#0b0f26" stroke="#ff4f9a" stroke-width="3"/><text x="600" y="321" text-anchor="middle" font-size="14" fill="#ff4f9a" font-family="Consolas">LOCKED</text>`,
      dibujos: [caja("#2b3678", "#36439a", "#5ef2d6"),
        `<rect x="0" y="0" width="190" height="190" fill="#1d2557" stroke="#5ef2d6" stroke-width="4"/><rect x="0" y="92" width="190" height="8" fill="#5ef2d6"/>
         ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${14 + i * 28}" y="20" width="16" height="66" rx="8" fill="#e6f4ff" opacity=".85"/><rect x="${14 + i * 28}" y="${50 - (i % 3) * 10}" width="16" height="${36 + (i % 3) * 10}" rx="8" fill="${["#ff4f9a", "#5ef2d6", "#ffd23f"][i % 3]}"/>`).join("")}
         ${[0, 1, 2, 3].map((i) => `<rect x="${20 + i * 42}" y="116" width="30" height="60" fill="${["#ffd23f", "#8b7bff", "#5ef2d6", "#ff4f9a"][i]}" opacity=".8"/>`).join("")}`,
        `<rect x="30" y="210" width="90" height="30" fill="#2b3678" stroke="#5ef2d6" stroke-width="3"/><rect x="60" y="80" width="26" height="130" fill="#36439a" stroke="#5ef2d6" stroke-width="3"/>
         <rect x="50" y="20" width="46" height="70" fill="#2b3678" stroke="#5ef2d6" stroke-width="3" transform="rotate(-18 73 55)"/><rect x="40" y="150" width="70" height="12" fill="#ff4f9a"/>`,
        pantalla("#1d2557", "#05060f", "ACCESO:", "#5ef2d6"), panel("#2b3678", "#ff4f9a", "#5ef2d6")],
    },
    detectives: {
      nombre: "Oficina de detectives", sala: "La oficina del caso", objetos: ["Archivador", "Pizarra del caso", "Teléfono", "Máquina de escribir", "Caja de evidencias"],
      fondo: `<rect width="1200" height="480" fill="#2b2f36"/><rect x="760" y="40" width="240" height="160" fill="#0f1a2b" stroke="#111" stroke-width="8"/>
        ${Array.from({ length: 22 }, (_, i) => `<line x1="${770 + (i * 37) % 220}" y1="${50 + (i * 29) % 130}" x2="${764 + (i * 37) % 220}" y2="${66 + (i * 29) % 130}" stroke="#7f9bbf" stroke-width="2" opacity=".6"/>`).join("")}
        <line x1="880" y1="40" x2="880" y2="200" stroke="#111" stroke-width="6"/><line x1="760" y1="120" x2="1000" y2="120" stroke="#111" stroke-width="6"/>
        <rect y="480" width="1200" height="140" fill="#1d1a17"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 120}" y="480" width="2" height="140" fill="#0f0e0c"/>`).join("")}<rect y="470" width="1200" height="12" fill="#111"/>`,
      luz: `<defs><radialGradient id="erLampara" cx=".25" cy=".1" r=".6"><stop offset="0" stop-color="#fff1c4" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
        <rect width="1200" height="620" fill="url(#erLampara)" pointer-events="none"/>`,
      puerta: `<rect x="520" y="200" width="160" height="282" fill="#3a2d22" stroke="#15100b" stroke-width="6"/><rect x="545" y="225" width="110" height="80" fill="#c9c2a7" opacity=".8"/>
        <text x="600" y="272" text-anchor="middle" font-size="16" fill="#1c1c1c" font-family="Georgia">PRIVADO</text><circle cx="655" cy="360" r="9" fill="#c9b27a"/>`,
      dibujos: [`<rect x="0" y="0" width="150" height="150" fill="#59606b" stroke="#111" stroke-width="5"/>${[0, 1, 2].map((i) => `<rect x="12" y="${12 + i * 46}" width="126" height="38" fill="#6d7581" stroke="#2a2d33" stroke-width="3"/><rect x="60" y="${26 + i * 46}" width="30" height="8" rx="3" fill="#c9b27a"/>`).join("")}`,
        `<rect x="0" y="0" width="190" height="150" fill="#b98a55" stroke="#4a331b" stroke-width="8"/>${[[20, 20, "#f1ead8"], [110, 30, "#ffe58a"], [40, 90, "#f1ead8"], [120, 92, "#f8c8c8"]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="56" height="42" fill="${c}" transform="rotate(${(x % 7) - 3} ${x} ${y})"/><circle cx="${x + 28}" cy="${y + 4}" r="4" fill="#b3261e"/>`).join("")}
         <polyline points="48,24 138,34 68,94 148,96" fill="none" stroke="#b3261e" stroke-width="2"/>`,
        `<rect x="10" y="150" width="120" height="70" rx="10" fill="#1c1c1c" stroke="#000" stroke-width="4"/><circle cx="70" cy="185" r="24" fill="#2b2b2b" stroke="#c9b27a" stroke-width="3"/>
         <path d="M20 150 Q70 100 120 150" fill="none" stroke="#1c1c1c" stroke-width="18" stroke-linecap="round"/>`,
        `<rect x="-20" y="150" width="240" height="18" fill="#3a2d22" stroke="#111" stroke-width="4"/><rect x="30" y="70" width="150" height="80" rx="10" fill="#2b2b2b" stroke="#000" stroke-width="4"/>
         <rect x="50" y="30" width="110" height="50" fill="#f1ead8" stroke="#999" stroke-width="2"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${52 + (i % 6) * 21}" cy="${100 + Math.floor(i / 6) * 22}" r="7" fill="#e6e0cf"/>`).join("")}`,
        caja("#6b5a3e", "#7d6a4b", "#d9c79a")],
    },
    control: {
      nombre: "Centro de control (terminal)", sala: "El centro de control", objetos: ["Rack de servidores", "Radar", "Consola", "Caja negra", "Panel de energía"],
      fondo: `<rect width="1200" height="480" fill="#0d1626"/>${Array.from({ length: 25 }, (_, i) => `<rect x="${i * 48}" y="0" width="1" height="480" fill="#22324f"/>`).join("")}
        ${Array.from({ length: 10 }, (_, i) => `<rect x="0" y="${i * 48}" width="1200" height="1" fill="#22324f"/>`).join("")}<rect y="480" width="1200" height="140" fill="#070c16"/><rect y="470" width="1200" height="10" fill="#39d98a" opacity=".5"/>`,
      luz: ``,
      puerta: `<rect x="520" y="200" width="160" height="282" fill="#16233a" stroke="#39d98a" stroke-width="4"/><rect x="540" y="230" width="120" height="50" fill="#070c16" stroke="#22324f"/>
        <text x="600" y="262" text-anchor="middle" font-size="16" fill="#ffb547" font-family="Consolas">SALIDA</text><rect x="585" y="330" width="30" height="40" fill="#22324f" stroke="#39d98a" stroke-width="2"/>`,
      dibujos: [`<rect x="0" y="0" width="150" height="150" fill="#111b2e" stroke="#22324f" stroke-width="4"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="10" y="${10 + i * 27}" width="130" height="20" fill="#16233a" stroke="#22324f"/><circle cx="125" cy="${20 + i * 27}" r="4" fill="${i % 2 ? "#39d98a" : "#ffb547"}"/>`).join("")}`,
        `<circle cx="95" cy="95" r="88" fill="#071a12" stroke="#39d98a" stroke-width="4"/><circle cx="95" cy="95" r="58" fill="none" stroke="#39d98a" stroke-width="1.5" opacity=".6"/><circle cx="95" cy="95" r="28" fill="none" stroke="#39d98a" stroke-width="1.5" opacity=".6"/>
         <line x1="95" y1="95" x2="160" y2="50" stroke="#39d98a" stroke-width="4"/><circle cx="130" cy="120" r="6" fill="#ffb547"/>`,
        `<rect x="10" y="40" width="120" height="200" rx="8" fill="#111b2e" stroke="#22324f" stroke-width="4"/>${[0, 1, 2].map((i) => `<rect x="25" y="${60 + i * 56}" width="90" height="40" fill="#070c16" stroke="#39d98a"/><polyline points="${30},${90 + i * 56} ${55},${70 + i * 56} ${80},${85 + i * 56} ${108},${66 + i * 56}" fill="none" stroke="#39d98a" stroke-width="2"/>`).join("")}`,
        `<rect x="-20" y="150" width="240" height="18" fill="#16233a" stroke="#22324f" stroke-width="4"/><rect x="50" y="60" width="110" height="90" rx="6" fill="#ff8a00" stroke="#7a3d00" stroke-width="4"/>
         <text x="105" y="112" text-anchor="middle" font-size="15" fill="#1a0d00" font-family="Consolas" font-weight="700">REGISTRO</text>`,
        panel("#16233a", "#ff5c5c", "#39d98a")],
    },
  };

  /* ---------------------------------------------------------------- motor */
  function crear(raiz, E, op = {}) {
    const esc_ = ESCENARIOS[E.escenario] || ESCENARIOS.epoca;
    const C = (E.candados || []).slice(0, 5);
    const n = C.length, penal = Number(E.penal_pista ?? 5), minutos = Number(E.minutos || 25);
    C.forEach((c, i) => { c.pieza = /^\d$/.test(String(c.pieza ?? "")) ? String(c.pieza) : String((i * 3 + 7) % 10); });
    const est = { abiertos: new Set(), pistasVistas: new Set(), pistas: 0, inicio: 0, fin: 0, salio: false, timer: null, terminado: false };
    const nombreObj = (i) => C[i].objeto || esc_.objetos[i];
    raiz.className = `er esc-${E.escenario in ESCENARIOS ? E.escenario : "epoca"}`;
    raiz.innerHTML = `
      <section class="er-pantalla er-centro activa" data-p="inicio"><div class="sobre">${esc(E.materia || "")}${E.materia ? " · " : ""}Escape room</div><h1>${esc(E.titulo || "Escape room")}</h1>
        <div class="er-carta">${rico(E.historia || "")}</div>
        ${op.modo === "equipo" ? `<div class="er-espera" data-espera>⏳ Esperando que el docente dé la largada…</div>` : `<button class="er-placa" data-empezar>Entrar ›</button>`}
        <div class="er-reglas">Tienen <b>${minutos} minutos</b>. Toquen los objetos de ${esc(esc_.sala.toLowerCase())} para abrir sus candados: cada uno entrega una cifra.
          Con todas las cifras se abre la <b>puerta</b>. Cada pista resta ${penal} puntos. Gana quien abre más candados; si empatan, quien terminó antes.</div></section>
      <section class="er-pantalla er-sala" data-p="sala"><div class="er-barra"><span class="titulo">🗝️ ${esc(esc_.sala)}${op.equipo ? ` · ${esc(op.equipo)}` : ""}</span>
          <span class="er-cuenta" data-cuenta></span><span class="er-reloj" data-reloj>${minutos}:00</span></div>
        <div class="er-escena" data-escena></div><div class="er-lista" data-lista></div><div class="er-inventario" data-inv></div></section>
      <section class="er-pantalla er-centro" data-p="final"></section>
      <div class="er-velo" data-velo><div class="er-candado" data-cand></div></div>`;
    const q = (s) => raiz.querySelector(s);
    const mostrar = (p) => raiz.querySelectorAll(".er-pantalla").forEach((x) => x.classList.toggle("activa", x.dataset.p === p));
    const velo = q("[data-velo]"), cand = q("[data-cand]");
    const cerrar = () => velo.classList.remove("abierto");
    let actual = null, ec = {};

    function sala() {
      const abiertos = est.abiertos;
      q("[data-escena]").innerHTML = `<svg viewBox="0 0 1200 620" preserveAspectRatio="xMidYMid meet">${esc_.fondo}
        <g class="er-obj" data-puerta>${esc_.puerta}<text x="600" y="190" class="er-etq" style="font-size:18px">${abiertos.size === n ? "🔓" : "🔒"} Puerta</text></g>
        ${esc_.luz}
        ${C.map((c, i) => { const [x, y, cx] = LUGARES[i]; return `<g class="er-obj ${abiertos.has(i) ? "abierto" : ""}" data-c="${i}" transform="translate(${x} ${y})">${esc_.dibujos[i]}
          <text x="${cx}" y="-12" class="er-etq">${abiertos.has(i) ? "✔ " : ""}${esc(nombreObj(i))}</text></g>`; }).join("")}</svg>`;
      q("[data-lista]").innerHTML = C.map((c, i) => `<button data-c="${i}" class="${abiertos.has(i) ? "hecho" : ""}">${abiertos.has(i) ? "✔" : "🔒"} ${esc(nombreObj(i))}</button>`).join("") + `<button data-puerta>🚪 Puerta</button>`;
      raiz.querySelectorAll("[data-c]").forEach((g) => g.onclick = () => { if (!est.abiertos.has(+g.dataset.c) && !est.terminado) abrirCandado(+g.dataset.c); });
      raiz.querySelectorAll("[data-puerta]").forEach((g) => g.onclick = () => { if (!est.terminado) puerta(); });
      q("[data-cuenta]").textContent = `Candados: ${abiertos.size} / ${n}`;
      q("[data-inv]").innerHTML = `<span class="lbl">Inventario:</span>` + C.map((c, i) => `<div class="er-pieza ${abiertos.has(i) ? "tiene" : ""}">${abiertos.has(i) ? `<b>${c.pieza}</b>` : "?"}<span>${esc(nombreObj(i))}</span></div>`).join("");
    }
    const ruedas = (k) => `<div class="er-ruedas">${Array.from({ length: k }, (_, j) => `<div class="er-rueda"><button data-sube="${j}">▲</button><div class="d" data-d="${j}">0</div><button data-baja="${j}">▼</button></div>`).join("")}</div>`;
    const enlazarRuedas = () => cand.querySelectorAll("[data-sube],[data-baja]").forEach((b) => b.onclick = () => {
      const j = +(b.dataset.sube ?? b.dataset.baja), d = ec.digitos;
      d[j] = (d[j] + (b.dataset.sube !== undefined ? 1 : 9)) % 10; cand.querySelector(`[data-d="${j}"]`).textContent = d[j];
    });
    function abrirCandado(i) {
      actual = i; ec = { orden: [], v: {} };
      const c = C[i];
      let cuerpo = "";
      if (c.tipo === "numero") { const r = String(c.respuesta ?? "").replace(/\D/g, "") || "0"; ec.digitos = Array(Math.min(8, r.length)).fill(0); cuerpo = ruedas(ec.digitos.length); }
      else if (c.tipo === "opcion") cuerpo = `<div class="er-opciones">${(c.opciones || []).map((o, k) => { const [s, t] = Array.isArray(o) ? o : [o.simbolo, o.texto];
        return `<button class="er-op" data-op="${k}"><span class="sim">${esc(s || "◆")}</span>${rico(t)}</button>`; }).join("")}</div>`;
      else if (c.tipo === "ordenar") {
        const k = (c.elementos || []).length;
        ec.mezcla = Array.from({ length: k }, (_, j) => j).sort((a, b) => ((a * 7 + 3) % (k + 1)) - ((b * 7 + 3) % (k + 1)));   // mezcla fija, no al azar
        if (ec.mezcla.every((x, j) => x === j)) ec.mezcla.reverse();
        cuerpo = `<div class="er-fichas">${ec.mezcla.map((j) => `<button class="er-ficha" data-f="${j}"><span class="num"></span>${rico(c.elementos[j])}</button>`).join("")}</div>`;
      } else if (c.tipo === "palabra") cuerpo = `<div class="er-casillas">${[...sinTildes(c.respuesta)].map((_, k) => `<input maxlength="1" data-l="${k}" autocomplete="off" autocapitalize="characters">`).join("")}</div>`;
      else if (c.tipo === "interruptores") cuerpo = `<div class="er-inters">${(c.afirmaciones || []).map((a, k) => `<button class="er-inter" data-s="${k}"><span class="er-palanca"></span><span>${rico(Array.isArray(a) ? a[0] : a.texto)}</span></button>`).join("")}</div>`;
      cand.className = "er-candado";
      cand.innerHTML = `<button class="cerrar" title="Volver">×</button><div class="tipo">${TIPO_TXT[c.tipo] || "Candado"}</div><h2>${esc(nombreObj(i))}</h2>
        <div class="enunciado">${rico(c.enunciado)}</div>${cuerpo}<div class="er-aviso" data-aviso></div>
        ${c.pista ? `<div class="er-pista ${est.pistasVistas.has(i) ? "ver" : ""}" data-pista>💡 ${rico(c.pista)}</div>` : ""}
        <div class="er-acciones">${c.pista ? `<button class="er-btn-pista" data-pedir ${est.pistasVistas.has(i) ? "disabled" : ""}>💡 Pedir pista (−${penal} puntos)</button>` : "<span></span>"}
          <button class="er-placa" data-probar>Abrir candado</button></div>`;
      velo.classList.add("abierto");
      cand.querySelector(".cerrar").onclick = cerrar;
      const pedir = cand.querySelector("[data-pedir]");
      if (pedir) pedir.onclick = () => { est.pistasVistas.add(i); est.pistas++; cand.querySelector("[data-pista]").classList.add("ver"); pedir.disabled = true; op.alPista && op.alPista(i, resumen()); };
      enlazarRuedas();
      cand.querySelectorAll("[data-op]").forEach((b) => b.onclick = () => { cand.querySelectorAll(".er-op").forEach((x) => x.classList.toggle("elegida", x === b)); ec.op = +b.dataset.op; });
      cand.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => {
        const j = +b.dataset.f, o = ec.orden; if (o.includes(j)) o.splice(o.indexOf(j)); else o.push(j);
        cand.querySelectorAll("[data-f]").forEach((x) => { const p = o.indexOf(+x.dataset.f); x.classList.toggle("puesta", p >= 0); x.querySelector(".num").textContent = p >= 0 ? p + 1 : ""; });
      });
      const cas = [...cand.querySelectorAll("[data-l]")];
      cas.forEach((inp, k) => {
        inp.oninput = () => { inp.value = sinTildes(inp.value).slice(-1); if (inp.value && cas[k + 1]) cas[k + 1].focus(); };
        inp.onkeydown = (e) => { if (e.key === "Backspace" && !inp.value && cas[k - 1]) cas[k - 1].focus(); if (e.key === "Enter") probar(); };
      });
      if (cas[0]) setTimeout(() => cas[0].focus(), 60);
      cand.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => { const k = +b.dataset.s; ec.v[k] = !ec.v[k]; b.classList.toggle("v", !!ec.v[k]); });
      cand.querySelector("[data-probar]").onclick = probar;
    }
    function bien(c) {
      if (c.tipo === "numero") return ec.digitos.join("") === (String(c.respuesta ?? "").replace(/\D/g, "") || "0").padStart(ec.digitos.length, "0");
      if (c.tipo === "opcion") return ec.op === +c.correcta;
      if (c.tipo === "ordenar") return ec.orden.length === (c.elementos || []).length && ec.orden.every((j, p) => j === p);
      if (c.tipo === "palabra") return [...cand.querySelectorAll("[data-l]")].map((x) => x.value).join("") === sinTildes(c.respuesta);
      if (c.tipo === "interruptores") return (c.afirmaciones || []).every((a, k) => !!ec.v[k] === !!(Array.isArray(a) ? a[1] : a.verdadera));
      return false;
    }
    function sacudir(txt) {
      cand.classList.remove("sacude"); void cand.offsetWidth; cand.classList.add("sacude");
      const a = cand.querySelector("[data-aviso]"); a.className = "er-aviso mal"; a.textContent = txt;
    }
    function probar() {
      const i = actual, c = C[i];
      if (!bien(c)) return sacudir("🔒 El candado no cede. Revisa e inténtalo otra vez.");
      est.abiertos.add(i);
      op.alAbrir && op.alAbrir(i, resumen());
      cand.innerHTML = `<div class="er-ok"><div class="tipo">¡Candado abierto!</div><h2>${esc(nombreObj(i))}</h2><p>Adentro encuentras una cifra para la puerta:</p>
        <div class="grande">${c.pieza}</div><button class="er-placa" data-seguir>Guardar en el inventario ›</button></div>`;
      cand.querySelector("[data-seguir]").onclick = () => { cerrar(); sala(); };
    }
    function puerta() {
      cand.className = "er-candado";
      if (est.abiertos.size < n) {
        cand.innerHTML = `<button class="cerrar">×</button><div class="tipo">Puerta</div><h2>Todavía no</h2>
          <div class="enunciado">${rico(E.puerta || "La puerta tiene un candado con una cifra por cada candado de la sala, en el orden de tu inventario.")}<br><br>Te faltan <b>${n - est.abiertos.size}</b> cifras.</div>`;
        velo.classList.add("abierto"); cand.querySelector(".cerrar").onclick = cerrar; return;
      }
      ec = { digitos: Array(n).fill(0) };
      cand.innerHTML = `<button class="cerrar">×</button><div class="tipo">Candado final</div><h2>La puerta</h2>
        <div class="enunciado">${rico(E.puerta || "Usa las cifras de tu inventario, en orden.")}</div>${ruedas(n)}<div class="er-aviso" data-aviso></div>
        <div class="er-acciones"><span></span><button class="er-placa" data-abrir>Abrir la puerta</button></div>`;
      velo.classList.add("abierto"); cand.querySelector(".cerrar").onclick = cerrar; enlazarRuedas();
      cand.querySelector("[data-abrir]").onclick = () => {
        if (ec.digitos.join("") === C.map((c) => c.pieza).join("")) { est.salio = true; terminar(); }
        else sacudir("🔒 La combinación no es esa. Mira tu inventario.");
      };
    }
    function resumen() {
      const seg = Math.round(((est.fin || Date.now()) - est.inicio) / 1000);
      return { abiertos: est.abiertos.size, total: n, pistas: est.pistas, segundos: Math.max(0, seg), salio: est.salio,
               nota: Math.max(0, Math.round(100 * est.abiertos.size / Math.max(1, n) - penal * est.pistas)) };
    }
    function tic() {
      const queda = Math.max(0, minutos * 60 - Math.floor((Date.now() - est.inicio) / 1000));
      const r = q("[data-reloj]");
      r.textContent = `${String(Math.floor(queda / 60)).padStart(2, "0")}:${String(queda % 60).padStart(2, "0")}`;
      r.classList.toggle("urgente", queda <= 60);
      if (queda === 0) terminar();
    }
    function terminar() {
      if (est.terminado) return;
      est.terminado = true; clearInterval(est.timer); est.fin = Date.now(); cerrar();
      const r = resumen();
      q('[data-p="final"]').innerHTML = `<div class="sobre">${r.salio ? "¡Escaparon!" : "Se acabó el tiempo"}</div><h1>${r.salio ? "¡Lo lograron!" : "La puerta sigue cerrada"}</h1>
        <div class="er-resultado"><div><b>${r.abiertos}/${r.total}</b><span>candados</span></div><div><b>${Math.floor(r.segundos / 60)}:${String(r.segundos % 60).padStart(2, "0")}</b><span>tiempo</span></div>
          <div><b>${r.pistas}</b><span>pistas (−${penal * r.pistas})</span></div><div><b>${r.nota}</b><span>nota sobre 100</span></div></div>
        ${E.cierre ? `<div class="er-carta"><b>Para recordar:</b> ${rico(E.cierre)}</div>` : ""}
        ${op.modo === "equipo" ? `<div class="er-espera">Tu resultado ya llegó al proyector del docente.</div>` : `<button class="er-placa" data-otra>Volver a jugar</button>`}`;
      const otra = q("[data-otra]"); if (otra) otra.onclick = () => crear(raiz, E, op);
      mostrar("final");
      op.alTerminar && op.alTerminar(r);
    }
    function empezar(inicio) {
      if (est.inicio) return;
      est.inicio = inicio || Date.now();
      est.timer = setInterval(tic, 500); tic(); sala(); mostrar("sala");
    }
    const b = q("[data-empezar]"); if (b) b.onclick = () => empezar();
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
    return { empezar, terminar, resumen, est };
  }

  window.Escape = { crear, ESCENARIOS: Object.fromEntries(Object.entries(ESCENARIOS).map(([k, v]) => [k, { nombre: v.nombre, objetos: v.objetos }])) };
})();
