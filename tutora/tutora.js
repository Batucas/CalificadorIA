/* Tutora AmelIA de la materia: una anfitriona con cara y voz que conversa con los estudiantes. Se usa como botón flotante
   dentro del micrositio (/sitio) y como página completa (/tutora/?c=CÓDIGO) para ponerla en Moodle. Responde solo con el
   material que publicó el docente. Habla con la voz del celular (gratis) o con la voz natural de la nube si el docente la
   eligió; el estudiante puede escribirle o hablarle con el micrófono. La respuesta completa queda escrita en pantalla.
   Diseñado por Lic. Salvador Ortega Pardo. */
"use strict";
(function () {
  const IMG = (() => {
    try { return new URL("img/", document.currentScript.src).href; } catch (e) { return "img/"; }
  })();
  /* caras de la tutora (dibujos con cuadros completos de boca y ojos); «sin» = sin cara, solo el nombre y un aro que
     late al hablar. La «foto» de antes ya no se ofrece: quien la tenía elegida ve el dibujo de AmelIA. */
  const AVATARES = {
    amelia: "avatares/amelia/", profesora: "avatares/profesora/", tutor: "avatares/tutor/", buho: "avatares/buho/", sin: null,
  };
  const avatarDe = (op) => { const a = op && op.estado && op.estado.avatar; return a in AVATARES ? a : "amelia"; };
  /* cada cara tiene su voz (de mujer o de hombre) y se presenta como lo que es; el mismo saludo lo dice la voz natural de
     la nube (función calificador-sitios): si se cambia aquí, se cambia allá */
  const ELLA = { hombre: false, rol: "Tutora", a: "a AmelIA", soy: (m) => `Soy AmelIA, tu tutora de ${m}` };
  const PERSONAS = {
    tutor: { hombre: true, rol: "Tutor", a: "a tu tutor", soy: (m) => `Soy tu tutor de ${m}` },
    buho: { hombre: true, rol: "Tutor", a: "al búho sabio", soy: (m) => `Soy el búho sabio, tu tutor de ${m}` },
  };
  const personaDe = (a) => PERSONAS[a] || ELLA;
  const caraDe = (a) => IMG + AVATARES[a in AVATARES && a !== "sin" ? a : "amelia"] + "cara.webp";
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /* párrafos y listas con «-» (también listas que siguen a una línea de texto, sin línea en blanco) */
  const formato = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").split(/\n{2,}/).map((p) => {
    let html = "", texto = [], items = [];
    const cerrar = () => {
      if (texto.length) { html += `<p>${texto.join("<br>")}</p>`; texto = []; }
      if (items.length) { html += `<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`; items = []; }
    };
    p.split("\n").forEach((l) => {
      if (/^\s*[-•]\s+/.test(l)) { if (texto.length) cerrar(); items.push(l.replace(/^\s*[-•]\s+/, "")); }
      else { if (items.length) cerrar(); texto.push(l); }
    });
    cerrar();
    return html;
  }).join("");
  /* texto para leer en voz alta: sin listas, símbolos ni markdown */
  const paraDecir = (t) => String(t || "").replace(/\*\*/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/[=*/^_|<>#]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, 600);

  function estilo() {
    if (document.getElementById("tutoraEstilo")) return;
    const s = document.createElement("style");
    s.id = "tutoraEstilo";
    s.textContent = `
      .tu-boton{position:fixed;right:18px;bottom:18px;z-index:60;border:0;border-radius:999px;padding:6px 18px 6px 6px;background:linear-gradient(135deg,#0d1b3d,#1f3f7a);
        color:#fff;font-weight:700;font-size:15px;box-shadow:0 10px 28px rgba(13,27,61,.4);display:flex;align-items:center;gap:10px;cursor:pointer}
      .tu-boton img{width:44px;height:44px;border-radius:50%;border:2px solid #7cc4ff;box-shadow:0 0 12px rgba(124,196,255,.6);object-fit:cover}
      .tu-panel{position:fixed;right:18px;bottom:18px;z-index:61;width:min(410px,calc(100vw - 24px));height:min(680px,calc(100vh - 36px));background:#fff;border-radius:18px;
        box-shadow:0 20px 50px rgba(13,27,61,.4);display:flex;flex-direction:column;overflow:hidden;font-family:"Segoe UI",system-ui,Roboto,Arial,sans-serif}
      .tu-panel.pagina{position:static;width:100%;max-width:1060px;height:calc(100vh - 40px);margin:20px auto;box-shadow:0 10px 30px rgba(13,27,61,.18)}
      .tu-chat{flex:1;min-height:0;display:flex;flex-direction:column}
      .tu-escena{position:relative;flex:none;height:230px;background:#0b1634;overflow:hidden;user-select:none}
      .tu-cuerpo{position:absolute;inset:0;animation:tuRespira 5.5s ease-in-out infinite;transform-origin:50% 80%}
      .tu-cuerpo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 22%;pointer-events:none}
      .tu-cuerpo img.boca{opacity:0;-webkit-mask-image:radial-gradient(ellipse 15% 9% at 50% 54.5%,#000 62%,transparent 100%);mask-image:radial-gradient(ellipse 15% 9% at 50% 54.5%,#000 62%,transparent 100%)}
      .tu-cuerpo img.ojos{opacity:0;-webkit-mask-image:radial-gradient(ellipse 27% 8% at 49.7% 36.4%,#000 62%,transparent 100%);mask-image:radial-gradient(ellipse 27% 8% at 49.7% 36.4%,#000 62%,transparent 100%)}
      .tu-cuerpo img.ver{opacity:1}
      .tu-cuerpo img.capa{opacity:0}.tu-cuerpo img.capa.ver{opacity:1}
      /* dibujos: plano más abierto (el personaje entero, más pequeño, apoyado abajo) sobre el mismo azul de su fondo */
      .tu-escena.dibujo{background:#09235d}
      .tu-escena .tu-cuerpo.dibujo{animation:none!important;container-type:size}
      .tu-fig{position:absolute;left:50%;bottom:0;width:90%;width:min(165cqw,150cqh);aspect-ratio:16/9;transform:translateX(-50%);
        -webkit-mask-image:linear-gradient(to right,transparent,#000 9%,#000 91%,transparent),linear-gradient(to bottom,transparent,#000 12%);
        -webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent,#000 9%,#000 91%,transparent),linear-gradient(to bottom,transparent,#000 12%);mask-composite:intersect}
      .tu-cabeza{position:absolute;inset:0;transform-origin:50% 92%;will-change:transform}
      .tu-cuerpo .tu-fig img{object-fit:fill}
      .tu-cuerpo img.capa{transition:opacity 70ms linear}
      .tu-sincara{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,#1f3f7a,#0b1634 70%)}
      .tu-sincara span{width:104px;height:104px;border-radius:50%;background:#0d1b3d;border:3px solid #7cc4ff;display:flex;align-items:center;justify-content:center;
        color:#fff;font:800 44px/1 "Segoe UI",system-ui,sans-serif;box-shadow:0 0 24px rgba(124,196,255,.55);transition:transform .08s}
      .tu-sincara span b{color:#f2c14e}
      @keyframes tuRespira{0%,100%{transform:scale(1) translateY(0)}50%{transform:scale(1.012) translateY(-1px)}}
      .tu-escena.habla .tu-cuerpo{animation:tuHabla 2.6s ease-in-out infinite}
      @keyframes tuHabla{0%,100%{transform:scale(1.005) rotate(0)}30%{transform:scale(1.012) rotate(-.4deg)}70%{transform:scale(1.008) rotate(.35deg)}}
      .tu-chispa{position:absolute;width:5px;height:5px;border-radius:50%;background:#7cc4ff;box-shadow:0 0 8px 2px rgba(124,196,255,.7);opacity:.0;animation:tuChispa 7s linear infinite}
      @keyframes tuChispa{0%{opacity:0;transform:translateY(20px)}15%{opacity:.8}85%{opacity:.6}100%{opacity:0;transform:translateY(-120px)}}
      .tu-aro{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 0 rgba(124,196,255,0);transition:box-shadow .4s}
      .tu-escena.piensa .tu-aro{animation:tuPiensa 1.4s ease-in-out infinite}
      .tu-escena.escucha .tu-aro{box-shadow:inset 0 0 0 3px rgba(74,222,128,.85),inset 0 0 40px rgba(74,222,128,.35)}
      @keyframes tuPiensa{50%{box-shadow:inset 0 0 0 3px rgba(124,196,255,.9),inset 0 0 50px rgba(124,196,255,.45)}}
      .tu-rotulo{position:absolute;left:12px;bottom:10px;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.6)}
      .tu-rotulo b{display:block;font-size:17px}.tu-rotulo b span{color:#f2c14e}.tu-rotulo small{font-size:12px;opacity:.9}
      /* sombra detrás del nombre: se lee también sobre ropa clara */
      .tu-escena.dibujo .tu-rotulo{isolation:isolate}.tu-escena.dibujo .tu-rotulo::before{content:"";position:absolute;z-index:-1;inset:-26px -60px -24px -24px;background:radial-gradient(ellipse 75% 85% at 22% 70%,rgba(9,24,66,.88) 35%,rgba(9,24,66,0) 100%)}
      .tu-estado{display:inline-block;margin-top:3px;font-size:11.5px;background:rgba(13,27,61,.7);border:1px solid rgba(124,196,255,.5);border-radius:999px;padding:1px 9px}
      .tu-ctrl{position:absolute;top:10px;right:10px;display:flex;gap:6px}
      .tu-ctrl button{background:rgba(13,27,61,.55);border:1px solid rgba(255,255,255,.25);color:#fff;border-radius:10px;min-width:34px;height:32px;font-size:16px;cursor:pointer;backdrop-filter:blur(4px)}
      .tu-msgs{flex:1;overflow-y:auto;padding:14px;background:#f4f6fb;display:flex;flex-direction:column;gap:10px}
      .tu-m{max-width:88%;padding:10px 13px;border-radius:14px;font-size:14.5px;line-height:1.5;position:relative}
      .tu-m p{margin:0 0 6px}.tu-m p:last-child{margin:0}.tu-m ul{margin:4px 0;padding-left:18px}
      .tu-m.yo{align-self:flex-end;background:#1f3f7a;color:#fff;border-bottom-right-radius:4px}
      .tu-m.ella{align-self:flex-start;background:#fff;border:1px solid #e3e7f0;border-bottom-left-radius:4px;color:#1b2440}
      .tu-m.fuera{border-color:#f2c14e;background:#fffbeb}
      .tu-m.tuaviso{align-self:center;background:transparent;color:#5f6b85;font-size:12.5px;text-align:center;padding:2px 8px}
      .tu-figs{display:flex;gap:8px;margin:8px 0 2px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}
      .tu-fg{flex:0 0 auto;width:min(230px,78%);margin:0;scroll-snap-align:start;border:1px solid #d5deee;border-radius:12px;overflow:hidden;background:#f8fafc}
      .tu-fg button{display:block;width:100%;height:150px;padding:0;border:0;background:#eef2f9;cursor:zoom-in}
      .tu-fg img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 0}
      .tu-fg figcaption{font-size:12px;line-height:1.35;color:#42506d;padding:6px 9px}
      .tu-visor{position:fixed;inset:0;z-index:90;background:rgba(8,14,32,.93);display:flex;flex-direction:column;font-family:"Segoe UI",system-ui,Roboto,Arial,sans-serif}
      .tu-visor header{display:flex;align-items:center;gap:10px;color:#fff;padding:10px 14px;font-size:14px}
      .tu-visor header span{flex:1;min-width:0}
      .tu-visor header button{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:10px;min-width:44px;height:44px;font-size:17px;cursor:pointer}
      .tu-visor header button:disabled{opacity:.35}
      .tu-visor>div{flex:1;min-height:0;overflow:auto;display:flex;padding:0 10px 14px}
      .tu-visor>div img{margin:auto;max-width:min(100%,900px);height:auto;border-radius:8px;cursor:zoom-in}
      .tu-visor>div img.grande{max-width:none;width:max(190%,1500px);margin:0;cursor:zoom-out}
      .tu-oir{border:0;background:none;color:#1f3f7a;font-size:12.5px;cursor:pointer;padding:4px 0 0;font-weight:600}
      .tu-escribiendo{display:inline-flex;gap:4px}.tu-escribiendo i{width:7px;height:7px;border-radius:50%;background:#94a3b8;animation:tuP 1s infinite}
      .tu-escribiendo i:nth-child(2){animation-delay:.15s}.tu-escribiendo i:nth-child(3){animation-delay:.3s}
      @keyframes tuP{50%{opacity:.25;transform:translateY(-3px)}}
      .tu-sug{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}.tu-sug button{border:1px solid #cfd8ea;background:#fff;border-radius:999px;padding:6px 11px;font-size:13px;cursor:pointer;color:#1d4e89}
      .tu-pie{display:flex;gap:8px;padding:10px;border-top:1px solid #e3e7f0;background:#fff;align-items:flex-end}
      .tu-pie textarea{flex:1;resize:none;border:1px solid #cfd8ea;border-radius:12px;padding:9px 11px;font:inherit;font-size:14.5px;max-height:110px;min-height:40px;box-sizing:border-box}
      .tu-pie button{border:0;border-radius:12px;background:#0d1b3d;color:#fff;height:40px;padding:0 15px;font-weight:700;cursor:pointer;font-size:14.5px}
      .tu-pie button.mic{background:#e8eefb;color:#0d1b3d;font-size:18px;padding:0 12px}
      .tu-pie button.mic.on{background:#16a34a;color:#fff;animation:tuMic 1s ease-in-out infinite}
      @keyframes tuMic{50%{box-shadow:0 0 0 6px rgba(22,163,74,.25)}}
      .tu-pie button:disabled{opacity:.5}
      .tu-nota{font-size:11.5px;color:#5f6b85;text-align:center;padding:0 10px 8px;background:#fff}
      @media (min-width:820px){
        .tu-panel.pagina{flex-direction:row}
        .tu-panel.pagina .tu-escena{height:auto;width:42%;max-width:440px}
        .tu-panel.pagina .tu-rotulo{bottom:18px;left:18px}.tu-panel.pagina .tu-rotulo b{font-size:22px}
      }
      @media (max-height:640px){.tu-panel:not(.pagina) .tu-escena{height:170px}}
      @media (prefers-reduced-motion:reduce){.tu-cuerpo,.tu-chispa{animation:none!important}.tu-cuerpo img.capa{transition:none}}`;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------ la cara: parpadeo y boca */
  function crearCara(escena, avatar) {
    const cuerpo = escena.querySelector(".tu-cuerpo");
    if (avatar === "sin") {                        // sin cara: el logo late con la voz
      cuerpo.style.animation = "none";
      cuerpo.innerHTML = `<div class="tu-sincara"><span>A<b>I</b></span></div>`;
      const logo = cuerpo.querySelector("span");
      return { ponBoca: (n) => { logo.style.transform = `scale(${1 + n * 0.06})`; }, cerrar: () => {} };
    }
    const dir = AVATARES[avatar] || AVATARES.amelia;
    cuerpo.classList.add("dibujo");
    escena.classList.add("dibujo");
    cuerpo.innerHTML = `<div class="tu-fig"><div class="tu-cabeza"></div></div>`;
    const cabeza = cuerpo.querySelector(".tu-cabeza");
    const capa = (archivo, clase) => {
      const i = new Image(); i.src = IMG + dir + archivo; i.alt = ""; if (clase) i.className = clase; cabeza.appendChild(i); return i;
    };
    capa("base.webp");
    const media = capa("media.webp", "capa"), abierta = capa("abierta.webp", "capa"), ojos = capa("parpadeo.webp", "capa");
    let boca = 0, energia = 0;                      // boca: 0 cerrada, 1 media, 2 abierta; energia: cuánto «habla» ahora
    const ponBoca = (n) => {
      if (n === 2 && boca < 2 && Math.random() < 0.22) mov.asiente = Math.min(1, mov.asiente + 0.55);   // énfasis en algunas sílabas
      energia = energia * 0.7 + n * 0.15;
      if (n === boca) return;
      boca = n; media.classList.toggle("ver", n === 1); abierta.classList.toggle("ver", n === 2);
    };
    let vivo = true;
    /* parpadeo con ritmo humano: a veces doble, a veces más lento, y casi siempre al empezar a hablar */
    const pestanear = (dur) => { ojos.classList.add("ver"); setTimeout(() => ojos.classList.remove("ver"), dur); };
    (function parpadear() {
      if (!vivo) return;
      pestanear(90 + Math.random() * 70);
      if (Math.random() < 0.18) setTimeout(() => pestanear(90), 260);
      setTimeout(parpadear, 2200 + Math.random() * 4200);
    })();
    /* movimiento de la cabeza: varias ondas lentas que no se repiten (nada de vaivén fijo), y gestos según lo que hace:
       al hablar se mueve un poco más y asiente en algunas sílabas; al pensar inclina la cabeza y mira hacia arriba;
       al escuchar se acerca un poquito; al terminar de hablar asiente una vez */
    const mov = { rot: 0, x: 0, y: 0, esc: 1, asiente: 0, antes: "" };
    const fase = [0, 1, 2, 3, 4].map(() => Math.random() * 6.28);
    const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const suave = (a, b, k) => a + (b - a) * k;
    function cuadro(ms) {
      if (!vivo) return;
      if (cabeza.isConnected) mov.visto = true; else if (mov.visto) { vivo = false; return; }
      const t = ms / 1000;
      const modo = escena.classList.contains("habla") ? "habla" : escena.classList.contains("piensa") ? "piensa" : escena.classList.contains("escucha") ? "escucha" : "";
      if (mov.antes === "habla" && modo !== "habla") mov.asiente = 1;              // cierra la frase con un gesto
      if (modo === "habla" && mov.antes !== "habla") pestanear(110);
      mov.antes = modo;
      const amp = modo === "habla" ? 1.25 + energia * 0.4 : 0.6;
      const ola = Math.sin(t * 0.41 + fase[0]) * 0.6 + Math.sin(t * 0.97 + fase[1]) * 0.3 + Math.sin(t * 1.73 + fase[2]) * 0.1;
      const sube = Math.sin(t * 0.53 + fase[3]) * 0.6 + Math.sin(t * 1.31 + fase[4]) * 0.4;
      const obj = {
        rot: ola * amp + (modo === "piensa" ? 3.2 : modo === "escucha" ? -1.4 : 0),
        x: ola * amp * 1.6,
        y: sube * amp * 1.4 + (modo === "piensa" ? -5 : 0) + mov.asiente * 4,
        esc: 1 + Math.sin(t * 1.15) * 0.005 + (modo === "escucha" ? 0.02 : 0),
      };
      const k = modo === "piensa" || mov.antes === "piensa" ? 0.05 : 0.09;
      mov.rot = suave(mov.rot, obj.rot, k); mov.x = suave(mov.x, obj.x, k); mov.y = suave(mov.y, obj.y, 0.14); mov.esc = suave(mov.esc, obj.esc, 0.06);
      mov.asiente *= 0.9; energia *= 0.97;
      cabeza.style.transform = `translate(${mov.x.toFixed(2)}px,${mov.y.toFixed(2)}px) rotate(${mov.rot.toFixed(2)}deg) scale(${mov.esc.toFixed(4)})`;
      requestAnimationFrame(cuadro);
    }
    if (!quieto) requestAnimationFrame(cuadro);
    for (let i = 0; i < 7; i++) {                   // chispas de luz que suben por el fondo
      const c = document.createElement("i");
      c.className = "tu-chispa";
      const lado = i % 2 ? 4 + Math.random() * 16 : 80 + Math.random() * 16;   // a los costados: nunca sobre la cara
      c.style.left = lado + "%"; c.style.top = (35 + Math.random() * 55) + "%";
      c.style.animationDelay = (-Math.random() * 7) + "s"; c.style.animationDuration = (6 + Math.random() * 4) + "s";
      escena.insertBefore(c, escena.querySelector(".tu-aro"));
    }
    return { ponBoca, cerrar: () => { vivo = false; } };
  }

  /* ------------------------------------------------------------ voces */
  const VOZ_HOMBRE = /[aá]lvaro|\b(jorge|pablo|ra[uú]l|marcelo|gonzalo|diego|carlos|juan|enrique|miguel|andr[eé]s|alonso|tom[aá]s|lorenzo|mateo|javier|emilio|luciano|manuel|alex|rodrigo|v[ií]ctor|mario|roberto|sebasti[aá]n|federico|eddy|reed|rocko|grandpa|abuelo|male|hombre|masculin[oa])\b|es-us-x-es[df]|es-es-x-ee[df]/i;
  /* la mejor voz en español del equipo para esa cara: {voz, deHombre}. Si el equipo no tiene voz de hombre, devuelve la
     que haya y quien habla baja el tono */
  function elegirVoz(hombre) {
    if (!("speechSynthesis" in window)) return null;
    const vs = speechSynthesis.getVoices().filter((v) => /^es([-_]|$)/i.test(v.lang));
    if (!vs.length) return null;
    const punto = (v) => (VOZ_HOMBRE.test(v.name) === !!hombre ? 100 : 0) + (/natural|online|neural|wavenet/i.test(v.name) ? 40 : 0) + (/google/i.test(v.name) ? 20 : 0)
      + (/(bo|419|us|mx|ar|co|pe|cl)$/i.test(v.lang.replace("_", "-")) ? 15 : 0)
      + (!hombre && /dalia|elena|helena|sabina|paulina|m[oó]nica|laura|lupe|paloma|camila|valentina|ximena|female|mujer/i.test(v.name) ? 10 : 0)
      + (v.localService ? 0 : 3);
    const voz = vs.sort((a, b) => punto(b) - punto(a))[0];
    return { voz, deHombre: VOZ_HOMBRE.test(voz.name) };
  }
  if ("speechSynthesis" in window) speechSynthesis.getVoices();   // el navegador las carga de a poco: que estén listas al hablar

  /* opciones: { nube, codigo, token(), nombre(), materia, estado: {activa, pausada, voz}, pagina: elemento o null, alSinRegistro() } */
  function montar(op) {
    estilo();
    const clave = "tutora.historial." + (op.codigo || "");
    const claveSonido = "tutora.sonido";
    const yo = personaDe(avatarDe(op)), materia = op.materia || "la materia";
    let hist = [];
    try { hist = JSON.parse(sessionStorage.getItem(clave) || "[]"); } catch (e) { hist = []; }
    let panel = null, boton = null, ocupado = false, cara = null, escena = null;
    let sonido = localStorage.getItem(claveSonido) !== "0";
    const natural = () => !!(op.estado && op.estado.voz === "natural");
    let actx = null, fuente = null, hablando = false, animar = 0, reco = null;

    async function nube(ruta, datos) {
      const r = await fetch(op.nube + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.mensaje || "No hay conexión. Intenta de nuevo."), { codigo: j.error });
      return j;
    }
    const guardarHist = () => { try { sessionStorage.setItem(clave, JSON.stringify(hist.slice(-20))); } catch (e) { /* nada */ } };

    function estado(clase, texto) {
      if (!escena) return;
      escena.classList.remove("piensa", "escucha", "habla");
      if (clase) escena.classList.add(clase);
      escena.querySelector(".tu-estado").textContent = texto || (sonido ? "Te escucho y te respondo" : "Sonido apagado: lee mis respuestas");
    }

    function agregar(tipo, html) {
      const m = document.createElement("div");
      m.className = "tu-m " + tipo;
      m.innerHTML = html;
      panel.querySelector(".tu-msgs").appendChild(m);
      m.scrollIntoView({ block: "end", behavior: "smooth" });
      return m;
    }

    /* ---------------- hablar */
    function callar() {
      clearInterval(animar);
      if (fuente) { try { fuente.stop(); } catch (e) { /* ya paró */ } fuente = null; }
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      hablando = false;
      if (cara) cara.ponBoca(0);
      estado("");
      actualizarCtrl();
    }
    /* el navegador solo deja sonar después de un toque: se "despierta" el audio en el mismo clic */
    function despertar() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC && !actx) actx = new AC();
        if (actx && actx.state === "suspended") actx.resume();
      } catch (e) { actx = null; }
      if (!natural() && "speechSynthesis" in window && !despertar.hecho) {
        const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); despertar.hecho = true;
      }
    }
    /* la boca se mueve con un reloj (no con cuadros de animación: así sigue aunque el navegador ahorre energía) */
    function bocaConVolumen(analizador) {
      const datos = new Uint8Array(analizador.fftSize);
      let nivelSuave = 0;
      clearInterval(animar);
      animar = setInterval(() => {
        analizador.getByteTimeDomainData(datos);
        let s = 0;
        for (let i = 0; i < datos.length; i++) { const v = (datos[i] - 128) / 128; s += v * v; }
        nivelSuave = nivelSuave * 0.4 + Math.sqrt(s / datos.length) * 0.6;
        /* con un poco de «histéresis»: la boca no salta entre dos formas por cambios mínimos de volumen */
        const b = bocaConVolumen.b || 0;
        const n = b === 2 ? (nivelSuave < 0.065 ? 1 : 2) : b === 1 ? (nivelSuave < 0.02 ? 0 : nivelSuave > 0.095 ? 2 : 1) : (nivelSuave > 0.03 ? (nivelSuave > 0.095 ? 2 : 1) : 0);
        bocaConVolumen.b = n;
        cara.ponBoca(n);
      }, 70);
    }
    /* voz del celular: no se puede medir su volumen, así que la boca sigue un ritmo de sílabas */
    function bocaSimulada() {
      /* sílabas de largo variable y pausas cortas entre palabras, como al hablar de verdad */
      let quedan = 0, sil = 0;
      clearInterval(animar);
      animar = setInterval(() => {
        if (quedan-- > 0) return;
        if (++sil > 2 + Math.random() * 4) { sil = 0; cara.ponBoca(0); quedan = Math.random() < 0.25 ? 2 : 1; return; }
        cara.ponBoca(Math.random() < 0.55 ? 2 : 1); quedan = Math.random() < 0.4 ? 1 : 0;
      }, 70);
      return () => { clearInterval(animar); cara.ponBoca(0); };
    }
    async function tocarAudio(buf) {
      if (!actx) throw new Error("sin audio");
      const audio = await actx.decodeAudioData(buf.slice(0));
      callar();
      const src = actx.createBufferSource(), an = actx.createAnalyser();
      an.fftSize = 512;
      src.buffer = audio; src.connect(an); an.connect(actx.destination);
      fuente = src; hablando = true; estado("habla", "Hablando… (toca mi cara para callarme)"); actualizarCtrl();
      bocaConVolumen(an);
      src.onended = () => { if (fuente === src) { fuente = null; callar(); } };
      src.start();
    }
    function hablarNavegador(texto) {
      if (!("speechSynthesis" in window) || !texto) return false;
      callar();
      const u = new SpeechSynthesisUtterance(texto);
      const el = elegirVoz(yo.hombre);
      if (el) { u.voice = el.voz; u.lang = el.voz.lang; } else u.lang = "es-419";
      u.rate = yo.hombre ? 0.98 : 1.02;
      u.pitch = !yo.hombre ? 1.05 : el && el.deHombre ? 0.95 : 0.65;   // sin voz de hombre en el equipo: la que haya, más grave
      let parar = null;
      u.onstart = () => { hablando = true; estado("habla", "Hablando… (toca mi cara para callarme)"); actualizarCtrl(); parar = bocaSimulada(); };
      u.onend = u.onerror = () => { if (parar) parar(); hablando = false; estado(""); actualizarCtrl(); };
      speechSynthesis.speak(u);
      return true;
    }
    /* dice una respuesta: con la voz natural (nube) si el docente la eligió; si falla, con la del celular */
    async function decir(texto, { saludo = false, audio = null } = {}) {
      if (!sonido) return null;
      if (natural()) {
        try {
          let buf = audio;
          if (!buf) {
            estado("piensa", "Preparando mi voz…");
            const r = await fetch(op.nube + "/tutora/voz", { method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token: op.token(), saludo }) });
            if (!r.ok) throw new Error("voz");
            buf = await r.arrayBuffer();
          }
          await tocarAudio(buf);
          return buf;
        } catch (e) { estado(""); /* sigue con la voz del celular */ }
      }
      hablarNavegador(paraDecir(texto));
      return null;
    }

    /* ---------------- micrófono */
    const RECO = window.SpeechRecognition || window.webkitSpeechRecognition;
    function escuchar() {
      if (!RECO) return;
      if (reco) { reco.stop(); return; }
      callar(); despertar();
      const ta = panel.querySelector("textarea"), mic = panel.querySelector(".mic");
      reco = new RECO();
      const idioma = (navigator.language || "").toLowerCase().startsWith("es") ? navigator.language : "es-BO";
      reco.lang = idioma; reco.interimResults = true; reco.continuous = false; reco.maxAlternatives = 1;
      let final = "";
      reco.onresult = (ev) => {
        let provisional = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) final += ev.results[i][0].transcript; else provisional += ev.results[i][0].transcript;
        }
        ta.value = (final + " " + provisional).trim();
      };
      reco.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") agregar("tuaviso", "🎤 Tu navegador no dio permiso al micrófono. Puedes escribir tu pregunta.");
      };
      reco.onend = () => {
        reco = null; mic.classList.remove("on"); estado("");
        if (ta.value.trim().length >= 3) { if (!sonido) { sonido = true; localStorage.setItem(claveSonido, "1"); actualizarCtrl(); } enviar(); }
      };
      mic.classList.add("on"); estado("escucha", "Te escucho… habla y espera un momento");
      try { reco.start(); } catch (e) { reco = null; mic.classList.remove("on"); estado(""); }
    }

    function actualizarCtrl() {
      if (!panel) return;
      const b = panel.querySelector("[data-sonido]");
      b.textContent = hablando ? "⏹" : sonido ? "🔊" : "🔇";
      b.title = hablando ? "Callar" : sonido ? "Apagar el sonido" : "Encender el sonido";
    }

    function abrir() {
      despertar();
      if (panel) { panel.style.display = "flex"; if (boton) boton.style.display = "none"; panel.querySelector("textarea").focus(); return; }
      panel = document.createElement("div");
      panel.className = "tu-panel" + (op.pagina ? " pagina" : "");
      panel.innerHTML = `<div class="tu-escena" title="Toca para callar la voz"><div class="tu-cuerpo"></div><div class="tu-aro"></div>
          <div class="tu-rotulo"><b>Amel<span>IA</span></b><small>${yo.rol} de ${esc(materia)}</small><br><span class="tu-estado"></span></div>
          <div class="tu-ctrl"><button data-sonido></button>${op.pagina ? "" : `<button title="Cerrar" data-cerrar>×</button>`}</div></div>
        <div class="tu-chat"><div class="tu-msgs"></div>
        <div class="tu-pie">${RECO ? `<button class="mic" title="Háblale" data-mic>🎤</button>` : ""}<textarea rows="1" placeholder="${RECO ? "Escribe o toca 🎤…" : "Escribe tu pregunta sobre la materia…"}" maxlength="600"></textarea><button data-enviar>Enviar</button></div>
        <div class="tu-nota">Responde solo con el material de tu docente. Puede equivocarse: ante la duda, pregunta en clase.</div></div>`;
      (op.pagina || document.body).appendChild(panel);
      escena = panel.querySelector(".tu-escena");
      cara = crearCara(escena, avatarDe(op));
      estado("");
      actualizarCtrl();
      if (boton) boton.style.display = "none";
      const cerrar = panel.querySelector("[data-cerrar]");
      if (cerrar) cerrar.onclick = (e) => { e.stopPropagation(); callar(); if (reco) reco.abort(); panel.style.display = "none"; if (boton) boton.style.display = "flex"; };
      panel.querySelector("[data-sonido]").onclick = (e) => {
        e.stopPropagation();
        if (hablando) { callar(); return; }
        sonido = !sonido; localStorage.setItem(claveSonido, sonido ? "1" : "0"); estado(""); actualizarCtrl();
      };
      escena.onclick = () => { if (hablando) callar(); };
      const ta = panel.querySelector("textarea"), env = panel.querySelector("[data-enviar]");
      ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(110, ta.scrollHeight) + "px"; });
      ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } });
      env.onclick = enviar;
      if (RECO) panel.querySelector("[data-mic]").onclick = escuchar;
      const nombre = ((op.nombre && op.nombre()) || "").split(" ")[0];
      const hola = `¡Hola${nombre ? " " + nombre : ""}! ${yo.soy(materia)}. Pregúntame lo que no entendiste del libro o de las clases y te lo explico paso a paso.`;
      agregar("ella", formato(hola));
      if (op.estado && op.estado.pausada) agregar("tuaviso", `⏸️ ${yo.hombre ? "El tutor" : "La tutora"} está en pausa por ahora (por ejemplo, durante un examen).`);
      hist.forEach((h) => { agregar("yo", esc(h.p)); respuestaEn(agregar("ella" + (h.f ? " fuera" : ""), ""), h.r, h.d, null, h.i); });
      if (!hist.length) {
        const sug = agregar("tuaviso", `<div class="tu-sug"><button>Explícame el tema más importante</button><button>Dame un ejemplo con números</button><button>¿Qué error es frecuente?</button></div>`);
        sug.querySelectorAll("button").forEach((b) => { b.onclick = () => { ta.value = b.textContent; sug.remove(); enviar(); }; });
      }
      /* saluda en voz alta una vez por sesión (el clic que abrió la tutora permite el sonido) */
      const claveSaludo = "tutora.saludo." + (op.codigo || "");
      if (!sessionStorage.getItem(claveSaludo) && !(op.estado && op.estado.pausada) && op.token()) {
        sessionStorage.setItem(claveSaludo, "1");
        decir(`¡Hola${nombre ? " " + nombre : ""}! ${yo.soy(materia)}. ¿Qué quieres repasar hoy?`, { saludo: true });
      }
      ta.focus();
    }

    /* imágenes de la clase (infografía o fotos de la pizarra): miniaturas que se abren en grande */
    function figuras(m, imagenes) {
      const todas = (Array.isArray(imagenes) ? imagenes : []).flatMap((x) => (x.urls || []).filter((u) => /^https?:\/\//.test(u)).map((u, i, l) => ({ u,
        t: `${x.tipo === "pizarra" ? `📷 Pizarra${l.length > 1 ? ` ${i + 1} de ${l.length}` : ""}` : "🖼️ Infografía"} · clase del ${x.fecha || ""}` })));
      if (!todas.length) return;
      const tira = document.createElement("div");
      tira.className = "tu-figs";
      todas.forEach((x, i) => {
        const f = document.createElement("figure");
        f.className = "tu-fg";
        f.innerHTML = `<button title="Ver en grande"><img src="${esc(x.u)}" alt="${esc(x.t)}" loading="lazy"></button><figcaption>${esc(x.t)}</figcaption>`;
        f.querySelector("img").onerror = () => { f.remove(); if (!tira.children.length) tira.remove(); };   // el docente la quitó
        f.querySelector("button").onclick = () => visor(todas, i);
        tira.appendChild(f);
      });
      m.insertBefore(tira, m.querySelector(".tu-oir"));
    }
    function visor(lista, n) {
      const v = document.createElement("div"), antes = document.activeElement;
      v.className = "tu-visor";
      v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", "Imagen de la clase");
      v.innerHTML = `<header><span></span>${lista.length > 1 ? `<button data-a title="Anterior">‹</button><button data-s title="Siguiente">›</button>` : ""}<button data-x title="Cerrar">×</button></header><div><img alt=""></div>`;
      const img = v.querySelector("img"), q = (x) => v.querySelector(`[data-${x}]`);
      const ir = (k) => {
        n = k; img.className = ""; img.src = lista[n].u; img.alt = lista[n].t; v.querySelector("span").textContent = lista[n].t;
        if (q("a")) { q("a").disabled = n === 0; q("s").disabled = n === lista.length - 1; }
      };
      const cerrar = () => { document.removeEventListener("keydown", tecla, true); v.remove(); if (antes && antes.focus) antes.focus(); };
      const tecla = (e) => {
        if (e.key === "Escape") { e.stopPropagation(); cerrar(); }
        else if (e.key === "ArrowLeft" && n > 0) ir(n - 1);
        else if (e.key === "ArrowRight" && n < lista.length - 1) ir(n + 1);
      };
      document.addEventListener("keydown", tecla, true);
      if (q("a")) { q("a").onclick = () => ir(n - 1); q("s").onclick = () => ir(n + 1); }
      q("x").onclick = cerrar;
      img.onclick = () => img.classList.toggle("grande");
      img.parentElement.onclick = (e) => { if (e.target !== img) cerrar(); };
      document.body.appendChild(v); ir(n); q("x").focus();
    }

    /* pinta una respuesta con su botón «Escuchar» */
    function respuestaEn(m, texto, hablado, audio, imagenes) {
      m.innerHTML = formato(texto) + `<button class="tu-oir">🔊 Escuchar</button>`;
      figuras(m, imagenes);
      let buf = audio;
      m.querySelector(".tu-oir").onclick = async () => {
        despertar();
        if (!sonido) { sonido = true; localStorage.setItem(claveSonido, "1"); actualizarCtrl(); }
        if (natural() && buf) { await tocarAudio(buf).catch(() => hablarNavegador(paraDecir(hablado || texto))); return; }
        hablarNavegador(paraDecir(hablado || texto));
      };
      return (b) => { buf = b; };
    }

    async function enviar() {
      if (ocupado) return;
      const ta = panel.querySelector("textarea"), env = panel.querySelector("[data-enviar]");
      const p = ta.value.trim();
      if (p.length < 3) return;
      const token = op.token();
      if (!token) { if (op.alSinRegistro) op.alSinRegistro(); return; }
      despertar(); callar();
      const sug = panel.querySelector(".tu-sug");
      if (sug) sug.parentElement.remove();
      ocupado = true; env.disabled = true; ta.value = ""; ta.style.height = "auto";
      agregar("yo", esc(p));
      const espera = agregar("ella", `<span class="tu-escribiendo"><i></i><i></i><i></i></span>`);
      estado("piensa", "Pensando…");
      try {
        const r = await nube("/tutora", { token, pregunta: p, imagenes: true, historial: hist.slice(-3).map((h) => ({ p: h.p, r: h.r })) });
        espera.className = "tu-m ella" + (r.en_material ? "" : " fuera");
        const guardarAudio = respuestaEn(espera, r.respuesta, r.decir, null, r.imagenes);
        espera.scrollIntoView({ block: "end", behavior: "smooth" });
        hist.push({ p, r: r.respuesta, d: r.decir || "", f: !r.en_material, i: r.imagenes || [] }); guardarHist();
        if (r.quedan != null && r.quedan <= 3) agregar("tuaviso", r.quedan > 0 ? `Te quedan ${r.quedan} pregunta${r.quedan === 1 ? "" : "s"} por hoy.` : "Llegaste al límite de preguntas de hoy.");
        estado("");
        decir(r.decir || r.respuesta).then((b) => { if (b) guardarAudio(b); });
      } catch (e) {
        espera.className = "tu-m tuaviso";
        espera.textContent = (e.codigo === "pausa" ? "⏸️ " : "⚠️ ") + e.message;
        estado("");
        if (e.codigo === "sin_registro" && op.alSinRegistro) op.alSinRegistro();
      }
      ocupado = false; env.disabled = false;
      if (!("ontouchstart" in window)) ta.focus();
    }

    if (op.pagina) { abrir(); return { abrir }; }
    boton = document.createElement("button");
    boton.className = "tu-boton";
    boton.innerHTML = `<img src="${caraDe(avatarDe(op))}" alt=""> Pregúntale ${yo.a}`;
    boton.onclick = abrir;
    document.body.appendChild(boton);
    return { abrir };
  }

  window.TutoraAmelIA = { montar, caraDe, personaDe };
})();
