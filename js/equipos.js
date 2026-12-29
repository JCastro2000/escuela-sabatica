// Actividad "equipos": pistas para proyectar en la clase, con marcador.
window.actividadEquipos = (raiz, datos) => {
  const { crear, boton } = window.Util;
  raiz.append(crear("p", "leccion", datos.leccion), crear("h1", "", datos.titulo));
  const zona = crear("div");
  raiz.append(zona);
  let equipos = ["Equipo 1", "Equipo 2"].map((nombre) => ({ nombre, puntos: 0 }));

  function preparar() {
    const nombres = crear("div", "nombres");
    const acciones = crear("div", "acciones");
    const campo = (valor) => {
      const i = crear("input");
      i.value = valor;
      i.maxLength = 24;
      i.setAttribute("aria-label", `Nombre del equipo ${nombres.children.length + 1}`);
      nombres.append(i);
      return i;
    };
    equipos.forEach((e) => campo(e.nombre));
    const agregar = boton("Agregar equipo", () => {
      campo(`Equipo ${nombres.children.length + 1}`).focus();
      ajustar();
    }, "boton claro");
    const quitar = boton("Quitar equipo", () => { nombres.lastChild.remove(); ajustar(); }, "boton claro");
    const ajustar = () => {
      agregar.disabled = nombres.children.length >= 4;
      quitar.disabled = nombres.children.length <= 2;
    };
    acciones.append(boton("Empezar", () => {
      equipos = [...nombres.children].map((c, i) => ({ nombre: c.value.trim() || `Equipo ${i + 1}`, puntos: 0 }));
      ronda(0);
    }), agregar, quitar);
    ajustar();
    zona.replaceChildren(crear("p", "bajada", datos.instrucciones), crear("h2", "", "Equipos"), nombres, acciones);
  }

  function marcador(destacar) {
    const ul = crear("ul", "marcador");
    const mayor = Math.max(...equipos.map((e) => e.puntos));
    equipos.forEach((e) => {
      const li = crear("li", destacar && mayor && e.puntos === mayor ? "gana" : "", e.nombre);
      li.append(crear("b", "", e.puntos));
      ul.append(li);
    });
    return ul;
  }

  function ronda(n) {
    const r = datos.rondas[n];
    const ultima = n === datos.rondas.length - 1;
    const pista = crear("p", "pista", r.pista);
    pista.tabIndex = -1;
    const espacio = crear("div");
    espacio.setAttribute("aria-live", "polite");
    const acciones = crear("div", "acciones");
    const seguir = () => (ultima ? terminar() : ronda(n + 1));

    const ayuda = boton("Dar una ayuda", () => {
      espacio.replaceChildren(crear("p", "aviso", `Busquen en ${r.cita.split(":")[0]}.`));
      ayuda.disabled = true;
    }, "boton claro");
    acciones.append(boton("Mostrar la respuesta", () => {
      const caja = crear("div", "respuesta");
      caja.append(crear("h3", "", r.titulo), crear("strong", "", r.cita), crear("blockquote", "", r.texto));
      if (r.nota) caja.append(crear("p", "fuente", r.nota));
      espacio.replaceChildren(caja, crear("p", "aviso", "¿Quién lo encontró primero?"));
      acciones.replaceChildren(
        ...equipos.map((e) => boton(e.nombre, () => { e.puntos++; seguir(); })),
        boton("Ninguno", seguir, "boton claro"));
    }), ayuda);

    const fin = crear("div", "acciones");
    if (!ultima) fin.append(boton("Terminar el juego", terminar, "boton claro"));
    zona.replaceChildren(crear("p", "bajada", `Pista ${n + 1} de ${datos.rondas.length}`), pista, espacio, acciones, marcador(), fin);
    pista.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function terminar() {
    const mayor = Math.max(...equipos.map((e) => e.puntos));
    const ganan = equipos.filter((e) => e.puntos === mayor);
    const texto = !mayor ? "Nadie sumó puntos esta vez"
      : ganan.length > 1 ? `Empate entre ${ganan.map((e) => e.nombre).join(" y ")}` : `Ganó ${ganan[0].nombre}`;
    const preguntas = crear("ol", "preguntas");
    (datos.preguntas || []).forEach((p) => preguntas.append(crear("li", "", p)));
    const acciones = crear("div", "acciones");
    acciones.append(boton("Jugar otra vez", preparar));
    zona.replaceChildren(crear("p", "pista", texto), marcador(true), crear("h2", "", "Para conversar"), preguntas, acciones);
    window.scrollTo(0, 0);
  }
  preparar();
};
