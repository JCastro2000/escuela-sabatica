// Registro personal de estudio, aparte de las actividades. Cada uno marca el día de la lección
// que estudió (sábado a viernes) y se guarda además la fecha real en que lo marcó.
window.Estudio = (() => {
  const { crear, boton } = window.Util;
  const clave = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
  const fecha = (dia) => new Date(dia + "T00:00:00");
  const mas = (f, n) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n);
  const numero = (dia) => Math.round(Date.parse(dia + "T00:00:00Z") / 864e5);
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const largo = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" });
  const nombreDia = new Intl.DateTimeFormat("es", { weekday: "long" });
  const corto = (f) => new Intl.DateTimeFormat("es", { weekday: "short" }).format(f).replace(".", "");

  // Días reales seguidos. Si hoy todavía no se marca nada, la racha de ayer sigue en pie.
  // Varias partes de la lección marcadas el mismo día cuentan como un solo día.
  function racha(reales, ahora = new Date()) {
    const marcados = new Set(reales.map(numero));
    const hoy = numero(clave(ahora));
    let actual = 0;
    for (let d = marcados.has(hoy) ? hoy : hoy - 1; marcados.has(d); d--) actual++;
    let mejor = 0;
    marcados.forEach((d) => {
      if (marcados.has(d - 1)) return;
      let seguidos = 1;
      while (marcados.has(d + seguidos)) seguidos++;
      mejor = Math.max(mejor, seguidos);
    });
    return { actual, mejor, hoy: marcados.has(hoy) };
  }

  let anterior = false; // mostrar la lección de la semana pasada

  function panel(sesion, alCambiar = () => {}) {
    const { estudio, marcarEstudio, estudioPendiente } = window.Ingreso;
    const caja = crear("section", "estudio");

    function pintar() {
      const enfocado = caja.contains(document.activeElement) ? document.activeElement.dataset.dia : null;
      const ahora = new Date();
      const hoy = clave(ahora);
      const sabado = mas(ahora, -((ahora.getDay() + 1) % 7) - (anterior ? 7 : 0));
      const semana = window.TRIMESTRE.semanas.find((s) => s.inicio === clave(sabado));
      const marcas = estudio(sesion.persona);

      const lista = crear("ol", "dias");
      let hechos = 0;
      for (let i = 0; i < 7; i++) {
        const f = mas(sabado, i);
        const dia = clave(f);
        const real = marcas[dia];
        if (real) hechos++;
        const b = crear("button", dia === hoy ? "hoy" : "");
        b.type = "button";
        b.dataset.dia = dia;
        b.setAttribute("aria-pressed", !!real);
        b.setAttribute("aria-label", `Lección del ${nombreDia.format(f)}` + (real ? `, marcada el ${largo.format(fecha(real))}` : ""));
        b.append(crear("span", "", corto(f)), crear("b", "", real ? "✓" : "·"),
          crear("small", "", real && real !== dia ? `el ${corto(fecha(real))}` : ""));
        b.addEventListener("click", () => {
          if (real && real !== clave(new Date()) &&
            !window.confirm(`Marcaste esta parte el ${largo.format(fecha(real))}. Si la quitas, se borra esa fecha. ¿Quitarla?`)) return;
          marcarEstudio(dia, real ? null : clave(new Date()));
          pintar();
          alCambiar();
        });
        const li = crear("li");
        li.append(b);
        lista.append(li);
      }

      const r = racha(Object.values(marcas), ahora);
      const resumen = crear("p", "aviso", `${hechos} de 7 días de la lección. ` + (!r.actual ? "Marca uno hoy y empieza tu racha."
        : `Racha: ${plural(r.actual, "día", "días seguidos")}.${r.hoy ? "" : " Estudia hoy para no perderla."}`));
      resumen.setAttribute("role", "status");
      const pendiente = estudioPendiente(sesion.persona);
      const estado = crear("p", "fuente", !pendiente ? "" : pendiente === "enviando" ? "Guardando..."
        : "Guardado en este teléfono. Se enviará cuando haya internet.");
      const cambiar = boton(anterior ? "Ver la lección de esta semana" : "Marcar la lección anterior", () => {
        anterior = !anterior;
        pintar();
        caja.querySelector(".boton").focus({ preventScroll: true });
      }, "boton claro");

      caja.replaceChildren(crear("h2", "", "¿Qué día de la lección estudiaste?"),
        crear("p", "bajada", (semana ? `${semana.titulo}. ` : anterior ? "Lección anterior. " : "") +
          "Toca la parte que estudiaste, aunque sea de otro día. La fecha de hoy se guarda sola."),
        lista, resumen, estado, cambiar);
      if (enfocado) caja.querySelector(`[data-dia="${enfocado}"]`)?.focus({ preventScroll: true });
    }
    pintar();
    caja.pintar = pintar;
    return caja;
  }

  return { racha, panel };
})();
