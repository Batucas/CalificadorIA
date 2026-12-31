/* Micrositio de la materia (portal /sitio): lo que ven los estudiantes. Lee el sitio de la nube por su código,
   registra al estudiante (nombre y carnet, sin contraseña) y envía sus notas. Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
const PARAM = new URLSearchParams(location.search);
const NUBE = (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(PARAM.get("nube") || "") ? PARAM.get("nube")
  : "https://waznmuxboomdezeqvkil.supabase.co/functions/v1/calificador-sitios");
const CODIGO = (PARAM.get("c") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rico = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
const fmt = (n) => Math.round(n).toLocaleString("es-BO").replace(/,/g, ".");
async function nube(ruta, datos) {
  const r = await fetch(NUBE + ruta, datos ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.mensaje || "No hay conexión. Intenta de nuevo."), { codigo: j.error });
  return j;
}
let SITIO = null, B = [], yo = null;
const CLAVE = "micrositio." + CODIGO;
const leerYo = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } };
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(yo)); } catch (e) {} };
const SECCIONES_TODAS = [["intro", "🎯", "Introducción"], ["libro", "📖", "Libro del bloque"], ["ejercicios", "🧮", "Ejercicios resueltos"], ["estudio", "🎓", "Para estudiar"], ["videos", "🎬", "Videos"], ["recursos", "✨", "Actividades y recursos"], ["auto", "🧠", "Autoevaluación"]];
const videosDe = (b) => (b.recursos || []).filter((r) => r.tipo === "video");
const actividadesDe = (b) => (b.recursos || []).filter((r) => r.tipo !== "video");
const deNube = (u) => /^https:\/\/[a-z0-9.-]+\.supabase\.co\//.test(String(u || "")) ? String(u) : "";
function verEstudio(caja, x, op) {   // guía de repaso, mapa mental, tarjetas y práctica sin nota
  window.Estudio.crear(caja, { ...x, podcast: deNube(x.podcast), infografia: deNube(x.infografia) }, op);
  caja.firstElementChild.style.setProperty("--est-marca", "var(--marca)");
}
const secciones = (b) => SECCIONES_TODAS.filter(([k]) => (k === "libro" ? (b.capitulos || []).length : k === "ejercicios" ? (b.ejercicios || []).length : k === "estudio" ? b.estudio && window.Estudio
  : k === "auto" ? (b.autoevaluacion || []).length : k === "videos" ? videosDe(b).length : k === "recursos" ? actividadesDe(b).length : true)
  && (SITIO.mostrar || {})[k] !== false);

/* 2.42.0: si el docente usa su lista, quien no está en ella espera su permiso (lee y practica; sus notas quedan aparte) */
const saludo = () => String(yo.saludo || yo.nombre || "").split(" ")[0];   // la lista del docente suele empezar por los apellidos
const espera = () => yo.estado === "pendiente" || yo.estado === "rechazado";
const avisoEspera = () => !espera() ? "" : `<div class="caja aviso" style="margin-bottom:14px">${yo.estado === "pendiente"
  ? "<b>⏳ Tu docente debe aceptarte</b><div>Mientras tanto puedes leer y practicar. Tus notas quedan guardadas y tu docente las verá cuando te acepte. Si ya estás en su lista, revisa que tu nombre y tu carnet estén bien escritos.</div>"
  : "<b>Tu docente no aceptó este registro</b><div>Puedes leer el contenido, pero tus notas no se guardan. Si es un error, háblale a tu docente o revisa tu nombre y tu carnet.</div>"}
  <button class="btn claro" id="corregirDatos" style="margin-top:10px">Corregir mis datos</button></div>`;
const activarCorregir = () => { const b = $("#corregirDatos"); if (b) b.onclick = () => registro(inicio); };
const ponerEstado = (r) => { const e = r.estado || "ok"; const cambio = (yo.estado || "ok") !== e; yo.estado = e; return cambio; };

function enviarNota(actividad, titulo, nota) {
  yo.notas[actividad] = Math.max(nota, yo.notas[actividad] ?? 0); guardar();
  const intentar = (n) => nube("/nota", { token: yo.token, actividad, titulo, nota }).then((r) => { if (r.estado) { yo.estado = r.estado; guardar(); } }).catch((e) => {
    if (e.codigo === "sin_registro") { yo.token = ""; guardar(); return; }
    if (n < 5) setTimeout(() => intentar(n + 1), 4000);
  });
  intentar(0);
}
function avanceBloque(i) { const v = (yo.visto || {})[i] || {}, s = secciones(B[i]); return s.length ? Math.round(100 * s.filter(([k]) => v[k]).length / s.length) : 0; }
function avanceTotal() { return B.length ? Math.round(B.reduce((s, _, i) => s + avanceBloque(i), 0) / B.length) : 0; }
function actividades() {
  const out = [];
  B.forEach((b, i) => {
    if ((b.autoevaluacion || []).length && (SITIO.mostrar || {}).auto !== false) out.push([`auto:${i}`, `${b.icono || "🧠"} Autoevaluación · Bloque ${i + 1}`]);
    videosDe(b).filter((r) => r.preguntas).forEach((r) => { if (!out.some(([k]) => k === r.preguntas.id)) out.push([r.preguntas.id, `🎬 ${r.titulo}: preguntas · Bloque ${i + 1}`]); });
    (b.recursos || []).filter((r) => r.con_nota).forEach((r) => out.push([`${r.tipo}:${r.id}`, `${{ escape: "🗝️", caso: "🧭" }[r.tipo] || "🖼️"} ${r.titulo} · Bloque ${i + 1}`]));
  });
  return out;
}

/* ---------------- registro */
function registro(despues) {
  $("#modal").innerHTML = `<h2>👋 ¡Bienvenido!</h2><p>Escribe tu nombre y tu carnet. Así tu docente ve tus resultados. No necesitas contraseña;
      si entras desde otro celular, usa el mismo carnet y recuperas tus notas.</p>
    <label>Nombre y apellidos</label><input id="rNombre" value="${esc(yo?.nombre || "")}" placeholder="Ej.: Ana María Quispe" autocomplete="name">
    <label>Carnet de identidad</label><input id="rCarnet" value="${esc(yo?.carnet || "")}" inputmode="numeric" placeholder="Ej.: 8456123">
    <div id="rMsg" style="color:var(--mal);min-height:20px;margin-top:8px"></div>
    <div style="display:flex;justify-content:flex-end"><button class="btn" id="rOk">Entrar al curso ›</button></div>`;
  $("#velo").classList.add("ver");
  $("#rOk").onclick = async () => {
    const n = $("#rNombre").value.trim(), c = $("#rCarnet").value.replace(/\D/g, "");
    if (n.length < 3 || c.length < 5) { $("#rMsg").textContent = "Escribe tu nombre completo y tu carnet (solo números)."; return; }
    $("#rOk").disabled = true;
    try {
      const r = await nube("/registro", { c: CODIGO, nombre: n, carnet: c, ci: $("#rCarnet").value.trim(), antes: yo && yo.estado === "pendiente" ? yo.token : "" });
      yo = { token: r.token, saludo: n, nombre: r.nombre, carnet: r.carnet, estado: r.estado || "ok", notas: r.notas || {}, visto: (yo && yo.carnet === r.carnet && yo.visto) || {} };
      guardar(); $("#velo").classList.remove("ver"); despues();
    } catch (e) { $("#rMsg").textContent = e.message; $("#rOk").disabled = false; }
  };
}

/* ---------------- inicio */
function inicio() {
  scrollTo(0, 0);
  const clases = window.Estudio && (SITIO.mostrar || {}).estudio !== false ? SITIO.estudio_clases || [] : [];
  const t = avanceTotal(), preguntas = B.reduce((s, b) => s + (b.autoevaluacion || []).length, 0);
  $("#app").innerHTML = `${avisoEspera()}
    <div class="portada"><div style="position:relative;z-index:1"><div class="sobre">${esc([SITIO.carrera, SITIO.semestre ? `${SITIO.semestre} semestre` : ""].filter(Boolean).join(" · "))}</div>
      <h1>${esc(SITIO.materia)}</h1><p>${rico(SITIO.bienvenida || "")}</p></div>
      <div class="progreso-total"><span>Hola, <b style="display:inline;font-size:inherit">${esc(saludo())}</b> · tu avance</span><b>${t}%</b><div class="barra-avance"><i style="width:${t}%"></i></div>
        <div style="margin-top:12px;font-size:14px;opacity:.9">${B.length} bloques${preguntas ? ` · ${preguntas} preguntas de autoevaluación` : ""}</div></div></div>
    ${(SITIO.avisos || []).length ? `<div class="titulo-seccion"><h2>📣 Avisos</h2></div>${SITIO.avisos.map((a) => `<div class="caja aviso" style="margin-bottom:10px"><h3>${esc(a.titulo)}</h3><div>${rico(a.texto)}</div><small style="color:var(--suave)">${esc(a.fecha || "")}</small></div>`).join("")}` : ""}
    <div class="titulo-seccion"><h2>📚 Bloques de la materia</h2></div>
    <div class="bloques">${B.map((b, i) => `<button class="bloque-card" data-b="${i}"><span class="ico">${b.icono || "📘"}</span><span class="n">Bloque ${i + 1}</span><h3>${esc(b.titulo)}</h3>
      <div class="barra-avance"><i style="width:${avanceBloque(i)}%"></i></div><small>${avanceBloque(i)}%${(b.capitulos || []).length ? ` · ${b.capitulos.length} temas` : ""}${videosDe(b).length ? ` · ${videosDe(b).length} videos` : ""}${actividadesDe(b).length ? ` · ${actividadesDe(b).length} recursos` : ""}${yo.notas[`auto:${i}`] != null ? ` · autoevaluación: <b>${yo.notas[`auto:${i}`]}</b>` : ""}</small></button>`).join("")}</div>
    ${clases.length ? `<div class="titulo-seccion"><h2>🎓 Para repasar cada clase</h2></div><div class="bloques">${clases.map((x, j) => `<button class="bloque-card" data-clase="${j}"><span class="n">${esc(x.sub)}</span><h3>${esc(x.titulo)}</h3>
      <small>${esc(window.Estudio.piezas(x).join(", "))}</small></button>`).join("")}</div>` : ""}
    ${SITIO.presentacion_docente || (SITIO.reglas || []).length ? `<div class="grid2" style="margin-top:22px">
      ${SITIO.presentacion_docente ? `<div class="caja"><h3>👨‍🏫 Tu docente</h3><b>${esc(SITIO.docente)}</b><p style="margin:6px 0 0;color:var(--suave)">${esc(SITIO.presentacion_docente)}</p></div>` : ""}
      ${(SITIO.reglas || []).length ? `<div class="caja"><h3>📋 Reglas de la materia</h3>${SITIO.reglas.map((r) => `<details class="regla"><summary>${esc(r.titulo)}</summary><p style="margin:8px 0 0">${esc(r.texto)}</p></details>`).join("")}</div>` : ""}</div>` : ""}
    <div class="pie">Micrositio creado con AmelIA · ${esc(SITIO.docente || "")}</div>`;
  activarCorregir();
  $("#app").querySelectorAll("[data-clase]").forEach((b) => b.onclick = () => {
    const x = clases[+b.dataset.clase];
    scrollTo(0, 0);
    $("#app").innerHTML = `<button class="btn claro" data-ir>← Volver al inicio</button><div class="cab-bloque" style="margin-top:16px"><div><div class="n">${esc(x.sub)}</div><h1>${esc(x.titulo)}</h1></div></div><div id="panel"></div>`;
    $("[data-ir]").onclick = inicio;
    verEstudio($("#panel"), x);
  });
  $("#app").querySelectorAll("[data-b]").forEach((x) => x.onclick = () => bloque(+x.dataset.b, secciones(B[+x.dataset.b])[0][0]));
}

/* ---------------- gráfico de un capítulo */
function grafico(g) {
  if (!g || !g.valores || !g.valores.length || !g.valores.some((v) => v)) return "";
  const col = ["#1d4e89", "#0f9d8a", "#f2a541", "#c0392b", "#7b5ea7", "#3a9bdc"], tot = g.valores.reduce((a, b) => a + b, 0) || 1;
  let svg;
  if (g.tipo === "pastel") {
    let a0 = -Math.PI / 2;
    const arcos = g.valores.map((v, k) => { const a1 = a0 + 2 * Math.PI * v / tot, x0 = 150 + 110 * Math.cos(a0), y0 = 130 + 110 * Math.sin(a0), x1 = 150 + 110 * Math.cos(a1), y1 = 130 + 110 * Math.sin(a1);
      const p = `<path d="M150 130 L${x0} ${y0} A110 110 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1} Z" fill="${col[k % 6]}" stroke="#fff" stroke-width="2"/>`; a0 = a1; return p; }).join("");
    svg = `<svg viewBox="0 0 560 260">${arcos}${(g.etiquetas || []).map((e, k) => `<rect x="300" y="${50 + k * 34}" width="16" height="16" rx="4" fill="${col[k % 6]}"/><text x="324" y="${63 + k * 34}" font-size="14" fill="#1b2440">${esc(e)}: ${fmt(g.valores[k] || 0)} (${Math.round(100 * (g.valores[k] || 0) / tot)}%)</text>`).join("")}</svg>`;
  } else {
    const mx = Math.max(...g.valores), w = 460 / g.valores.length;
    svg = `<svg viewBox="0 0 560 260"><line x1="60" y1="220" x2="540" y2="220" stroke="#1b2440"/>${g.valores.map((v, k) => { const h = 180 * v / (mx || 1), x = 70 + k * w;
      return `<rect x="${x}" y="${220 - h}" width="${w * .7}" height="${h}" rx="6" fill="${col[k % 6]}"/><text x="${x + w * .35}" y="${214 - h}" text-anchor="middle" font-size="13" font-weight="700">${fmt(v)}</text>
        <text x="${x + w * .35}" y="240" text-anchor="middle" font-size="12" fill="#5f6b85">${esc((g.etiquetas || [])[k] || "")}</text>`; }).join("")}</svg>`;
  }
  return `<div class="grafico"><div class="tit">${esc(g.titulo || "")}</div>${svg}</div>`;
}

/* ---------------- recursos a pantalla completa (presentación o escape room) */
function abrirCompleto(r, b) {
  const capa = $("#completo");
  capa.innerHTML = `<button class="cerrar-completo${{ presentacion: " der", caso: " abajo" }[r.tipo] || ""}" title="Volver al micrositio">✕ Volver</button><div id="dentro"></div>`;
  capa.classList.add("ver"); document.body.style.overflow = "hidden";
  capa.querySelector(".cerrar-completo").onclick = () => { capa.classList.remove("ver"); capa.innerHTML = ""; document.body.style.overflow = ""; bloque(b, "recursos"); };
  const dentro = $("#dentro");
  if (r.tipo === "presentacion") window.Presentacion.crear(r.datos, dentro, { alTerminar: (n) => enviarNota(`presentacion:${r.id}`, r.titulo, n) });
  else if (r.tipo === "caso") window.Caso.crear(dentro, r.datos, { alTerminar: (res) => enviarNota(`caso:${r.id}`, r.titulo, res.nota) });
  else window.Escape.crear(dentro, r.datos, { alTerminar: (res) => enviarNota(`escape:${r.id}`, r.titulo, res.nota) });
}

/* ---------------- un video dentro del bloque (los de YouTube avisan cuándo terminan: se registra «visto») */
let apiYouTube = null;
function cargarApiYouTube() {
  if (!apiYouTube) apiYouTube = new Promise((listo, falla) => {
    if (window.YT && window.YT.Player) return listo(window.YT);
    window.onYouTubeIframeAPIReady = () => listo(window.YT);
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { apiYouTube = null; falla(new Error("sin_api")); };
    document.head.appendChild(s);
    setTimeout(() => falla(new Error("lento")), 8000);   // si no carga, se ve igual (sin registrar «visto»)
  });
  return apiYouTube;
}
function verVideo(r, i) {
  const caja = $("#vid");
  caja.innerHTML = `<div class="caja" style="margin-bottom:16px"><h3 style="margin-top:0">🎬 ${esc(r.titulo)}</h3><div class="video"><div id="reproductor"></div></div>
    <div id="vEstado" style="color:var(--suave);font-size:14px;margin-top:8px"></div></div>`;
  caja.scrollIntoView({ behavior: "smooth" });
  if (!r.youtube) {
    $("#reproductor").outerHTML = `<iframe src="https://drive.google.com/file/d/${encodeURIComponent(r.drive)}/preview" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
    return;
  }
  const marcar = () => {
    if (!r.id || yo.notas[r.id] != null) return;
    enviarNota(r.id, `Video: ${r.titulo} · Bloque ${i + 1}`, 100);
    $("#vEstado").textContent = "✅ Video visto: tu docente ya lo sabe.";
    const tarjeta = document.querySelector(`.video-card .mini img[src*="${r.youtube}"]`);
    if (tarjeta && !tarjeta.parentNode.querySelector(".visto")) tarjeta.insertAdjacentHTML("afterend", `<span class="visto">✅ Visto</span>`);
  };
  if (r.preguntas && window.VideoPreg) {      // se detiene y pregunta: la nota va a la planilla (queda la mejor)
    const antes = yo.notas[r.preguntas.id];
    $("#vEstado").textContent = antes != null ? `⭐ Tu mejor nota: ${antes}. Puedes repetirlo.` : "El video se detiene y te pregunta. Tu nota llega a tu docente.";
    caja.querySelector(".video").outerHTML = `<div id="vPreg"></div>`;
    window.VideoPreg.crear($("#vPreg"), { ...r.preguntas, youtube: r.youtube }, { mensajeFinal: "Puedes repetirlo: queda tu mejor nota.", alTerminar: (res) => {
      marcar(); enviarNota(r.preguntas.id, `${r.titulo}: preguntas · Bloque ${i + 1}`, res.nota);
      $("#vEstado").textContent = `📤 Enviado a tu docente. Tu mejor nota: ${yo.notas[r.preguntas.id]}.`;
    } });
    return;
  }
  if (r.id && yo.notas[r.id] != null) $("#vEstado").textContent = "✅ Ya lo viste. Puedes repasarlo cuantas veces quieras.";
  cargarApiYouTube().then((YT) => new YT.Player("reproductor", {
    videoId: r.youtube, host: "https://www.youtube-nocookie.com",
    playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
    events: { onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED) marcar(); } },
  })).catch(() => {
    $("#reproductor").outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(r.youtube)}?autoplay=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
  });
}

/* ---------------- un bloque */
function bloque(i, sec) {
  scrollTo(0, 0);
  const b = B[i], S = secciones(b);
  yo.visto = yo.visto || {}; const v = yo.visto[i] = yo.visto[i] || {};
  $("#app").innerHTML = `<div class="bloque-vista"><nav class="menu"><button class="volver" data-ir>← Todos los bloques</button>
      ${S.map(([k, ic, n]) => `<button data-s="${k}" class="${k === sec ? "activo" : ""}">${ic} ${n}<span class="ok">${v[k] ? "✓" : ""}</span></button>`).join("")}</nav>
    <div><div class="cab-bloque"><div class="ico">${b.icono || "📘"}</div><div><div class="n">Bloque ${i + 1} de ${B.length}</div><h1>${esc(b.titulo)}</h1></div></div><div id="panel"></div>
      <div style="display:flex;justify-content:space-between;margin-top:22px;gap:10px">${i > 0 ? `<button class="btn claro" data-otro="${i - 1}">← Bloque ${i}</button>` : "<span></span>"}
        ${i < B.length - 1 ? `<button class="btn claro" data-otro="${i + 1}">Bloque ${i + 2} →</button>` : ""}</div></div></div>`;
  $("#app").querySelectorAll("[data-s]").forEach((x) => x.onclick = () => bloque(i, x.dataset.s));
  $("#app").querySelectorAll("[data-otro]").forEach((x) => x.onclick = () => bloque(+x.dataset.otro, secciones(B[+x.dataset.otro])[0][0]));
  $("[data-ir]").onclick = inicio;
  const P = $("#panel");
  v[sec] = true; guardar();
  if (sec === "intro") {
    P.innerHTML = `<div class="caja">${b.introduccion ? `<p style="font-size:17px;margin-top:0">${rico(b.introduccion)}</p>` : ""}
      ${(b.objetivos || []).length ? `<h3>🎯 Lo que aprenderás</h3><ul class="objetivos">${b.objetivos.map((o) => `<li>${rico(o)}</li>`).join("")}</ul>` : ""}
      ${b.pregunta_reflexion ? `<div class="reflexion"><b>💭 Para pensar antes de empezar:</b><br>${rico(b.pregunta_reflexion)}</div>` : ""}</div>`;
  } else if (sec === "libro") {
    let c = 0;
    const pintarCap = () => {
      const k = b.capitulos[c];
      P.innerHTML = `<div class="capitulos-nav">${b.capitulos.map((x, j) => `<button data-c="${j}" class="${j === c ? "activo" : ""}">${j + 1}. ${esc(x.titulo.length > 36 ? x.titulo.slice(0, 34) + "…" : x.titulo)}</button>`).join("")}</div>
        <div class="caja capitulo"><h3>${c + 1}. ${esc(k.titulo)}</h3>${(k.parrafos || []).map((p) => `<p>${rico(p)}</p>`).join("")}
          ${k.formula ? `<div class="formula"><div class="f">${esc(k.formula)}</div>${(k.variables || []).length ? `<table>${k.variables.map((x) => `<tr><td>${esc(x.simbolo)}</td><td>${esc(x.significado)}</td></tr>`).join("")}</table>` : ""}</div>` : ""}
          ${grafico(k.grafico)}
          ${k.ejemplo && k.ejemplo.enunciado ? `<div class="nota-cap ejemplo"><b>📌 Ejemplo:</b> ${rico(k.ejemplo.enunciado)}${(k.ejemplo.pasos || []).length ? `<ol style="margin:8px 0 0">${k.ejemplo.pasos.map((x) => `<li>${rico(x)}</li>`).join("")}</ol>` : ""}${k.ejemplo.respuesta ? `<div style="margin-top:6px"><b>Respuesta:</b> ${rico(k.ejemplo.respuesta)}</div>` : ""}</div>` : ""}
          ${k.recuerda ? `<div class="nota-cap recuerda"><b>💡 Recuerda:</b> ${rico(k.recuerda)}</div>` : ""}
          ${k.error_frecuente ? `<div class="nota-cap error"><b>⚠️ Error frecuente:</b> ${rico(k.error_frecuente)}</div>` : ""}</div>
        <div style="display:flex;justify-content:space-between">${c > 0 ? `<button class="btn claro" data-c="${c - 1}">← Tema anterior</button>` : "<span></span>"}${c < b.capitulos.length - 1 ? `<button class="btn" data-c="${c + 1}">Siguiente tema →</button>` : ""}</div>`;
      P.querySelectorAll("[data-c]").forEach((x) => x.onclick = () => { c = +x.dataset.c; pintarCap(); scrollTo(0, 0); });
    };
    pintarCap();
  } else if (sec === "ejercicios") {
    P.innerHTML = b.ejercicios.map((e, j) => `<div class="caja ejercicio"><h3>🧮 Ejercicio ${j + 1}</h3><div class="enun">${rico(e.enunciado)}</div>
      <ol>${(e.pasos || []).map((p) => `<li>${rico(p)}</li>`).join("")}</ol><div class="respuesta">✅ ${rico(e.respuesta || "")}</div>
      <button class="btn claro" data-e="${j}">${(e.pasos || []).length ? "Ver el primer paso" : "Ver la respuesta"}</button></div>`).join("");
    P.querySelectorAll("[data-e]").forEach((x) => x.onclick = () => {
      const caja = x.closest(".ejercicio"), ocultos = [...caja.querySelectorAll("li:not(.ver)")];
      if (ocultos.length) { ocultos[0].classList.add("ver"); x.textContent = ocultos.length > 1 ? "Siguiente paso" : "Ver la respuesta"; }
      else { caja.querySelector(".respuesta").classList.add("ver"); x.remove(); }
    });
  } else if (sec === "estudio") {
    verEstudio(P, b.estudio);
  } else if (sec === "videos") {
    const L = videosDe(b);
    const mini = (r) => r.youtube ? `https://i.ytimg.com/vi/${encodeURIComponent(r.youtube)}/hqdefault.jpg` : `https://drive.google.com/thumbnail?id=${encodeURIComponent(r.drive)}&sz=w480`;
    P.innerHTML = `<div id="vid"></div><p style="color:var(--suave);margin-top:0">Toca un video para verlo aquí mismo.${L.some((r) => r.id) ? " Los que veas completos quedan marcados ✅." : ""}</p>
      <div class="videos">${L.map((r, j) => `<button class="video-card" data-v="${j}"><div class="mini"><img src="${mini(r)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span class="play">▶</span>
        ${r.id && yo.notas[r.id] != null ? `<span class="visto">✅ Visto</span>` : ""}</div><div class="cue"><h4>${esc(r.titulo)}</h4>${r.texto ? `<p>${esc(r.texto)}</p>` : ""}</div></button>`).join("")}</div>`;
    P.querySelectorAll("[data-v]").forEach((x) => x.onclick = () => verVideo(L[+x.dataset.v], i));
  } else if (sec === "recursos") {
    const R = actividadesDe(b);
    const ESTILO = { presentacion: ["🖼️", "#e6effb", "Presentación interactiva"], escape: ["🗝️", "#3a2a1d", "Escape room"], caso: ["🧭", "#16233d", "Caso con decisiones"], video: ["🎬", "#fdecef", "Video"],
                     calculadora: ["🧮", "#eef7f5", "Calculadora"], enlace: ["🔗", "#f3f0fb", "Enlace o archivo"] };
    P.innerHTML = `<p style="color:var(--suave);margin-top:0">Lo que tu docente preparó para este bloque.</p><div class="recursos">${R.map((r, j) => { const [ic, fondo, tipo] = ESTILO[r.tipo] || ESTILO.enlace;
      const nota = yo.notas[`${r.tipo}:${r.id}`];
      return `<a class="recurso" href="${r.enlace ? esc(r.enlace) : "#"}" ${r.enlace ? 'target="_blank" rel="noopener"' : `data-r="${j}"`}>
        <div class="cab" style="background:${fondo}">${ic}</div><div class="cue"><div class="tipo">${tipo}</div><h4>${esc(r.titulo)}</h4><p>${esc(r.texto || "")}</p>
        ${r.con_nota ? `<div class="nota">⭐ ${nota != null ? `Tu mejor nota: ${nota}` : "Tu resultado llega a tu docente"}</div>` : ""}</div></a>`; }).join("")}</div><div id="vid" style="margin-top:16px"></div>`;
    P.querySelectorAll("[data-r]").forEach((a) => a.onclick = (e) => {
      e.preventDefault();
      const r = R[+a.dataset.r];
      if (r.tipo === "video") {
        const src = r.youtube ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(r.youtube)}?autoplay=1` : `https://drive.google.com/file/d/${encodeURIComponent(r.drive)}/preview`;
        $("#vid").innerHTML = `<div class="video"><iframe src="${src}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>`; $("#vid").scrollIntoView({ behavior: "smooth" });
      } else if (r.datos) abrirCompleto(r, i);
    });
  } else if (sec === "auto") {
    const Q = b.autoevaluacion; let k = 0, aciertos = 0; const res = [];
    const pintar = () => {
      if (k >= Q.length) {
        const nota = Math.round(100 * aciertos / Q.length);
        enviarNota(`auto:${i}`, `Autoevaluación · Bloque ${i + 1}`, nota);
        P.innerHTML = `<div class="caja resultado-final"><div>Tu resultado</div><b>${nota}</b><div>${aciertos} de ${Q.length} correctas</div>
          <div class="sello">${yo.estado === "rechazado" ? "Esta nota no se guardó: tu docente no aceptó tu registro." : yo.estado === "pendiente" ? "⏳ Guardado: tu docente lo verá cuando te acepte" : `📤 Enviado a tu docente como ${esc(yo.nombre)} (CI ${esc(yo.carnet)})`}</div>
          <p style="color:var(--suave);font-size:14px">Puedes intentarlo otra vez: queda tu mejor nota.</p>
          <div style="margin-top:10px;display:flex;gap:10px;justify-content:center"><button class="btn claro" id="otraVez">Intentar de nuevo</button></div></div>`;
        $("#otraVez").onclick = () => bloque(i, "auto");
        return;
      }
      const q = Q[k];
      P.innerHTML = `<div class="caja"><div class="quiz-cab"><b>Pregunta ${k + 1} de ${Q.length}</b><div class="quiz-punto">${Q.map((_, j) => `<i class="${j < k ? res[j] : j === k ? "actual" : ""}"></i>`).join("")}</div></div>
        <div class="pregunta">${rico(q.pregunta)}</div><div class="ops">${q.opciones.map((o, j) => `<button class="op" data-o="${j}"><span class="l">${"ABCDEF"[j]}</span>${rico(o)}</button>`).join("")}</div>
        <div class="retro" id="retro"></div><div style="margin-top:14px;text-align:right"><button class="btn" id="sig" style="display:none">${k < Q.length - 1 ? "Siguiente →" : "Ver mi resultado"}</button></div></div>`;
      P.querySelectorAll("[data-o]").forEach((x) => x.onclick = () => {
        const ok = +x.dataset.o === +q.correcta; if (ok) aciertos++; res[k] = ok ? "bien" : "mal";
        P.querySelectorAll(".op").forEach((y) => { y.disabled = true; if (+y.dataset.o === +q.correcta) y.classList.add("bien"); });
        if (!ok) x.classList.add("mal");
        const r = $("#retro"); r.className = "retro ver " + (ok ? "bien" : "mal"); r.innerHTML = (ok ? "✅ ¡Correcto! " : "❌ No es esa. ") + rico(q.retroalimentacion || "");
        $("#sig").style.display = "";
      });
      $("#sig").onclick = () => { k++; pintar(); };
    };
    pintar();
  }
}

/* ---------------- mis resultados */
async function resultados() {
  scrollTo(0, 0);
  try { const r = await nube(`/mis?token=${encodeURIComponent(yo.token)}`); yo.notas = { ...yo.notas, ...r.notas }; ponerEstado(r); guardar(); } catch (e) { /* sin red: lo guardado */ }
  const filas = actividades();
  $("#app").innerHTML = `${avisoEspera()}<div class="titulo-seccion"><h2>📊 Mis resultados</h2><button class="btn claro" id="cambiar">No soy ${esc(saludo())}</button></div>
    <div class="caja"><p style="margin-top:0">Estudiante: <b>${esc(yo.nombre)}</b> · CI ${esc(yo.carnet)} · Avance del curso: <b>${avanceTotal()}%</b></p>
    <table class="tabla"><tr><th>Actividad</th><th>Mejor nota</th></tr>${filas.map(([k, n]) => `<tr><td>${n}</td><td>${yo.notas[k] == null ? `<span style="color:var(--suave)">pendiente</span>` : `<b>${yo.notas[k]}</b>`}</td></tr>`).join("") || `<tr><td colspan="2" style="color:var(--suave)">Este micrositio todavía no tiene actividades con nota.</td></tr>`}</table>
    <p style="color:var(--suave);font-size:14px;margin-bottom:0">${espera() ? "Estas notas todavía no están en la planilla de tu docente." : "Tu docente ve estas notas en su planilla de AmelIA."}</p></div>`;
  activarCorregir();
  $("#cambiar").onclick = () => { yo = { token: "", nombre: "", carnet: "", notas: {}, visto: {} }; guardar(); registro(inicio); };
}

async function arrancar() {
  if (!CODIGO) { $("#app").innerHTML = `<div class="caja" style="max-width:520px;margin:60px auto;text-align:center"><h2>🔗 Falta el código</h2><p>Abre el enlace o el QR que te dio tu docente.</p></div>`; return; }
  let tutora = null;
  try { const r = await nube(`/sitio?c=${CODIGO}`); SITIO = r.datos; B = SITIO.bloques || []; tutora = r.tutora; }
  catch (e) { $("#app").innerHTML = `<div class="caja" style="max-width:520px;margin:60px auto;text-align:center"><h2>😕 No se pudo abrir</h2><p>${esc(e.message)}</p></div>`; return; }
  if (SITIO.solo_tutora) { location.replace(`../tutora/?c=${CODIGO}`); return; }   // la materia solo tiene tutora, sin micrositio
  document.title = `${SITIO.materia} · Micrositio`;
  $("#barraMateria").innerHTML = `${esc(SITIO.materia)}<small>${esc([SITIO.sigla, SITIO.docente].filter(Boolean).join(" · "))}</small>`;
  marcaInstitucion(SITIO.institucion);
  $("#btnInicio").onclick = () => inicio();
  $("#btnResultados").onclick = () => resultados();
  yo = leerYo() || { token: "", nombre: "", carnet: "", notas: {}, visto: {} };
  yo.notas = yo.notas || {};
  inicio();
  if (tutora && tutora.activa && window.TutoraAmelIA) {   // tutora de la materia: botón flotante
    TutoraAmelIA.montar({ nube: NUBE, codigo: CODIGO, materia: SITIO.materia, estado: tutora, token: () => yo.token, nombre: () => yo.saludo || yo.nombre,
      alSinRegistro: () => { yo.token = ""; guardar(); registro(inicio); } });
  }
  if (!yo.token) registro(inicio);
  else nube(`/mis?token=${encodeURIComponent(yo.token)}`).then((r) => {
    yo.notas = { ...yo.notas, ...r.notas }; yo.nombre = r.nombre || yo.nombre;
    const cambio = ponerEstado(r); guardar();
    if (cambio && $("#app .portada")) inicio();
  }).catch((e) => { if (e.codigo === "sin_registro") { yo.token = ""; guardar(); registro(inicio); } });
}
/* 2.27.0: logo y colores de la institución del docente (los elige en Ajustes → Mi institución) */
function marcaInstitucion(m) {
  if (!m || typeof m !== "object") return;
  const color = (c) => /^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "";
  const c1 = color(m.color), c2 = color(m.color2), raiz = document.documentElement.style;
  if (c1) { raiz.setProperty("--marca", c1); document.querySelector(".barra").style.background = c1; }
  if (c2) { raiz.setProperty("--acento", c2); raiz.setProperty("--marca2", c2); }
  if (typeof m.logo === "string" && m.logo.startsWith("data:image/png;base64,")) {
    const caja = document.querySelector(".barra .logo");
    if (caja) {
      caja.textContent = "";
      caja.style.cssText = "width:auto;min-width:38px;max-width:130px;padding:3px 8px;background:#fff";
      const img = document.createElement("img"); img.src = m.logo; img.alt = `Logo de ${m.nombre || "la institución"}`;
      img.style.cssText = "max-height:32px;max-width:114px;display:block";
      caja.appendChild(img);
    }
  }
}
arrancar();
