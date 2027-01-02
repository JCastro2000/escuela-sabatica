if (window.Ingreso.prueba()) location.replace("index.html"); // en la versión de prueba no hay perfil
// Página "Mi perfil": racha, avance de la semana, insignias y estadísticas de quien entró.
(() => {
  const { crear } = window.Util;
  const { url, exigir, historia, estudio, sincronizar, al } = window.Ingreso;
  const zona = document.getElementById("perfil");
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  function semanaActual(s) {
    const caja = crear("section");
    caja.append(crear("h2", "", "Actividades de esta semana"));
    if (!s || !s.posibles) {
      caja.append(crear("p", "bajada", "Todavía no hay actividades para esta semana."));
      return caja;
    }
    caja.append(crear("p", "bajada", `${s.titulo}: ${s.hechas} de ${s.posibles} hechas.`));
    const faltan = Math.min(2, s.posibles) - s.dias.size;
    if (s.completa) {
      caja.append(crear("p", "aviso", faltan <= 0 ? "Semana completa. ¡Muy bien!"
        : "Terminaste todo en un solo día. La próxima semana repártelo en 2 días para ganar la insignia."));
    }
    return caja;
  }

  function mostrar(sesion) {
    const enfocado = document.activeElement?.dataset?.dia;
    const d = window.calcularLogros(historia(sesion.persona), estudio(sesion.persona), window.TRIMESTRE);
    const racha = crear("div", "racha");
    racha.append(crear("b", "", d.racha), crear("span", "", `${d.racha === 1 ? "día" : "días"} de racha`));

    const insignias = crear("ul", "insignias");
    d.insignias.forEach((x) => {
      const li = crear("li", x.veces ? "" : "falta");
      const disco = crear("span", `disco ${x.material}`, x.veces > 1 ? `×${x.veces}` : x.veces ? "✓" : "");
      disco.setAttribute("aria-hidden", "true");
      const texto = crear("div");
      texto.append(crear("strong", "", x.nombre), crear("small", "", x.como),
        crear("em", "", x.veces > 1 ? `La ganaste ${x.veces} veces` : x.veces ? "La ganaste" : "Por ganar"));
      li.append(disco, texto);
      insignias.append(li);
    });

    const datos = crear("dl", "datos");
    [["Mejor racha", plural(d.mejor, "día", "días")],
      ["Días en que estudiaste", d.diasEstudio],
      ["Partes de la lección estudiadas", d.partes],
      ["Juegos completados", d.juegos],
      ["Preguntas respondidas", d.respuestas],
      ["Aciertos en alternativas", d.aciertos == null ? "Sin datos" : `${d.aciertos} %`]
    ].forEach(([nombre, valor]) => {
      const fila = crear("div");
      fila.append(crear("dt", "", nombre), crear("dd", "", valor));
      datos.append(fila);
    });

    zona.replaceChildren(crear("h1", "", sesion.nombre), racha,
      window.Estudio.panel(sesion, () => mostrar(sesion)),
      semanaActual(d.actual), crear("h2", "", "Insignias"), insignias, crear("h2", "", "Estadísticas"), datos);
    if (enfocado) zona.querySelector(`[data-dia="${enfocado}"]`)?.focus({ preventScroll: true });
  }

  exigir(zona, async (sesion) => {
    if (!url()) return zona.replaceChildren(crear("p", "", "El perfil necesita la planilla conectada."));
    mostrar(sesion);
    al.enviar = () => mostrar(sesion);
    al.vencer = () => location.reload();
    if (await sincronizar(sesion)) mostrar(sesion);
  });
})();
