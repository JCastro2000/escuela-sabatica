// Página "Mi perfil": racha, avance de la semana, insignias y estadísticas de quien entró.
(() => {
  const { crear } = window.Util;
  const { url, exigir, leerSesion, historia, pedir, unir, vencer, al } = window.Ingreso;
  const zona = document.getElementById("perfil");
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  function semanaActual(s) {
    const caja = crear("section");
    caja.append(crear("h2", "", "Esta semana"));
    if (!s || !s.posibles) {
      caja.append(crear("p", "bajada", "Todavía no hay actividades para esta semana."));
      return caja;
    }
    caja.append(crear("p", "bajada", `${s.titulo}: ${s.hechas} de ${s.posibles} hechas.`));
    const lista = crear("ol", "dias");
    const hoy = new Date().toDateString();
    ["Sáb", "Dom", "Lun", "Mar", "Mié", "Jue", "Vie"].forEach((nombre, i) => {
      const f = new Date(s.inicio.getFullYear(), s.inicio.getMonth(), s.inicio.getDate() + i).toDateString();
      const hecho = s.dias.has(f);
      const li = crear("li", (hecho ? "hecho" : "") + (f === hoy ? " hoy" : ""), nombre);
      li.append(crear("b", "", hecho ? "✓" : "·"));
      li.setAttribute("aria-label", `${nombre}${f === hoy ? ", hoy" : ""}: ${hecho ? "estudiaste" : "sin actividades"}`);
      lista.append(li);
    });
    const faltan = Math.min(2, s.posibles) - s.dias.size;
    caja.append(lista, crear("p", "aviso", s.completa && faltan <= 0 ? "Semana completa. ¡Muy bien!"
      : s.completa ? "Terminaste todo en un solo día. La próxima semana repártelo en 2 días para sumar a tu racha."
      : faltan <= 0 ? "Esta semana ya cuenta para tu racha."
      : `Estudia ${plural(faltan, "día", "días")} más antes del sábado para sumar a tu racha.`));
    return caja;
  }

  function mostrar(sesion) {
    const d = window.calcularLogros(historia(sesion.persona), window.TRIMESTRE);
    const racha = crear("div", "racha");
    racha.append(crear("b", "", d.racha), crear("span", "", `${d.racha === 1 ? "semana" : "semanas"} de racha`));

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
    [["Mejor racha", plural(d.mejor, "semana", "semanas")],
      ["Días de estudio", d.diasEstudio],
      ["Juegos completados", d.juegos],
      ["Preguntas respondidas", d.respuestas],
      ["Aciertos en alternativas", d.aciertos == null ? "Sin datos" : `${d.aciertos} %`]
    ].forEach(([nombre, valor]) => {
      const fila = crear("div");
      fila.append(crear("dt", "", nombre), crear("dd", "", valor));
      datos.append(fila);
    });

    zona.replaceChildren(crear("h1", "", sesion.nombre), racha,
      crear("p", "bajada", "La racha suma cuando estudias en 2 días distintos de la semana, antes del sábado de la clase."),
      semanaActual(d.actual), crear("h2", "", "Insignias"), insignias, crear("h2", "", "Estadísticas"), datos);
  }

  exigir(zona, async (sesion) => {
    if (!url()) return zona.replaceChildren(crear("p", "", "El perfil necesita la planilla conectada."));
    mostrar(sesion);
    al.enviar = () => mostrar(sesion);
    al.vencer = () => location.reload();
    try {
      const res = await pedir({ accion: "avance", token: sesion.token });
      if (leerSesion()?.token !== sesion.token) return;
      if (res.error === "sesion") vencer(sesion);
      else if (res.ok) { unir(sesion.persona, res.avance); mostrar(sesion); }
    } catch { /* sin conexión: se muestra lo guardado aquí */ }
  });
})();
