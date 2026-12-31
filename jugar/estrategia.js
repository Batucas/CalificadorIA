/* AmelIA — juegos de estrategia en vivo, en el celular: «Sobrevivientes contra zombis», «Mi negocio», «La clase contra
   las oleadas» y «Punto ciego». El servidor (función calificador-juegos) corrige y lleva el juego. La pantalla tiene tres
   zonas que se actualizan por separado, para no borrar lo que el estudiante está escribiendo.
   Usa NUBE, $, esc, aviso, guardar, COLORES y LETRAS de index.html. Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
const ESTRATEGIA = {
  zombis: ["🧟 Sobrevivientes contra zombis", () => "Te toca un bando. Cada respuesta correcta te da energía, y tú decides en qué usarla: atacar, reparar o reforzar. Las preguntas que falles vuelven, así que lee la explicación."],
  negocio: ["🏪 Mi negocio", () => "Cada respuesta correcta es una venta. Tú decides en qué invertir para que tu negocio valga más. Las preguntas que falles vuelven, así que lee la explicación."],
  oleadas: ["🏰 La clase contra las oleadas", () => "Toda la clase defiende la misma ciudad. Cada respuesta correcta te deja poner una defensa en la puerta que elijas. ¡Ganan todos o ninguno!"],
  ciego: ["🔍 Punto ciego", () => "Primero dices cuánto crees saber de cada tema y después respondes, sin apuro. Al final ves en qué acertaste… y tus puntos ciegos. Tu resultado por tema solo lo ves tú."],
};
const NIVELES_CREO = ["Nada", "Poco", "Algo", "Bastante", "Mucho"];

async function nubeJuegos(ruta, datos) {
  let r, j = {};
  try { r = await fetch(NUBE.replace(/\/calificador$|$/, "/calificador-juegos") + ruta, datos ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) } : {}); }
  catch (e) { throw new Error("No hay conexión con el servidor. Revisa tu internet."); }
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) { const x = new Error(j.mensaje || "No hay conexión con el servidor. Revisa tu internet."); x.codigo = j.error; throw x; }
  return j;
}

function empezarEstrategia(yo) {
  const caja = $("#caja"), pila = esc(yo.nombre.includes(",") ? yo.nombre.split(",")[1].trim().split(" ")[0] : yo.nombre.split(" ")[0]);
  let e = null, vista = "", leido = 0, sondeo = null, enviando = false, resultado = null, libre = 0, hecho = "", creo = [];
  const bs = (n) => `Bs ${Math.round(n).toLocaleString("es-BO")}`;
  const quedan = (ms) => Math.max(0, ms - (Date.now() - leido));
  const reloj = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const programar = (ms) => { clearTimeout(sondeo); sondeo = setTimeout(consultar, ms); };
  const recibir = (n) => { e = n; leido = Date.now(); };

  function perdido(err) {
    if (err.codigo === "sin_jugador") { guardar(`vivo.${codigo}`, null); clearTimeout(sondeo); caja.innerHTML = `<h1>Tu sesión se cerró</h1><p>${esc(err.message)}</p><button class="grande" onclick="location.reload()">Volver a entrar</button>`; return true; }
    if (err.codigo === "cerrada") { clearTimeout(sondeo); caja.innerHTML = `<div class="marca">Juego en vivo</div><h1>El juego terminó</h1><p>${esc(err.message)}</p>`; return true; }
    return false;
  }
  async function consultar() {
    if (enviando) return programar(1500);
    try { const n = await nubeJuegos(`/estado?token=${encodeURIComponent(yo.token)}`); if (enviando) return; recibir(n); pintar(); }
    catch (err) { if (perdido(err)) return; aviso(err.message); programar(4000); }
  }
  const armazon = () => { if (!$("#jCentro")) { caja.innerHTML = `<div id="jCab" class="j-cab"></div><div id="jEstado" class="j-estado"></div><div id="jCentro"></div><div id="jAcc" class="j-acc"></div>`; vista = ""; } };
  const poner = (id, html) => { const c = $(id); if (c && c.dataset.h !== html) { c.dataset.h = html; c.innerHTML = html; } };
  const centro = (clave, html) => { if (clave === vista) return false; vista = clave; $("#jCentro").innerHTML = html; return true; };

  function pintar() {
    armazon(); clearTimeout(sondeo);
    const b = e.zombis && e.yo.equipo >= 0 ? e.zombis.bandos[e.yo.equipo] : null;
    $("#jCab").style.background = b ? b.color : "";
    if (e.fase === "final") return final();
    if (e.fase === "lobby") {
      cabecera(""); poner("#jEstado", ""); poner("#jAcc", "");
      centro(`lobby${b ? b.nombre : ""}`, `<h1>¡Estás dentro!</h1>${b ? `<p>Tu bando: <b>${b.icono} ${b.nombre}</b></p>` : ""}<p>${ESTRATEGIA[e.modo][1]()}</p><p>Espera a que tu docente empiece.</p><div class="t-espera">${b ? b.icono : ESTRATEGIA[e.modo][0].split(" ")[0]}</div>`);
      return programar(2500);
    }
    tic(); estado(); accion();
    if (e.modo === "ciego" && !e.yo.creo) { pedirCreo(); return programar(15000); }
    if (e.modo === "ciego" && e.yo.termino && !resultado) { balance(); return programar(12000); }
    if (!resultado) pregunta();
    programar(e.modo === "ciego" ? 15000 : 9000);
  }
  const cabecera = (der) => poner("#jCab", `<span>${e.zombis && e.yo.equipo >= 0 ? e.zombis.bandos[e.yo.equipo].icono + " " : ""}${pila}</span><span>${der}</span>`);
  function tic() {
    if (!e || !$("#jCab") || e.fase !== "jugando") return;
    if (e.restante_ms != null) {
      const ms = quedan(e.restante_ms); cabecera(`⏱ ${reloj(ms)}`);
      if (ms <= 0 && !tic.fin) { tic.fin = true; programar(300 + Math.random() * 1500); }      // al acabarse el tiempo, todos consultan pero no a la vez
    } else cabecera(`${Math.min(e.yo.turno, e.total)} de ${e.total}`);
    const o = $("#jOla");
    if (o && e.oleadas) { const f = quedan(e.oleadas.ola_ms); o.textContent = `${Math.ceil(f / 1000)} s`; if (f <= 0 && tic.ola !== e.oleadas.ola) { tic.ola = e.oleadas.ola; programar(300 + Math.random() * 1500); } }
    const s = $("#jSeguir"); if (s && libre) { const f = Math.ceil((libre - Date.now()) / 1000); s.disabled = f > 0; s.textContent = f > 0 ? `Lee la explicación… ${f}` : "Siguiente ▶"; if (f <= 0) libre = 0; }
  }
  const barra = (n, v, color) => `<div class="j-barra"><span>${n}</span><i><u style="width:${v}%;background:${color}"></u></i><b>${Math.ceil(v)}</b></div>`;
  function estado() {
    if (e.zombis) poner("#jEstado", e.zombis.bandos.map((b) => barra(`${b.icono} ${b.nombre}`, b.salud, b.color)).join("") + (e.zombis.furia ? `<div>🔥 <b>Último minuto:</b> los ataques valen más.</div>` : ""));
    else if (e.oleadas) poner("#jEstado", `<div>Oleada <b>${e.oleadas.ola + 1}</b> de ${e.oleadas.de} · llega en <b id="jOla"></b></div>${barra("🏰 Muralla", e.oleadas.muro, "#22c55e")}`);
    else if (e.negocio) { const n = e.negocio; poner("#jEstado", `<div class="j-caja"><div><b>${bs(n.caja)}</b><span>en caja</span></div><div><b>${bs(n.valor)}</b><span>valor de tu negocio</span></div><div><b>${n.posicion}.º</b><span>de ${e.participantes}</span></div></div>`); }
    else poner("#jEstado", "");
    tic.pinta || (tic.pinta = setInterval(tic, 500));
  }
  /* Panel de decisiones: siempre a mano, debajo de la pregunta. */
  function accion() {
    const en = e.yo.energia, pila_ = en != null ? `${"⚡".repeat(en)}${"·".repeat(e.yo.max_energia - en)}` : "", nada = en === 0 ? `<div class="j-hecho" style="color:var(--suave)">${hecho || "Acierta una pregunta para ganar energía."}</div>` : `<div class="j-hecho">${hecho}</div>`;
    if (e.zombis) {
      const m = e.zombis.bandos[e.yo.equipo], dis = (x) => (en < 1 || x ? "disabled" : "");
      poner("#jAcc", `<h3>Tu energía <span>${pila_}</span></h3><div class="j-botones">
        <button data-a="atacar" ${dis()}><b>⚔️</b>Atacar<small>su base</small></button><button data-a="reparar" ${dis(m.salud >= 100)}><b>🔧</b>Reparar<small>${m.salud >= 100 ? "está completa" : "tu base"}</small></button>
        <button data-a="reforzar" ${dis(m.escudo >= 30)}><b>🛡️</b>Reforzar<small>${m.escudo >= 30 ? "al máximo" : `escudo ${Math.round(m.escudo)}`}</small></button></div>${nada}`);
    } else if (e.oleadas) poner("#jAcc", `<h3>Pon una defensa <span>${pila_}</span></h3><div class="j-botones">${e.oleadas.puertas.map((p, g) => `<button data-a="defender" data-p="${g}" class="${en < 1 ? "" : p.def >= p.fuerza ? "listo" : "falta"}" ${en < 1 ? "disabled" : ""}>${p.nombre}<b>${p.def}/${p.fuerza}</b><small>${p.def >= p.fuerza ? "cubierta ✔" : `faltan ${p.fuerza - p.def}`}</small></button>`).join("")}</div>${nada}`);
    else if (e.negocio) {
      const n = e.negocio, T = { producto: ["📦 Mejor producto", (o) => `cada venta: ${bs(o.ahora)}${o.luego != null ? ` → ${bs(o.luego)}` : ""}`], publicidad: ["📣 Publicidad", (o) => `extra por racha: ${o.ahora}%${o.luego != null ? ` → ${o.luego}%` : ""}`],
        sucursales: ["🏬 Sucursales", (o) => `vendes ×${String(o.ahora).replace(".", ",")}${o.luego != null ? ` → ×${String(o.luego).replace(".", ",")}` : ""}`], reserva: ["🔒 Reserva", (o) => `al fallar pierdes ${o.ahora}%${o.luego != null ? ` → ${o.luego}%` : ""}`] };
      poner("#jAcc", `<h3>Invierte <span style="letter-spacing:0">próxima venta: ${bs(n.venta)}</span></h3><div class="j-inv">${["producto", "publicidad", "sucursales", "reserva"].map((k) => { const o = n.opciones.find((x) => x.k === k);
        return `<button data-a="${k}" data-n="${o.nivel}" ${o.costo == null || n.caja < o.costo ? "disabled" : ""}>${T[k][0]}<small>${T[k][1](o)}</small><small>${o.costo == null ? "al máximo ✔" : `cuesta <b>${bs(o.costo)}</b>`}</small></button>`; }).join("")}
        ${n.deuda ? `<button class="ancho" data-a="pagar" ${n.caja < n.deuda ? "disabled" : ""}>Pagar el préstamo: ${bs(n.deuda)}</button>` : !n.credito ? `<button class="ancho" data-a="prestamo">🏦 Pedir un préstamo: recibes ${bs(n.prestamo)}, devuelves ${bs(n.devuelve)}</button>` : ""}</div><div class="j-hecho">${hecho}</div>`);
    } else poner("#jAcc", "");
  }
  caja.addEventListener("click", async (ev) => {
    const b = ev.target.closest("#jAcc button[data-a]"); if (!b || b.disabled || enviando) return;
    enviando = true; b.disabled = true;
    try { const r = await nubeJuegos("/accion", { token: yo.token, accion: b.dataset.a, ...(b.dataset.p ? { puerta: +b.dataset.p } : {}), ...(b.dataset.n ? { nivel: +b.dataset.n } : {}) }); hecho = r.hecho ? `✔ ${esc(r.hecho)}` : ""; recibir(r.estado); }
    catch (err) { if (perdido(err)) return; hecho = `<span style="color:#fca5a5">${esc(err.message)}</span>`; $("#jAcc").dataset.h = ""; }
    enviando = false; pintar();
  });

  /* ---- preguntas */
  function pregunta() {
    const q = e.pregunta; if (!q) return;
    let h = "";
    if (q.opciones) h = `<div class="t-opciones">${q.opciones.map((o, k) => `<button data-k="${k}" style="background:${COLORES[k % 4]}"><b>${LETRAS[k] || k + 1}</b><span>${esc(o)}</span></button>`).join("")}</div>`;
    else if (q.tipo === "escribir") h = `<input id="tTexto" class="t-texto" maxlength="40" autocomplete="off" autocapitalize="off" placeholder="Escribe tu respuesta"><button class="grande" id="tEnviar">Enviar</button>`;
    else if (q.tipo === "ordenar") h = `<p class="t-expl">Ordena de arriba (primero) hacia abajo (último) con las flechas.</p><ol class="t-orden" id="tOrden">${q.elementos.map((x) => `<li data-id="${x.id}"><span>${esc(x.texto)}</span><button data-mover="-1" aria-label="Subir">▲</button><button data-mover="1" aria-label="Bajar">▼</button></li>`).join("")}</ol><button class="grande" id="tEnviar">Enviar orden</button>`;
    else { const s = q.escala, r = s.max - s.min, m = (s.min + s.max) / 2; h = `<div class="t-escala"><b id="tValor">${m}</b> ${esc(s.unidad || "")}<input type="range" id="tRango" min="${s.min}" max="${s.max}" step="${r <= 20 ? .5 : r <= 200 ? 1 : Math.round(r / 200)}" value="${m}"><div class="t-escala-lim"><span>${s.min}</span><span>${s.max}</span></div></div><button class="grande" id="tEnviar">Enviar</button>`; }
    const turno = e.yo.turno;
    if (!centro(`p${turno}`, `${q.repetida ? `<span class="j-repe">🔁 Esta ya la viste</span>` : ""}<div class="t-pregunta">${esc(q.texto)}</div>${h}<div id="msg"></div>`)) return;
    const c = $("#jCentro"), rango = $("#tRango"), orden = $("#tOrden"), boton = $("#tEnviar"), campo = $("#tTexto");
    const enviar = async (datos, b) => {
      if (enviando) return; enviando = true; aviso("");
      c.querySelectorAll("button, input").forEach((x) => (x.disabled = true)); if (b) b.classList.add("sel");
      try { const r = await nubeJuegos("/responder", { token: yo.token, turno, ...datos }); hecho = ""; recibir(r.estado); resultado = r.resultado || null; enviando = false; pintar(); if (resultado) mostrarResultado(resultado); }
      catch (err) { enviando = false; if (perdido(err)) return; aviso(err.message); c.querySelectorAll("button, input").forEach((x) => (x.disabled = false)); if (b) b.classList.remove("sel"); }
    };
    if (q.opciones) c.querySelector(".t-opciones").onclick = (ev) => { const b = ev.target.closest("button[data-k]"); if (b) enviar({ opcion: +b.dataset.k }, b); };
    if (rango) rango.oninput = () => ($("#tValor").textContent = rango.value);
    if (orden) orden.onclick = (ev) => { const b = ev.target.closest("button[data-mover]"); if (!b) return; const li = b.closest("li");
      if (b.dataset.mover < 0) li.previousElementSibling && li.parentNode.insertBefore(li, li.previousElementSibling); else li.nextElementSibling && li.parentNode.insertBefore(li.nextElementSibling, li); };
    if (boton) boton.onclick = () => { if (orden) return enviar({ orden: [...orden.children].map((li) => +li.dataset.id) }, boton); if (rango) return enviar({ valor: +rango.value }, boton);
      const t = campo.value.trim(); if (!t) return aviso("Escribe tu respuesta."); enviar({ texto: t }, boton); };
    if (campo) campo.onkeydown = (ev) => ev.key === "Enter" && boton.click();
    c.scrollIntoView({ block: "nearest" });
  }
  function mostrarResultado(r) {
    if (e.fase !== "jugando") { resultado = null; return; }
    let bien = "";
    if (!r.acerte) bien = r.tipo === "opcion" || r.tipo === "vf" ? `<p>Respuesta correcta: <b>${LETRAS[r.correcta] || ""}) ${esc(r.opciones[r.correcta])}</b></p>` : r.tipo === "escribir" ? `<p>Respuesta correcta: <b>${r.respuestas.map(esc).join(" / ")}</b></p>`
      : r.tipo === "ordenar" ? `<p>Orden correcto:</p><ol class="t-orden-ver">${r.elementos.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : `<p>Respuesta correcta: <b>${r.escala.correcta} ${esc(r.escala.unidad || "")}</b> · la tuya: ${r.mi_respuesta.valor}</p>`;
    const premio = r.energia ? `<div class="t-bloques">⚡ <b>+${r.energia}</b> de energía${e.yo.racha >= 2 ? ` · 🔥 racha de ${e.yo.racha}` : ""}. Decide abajo qué hacer.</div>` : r.energia === 0 ? `<div class="t-bloques">Tu energía está llena: ¡úsala abajo!</div>`
      : r.venta ? `<div class="t-bloques">💰 Vendiste <b>${bs(r.venta)}</b></div>` : r.perdida ? `<div class="t-bloques">Perdiste ${bs(r.perdida)}</div>` : "";
    libre = r.vuelve ? Date.now() + 4000 : 0;
    centro(`r${e.yo.turno}`, `<div class="t-pregunta" style="font-size:16px;opacity:.85">${esc(r.texto)}</div><div class="t-veredicto ${r.acerte ? "bien" : "mal"}">${r.acerte ? "¡Correcto! 🎉" : "Incorrecto"}</div>${bien}
      ${r.explicacion ? `<p class="t-expl">${esc(r.explicacion)}</p>` : ""}${premio}${r.vuelve ? `<p class="t-expl">🔁 Esta pregunta volverá en un momento.</p>` : ""}
      <button class="grande" id="jSeguir">${e.yo.termino ? "Ver mi resultado" : "Siguiente ▶"}</button><div id="msg"></div>`);
    $("#jSeguir").onclick = () => { resultado = null; pintar(); }; tic();
  }

  /* ---- punto ciego */
  function pedirCreo() {
    if (!centro("creo", `<h1>¿Cuánto crees saber?</h1><p>Sé sincero: esto no cambia tu nota y solo lo ves tú.</p>${e.temas.map((t, k) => `<div class="j-creo" data-t="${k}"><b>${esc(t)}</b><div>${NIVELES_CREO.map((n, v) => `<button data-v="${v}">${n}</button>`).join("")}</div></div>`).join("")}
      <button class="grande" id="jCreo" disabled>Empezar las preguntas</button><div id="msg"></div>`)) return;
    creo = e.temas.map(() => null);
    $("#jCentro").onclick = async (ev) => {
      const b = ev.target.closest("button[data-v]");
      if (b) { const g = b.closest(".j-creo"); creo[+g.dataset.t] = +b.dataset.v; g.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x === b)); $("#jCreo").disabled = creo.includes(null); return; }
      if (ev.target.id !== "jCreo" || enviando) return;
      enviando = true; ev.target.disabled = true;
      try { recibir((await nubeJuegos("/creo", { token: yo.token, creo })).estado); $("#jCentro").onclick = null; enviando = false; pintar(); }
      catch (err) { enviando = false; if (perdido(err)) return; aviso(err.message); ev.target.disabled = false; }
    };
  }
  const TIPO = { ciego: ["🔴 Punto ciego", "Creías saberlo, pero todavía no. Empieza a estudiar por aquí."], escondido: ["🔵 Sabes más de lo que crees", "Confía más en ti en este tema."], domina: ["🟢 Lo dominas", "Lo que creías y lo que sabes coinciden."], repasar: ["🟠 Por repasar", "Ya lo sabías: este tema necesita más práctica."] };
  const balanceHtml = () => (e.balance || []).map((x) => { const t = TIPO[x.tipo]; return `<div class="j-tema ${x.tipo}"><h3>${esc(x.tema)}</h3>${x.creo != null ? barra("Creías", x.creo, "#fbbf24") : ""}${x.sabe != null ? barra("Demostraste", x.sabe, "#38bdf8") : ""}<p>${t ? `<b>${t[0]}.</b> ${t[1]}` : "No respondiste preguntas de este tema."}</p></div>`; }).join("");
  function balance() { cabecera(""); centro("balance", `<h1>🔍 Tu resultado</h1><p>Acertaste <b>${e.yo.aciertos} de ${e.total}</b>.</p>${balanceHtml()}<p class="nota">Solo tú ves este resultado por tema.</p>`); }

  /* ---- final */
  function final() {
    clearTimeout(sondeo); clearInterval(tic.pinta); resultado = null; cabecera(""); poner("#jEstado", ""); poner("#jAcc", "");
    if (e.modo === "ciego") return balance();
    let t = "", p = "";
    if (e.zombis) { const g = e.zombis.ganador, b = e.zombis.bandos[e.yo.equipo]; t = g === -1 || g === null ? "🤝 ¡Empate!" : g === e.yo.equipo ? "🏆 ¡Tu bando ganó!" : "Esta vez ganó el otro bando"; p = e.zombis.bandos.map((x) => barra(`${x.icono} ${x.nombre}`, x.salud, x.color)).join(""); }
    else if (e.oleadas) { t = e.oleadas.gano ? "🏰 ¡Salvaron la ciudad!" : "💥 La muralla cayó"; p = barra("🏰 Muralla", e.oleadas.muro, "#22c55e"); }
    else { const n = e.negocio; t = n.posicion === 1 ? "🏆 ¡El mejor negocio!" : `Tu negocio quedó ${n.posicion}.º`; p = `<div class="j-caja"><div><b>${bs(n.valor)}</b><span>valor final</span></div><div><b>${e.yo.bien}</b><span>ventas</span></div><div><b>${n.posicion}.º</b><span>de ${e.participantes}</span></div></div><p class="t-expl">Valor = caja (${bs(n.caja)}) + mitad de lo invertido (${bs(n.invertido / 2)})${n.deuda ? ` − deuda (${bs(n.deuda)})` : ""}.</p>`; }
    centro("final", `<h1>${t}</h1><div class="j-estado">${p}</div><p>Dominaste <b>${e.yo.aciertos} de ${e.total}</b> preguntas.</p><p class="nota">¡Gracias por jugar! Ya puedes cerrar esta página.</p>`);
  }
  consultar();
}
