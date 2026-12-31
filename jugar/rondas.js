/* AmelIA — juegos por rondas en el celular: «¿Quién soy?», «Dos verdades y una mentira», «El infiltrado» y «Dibuja y adivina».
   El docente lleva las rondas; el servidor (función calificador-rondas) corrige. La pantalla se actualiza por zonas para no
   borrar lo que el estudiante está escribiendo. Usa NUBE, $, esc, aviso, guardar y codigo de index.html.
   Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
const RONDAS = {
  quien: ["🕵️ ¿Quién soy?", () => "Aparecen pistas de una en una. Escribe quién o qué crees que es: cuanto antes aciertes, más puntos. Tienes un intento por cada pista."],
  mentira: ["🎭 Dos verdades y una mentira", () => "Escribes tres frases sobre el tema: dos ciertas y una falsa. Después la clase busca la mentira de cada uno."],
  infiltrado: ["🥸 El infiltrado", () => "Tu grupo recibe un concepto, pero una persona no lo conoce. Cada quien da una pista sin decir la palabra y después votan quién es el infiltrado."],
  dibujo: ["✏️ Dibuja y adivina", () => "Una persona dibuja un concepto en su celular y el dibujo se ve en la pantalla del aula. Los demás escriben qué es."],
};
const TINTAS = ["#111827", "#dc2626", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#92400e", "#ffffff"];

function empezarRondas(yo) {
  const caja = $("#caja"), pila = esc(yo.nombre.includes(",") ? yo.nombre.split(",")[1].trim().split(" ")[0] : yo.nombre.split(" ")[0]);
  let e = null, vista = "", leido = 0, sondeo = null, enviando = false, papel = "", seg = null, casi = "", lienzo = null;
  const programar = (ms) => { clearTimeout(sondeo); sondeo = setTimeout(consultar, ms + Math.random() * 700); };          // no todos a la vez
  const recibir = (n) => { e = n; leido = Date.now(); };
  const quedan = (ms) => Math.max(0, ms - (Date.now() - leido));
  const poner = (id, html) => { const c = $(id); if (c && c.dataset.h !== html) { c.dataset.h = html; c.innerHTML = html; } };
  const centro = (clave, html) => { if (clave === vista) return false; vista = clave; if (lienzo) { lienzo.parar(); lienzo = null; } $("#jCentro").onclick = null; $("#jCentro").innerHTML = html; return true; };

  async function pedir(ruta, datos) {
    let r, j = {};
    try { r = await fetch(NUBE.replace(/\/calificador$|$/, "/calificador-rondas") + ruta, datos ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: yo.token, ...datos }) } : {}); }
    catch (x) { throw new Error("No hay conexión con el servidor. Revisa tu internet."); }
    try { j = await r.json(); } catch (x) {}
    if (!r.ok) { const x = new Error(j.mensaje || "No hay conexión con el servidor. Revisa tu internet."); x.codigo = j.error; throw x; }
    return j;
  }
  function perdido(err) {
    if (err.codigo !== "sin_jugador" && err.codigo !== "cerrada") return false;
    clearTimeout(sondeo); clearInterval(seg); if (lienzo) lienzo.parar();
    if (err.codigo === "sin_jugador") { guardar(`vivo.${codigo}`, null); caja.innerHTML = `<h1>Tu sesión se cerró</h1><p>${esc(err.message)}</p><button class="grande" onclick="location.reload()">Volver a entrar</button>`; }
    else caja.innerHTML = `<div class="marca">Juego en vivo</div><h1>El juego terminó</h1><p>${esc(err.message)}</p>`;
    return true;
  }
  async function consultar() {
    if (enviando) return programar(1500);
    try { const n = await pedir(`/estado?token=${encodeURIComponent(yo.token)}`); if (enviando) return; recibir(n); pintar(); }
    catch (err) { if (perdido(err)) return; aviso(err.message); programar(4000); }
  }
  /* Envía una jugada: bloquea la zona mientras viaja y repinta con lo que responde el servidor. */
  async function enviar(datos, alVolver, ruta = "/jugar") {
    if (enviando) return; enviando = true; aviso(""); casi = "";
    const cs = [...document.querySelectorAll("#jCentro button, #jCentro input, #jCentro textarea, #jAcc button")].filter((x) => !x.disabled); cs.forEach((x) => (x.disabled = true));
    try { const r = await pedir(ruta, { ronda: e.ronda, ...datos }); recibir(r.estado); enviando = false; cs.forEach((x) => (x.disabled = false)); if (alVolver) alVolver(r); pintar(); }
    catch (err) { enviando = false; if (perdido(err)) return; cs.forEach((x) => (x.disabled = false)); aviso(err.message); if (err.codigo === "espera") programar(400); }
  }
  const cabecera = (der) => poner("#jCab", `<span>${pila}</span><span>${der}</span>`);
  function tic() {
    if (!e || !$("#jCab")) return;
    const ms = e.infiltrado ? e.infiltrado.restante_ms : e.quien ? e.quien.sig_ms ?? e.restante_ms : e.restante_ms;
    if (e.fase !== "jugando" || ms == null) return cabecera(e.fase === "lobby" ? "" : `⭐ ${e.yo.puntos}`);
    const q = quedan(ms); cabecera(`${e.quien && e.quien.sig_ms != null ? "Otra pista en" : "⏱"} ${Math.ceil(q / 1000)} s`);
    const marca = `${e.clave}:${ms}:${leido}`; if (q <= 0 && tic.fin !== marca) { tic.fin = marca; programar(e.quien && e.quien.sig_ms != null ? 200 : 900); }
  }
  const campo = (id, ayuda, boton) => `<input id="${id}" class="t-texto" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ayuda}"><button class="grande" id="rEnviar">${boton}</button><div id="rCasi"></div><div id="msg"></div>`;
  const alEnviar = (id, fn) => { const c = $(id); $("#rEnviar").onclick = () => { const t = c.value.trim(); if (t) fn(t, c); else aviso("Escribe tu respuesta."); }; c.onkeydown = (ev) => ev.key === "Enter" && $("#rEnviar").click(); };
  const concepto = () => e.concepto ? `<div class="r-concepto"><b>${esc(e.concepto.nombre)}</b>${e.concepto.definicion ? `<span>${esc(e.concepto.definicion)}</span>` : ""}</div>` : "";
  const sigue = `<p class="nota">Espera a que tu docente siga.</p>`;

  function pintar() {
    if (!$("#jCentro")) { caja.innerHTML = `<div id="jCab" class="j-cab"></div><div id="jEstado"></div><div id="jCentro"></div><div id="jAcc"></div>`; vista = ""; }
    clearTimeout(sondeo); if (!seg) seg = setInterval(tic, 500);
    if (e.fase === "final") return final();
    tic();
    if (e.fase === "lobby") {
      poner("#jEstado", ""); poner("#jAcc", "");
      centro("lobby", `<h1>¡Estás dentro!</h1><p>${RONDAS[e.modo][1]()}</p><p>Espera a que tu docente empiece.</p><div class="t-espera">${RONDAS[e.modo][0].split(" ")[0]}</div>`); return programar(2500);
    }
    ({ quien, mentira, infiltrado, dibujo })[e.modo]();
    programar(e.paso === "resultado" ? 2500 : { quien: 6000, mentira: e.paso === "escribir" ? 5000 : 3500, infiltrado: 2200, dibujo: 3500 }[e.modo]);
  }

  /* ---- ¿quién soy? */
  function quien() {
    const q = e.quien, n = `<div class="t-num">Ronda ${e.ronda + 1} de ${e.rondas}</div>`;
    poner("#jEstado", `${n}<ol class="r-pistas">${q.pistas.map((p, k) => `<li><b>${k + 1}</b>${esc(p)}</li>`).join("")}</ol>${q.ayuda ? `<p class="r-ayuda">💡 ${esc(q.ayuda)}</p>` : ""}`); poner("#jAcc", "");
    if (e.paso === "resultado") { centro(`qr${e.ronda}`, `<div class="t-veredicto ${q.gane != null ? "bien" : "mal"}">${q.gane != null ? `¡Adivinaste! +${q.gane_puntos}` : "Era…"}</div>${concepto()}${sigue}`); return; }
    if (q.gane != null) { centro(`qg${e.ronda}`, `<div class="r-gane">¡Correcto! +${q.gane_puntos} 🎉</div><p>Lo adivinaste con ${q.gane + 1} ${q.gane ? "pistas" : "pista"}. No lo digas en voz alta: los demás siguen pensando.</p>`); return; }
    if (!q.puedo) { centro(`qe${e.ronda}`, `<div class="t-veredicto mal">No es</div><p>${q.k < q.de - 1 ? "Espera la siguiente pista para intentar otra vez." : "Ya usaste tus intentos. Enseguida se ve la respuesta."}</p>`); return; }
    if (centro(`q${e.ronda}`, campo("rTexto", "¿Quién o qué soy?", "Responder")))
      alEnviar("#rTexto", (texto) => enviar({ texto }, (r) => { if (r.casi) casi = "¡Casi! Revisa cómo lo escribiste. Este intento no cuenta."; poner("#rCasi", casi ? `<div class="r-casi">${casi}</div>` : ""); }));
  }

  /* ---- dos verdades y una mentira */
  function mentira() {
    poner("#jEstado", e.tema && e.paso === "escribir" ? `<div class="j-estado">Tema: <b>${esc(e.tema)}</b></div>` : ""); poner("#jAcc", "");
    if (e.paso === "escribir") {
      const f = e.frases;
      if (f && f.estado !== "cambiar") { centro(`me${f.estado}${f.n}`, `<h1>${f.estado === "ok" ? "✅ Tu docente aprobó tus frases" : "📨 Frases enviadas"}</h1><p>${f.estado === "ok" ? "Enseguida la clase buscará tu mentira." : "Tu docente las lee antes de mostrarlas."} No se las cuentes a nadie.</p>${f.estado === "ok" ? "" : `<button class="r-pasar" id="rCambiar">Corregir mis frases</button>`}`);
        const b = $("#rCambiar"); if (b) b.onclick = () => formulario(f, true); return; }
      return formulario(f, false);
    }
    const m = e.mentira;
    if (e.paso === "resultado") { centro(`mr${e.ronda}`, `<div class="t-num">Frases de ${esc(m.autor)}</div>${m.soy ? `<h1>${m.votos ? `Engañaste a ${m.votos - m.cuenta[m.falsa]} de ${m.votos}` : "Nadie votó"}</h1>` : `<div class="t-veredicto ${m.voto === m.falsa ? "bien" : "mal"}">${m.voto === m.falsa ? "¡La encontraste! +100" : m.voto == null ? "No votaste" : "Te engañó"}</div>`}
        <div class="r-frases">${m.frases.map((x, k) => `<div class="${k === m.falsa ? "falsa" : "cierta"} ${k === m.voto ? "mia" : ""}">${k === m.falsa ? "🎭" : "✔"} ${esc(x)}${k === m.falsa ? `<small>${esc(m.porque)}</small>` : ""}</div>`).join("")}</div>${sigue}`); return; }
    if (m.soy) { centro(`ms${e.ronda}`, `<h1>¡Son tus frases!</h1><p>La clase está buscando tu mentira. Pon cara de póker 😐</p>`); return; }
    if (centro(`m${e.ronda}:${m.voto}`, `<div class="t-num">Ronda ${e.ronda + 1} de ${e.rondas}</div><div class="t-pregunta">¿Cuál es la mentira de ${esc(m.autor)}?</div><div class="r-frases">${m.frases.map((x, k) => `<button data-k="${k}" class="${k === m.voto ? "mia" : ""}" ${m.voto != null ? "disabled" : ""}>${esc(x)}</button>`).join("")}</div>${m.voto != null ? `<p class="nota">Voto enviado. Espera el resultado.</p>` : ""}<div id="msg"></div>`))
      $("#jCentro").onclick = (ev) => { const b = ev.target.closest("button[data-k]"); if (b) enviar({ opcion: +b.dataset.k }); };
  }
  function formulario(f, forzar) {
    const cl = `mf${f ? f.n : 0}${forzar ? "x" : ""}`; if (vista.startsWith("mf")) return;             // mientras escribe no se toca nada
    const g = leer(`frases.${codigo}`) || {}, v = f ? { t: f.t, falsa: f.falsa, porque: f.porque } : { t: g.t || ["", "", ""], falsa: g.falsa ?? null, porque: g.porque || "" };
    centro(cl, `${f && f.estado === "cambiar" ? `<div class="r-casi">Tu docente te pide cambiar tus frases. Corrígelas y envíalas de nuevo.</div>` : ""}<h1>Escribe tus tres frases</h1><p>Dos ciertas y una falsa que parezca cierta. Marca cuál es la falsa.</p>
      ${[0, 1, 2].map((k) => `<div class="r-frase ${v.falsa === k ? "falsa" : ""}" data-k="${k}"><textarea class="t-texto" maxlength="140" rows="2" placeholder="Frase ${k + 1}" aria-label="Frase ${k + 1}">${esc(v.t[k] || "")}</textarea><label class="r-falsa"><input type="radio" name="falsa" value="${k}" ${v.falsa === k ? "checked" : ""}> Esta es la mentira</label></div>`).join("")}
      <label for="rPorque">¿Por qué es falsa?</label><textarea id="rPorque" class="t-texto" maxlength="160" rows="2" placeholder="Se muestra al final de la ronda">${esc(v.porque)}</textarea><button class="grande" id="rEnviar">Enviar a mi docente</button><div id="msg"></div>`);
    const c = $("#jCentro"), leerlo = () => ({ t: [...c.querySelectorAll(".r-frase textarea")].map((x) => x.value.trim()), falsa: c.querySelector("[name=falsa]:checked") ? +c.querySelector("[name=falsa]:checked").value : null, porque: $("#rPorque").value.trim() });
    c.oninput = () => { if (!vista.startsWith("mf")) return; const x = leerlo(); guardar(`frases.${codigo}`, x); c.querySelectorAll(".r-frase").forEach((d) => d.classList.toggle("falsa", +d.dataset.k === x.falsa)); };       // borrador: sobrevive a una recarga
    $("#rEnviar").onclick = () => { const x = leerlo(); if (x.t.some((y) => y.length < 8)) return aviso("Escribe las tres frases completas."); if (x.falsa === null) return aviso("Marca cuál es la mentira."); if (x.porque.length < 5) return aviso("Explica en pocas palabras por qué es falsa.");
      enviar({ frases: x.t, falsa: x.falsa, porque: x.porque }, () => { guardar(`frases.${codigo}`, null); vista = ""; }, "/frases"); };
  }

  /* ---- el infiltrado */
  function infiltrado() {
    const i = e.infiltrado;
    if (!i) { poner("#jEstado", ""); poner("#jAcc", ""); centro(`in${e.ronda}`, `<h1>La ronda ya empezó</h1><p>Entras a un grupo en la siguiente.</p>`); return; }
    const fin = i.paso === "fin", abierto = papel === `${e.ronda}`;
    const gente = `<ul class="r-grupo">${i.miembros.map((m, k) => `<li class="${i.paso === "pistas" && k === i.turno_n ? "turno" : ""} ${fin && m.infiltrado ? "inf" : ""}"><small>${esc(m.nombre)}${fin ? ` · ${m.votos} ${m.votos === 1 ? "voto" : "votos"}${m.infiltrado ? " · 🥸 infiltrado" : ""}` : ""}</small><span>${m.pista ? esc(m.pista) : `<i>${m.pista === "" ? "no dio pista" : i.paso === "pistas" && k === i.turno_n ? "pensando…" : "…"}</i>`}</span></li>`).join("")}</ul>`;
    const carta = fin ? "" : `<button class="r-papel" id="rPapel">${abierto ? (i.soy ? `<b>🥸 Eres el infiltrado</b><small>No conoces el concepto. Disimula: usa las pistas de los demás.</small>` : `<b>${esc(i.concepto.nombre)}</b><small>${esc(i.concepto.definicion || "Da una pista sin decir la palabra.")}</small>`) : "👁 Toca para ver tu papel<small>Que nadie mire tu celular</small>"}</button>`;
    poner("#jEstado", `<div class="t-num">Ronda ${e.ronda + 1} de ${e.rondas} · Grupo ${i.grupo}</div>${carta}${gente}`); poner("#jAcc", "");
    const b = $("#rPapel"); if (b) b.onclick = () => { papel = abierto ? "" : `${e.ronda}`; infiltrado(); };
    if (fin) { const bien = i.soy ? !i.descubierto : i.miembros.find((m) => m.id === i.vote)?.infiltrado;
      centro(`if${e.ronda}`, `<div class="t-veredicto ${bien ? "bien" : "mal"}">${i.soy ? (i.descubierto ? "Te descubrieron" : "¡Te escapaste! +100") : bien ? "¡Lo encontraste! +100" : "Se te escapó"}</div>${i.soy && i.supo ? `<p>Además adivinaste el concepto: <b>+50</b></p>` : ""}<div class="r-concepto"><b>${esc(i.concepto.nombre)}</b>${i.concepto.definicion ? `<span>${esc(i.concepto.definicion)}</span>` : ""}</div>${e.paso === "ronda" ? `<p class="nota">Los otros grupos siguen jugando.</p>` : sigue}`); return; }
    if (i.paso === "pistas") {
      if (!i.me_toca) { centro(`iw${e.ronda}`, `<p>Cada quien da una pista en su turno. Lee bien las de los demás.</p>`); return; }
      if (centro(`it${e.ronda}`, `<div class="t-pregunta">Te toca: da una pista corta</div>${campo("rTexto", "Una pista, sin decir la palabra", "Dar mi pista")}`)) { alEnviar("#rTexto", (texto) => enviar({ texto, turno: e.infiltrado.turno_n })); navigator.vibrate && navigator.vibrate(120); }
      return;
    }
    if (i.soy) { if (i.dije) { centro(`id${e.ronda}`, `<p>Dijiste: <b>${esc(i.dije)}</b>. Tu grupo está votando.</p>`); return; }
      if (centro(`ia${e.ronda}`, `<div class="t-pregunta">¿Cuál crees que era el concepto?</div>${campo("rTexto", "El concepto del grupo", "Enviar")}`)) alEnviar("#rTexto", (texto) => enviar({ texto })); return; }
    if (centro(`iv${e.ronda}:${i.vote}`, `<div class="t-pregunta">¿Quién es el infiltrado?</div><div class="r-votos">${i.miembros.filter((m) => m.id !== i.yo).map((m) => `<button data-v="${m.id}" class="${m.id === i.vote ? "sel" : ""}">${esc(m.nombre)}</button>`).join("")}</div>${i.vote ? `<p class="nota">Puedes cambiar tu voto mientras quede tiempo.</p>` : ""}<div id="msg"></div>`))
      $("#jCentro").onclick = (ev) => { const x = ev.target.closest("button[data-v]"); if (x) enviar({ voto: +x.dataset.v }); };
  }

  /* ---- dibuja y adivina */
  function dibujo() {
    const d = e.dibujo, n = `<div class="t-num">Ronda ${e.ronda + 1} de ${e.rondas}</div>`; poner("#jAcc", "");
    if (e.paso === "resultado") { poner("#jEstado", n); centro(`dr${e.ronda}`, `<div class="t-veredicto ${d.gane != null || d.soy ? "bien" : "mal"}">${d.soy ? `${d.adivinaron} de ${d.de} adivinaron tu dibujo` : d.gane != null ? `¡Adivinaste! +${d.gane}` : "Era…"}</div>${concepto()}${sigue}`); return; }
    if (d.soy) { poner("#jEstado", `${n}<div class="r-concepto"><b>Dibuja: ${esc(d.concepto.nombre)}</b><span>Sin letras ni números. Tu dibujo se ve en la pantalla del aula.</span></div>`); return pizarra(d.lienzo); }
    poner("#jEstado", `${n}<div class="j-estado">✏️ Dibuja <b>${esc(d.dibuja)}</b> · ${d.adivinaron} de ${d.de} ya adivinaron</div>`);
    if (d.lo_se) { centro(`ds${d.lienzo}`, `<p>Ya conoces este concepto: esta vez no respondes. ¡No lo digas!</p>`); return; }
    if (d.gane != null) { centro(`dg${d.lienzo}`, `<div class="r-gane">¡Correcto! +${d.gane} 🎉</div><p>No lo digas en voz alta: los demás siguen pensando.</p>`); return; }
    if (centro(`d${d.lienzo}`, `<div class="t-pregunta">Mira la pantalla del aula: ¿qué es?</div><p class="r-ayuda">💡 Tiene ${esc(d.ayuda)}</p>${campo("rTexto", "Escribe qué es", "Responder")}`))
      alEnviar("#rTexto", (texto, c) => enviar({ texto }, (r) => { if (!r.acerte) { c.value = ""; } poner("#rCasi", r.acerte || r.sin_cambio ? "" : `<div class="r-casi">${r.casi ? "¡Casi! Estás muy cerca." : `«${esc(texto)}» no es. Prueba otra vez.`}</div>`); }));
  }
  function pizarra(num) {
    if (!centro(`dp${num}`, `<canvas class="r-lienzo" width="840" height="840" aria-label="Lienzo para dibujar"></canvas><div class="r-barra">${TINTAS.slice(0, 7).map((t, k) => `<button data-c="${k}" class="${k ? "" : "sel"}" style="background:${t}" aria-label="Color ${k + 1}"></button>`).join("")}</div>
      <div class="r-ordenes"><button data-o="borra">🧽 Borrador</button><button data-o="atras">↩ Deshacer</button><button data-o="todo">🗑 Empezar de nuevo</button></div><button class="r-pasar" data-o="pasar">Prefiero no dibujar esta vez</button><div id="msg"></div>`)) return;
    const c = $("#jCentro canvas"), x = c.getContext("2d"), ronda = e.ronda;
    let piezas = [], v = 0, listo = 0, trazo = 0, tinta = 0, p = null, vivo = true, mandando = false, nuevos = 0;
    const linea = (q) => { x.strokeStyle = TINTAS[q.c]; x.lineWidth = q.g * .84; x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(q.p[0] * .84, q.p[1] * .84); if (q.p.length === 2) x.lineTo(q.p[0] * .84 + .1, q.p[1] * .84); for (let k = 2; k < q.p.length; k += 2) x.lineTo(q.p[k] * .84, q.p[k + 1] * .84); x.stroke(); };
    const todo = () => { x.fillStyle = "#fff"; x.fillRect(0, 0, 840, 840); piezas.forEach(linea); };
    const punto = (ev) => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(1000, Math.round((ev.clientX - r.left) / r.width * 1000))), Math.max(0, Math.min(1000, Math.round((ev.clientY - r.top) / r.height * 1000)))]; };
    const cortar = () => { if (!p || p.p.length < 2 || (p.p.length === 2 && p.ya)) return; piezas.push({ i: p.i, c: p.c, g: p.g, p: p.p }); p = { ...p, ya: true, p: p.p.slice(-2) }; };      // lo dibujado hasta ahora viaja sin esperar a levantar el dedo
    todo();
    c.onpointerdown = (ev) => { if (p) return; ev.preventDefault(); try { c.setPointerCapture(ev.pointerId); } catch (z) {} p = { id: ev.pointerId, i: ++trazo, c: tinta, g: tinta === 7 ? 50 : 11, p: punto(ev), ya: false }; linea(p); };
    c.onpointermove = (ev) => { if (!p || ev.pointerId !== p.id) return; for (const y of ev.getCoalescedEvents && ev.getCoalescedEvents().length ? ev.getCoalescedEvents() : [ev]) { const [a, b] = punto(y), n = p.p.length; if (Math.hypot(a - p.p[n - 2], b - p.p[n - 1]) < 7) continue; linea({ ...p, p: [p.p[n - 2], p.p[n - 1], a, b] }); p.p.push(a, b); } };
    c.onpointerup = c.onpointercancel = (ev) => { if (p && ev.pointerId === p.id) { cortar(); p = null; } };
    const mandar = async () => {
      if (!vivo || mandando) return; cortar(); if (piezas.length <= listo && !nuevos) return;
      mandando = true; const van = v;
      try { const r = await pedir("/trazos", { ronda, lienzo: num, v, desde: listo, piezas: piezas.slice(listo, listo + 400) }); if (van === v && !r.fuera) { listo = r.n; nuevos = 0; } if (r.fuera) programar(100); }
      catch (err) { if (perdido(err)) return; aviso(err.message); if (err.codigo === "lleno") { piezas = piezas.slice(0, listo); p = null; todo(); } }
      mandando = false;
    };
    const cambiar = (n) => { piezas = n; v++; listo = 0; nuevos = 1; p = null; todo(); };
    const reloj = setInterval(mandar, 700); lienzo = { parar() { vivo = false; clearInterval(reloj); } };
    pedir(`/estado?token=${encodeURIComponent(yo.token)}&dib=1`).then((n) => { const m = n.dibujo && n.dibujo.mio; if (m && vivo && n.dibujo.lienzo === num) { piezas = [...m.piezas, ...piezas]; v = m.v + 1; listo = 0; nuevos = 1; trazo = Math.max(trazo, ...piezas.map((q) => q.i)); todo(); } }).catch(() => {});   // se recargó la página
    $("#jCentro").onclick = (ev) => {
      const b = ev.target.closest("button"); if (!b || b.disabled) return; const barra = [...$("#jCentro").querySelectorAll("[data-c]")], goma = $("#jCentro").querySelector("[data-o=borra]");
      if (b.dataset.c) { tinta = +b.dataset.c; barra.forEach((y) => y.classList.toggle("sel", y === b)); goma.style.background = ""; }
      else if (b.dataset.o === "borra") { tinta = 7; barra.forEach((y) => y.classList.remove("sel")); goma.style.background = "#6366f1"; }
      else if (b.dataset.o === "atras") { cortar(); const u = Math.max(0, ...piezas.map((q) => q.i)); if (u) cambiar(piezas.filter((q) => q.i !== u)); }
      else if (b.dataset.o === "todo") { if (piezas.length) cambiar([]); }
      else if (b.dataset.o === "pasar") enviar({ paso: true });
    };
  }

  function final() {
    clearTimeout(sondeo); clearInterval(seg); cabecera(`⭐ ${e.yo.puntos}`); poner("#jEstado", ""); poner("#jAcc", "");
    centro("final", `<h1>${e.yo.puesto === 1 && e.yo.puntos ? "🏆 ¡Primer lugar!" : `Quedaste ${e.yo.puesto}.º de ${e.yo.de}`}</h1><div class="r-concepto"><b>${e.yo.puntos} puntos</b>${e.con_nota && e.yo.total ? `<span>${e.modo === "quien" ? "Adivinaste" : "Encontraste"} ${e.yo.aciertos} de ${e.yo.total}.</span>` : ""}</div><p class="nota">¡Gracias por jugar! Ya puedes cerrar esta página.</p>`);
  }
  consultar();
}
