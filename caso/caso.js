/* Motor de los «Casos con decisiones» (Calificador IA). Una historia por etapas: en cada una un personaje plantea una
   situación y el estudiante elige; cada opción tiene puntos fijos, consecuencias, un cálculo que la explica y efectos en
   los indicadores (caja, mercado, reputación…). Sin azar: la nota = puntos del camino ÷ puntos del mejor camino × 100.
   Uso: Caso.crear(raiz, CASO, { modo: "equipo", equipo, inicio: "nodo", reanudar: [opciones], alDecidir(i, r), alTerminar(r) })
   Diseñado por Lic. Salvador Ortega Pardo. */
(function () {
  "use strict";
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const rico = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  const miles = (n) => Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const formato = (f, v) => f === "bs" ? `${v < 0 ? "−" : ""}Bs ${miles(v)}` : f === "pct" ? `${Math.round(v * 10) / 10} %` : `${Math.round(v * 10) / 10}`;
  const calidad = (p, max) => max <= 0 ? "buena" : p >= max * 0.8 ? "buena" : p >= max * 0.35 ? "regular" : "mala";
  const SELLO = { buena: "✓ Buena decisión", regular: "≈ Decisión regular", mala: "✗ Decisión riesgosa" };

  /* Mejor puntaje y cantidad de decisiones desde un nodo (protegido contra ciclos). */
  function maximo(C, id = C.inicio, visto = {}) {
    const n = C.nodos[id];
    if (!n || visto[id]) return 0;
    const v = { ...visto, [id]: 1 };
    return Math.max(0, ...n.opciones.map((o) => (+o.puntos || 0) + maximo(C, o.siguiente, v)));
  }
  function etapas(C, id = C.inicio, visto = {}) {
    const n = C.nodos[id];
    if (!n || visto[id]) return 0;
    const v = { ...visto, [id]: 1 };
    return 1 + Math.max(0, ...n.opciones.map((o) => etapas(C, o.siguiente, v)));
  }

  function crear(raiz, C, op = {}) {
    const IND = (C.indicadores || []).slice(0, 4);
    const MAX = maximo(C) || 1;
    let est;
    raiz.className = "cs";
    raiz.innerHTML = `<div class="cs-marco" data-app></div>`;
    const app = raiz.querySelector("[data-app]");
    const q = (s) => raiz.querySelector(s);
    const arriba = () => { raiz.scrollTop = 0; };

    function reiniciar() {
      est = { nodo: op.inicio && C.nodos[op.inicio] ? op.inicio : C.inicio, ind: Object.fromEntries(IND.map((i) => [i.id, +i.valor || 0])),
              camino: [], puntos: 0, t0: Date.now(), terminado: false };
    }
    function resumen() {
      return { puntos: est.puntos, max: MAX, nota: Math.round(100 * est.puntos / MAX), decisiones: est.camino.length, total: etapas(C),
               camino: est.camino.map((c) => c.opcion), segundos: Math.round((Date.now() - est.t0) / 1000), terminado: est.terminado };
    }

    function barra(deltas = {}) {
      const total = etapas(C, C.inicio);
      return `<div class="cs-barra" style="--n:${IND.length}"><div class="cs-tit"><small>${esc(C.materia || "Caso con decisiones")}</small>
          <b>${esc(C.titulo)}${op.equipo ? ` · ${esc(op.equipo)}` : ""}</b></div>
        ${IND.map((i) => { const v = est.ind[i.id], d = deltas[i.id];
          return `<div class="cs-ind"><small>${esc(i.nombre)}</small><b>${formato(i.formato, v)}</b>
            <span class="cs-delta ${d ? "ver" : ""} ${d > 0 ? "mas" : "menos"}">${d ? (d > 0 ? "+" : "−") + (i.formato === "bs" ? miles(d) : Math.abs(d)) : ""}</span>
            <div class="cs-medidor"><i style="width:${Math.max(0, Math.min(100, 100 * v / (+i.max || 100)))}%"></i></div></div>`; }).join("")}</div>
        <div class="cs-pasos">${Array.from({ length: total }, (_, k) => `<i class="${k < est.camino.length ? "hecho" : k === est.camino.length ? "actual" : ""}"></i>`).join("")}</div>`;
    }

    function escena() {
      arriba();
      const n = C.nodos[est.nodo], p = n.personaje || {};
      app.innerHTML = `${barra()}
        <div class="cs-escena"><div class="cs-personaje"><div class="cs-cara">${esc(p.cara || "🧑‍💼")}</div><div><b>${esc(p.nombre || "")}</b><small>${esc(p.rol || "")}</small></div></div>
          <div><div class="cs-globo"><div class="cs-dia">${n.momento ? `${esc(n.momento)} · ` : ""}Decisión ${est.camino.length + 1}</div><h2>${esc(n.titulo)}</h2><p>${rico(n.texto)}</p>
            ${(n.datos || []).length ? `<div class="cs-datos">${n.datos.map((d) => `<span>${esc(d)}</span>`).join("")}</div>` : ""}</div>
            <div class="cs-pregunta">${esc(n.pregunta || "¿Qué decides?")}</div>
            <div class="cs-opciones">${n.opciones.map((o, k) => `<button class="cs-opcion" data-o="${k}"><span class="cs-l">${"ABCDE"[k]}</span><span>${rico(o.texto)}</span></button>`).join("")}</div>
            <div data-resultado></div></div></div>`;
      raiz.querySelectorAll("[data-o]").forEach((b) => b.onclick = () => elegir(+b.dataset.o));
    }

    function aplicar(k) {
      const n = C.nodos[est.nodo], o = n.opciones[k], max = Math.max(...n.opciones.map((x) => +x.puntos || 0));
      Object.entries(o.efectos || {}).forEach(([i, d]) => { if (i in est.ind) est.ind[i] += +d || 0; });
      est.camino.push({ nodo: est.nodo, opcion: k, puntos: +o.puntos || 0, max, calidad: calidad(+o.puntos || 0, max) });
      est.puntos += +o.puntos || 0;
      return o;
    }

    function elegir(k) {
      if (est.terminado) return;
      raiz.querySelectorAll("[data-o]").forEach((b) => { b.disabled = true; if (+b.dataset.o === k) b.classList.add("elegida"); });
      const o = aplicar(k), c = est.camino[est.camino.length - 1];
      q(".cs-barra").outerHTML = barra(o.efectos).split('<div class="cs-pasos">')[0];
      const fin = !o.siguiente || !C.nodos[o.siguiente];
      if (fin) est.terminado = true;
      op.alDecidir && op.alDecidir(k, resumen());
      q("[data-resultado]").innerHTML = `<div class="cs-consecuencia ${c.calidad}"><span class="cs-sello">${SELLO[c.calidad]}</span><p>${rico(o.consecuencia)}</p>
        ${o.calculo ? `<div class="cs-calculo">${esc(o.calculo).replace(/\n/g, "<br>")}</div>` : ""}
        <button class="cs-btn" data-seguir>${fin ? "Ver el resultado" : "Continuar →"}</button></div>`;
      q("[data-resultado]").scrollIntoView({ behavior: "smooth", block: "nearest" });
      q("[data-seguir]").onclick = () => { if (!fin) { est.nodo = o.siguiente; escena(); } else final(); };
      if (fin) op.alTerminar && op.alTerminar(resumen());
    }

    function final() {
      arriba();
      const r = resumen(), F = (C.finales || []).slice().sort((a, b) => b.desde - a.desde);
      const f = F.find((x) => r.nota >= x.desde) || F[F.length - 1] || { titulo: "Fin del caso", texto: "" };
      app.innerHTML = `${barra()}<div class="cs-portada"><div class="cs-sobre">Fin del caso</div><h1>${esc(f.titulo)}</h1>
        <div class="cs-nota">${r.nota}</div><div style="color:var(--suave)">nota sobre 100 · ${r.puntos} de ${MAX} puntos posibles</div>
        <p>${rico(f.texto)}</p>
        <div class="cs-camino">${est.camino.map((c, k) => { const n = C.nodos[c.nodo], o = n.opciones[c.opcion], mejor = n.opciones.find((x) => (+x.puntos || 0) === c.max);
          return `<div class="cs-paso"><b>${k + 1}. ${esc(n.titulo)}</b><span class="cs-pts ${c.calidad}">${c.puntos}/${c.max}</span>
            <small>Elegiste: ${rico(o.texto)}${c.puntos < c.max && mejor ? `<br>Mejor opción: ${rico(mejor.texto)}` : ""}</small></div>`; }).join("")}</div>
        ${C.cierre ? `<div class="cs-rol" style="margin-top:18px"><b style="color:var(--oro)">Para recordar:</b> ${rico(C.cierre)}</div>` : ""}
        ${op.modo === "equipo" ? `<div class="cs-espera">📤 Tu resultado ya llegó al proyector del docente.</div>` : `<button class="cs-btn" data-otra>Volver a intentar</button>`}</div>
        <div class="cs-pie">Caso con decisiones${C.autor ? ` · ${esc(C.autor)}` : ""}</div>`;
      const b = q("[data-otra]"); if (b) b.onclick = () => { reiniciar(); portada(); };
    }

    function portada() {
      arriba();
      app.innerHTML = `<div class="cs-portada"><div class="cs-sobre">${esc(C.materia || "")}${C.materia ? " · " : ""}Caso con decisiones</div><h1>${esc(C.titulo)}</h1>
        ${C.rol ? `<div class="cs-rol">${rico(C.rol)}</div>` : ""}
        <p>No hay azar: cada opción tiene consecuencias fijas. ${op.modo === "equipo" ? "Conversen en equipo antes de elegir: la nota" : "Tu nota"} depende de qué tan buenas sean las decisiones.</p>
        ${op.modo === "equipo" ? `<div class="cs-espera">⏳ Esperando que el docente dé la largada…</div>` : `<button class="cs-btn" data-empezar>${esc(C.boton || "Empezar →")}</button>`}</div>
        ${C.autor ? `<div class="cs-pie">${esc(C.autor)}</div>` : ""}`;
      const b = q("[data-empezar]"); if (b) b.onclick = () => empezar();
    }

    function empezar() {
      reiniciar();
      for (const k of op.reanudar || []) {            // en vivo: si recargan el celular, vuelve donde estaba el equipo
        const n = C.nodos[est.nodo];
        if (!n || !n.opciones[k]) break;
        const o = aplicar(k);
        if (!o.siguiente || !C.nodos[o.siguiente]) { est.terminado = true; return final(); }
        est.nodo = o.siguiente;
      }
      escena();
    }

    reiniciar();
    if (op.inicio && C.nodos[op.inicio] && op.inicio !== C.inicio) escena(); else portada();
    return { empezar, final, resumen, get est() { return est; } };
  }

  window.Caso = { crear, maximo, etapas };
})();
