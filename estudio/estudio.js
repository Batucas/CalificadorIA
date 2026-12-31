/* «Para estudiar»: lo usan la app (vista previa), el portal (página y micrositio) y los archivos para Moodle.
   Estudio.crear(caja, material, { cabecera, marca: {nombre, logo, color} }). No guarda nada ni pone notas. Diseñado por Lic. Salvador Ortega Pardo. */
(function () {
  "use strict";
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COLORES = ["#1d4e89", "#0b7a6b", "#95580a", "#a2334a", "#5b4a9c", "#2b6b2f", "#7a4a2b"];
  const PIEZAS = [["guia", "Guía de repaso"], ["mapa", "Mapa mental"], ["tarjetas", "Tarjetas"], ["practica", "Práctica"], ["comic", "Cómic"], ["podcast", "Pódcast"], ["infografia", "Infografía"]];
  const mezclar = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const hay = (d, k) => Array.isArray(d[k]) ? d[k].length > 0 : k === "comic" ? !!(window.EstudioComic && d.comic && (d.comic.vinetas || []).length) : k === "mapa" ? !!(d.mapa && (d.mapa.ramas || []).length) : !!d[k];

  function hojaGuia(g) {
    return `<h2>De qué trata</h2><p>${esc(g.resumen)}</p>
      ${(g.ideas || []).length ? `<h2>Lo que no puedes olvidar</h2><ul>${g.ideas.map((i) => `<li>${i.termino ? `<b>${esc(i.termino)}:</b> ` : ""}${esc(i.texto)}</li>`).join("")}</ul>` : ""}
      ${(g.formulas || []).length ? `<h2>Fórmulas</h2><table>${g.formulas.map((f) => `<tr><td>${esc(f.nombre)}</td><td>${esc(f.formula)}${f.uso ? `<small>${esc(f.uso)}</small>` : ""}</td></tr>`).join("")}</table>` : ""}
      ${g.ejemplo ? `<h2>Un ejemplo para repasar</h2><p>${esc(g.ejemplo)}</p>` : ""}
      ${g.error ? `<h2>Error frecuente</h2><p class="est-ojo">${esc(g.error)}</p>` : ""}`;
  }
  const htmlImprimir = (d) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(d.titulo)}</title><style>
      body{font:11.5pt/1.5 "Segoe UI",Arial,sans-serif;color:#1b2440;margin:0}h1{font-size:19pt;line-height:1.2;margin:0 0 2pt}h2{font-size:13pt;color:#1d4e89;margin:14pt 0 4pt;break-after:avoid}
      p{margin:0 0 6pt}.s{color:#566178}ul{margin:0;padding-left:16pt}li{margin:3pt 0}table{border-collapse:collapse;width:100%}td{padding:5pt 8pt 5pt 0;border-bottom:1px solid #dfe4ef;vertical-align:top}
      td:first-child{font-weight:600;width:30%}small{display:block;color:#566178}tr,.est-ojo{break-inside:avoid}.est-ojo{background:#fff6e5;padding:6pt 8pt}@page{margin:16mm}</style></head>
      <body><p class="s">${esc([d.materia, d.sub].filter(Boolean).join(" · "))}</p><h1>${esc(d.titulo)}</h1>${hojaGuia(d.guia)}</body></html>`;
  const estilos = () => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => `<link rel="stylesheet" href="${esc(l.href)}">`).join("") + [...document.querySelectorAll("style")].map((s) => `<style>${s.textContent}</style>`).join("");
  const htmlComic = (d) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(d.comic.titulo || d.titulo)}</title>${estilos()}
      <style>@page{margin:12mm}body{margin:0;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cm{grid-template-columns:1fr 1fr;gap:12px;zoom:.74}.cm-v{break-inside:avoid}h1{font-size:20pt;margin:0 0 10pt}</style></head>
      <body><div class="est"><h1>${esc(d.comic.titulo || d.titulo)}</h1>${EstudioComic.html(d.comic)}</div></body></html>`;
  function imprimir(d, pagina = htmlImprimir) {   // en un marco aparte: sale solo la hoja, en cualquier página donde esté
    const m = document.createElement("iframe");
    m.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(m);
    const doc = m.contentDocument;
    doc.open(); doc.write(pagina(d)); doc.close();
    setTimeout(() => { m.contentWindow.focus(); m.contentWindow.print(); setTimeout(() => m.remove(), 60000); }, pagina === htmlImprimir ? 150 : 600);
  }

  const segura = (u) => /^(data:image\/png;base64,[A-Za-z0-9+/=]+|https:\/\/)/.test(u || "");
  /* el color de la institución, si encima se puede leer texto blanco */
  function tono(c) {
    if (!/^#[0-9a-fA-F]{6}$/.test(c || "")) return "";
    let v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const luz = (w) => { const [R, G, B] = w.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * R + 0.7152 * G + 0.0722 * B; };
    while (1.05 / (luz(v) + 0.05) < 4.5) v = v.map((x) => x * 0.92);
    return `rgb(${v.map(Math.round).join(",")})`;
  }

  function crear(caja, d, op = {}) {
    const marca = op.marca || {}, logo = segura(marca.logo) ? `<span class="est-logo"><img src="${marca.logo}" alt="${esc(marca.nombre || "Logo")}"></span>` : "";
    const P = PIEZAS.filter(([k]) => hay(d, k));
    caja.innerHTML = `<div class="est ${op.cabecera ? "est-con-cab" : ""}">${op.cabecera ? `<header class="est-cab"><div class="${logo ? "est-conlogo" : ""}"><div><p>${esc(["Para estudiar", d.materia, d.sub].filter(Boolean).join(" · "))}</p><h1>${esc(d.titulo)}</h1></div>${logo}</div></header>` : ""}
      <div class="est-cuerpo"><div class="est-nav" role="tablist"></div><div class="est-panel"></div></div></div>`;
    const raiz = caja.firstElementChild, nav = raiz.querySelector(".est-nav"), panel = raiz.querySelector(".est-panel"), $ = (s) => panel.querySelector(s);
    if (tono(marca.color)) raiz.style.setProperty("--est-marca", tono(marca.color));
    if (!P.length) { panel.innerHTML = `<p class="est-ayuda">Tu docente todavía no compartió material aquí.</p>`; return; }
    let abiertas = new Set([0]), sel = "c", cola = null, sabidas = 0, orden = null, q = 0, fallos = [];
    const ver = (k) => {
      nav.innerHTML = P.length > 1 ? P.map(([c, n]) => `<button role="tab" aria-selected="${c === k}" data-k="${c}">${n}</button>`).join("") : "";
      nav.querySelectorAll("button").forEach((b) => { b.onclick = () => ver(b.dataset.k); });
      pintar[k]();
    };
    const pintar = {
      guia() {
        panel.innerHTML = `<div class="est-barra"><button class="est-b" data-imp>Imprimir o guardar en PDF</button></div><div class="est-hoja">${hojaGuia(d.guia)}</div>`;
        $("[data-imp]").onclick = () => imprimir(d);
      },
      mapa() {
        const M = d.mapa, R = M.ramas, color = (i) => COLORES[i % COLORES.length];
        panel.innerHTML = `<p class="est-ayuda">Toca una idea para abrir sus ramas y leer su explicación.</p>
          <div class="est-barra"><button class="est-b" data-todo>Abrir todo</button><button class="est-b" data-nada>Cerrar todo</button></div>
          <div class="est-mapa"></div><div class="est-expl" aria-live="polite"></div>`;
        const nodo = (id, clase, texto, extra = "") => `<button class="est-nodo ${clase} ${sel === id ? "sel" : ""}" data-n="${id}" ${extra}`;
        const dibujar = (foco) => {
          $(".est-mapa").innerHTML = `<div class="est-n">${nodo("c", "raiz")}>${esc(M.centro || d.titulo)}</button><div class="est-hijos" style="--c:#9fb3d1">
            ${R.map((x, i) => { const H = x.hijos || [], abierta = abiertas.has(i) && H.length;
              return `<div class="est-n" style="--c:${color(i)}">${nodo(String(i), "rama", "", H.length ? `aria-expanded="${!!abierta}"` : "")}>${H.length ? `<i>${abierta ? "−" : "+"}</i>` : ""}${esc(x.titulo)}</button>
                ${abierta ? `<div class="est-hijos">${H.map((h, j) => `<div class="est-n">${nodo(`${i}.${j}`, "")}>${esc(h.titulo)}</button></div>`).join("")}</div>` : ""}</div>`; }).join("")}</div></div>`;
          const [i, j] = sel.split("."), n = sel === "c" ? { titulo: M.centro || d.titulo, explicacion: M.explicacion } : j === undefined ? R[+i] : R[+i].hijos[+j];
          $(".est-expl").innerHTML = `<h3>${esc(n.titulo)}</h3><p>${esc(n.explicacion)}</p>`;
          panel.querySelectorAll("[data-n]").forEach((b) => { b.onclick = () => {
            sel = b.dataset.n;
            if (/^\d+$/.test(sel)) { const k = +sel; if (abiertas.has(k)) abiertas.delete(k); else abiertas.add(k); }
            dibujar(true);
          }; });
          if (foco) $(`[data-n="${sel}"]`).focus({ preventScroll: true });
        };
        $("[data-todo]").onclick = () => { abiertas = new Set(R.map((_, i) => i)); dibujar(); };
        $("[data-nada]").onclick = () => { abiertas.clear(); sel = "c"; dibujar(); };
        dibujar();
      },
      tarjetas() {
        const T = d.tarjetas;
        if (!cola) { cola = mezclar(T.map((_, i) => i)); sabidas = 0; }
        if (!cola.length) {
          panel.innerHTML = `<div class="est-hoja est-centro"><h2>¡Las sabes todas!</h2><p style="margin:0 auto 14px">Repasaste ${T.length} tarjetas.</p><button class="est-b p">Empezar otra vez</button></div>`;
          $("button").onclick = () => { cola = null; pintar.tarjetas(); }; return;
        }
        const t = T[cola[0]];
        panel.innerHTML = `<p class="est-ayuda est-centro">Piensa la respuesta y toca la tarjeta. Las que no sabías vuelven a salir.</p>
          <button class="est-carta"><span><span class="est-cara">${esc(t.pregunta)}<small>Toca para ver la respuesta</small></span><span class="est-cara r" aria-hidden="true">${esc(t.respuesta)}</span></span></button>
          <div class="est-pie" style="visibility:hidden"><button class="est-b" data-no>Repasar otra vez</button><button class="est-b p" data-si>La sabía</button></div>
          <p class="est-ayuda est-centro">${sabidas} de ${T.length} aprendidas</p>`;
        $(".est-carta").onclick = (e) => {
          const v = e.currentTarget.classList.toggle("v"), [frente, dorso] = panel.querySelectorAll(".est-cara");
          frente.setAttribute("aria-hidden", String(v)); dorso.setAttribute("aria-hidden", String(!v)); $(".est-pie").style.visibility = "visible";
        };
        $("[data-si]").onclick = () => { cola.shift(); sabidas++; pintar.tarjetas(); };
        $("[data-no]").onclick = () => { cola.push(cola.shift()); pintar.tarjetas(); };
      },
      practica() {
        const Q = d.practica;
        if (!orden) { orden = mezclar(Q.map((_, i) => i)); q = 0; fallos = []; }
        if (q >= Q.length) {
          const temas = [...new Set(fallos.map((i) => Q[i].tema).filter(Boolean))];
          panel.innerHTML = `<div class="est-hoja"><h2>${Q.length - fallos.length} de ${Q.length} correctas</h2>
            <p>${!fallos.length ? "Dominas lo principal de este tema." : temas.length ? "Te conviene repasar:" : "Repasa las que fallaste y vuelve a intentarlo."}</p>
            ${temas.length ? `<ul>${temas.map((t) => `<li><b>${esc(t)}</b></li>`).join("")}</ul>` : ""}
            <div class="est-barra" style="margin:16px 0 0">${temas.length && hay(d, "mapa") ? `<button class="est-b p" data-mapa>Verlo en el mapa</button>` : ""}<button class="est-b" data-otra>Practicar otra vez</button></div></div>`;
          $("[data-otra]").onclick = () => { orden = null; pintar.practica(); };
          if ($("[data-mapa]")) $("[data-mapa]").onclick = () => {
            const ids = d.mapa.ramas.map((x, i) => temas.includes(x.titulo) ? i : -1).filter((i) => i >= 0);
            abiertas = new Set(ids); sel = ids.length ? String(ids[0]) : "c"; ver("mapa");
          };
          return;
        }
        const x = Q[orden[q]];
        panel.innerHTML = `<p class="est-ayuda">Sin nota: es para practicar. Al final verás qué te conviene repasar.</p>
          <div class="est-hoja"><p class="est-ayuda">Pregunta ${q + 1} de ${Q.length}</p><h3 style="margin-bottom:12px">${esc(x.pregunta)}</h3>
          ${x.opciones.map((o) => `<button class="est-op">${esc(o)}</button>`).join("")}<div class="est-fb" aria-live="polite"></div></div>`;
        const B = panel.querySelectorAll(".est-op");
        B.forEach((b, i) => { b.onclick = () => {
          const bien = i === x.correcta;
          B.forEach((y) => { y.disabled = true; }); B[x.correcta].classList.add("si");
          if (!bien) { b.classList.add("no"); fallos.push(orden[q]); }
          $(".est-fb").innerHTML = `<p><b>${bien ? "Correcto." : "No es esa."}</b> ${esc(x.explicacion)}</p><button class="est-b p">${q < Q.length - 1 ? "Seguir" : "Ver cómo te fue"}</button>`;
          $(".est-fb button").onclick = () => { q++; pintar.practica(); };
          $(".est-fb button").focus({ preventScroll: true });
        }; });
      },
      comic() {
        panel.innerHTML = `<div class="est-barra"><h2 style="flex:1;min-width:200px">${esc(d.comic.titulo || d.titulo)}</h2><button class="est-b" data-imp>Imprimir o guardar en PDF</button></div>${EstudioComic.html(d.comic)}`;
        $("[data-imp]").onclick = () => imprimir(d, htmlComic);
      },
      podcast() { panel.innerHTML = `<div class="est-hoja"><h2>Pódcast</h2><p>Escucha el tema en unos minutos.</p><audio controls preload="none" src="${esc(d.podcast)}"></audio></div>`; },
      infografia() {
        panel.innerHTML = `<div class="est-barra"><a class="est-b" style="text-decoration:none;color:inherit" href="${esc(d.infografia)}" target="_blank" rel="noopener">Abrir en grande</a></div>
          <img class="est-info" src="${esc(d.infografia)}" alt="Infografía: ${esc(d.titulo)}">`;
      },
    };
    ver(P.some(([k]) => k === op.abrir) ? op.abrir : P[0][0]);
  }
  window.Estudio = { crear, htmlImprimir, lista: (d) => PIEZAS.filter(([k]) => hay(d, k)), piezas: (d) => PIEZAS.filter(([k]) => hay(d, k)).map(([, n]) => n) };
})();
