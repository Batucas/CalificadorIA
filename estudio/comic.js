/* Dibuja el cómic de «Para estudiar»: la IA escribe el guion y aquí se dibujan lugares y personajes, sin imágenes de
   internet ni costo. EstudioComic.html(comic) devuelve las viñetas. Diseñado por Lic. Salvador Ortega Pardo. */
(function () {
  "use strict";
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = "#1b2440";                       // tinta de los contornos
  /* ---------------------------------------------------------------- personajes */
  const GENTE = {
    docente_mujer: { piel: "#d19a6e", pelo: "#2b1d17", ropa: "#7d2f52", peinado: "mono", lentes: 1, cuello: "solapa" },
    docente_hombre: { piel: "#b97f56", pelo: "#2a2320", ropa: "#2f5d8c", peinado: "corto", cuello: "corbata", extra: "#c8402f" },
    estudiante_mujer: { piel: "#c98f63", pelo: "#3a2418", ropa: "#e08a2c", peinado: "largo", cuello: "capucha" },
    estudiante_hombre: { piel: "#a9714a", pelo: "#1f1a1a", ropa: "#2e8063", peinado: "rizado", cuello: "capucha" },
    profesional_mujer: { piel: "#dba77d", pelo: "#5a3220", ropa: "#24476f", peinado: "melena", cuello: "solapa" },
    profesional_hombre: { piel: "#c58c60", pelo: "#33261f", ropa: "#59616e", peinado: "lado", cuello: "corbata", extra: "#d9a227", barba: 1 },
    mayor_mujer: { piel: "#c48e66", pelo: "#d9dbe0", ropa: "#5f4b9a", peinado: "mono", lentes: 1, cuello: "redondo" },
    mayor_hombre: { piel: "#b88058", pelo: "#cfd2d8", ropa: "#8a5a2b", peinado: "corto", cuello: "redondo", bigote: 1 },
  };
  const oscuro = (h, k = 0.8) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
  const linea = `stroke="${T}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const PELO = {
    corto: ["", "M62 72C58 34 78 20 102 20C128 20 142 36 138 72C134 60 130 54 124 48C108 54 84 52 74 46C68 54 65 62 62 72Z"],
    lado: ["", "M62 74C56 34 80 16 106 19C132 20 144 40 138 74C135 60 131 54 126 50C106 52 92 46 84 38C80 50 66 56 62 74Z"],
    largo: ["M60 62C54 8 148 8 141 62C141 92 148 118 152 146C132 154 68 154 48 146C54 118 60 92 60 62Z", "M63 76C58 38 80 22 102 22C126 22 142 40 138 76C134 58 120 50 108 38C98 54 78 56 63 76Z"],
    melena: ["M58 64C52 8 150 8 143 64C144 84 146 98 142 114C124 122 76 122 59 114C54 98 57 84 58 64Z", "M63 78C56 36 82 20 104 21C128 22 142 42 138 78C136 62 128 54 92 40C84 54 70 60 63 78Z"],
    mono: ["M84 22a17 17 0 1 1 34 0a17 17 0 1 1 -34 0Z", "M62 74C58 36 80 22 101 22C124 22 142 36 138 74C134 58 122 46 101 44C80 46 67 58 62 74Z"],
    rizado: ["", "M60 72C50 64 54 48 62 46C58 34 72 22 82 26C88 14 106 14 112 24C124 18 138 28 136 40C146 46 148 62 139 72C138 62 134 56 126 56C118 50 110 56 102 50C92 56 84 50 76 56C66 56 62 62 60 72Z"],
  };
  /* brazo: recorrido desde el hombro; «m» es la mano */
  const BRAZOS = {
    normal: [["M50 168L42 240"], ["M150 168L158 240"]],
    explica: [["M50 168L42 240"], ["M150 168L176 204L186 158", [188, 146]]],
    pregunta: [["M50 168L24 204L14 170", [12, 158]], ["M150 168L176 204L186 170", [188, 158]]],
    piensa: [["M50 168L42 240"], ["M150 170L152 214L122 136", [117, 126]]],
    sorpresa: [["M50 168L26 196L38 128", [42, 116]], ["M150 168L174 196L162 128", [158, 116]]],
    alegria: [["M50 166L20 146L14 92", [13, 80]], ["M150 166L180 146L186 92", [187, 80]]],
    preocupacion: [["M50 168L42 240"], ["M150 166L186 124L146 56", [140, 48]]],
  };
  function cara(g) {
    const ceja = { normal: [0, 0], explica: [-2, -2], pregunta: [-5, 1], piensa: [-4, 0], sorpresa: [-8, -8], alegria: [-4, -4], preocupacion: [0, 0] }[g];
    const pena = g === "preocupacion" ? 5 : 0;
    const cejas = `<path d="M79 ${59 + ceja[0] + pena}L93 ${58 + ceja[0] - pena * 0.4}M108 ${58 + ceja[1] - pena * 0.4}L122 ${59 + ceja[1] + pena}" fill="none" ${linea}/>`;
    const dy = g === "piensa" ? -2.5 : 0, dx = g === "piensa" ? 2 : 0;
    const ojos = g === "alegria" ? `<path d="M80 74q6-8 12 0M109 74q6-8 12 0" fill="none" ${linea}/>`
      : g === "sorpresa" ? `<g fill="#fff" ${linea}><circle cx="86" cy="73" r="7.5"/><circle cx="115" cy="73" r="7.5"/></g><circle cx="86" cy="73" r="3" fill="${T}"/><circle cx="115" cy="73" r="3" fill="${T}"/>`
        : `<ellipse cx="${86 + dx}" cy="${73 + dy}" rx="3.8" ry="5" fill="${T}"/><ellipse cx="${115 + dx}" cy="${73 + dy}" rx="3.8" ry="5" fill="${T}"/>`;
    const boca = { normal: `<path d="M91 94q10 7 20 0" fill="none" ${linea}/>`, explica: `<path d="M90 92q11 2 22 0q-2 13-11 13t-11-13Z" fill="#8c2f2f" ${linea}/>`,
      pregunta: `<path d="M94 96q7-5 14 0" fill="none" ${linea}/>`, piensa: `<path d="M94 97l13-3" fill="none" ${linea}/>`, sorpresa: `<ellipse cx="101" cy="98" rx="6" ry="8" fill="#8c2f2f" ${linea}/>`,
      alegria: `<path d="M86 90q15 4 30 0q-2 17-15 17t-15-17Z" fill="#8c2f2f" ${linea}/><path d="M89 92q12 3 24 0l-1 4q-11 2-22 0Z" fill="#fff"/>`, preocupacion: `<path d="M91 100q10-8 20 0" fill="none" ${linea}/>` }[g];
    return cejas + ojos + `<path d="M101 76l4 9l-6 1" fill="none" ${linea} stroke-width="2.4"/>` + boca;
  }
  function persona(aspecto, gesto, espejo) {
    const p = GENTE[aspecto] || GENTE.estudiante_mujer, g = BRAZOS[gesto] ? gesto : "normal", sombra = oscuro(p.ropa, 0.82), [atras, frente] = PELO[p.peinado];
    const brazo = ([d, m]) => `<path d="${d}" fill="none" stroke="${T}" stroke-width="29" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${sombra}" stroke-width="23" stroke-linecap="round" stroke-linejoin="round"/>${m ? `<circle cx="${m[0]}" cy="${m[1]}" r="12.5" fill="${p.piel}" ${linea}/>` : ""}`;
    const cuello = { solapa: `<path d="M84 128L101 158L118 128L128 132L104 196L98 196L74 132Z" fill="${sombra}" ${linea}/><path d="M86 127L101 154L116 127Z" fill="#fff" ${linea}/>`,
      corbata: `<path d="M80 128L101 148L122 128L112 122L90 122Z" fill="#fff" ${linea}/><path d="M96 146h10l5 46l-10 12l-10-12Z" fill="${p.extra}" ${linea}/>`,
      capucha: `<path d="M72 134Q101 166 130 134Q124 122 116 122Q101 140 86 122Q78 122 72 134Z" fill="${sombra}" ${linea}/><path d="M92 150v22M110 150v22" ${linea} fill="none"/>`,
      redondo: `<path d="M80 129Q101 152 122 129" fill="none" stroke="${T}" stroke-width="3"/><path d="M101 146V240" stroke="${sombra}" stroke-width="4"/>` }[p.cuello];
    const atrasBrazos = g === "normal" || g === "explica" || g === "pregunta" || g === "alegria";
    const brazos = BRAZOS[g].map(brazo).join("");
    return `<svg class="cm-p" viewBox="-6 0 212 240" aria-hidden="true"><g ${espejo ? 'transform="translate(200 0) scale(-1 1)"' : ""}>
      ${atras ? `<path d="${atras}" fill="${p.pelo}" ${linea}/>` : ""}${atrasBrazos ? brazos : ""}
      <path d="M38 244C36 168 56 138 86 130H116C146 138 166 168 164 244Z" fill="${p.ropa}" ${linea}/>
      <path d="M88 104V128Q101 142 114 128V104Z" fill="${oscuro(p.piel, 0.86)}" ${linea}/>${cuello}
      <circle cx="64" cy="76" r="8" fill="${p.piel}" ${linea}/><circle cx="137" cy="76" r="8" fill="${p.piel}" ${linea}/>
      <path d="M64 66C64 34 80 26 101 26C122 26 137 34 137 66C137 98 122 116 101 116C80 116 64 98 64 66Z" fill="${p.piel}" ${linea}/>
      ${p.barba ? `<path d="M65 74C66 104 82 117 101 117C120 117 136 104 136 74C130 88 118 86 101 86C84 86 72 88 65 74Z" fill="${p.pelo}"/>` : ""}
      ${p.barba ? `<path d="M86 90h30v14q-15 8-30 0Z" fill="${p.piel}"/>` : ""}
      ${cara(g)}${p.bigote ? `<path d="M83 92Q92 84 101 89Q110 84 119 92Q110 95 101 92Q92 95 83 92Z" fill="${p.pelo}" ${linea} stroke-width="2"/>` : ""}
      <path d="${frente}" fill="${p.pelo}" ${linea}/>
      ${p.lentes ? `<g fill="none" ${linea} stroke-width="2.6"><rect x="74" y="64" width="23" height="19" rx="8"/><rect x="105" y="64" width="23" height="19" rx="8"/><path d="M97 72h8"/></g>` : ""}
      ${atrasBrazos ? "" : brazos}</g></svg>`;
  }
  /* ---------------------------------------------------------------- lugares (600 × 300; la mesa o el piso, abajo) */
  const r = (x, y, w, h, c, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${rx}"/>`;
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const libros = (x, y, n, cs) => rep(n, (i) => r(x + i * 13, y - 30 - ((i * 7) % 11), 10, 30 + ((i * 7) % 11), cs[i % cs.length], 1));
  const LUGAR = {
    aula: ["#f6e7c8", r(0, 250, 600, 50, "#d9b98a") + r(150, 60, 300, 130, "#2f6652", 4) + `<rect x="150" y="60" width="300" height="130" fill="none" stroke="#a8743f" stroke-width="9" rx="4"/>` + `<path d="M180 150L230 118L276 134L330 92" fill="none" stroke="#cfe6da" stroke-width="4"/><path d="M360 96h60M360 114h44" stroke="#cfe6da" stroke-width="4"/>` + r(30, 70, 70, 90, "#bfe0f2", 3) + r(500, 70, 70, 90, "#bfe0f2", 3)],
    oficina: ["#dfe7f1", r(0, 250, 600, 50, "#b9c4d3") + r(40, 40, 230, 140, "#a9d3ee", 4) + r(60, 110, 34, 70, "#7c97b5") + r(100, 80, 40, 100, "#8fa8c3") + r(146, 120, 34, 60, "#7c97b5") + r(186, 92, 44, 88, "#8fa8c3") + `<path d="M155 40V180M40 110H270" stroke="#fff" stroke-width="6"/>` + r(380, 60, 160, 12, "#8a6a4a") + libros(392, 60, 10, ["#c8402f", "#24476f", "#d9a227", "#2e8063"]) + r(380, 140, 160, 12, "#8a6a4a") + libros(430, 140, 8, ["#2e8063", "#d9a227", "#7d2f52"])],
    tienda: ["#fdf0d8", r(0, 250, 600, 50, "#c99f6b") + rep(12, (i) => `<path d="M${i * 50} 0h50v34q-25 22-50 0Z" fill="${i % 2 ? "#fff" : "#c8402f"}"/>`) + r(40, 110, 520, 10, "#a8743f") + r(40, 186, 520, 10, "#a8743f") + rep(13, (i) => r(52 + i * 39, 76 + (i % 2) * 6, 28, 34 - (i % 2) * 6, ["#2e8063", "#d9a227", "#24476f", "#e08a2c"][i % 4], 3)) + rep(16, (i) => `<circle cx="${60 + i * 32}" cy="176" r="11" fill="${["#d8472f", "#e9a530", "#6d9f3a"][i % 3]}"/>`)],
    casa: ["#f3dfd0", r(0, 250, 600, 50, "#b98b66") + r(60, 50, 130, 110, "#bfe0f2", 4) + `<path d="M125 50V160M60 105H190" stroke="#fff" stroke-width="6"/><path d="M50 44h20v126q-14-8-20 0ZM180 44h20v126q-6-8-20 0Z" fill="#c8705a"/>` + r(330, 66, 60, 70, "#fff", 2) + r(338, 74, 44, 54, "#9ac0a8") + r(410, 80, 46, 46, "#fff", 2) + r(417, 87, 32, 32, "#e3b46a") + `<path d="M520 250V120" stroke="#6b4a33" stroke-width="6"/><path d="M490 124L504 76h32l14 48Z" fill="#f2c45a"/>`],
    calle: ["#c9e6f5", r(0, 246, 600, 54, "#9aa3ae") + r(20, 70, 110, 176, "#e0a06a") + r(140, 110, 96, 136, "#cf7f63") + r(400, 50, 100, 196, "#e7c08a") + r(510, 100, 90, 146, "#b8735a") + rep(6, (i) => r(36 + (i % 2) * 46, 90 + Math.floor(i / 2) * 46, 28, 28, "#f8f1dc")) + rep(8, (i) => r(414 + (i % 2) * 42, 70 + Math.floor(i / 2) * 42, 28, 26, "#f8f1dc")) + r(150, 190, 76, 56, "#6b4a33") + `<path d="M310 246V180" stroke="#6b4a33" stroke-width="10"/><circle cx="310" cy="150" r="42" fill="#5f9a4e"/><circle cx="284" cy="168" r="26" fill="#6ba95a"/>`],
    biblioteca: ["#ecdcc2", r(0, 250, 600, 50, "#a87f55") + rep(3, (f) => r(20, 72 + f * 68, 560, 10, "#7a5433") + libros(30, 72 + f * 68, 42, [["#c8402f", "#24476f", "#d9a227", "#2e8063", "#7d2f52"], ["#24476f", "#e08a2c", "#5f4b9a", "#2e8063"], ["#2e8063", "#c8402f", "#59616e", "#d9a227"]][f]))],
    banco: ["#e4ecf2", r(0, 250, 600, 50, "#b6c2cc") + r(0, 20, 600, 26, "#24476f") + rep(4, (i) => r(40 + i * 160, 46, 26, 204, "#f7f9fb") + r(32 + i * 160, 46, 42, 12, "#cbd6df")) + r(96, 120, 78, 90, "#bfe0f2", 3) + r(256, 120, 78, 90, "#bfe0f2", 3) + r(416, 120, 78, 90, "#bfe0f2", 3) + r(86, 200, 100, 14, "#8a6a4a") + r(246, 200, 100, 14, "#8a6a4a") + r(406, 200, 100, 14, "#8a6a4a")],
    taller: ["#e9e2d6", r(0, 250, 600, 50, "#9c9487") + r(50, 54, 220, 110, "#c9a877", 4) + `<path d="M80 80v54M74 80h12M120 80v40M112 124h16M160 76l20 20M180 76l-20 20M170 92v44M210 80h36v10h-36ZM228 90v46" stroke="#59616e" stroke-width="7" fill="none"/>` + r(340, 70, 200, 10, "#7a5433") + rep(5, (i) => r(350 + i * 38, 40, 28, 30, ["#c8402f", "#24476f", "#d9a227"][i % 3], 3)) + r(360, 170, 150, 80, "#b98b66", 3) + `<path d="M360 196h150M360 222h150" stroke="#7a5433" stroke-width="4"/>`],
  };

  function vineta(v, i, C) {
    const de = (n) => Math.max(0, C.personajes.findIndex((p) => p.nombre === n)), [fondo, cosas] = LUGAR[v.lugar] || LUGAR.aula;
    const ds = v.dialogos || [];
    // cada personaje queda siempre del mismo lado si hablan dos; el primero de la lista, a la izquierda
    const enOrden = ds.length === 2 ? [...ds].sort((a, b) => de(a.personaje) - de(b.personaje)) : ds;
    const lado = (d) => ds.length === 2 ? enOrden.indexOf(d) : de(d.personaje) % 2;
    return `<figure class="cm-v" style="--f:${fondo}"><span class="cm-n">${i + 1}</span>${v.narracion ? `<p class="cm-narra">${esc(v.narracion)}</p>` : ""}
      <div class="cm-globos">${ds.map((d) => `<p class="cm-g ${lado(d) ? "der" : ""}"><b>${esc(d.personaje)}</b>${esc(d.texto)}</p>`).join("")}</div>
      <div class="cm-escena"><svg class="cm-l" viewBox="0 0 600 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${cosas}</svg>
        ${v.pizarra ? `<p class="cm-piz">${esc(v.pizarra)}</p>` : ""}
        <div class="cm-gente ${ds.length === 1 ? (lado(ds[0]) ? "der" : "izq") : ""}">${enOrden.map((d, k) => persona((C.personajes[de(d.personaje)] || {}).aspecto, d.gesto, ds.length === 2 ? k === 1 : lado(d) === 1)).join("")}</div></div></figure>`;
  }
  const html = (C) => `<div class="cm">${C.vinetas.map((v, i) => vineta(v, i, C)).join("")}</div>${C.moraleja ? `<p class="cm-mor"><b>Para recordar:</b> ${esc(C.moraleja)}</p>` : ""}`;
  window.EstudioComic = { html, persona, aspectos: Object.keys(GENTE), lugares: Object.keys(LUGAR), gestos: Object.keys(BRAZOS) };
})();
