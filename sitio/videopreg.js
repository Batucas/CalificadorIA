/* AmelIA — Video con preguntas: el video se detiene en los momentos que marcó el docente, pregunta y sigue.
   Lo usan la app, el paquete para Moodle, el archivo suelto y el micrositio (portal/sitio recibe una copia).
     VideoPreg.crear(caja, datos, {src, poster, alTerminar({nota, aciertos, total}), alPregunta(i), alFinal()})
   datos: {titulo, youtube, vertical, sin_adelantar, preguntas: [{t, tipo: opcion|vf|abierta, pregunta, opciones, correcta, explicacion}]}
   Con «alPregunta» (clase en vivo) el motor solo se detiene y avisa: quien pregunta es la pantalla del docente.
   Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
(function () {
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mmss = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  let apiYT = null;
  function cargarYT() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (!apiYT) apiYT = new Promise((listo, falla) => {
      const previo = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (previo) previo(); listo(window.YT); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
        s.onerror = () => { apiYT = null; s.remove(); falla(new Error("sin_api")); };
        document.head.appendChild(s);
      }
      setTimeout(() => { if (!(window.YT && window.YT.Player)) { apiYT = null; falla(new Error("lento")); } }, 12000);
    });
    return apiYT;
  }

  /* Los dos reproductores con las mismas órdenes. */
  function deArchivo(sitio, op, avisar) {
    const v = document.createElement("video");
    v.playsInline = true; v.preload = "auto"; v.src = op.src; if (op.poster) v.poster = op.poster;
    v.setAttribute("disablepictureinpicture", "");
    sitio.appendChild(v);
    ["play", "pause", "loadedmetadata"].forEach((e) => v.addEventListener(e, () => avisar(e)));
    v.addEventListener("ended", () => avisar("fin"));
    v.addEventListener("error", () => avisar("error"));
    v.addEventListener("click", () => avisar("toque"));
    return { play: () => { const p = v.play(); if (p) p.catch(() => {}); }, pause: () => v.pause(), ir: (t) => { v.currentTime = t; }, t: () => v.currentTime || 0,
      dur: () => (isFinite(v.duration) ? v.duration : 0), andando: () => !v.paused && !v.ended, velocidad: (x) => { v.playbackRate = x; },
      cerrar: () => { v.pause(); v.removeAttribute("src"); v.load(); } };
  }
  function deYouTube(sitio, id, avisar) {
    let yt = null, listo = false, cerrado = false; const alListo = [];
    const cuando = (f) => (listo ? f() : alListo.push(f));
    const hueco = document.createElement("div"); sitio.appendChild(hueco);
    cargarYT().then((YT) => {
      if (cerrado) return;
      yt = new YT.Player(hueco, { videoId: id, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
        playerVars: { rel: 0, playsinline: 1, fs: 0, modestbranding: 1 },
        events: { onReady: () => { listo = true; alListo.splice(0).forEach((f) => f()); avisar("loadedmetadata"); }, onError: () => avisar("error"),
          onStateChange: (e) => avisar(e.data === 0 ? "fin" : e.data === 1 ? "play" : "pause") } });
    }).catch(() => avisar("error"));
    return { play: () => cuando(() => yt.playVideo()), pause: () => cuando(() => yt.pauseVideo()), ir: (t) => cuando(() => yt.seekTo(t, true)),
      t: () => (listo ? yt.getCurrentTime() || 0 : 0), dur: () => (listo ? yt.getDuration() || 0 : 0), andando: () => listo && yt.getPlayerState() === 1,
      velocidad: (x) => cuando(() => yt.setPlaybackRate(x)), cerrar: () => { cerrado = true; if (yt && yt.destroy) yt.destroy(); } };
  }

  function crear(raiz, datos, op = {}) {
    const P = (datos.preguntas || []).map((q, i) => ({ ...q, i })).sort((a, b) => a.t - b.t);
    const conNota = P.filter((q) => q.tipo !== "abierta");
    const dirigido = !!op.alPregunta, estricto = dirigido || datos.sin_adelantar !== false;
    let hechas = {}, preguntando = -1, terminado = false, antes = 0, quieto = 0, empezo = false;
    raiz.innerHTML = `<div class="vp ${datos.vertical ? "vertical" : ""} ${datos.youtube ? "yt" : ""}">
      <div class="vp-marco"><div class="vp-video"></div><button class="vp-grande" type="button" aria-label="Ver el video"><i></i></button><div class="vp-hoja" aria-live="polite" hidden></div></div>
      <div class="vp-barra"><button type="button" class="vp-play" aria-label="Reproducir o pausar">▶</button>
        <div class="vp-linea" role="slider" tabindex="0" aria-label="Avance del video" aria-valuemin="0" aria-valuemax="100"><div class="vp-ruta"><i></i></div>${P.map((q, k) => `<b data-k="${k}" title="Pregunta ${k + 1}"></b>`).join("")}</div>
        <span class="vp-tiempo">0:00</span><button type="button" class="vp-vel" title="Velocidad">1×</button><button type="button" class="vp-pant" title="Pantalla completa" aria-label="Pantalla completa">⛶</button></div></div>`;
    const $ = (s) => raiz.querySelector(s), caja = $(".vp"), hoja = $(".vp-hoja"), linea = $(".vp-linea");
    const R = datos.youtube ? deYouTube($(".vp-video"), datos.youtube, avisar) : deArchivo($(".vp-video"), op, avisar);

    function avisar(que) {
      if (que === "error") {
        caja.classList.add("abierta");
        hoja.hidden = false;
        hoja.innerHTML = `<div class="vp-tarjeta"><h3>No se pudo abrir el video</h3><p>Revisa tu conexión a internet y vuelve a intentarlo.</p></div>`;
      } else if (que === "loadedmetadata") pintar();
      else if (que === "toque") alternar();
      else if (que === "play") { empezo = true; caja.classList.add("empezo"); if (preguntando >= 0 || terminado) R.pause(); pintar(); }
      else if (que === "pause") pintar();
      else if (que === "fin") alAcabar();
    }
    function alternar() { if (preguntando >= 0 || terminado) return; if (R.andando()) R.pause(); else R.play(); }
    const pendiente = () => P.findIndex((q, k) => !hechas[k]);

    function pintar() {
      const d = R.dur(), t = R.t();
      $(".vp-ruta i").style.width = `${d ? Math.min(100, 100 * t / d) : 0}%`;
      linea.setAttribute("aria-valuenow", d ? Math.round(100 * t / d) : 0); linea.setAttribute("aria-valuetext", mmss(t));
      $(".vp-tiempo").textContent = `${mmss(t)} / ${mmss(d)}`;
      $(".vp-play").textContent = R.andando() ? "❚❚" : "▶";
      raiz.querySelectorAll(".vp-linea b").forEach((b) => { const k = +b.dataset.k, h = hechas[k];
        b.style.left = `${d ? Math.min(100, 100 * P[k].t / d) : 0}%`; b.className = h ? (h.bien === false ? "mal" : "bien") : ""; });
    }

    function vigilar() {
      if (!raiz.isConnected) return cerrar();
      if (preguntando >= 0 || terminado) return;
      const t = R.t();
      if (empezo) {
        let k = -1;
        if (estricto || dirigido) { k = pendiente(); if (k >= 0 && t < P[k].t) k = -1; }
        else k = P.findIndex((q, j) => !hechas[j] && antes < q.t && t >= q.t && t - antes < 2.5);   // solo las que se cruzan viendo el video
        if (k >= 0) { if (t - P[k].t > 0.6) R.ir(P[k].t); preguntar(k); }
      }
      if (Math.abs(t - antes) > 0.05) { antes = t; pintar(); }
      // YouTube a veces no avisa el final: si queda clavado en el último instante, se da por terminado
      quieto = R.dur() && t >= R.dur() - 0.35 && !R.andando() ? quieto + 1 : 0;
      if (quieto > 6 && empezo) alAcabar();
    }
    const reloj = setInterval(vigilar, 150);

    function abrirHoja(html) {
      hoja.hidden = false; hoja.innerHTML = html; caja.classList.add("abierta"); hoja.scrollTop = 0;
      const f = hoja.querySelector("button,textarea"); if (f && !dirigido) f.focus({ preventScroll: true });
    }
    function cerrarHoja() { hoja.hidden = true; hoja.innerHTML = ""; caja.classList.remove("abierta"); }

    function preguntar(k) {
      preguntando = k; R.pause(); pintar();
      if (dirigido) return op.alPregunta(k);
      const q = P[k], abierta = q.tipo === "abierta";
      abrirHoja(`<div class="vp-tarjeta"><small>Pregunta ${k + 1} de ${P.length}${abierta ? " · para reflexionar, sin nota" : ""}</small><h3>${esc(q.pregunta)}</h3>
        ${abierta ? `<textarea rows="3" maxlength="600" placeholder="Escribe tu respuesta…"></textarea><div class="vp-pie"><button type="button" class="vp-btn" data-listo>Listo</button></div>`
          : `<div class="vp-ops">${(q.opciones || []).map((o, j) => `<button type="button" data-op="${j}">${esc(o)}</button>`).join("")}</div>`}<div class="vp-dicho"></div></div>`);
      hoja.querySelectorAll("[data-op]").forEach((b) => (b.onclick = () => responder(k, +b.dataset.op)));
      const listo = hoja.querySelector("[data-listo]");
      if (listo) listo.onclick = () => {
        const txt = hoja.querySelector("textarea");
        if (txt.value.trim().length < 3) { hoja.querySelector(".vp-dicho").textContent = "Escribe al menos una idea para seguir."; txt.focus(); return; }
        hechas[k] = { bien: null }; txt.readOnly = true; listo.remove(); comentar(k, null);
      };
    }
    function responder(k, j) {
      if (hechas[k]) return;
      const q = P[k], bien = j === q.correcta;
      hechas[k] = { bien, op: j };
      hoja.querySelectorAll("[data-op]").forEach((b) => { const n = +b.dataset.op; b.disabled = true;
        b.classList.toggle("ok", n === q.correcta); b.classList.toggle("no", n === j && !bien); });
      comentar(k, bien);
    }
    function comentar(k, bien) {
      const q = P[k], quien = hoja.querySelector(".vp-dicho");
      quien.className = `vp-dicho ${bien === null ? "" : bien ? "ok" : "no"}`;
      quien.innerHTML = `<p>${bien === null ? "" : bien ? "<b>¡Correcto!</b> " : "<b>No es esa.</b> "}${esc(q.explicacion || "")}</p>
        <div class="vp-pie"><button type="button" class="vp-btn" data-seguir>Seguir el video</button><button type="button" class="vp-btn claro" data-volver>Volver a ver esta parte</button></div>`;
      quien.querySelector("[data-seguir]").onclick = () => seguir();
      quien.querySelector("[data-volver]").onclick = () => { R.ir(k ? P[k - 1].t : 0); antes = k ? P[k - 1].t : 0; seguir(); };
      quien.querySelector("[data-seguir]").focus({ preventScroll: true }); quien.scrollIntoView({ block: "nearest" });
      pintar();
    }
    function seguir() {
      if (preguntando >= 0 && !hechas[preguntando]) hechas[preguntando] = { bien: null };
      preguntando = -1; quieto = 0; cerrarHoja();
      const d = R.dur();
      if (d && R.t() >= d - 0.3) return alAcabar();     // la pregunta estaba en el último instante
      R.play(); pintar();
    }
    function alAcabar() {
      if (terminado || preguntando >= 0) return;
      const k = pendiente();
      if (k >= 0 && (estricto || dirigido)) return preguntar(k);
      terminado = true; R.pause(); pintar();
      if (dirigido) return op.alFinal && op.alFinal();
      const ok = conNota.filter((q) => (hechas[P.indexOf(q)] || {}).bien).length, nota = conNota.length ? Math.round(100 * ok / conNota.length) : 100;
      abrirHoja(`<div class="vp-tarjeta final"><small>${esc(datos.titulo || "Video con preguntas")}</small>
        ${conNota.length ? `<div class="vp-nota">${nota}</div><h3>${ok} de ${conNota.length} al primer intento</h3>` : `<h3>¡Terminaste el video!</h3>`}
        ${conNota.length ? `<ul>${P.map((q, j) => q.tipo === "abierta" ? "" : `<li class="${(hechas[j] || {}).bien ? "ok" : "no"}">${esc(q.pregunta)}${(hechas[j] || {}).bien ? "" : `<br><span>Respuesta: ${esc((q.opciones || [])[q.correcta])}</span>`}</li>`).join("")}</ul>` : ""}
        <p class="vp-aviso">${esc(op.mensajeFinal || "")}</p><div class="vp-pie"><button type="button" class="vp-btn claro" data-otra>Ver otra vez</button></div></div>`);
      hoja.querySelector("[data-otra]").onclick = () => { hechas = {}; terminado = false; preguntando = -1; antes = 0; quieto = 0; cerrarHoja(); R.ir(0); R.play(); pintar(); };
      if (op.alTerminar) op.alTerminar({ nota, aciertos: ok, total: conNota.length });
    }

    /* controles */
    const irA = (t) => { if (preguntando >= 0 || terminado) return; const d = R.dur(); if (!d) return; empezo = true; caja.classList.add("empezo"); t = Math.max(0, Math.min(d - 0.05, t));
      const k = pendiente(); if (estricto && k >= 0 && t > P[k].t) t = P[k].t; R.ir(t); if (!estricto) antes = t; setTimeout(pintar, 60); };
    $(".vp-play").onclick = alternar;
    $(".vp-grande").onclick = () => R.play();
    linea.onclick = (e) => { const r = linea.getBoundingClientRect(); irA(R.dur() * (e.clientX - r.left) / r.width); };
    linea.onkeydown = (e) => { const x = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (x) { e.preventDefault(); irA(R.t() + x); } else if (e.key === " ") { e.preventDefault(); alternar(); } };
    const VEL = [1, 1.25, 1.5, 0.75]; let vel = 0;
    $(".vp-vel").onclick = (e) => { vel = (vel + 1) % VEL.length; R.velocidad(VEL[vel]); e.currentTarget.textContent = `${String(VEL[vel]).replace(".", ",")}×`; };
    const pant = $(".vp-pant");
    if (dirigido || !caja.requestFullscreen) pant.hidden = true;
    pant.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else caja.requestFullscreen().catch(() => {}); };
    pintar();

    function cerrar() { clearInterval(reloj); try { R.cerrar(); } catch (e) { /* ya no estaba */ } }
    return { seguir, cerrar, tiempo: () => R.t(), duracion: () => R.dur(), reproducir: () => R.play(), pausar: () => R.pause(),
      /* clase en vivo: retoma donde quedó si se recargó la página */
      retomar: (respondidas, esperando) => { for (let k = 0; k < respondidas; k++) hechas[k] = { bien: null }; empezo = true; caja.classList.add("empezo");
        if (respondidas && P[respondidas - 1]) { R.ir(P[respondidas - 1].t); antes = P[respondidas - 1].t; } if (esperando) preguntando = respondidas - 1; pintar(); } };
  }
  window.VideoPreg = { crear, mmss, cargarYT };
})();
