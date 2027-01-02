// Actividad "conectar": unir cada símbolo con su significado mediante una línea.
window.actividadConectar = (raiz, datos) => {
  const SVG = "http://www.w3.org/2000/svg";

  const { crear, boton, mezclar, esOrden, leer } = window.Util;

  raiz.append(crear("p", "leccion", datos.leccion), crear("h1", "", datos.titulo));
  const zona = crear("div");
  raiz.append(zona);
  let observador;
  const progreso = datos.progreso || { leer: () => ({}), guardar() {} };

  function mostrarParte(indice, previo) {
    observador?.disconnect();
    const parte = datos.partes[indice];
    const total = parte.pares.length;
    const uniones = new Map();  // símbolo -> significado (índices de pares)
    const correctos = new Set();
    const errados = new Set();
    let elegida = null, arrastre = null, ignorarClic = false;

    zona.replaceChildren();
    zona.append(crear("p", "bajada", datos.instrucciones));
    const titulo = crear("h2", "", datos.partes.length > 1
      ? `${parte.titulo} (parte ${indice + 1} de ${datos.partes.length})` : parte.titulo);
    titulo.tabIndex = -1;
    zona.append(titulo);

    const tablero = crear("div", "tablero");
    const lienzo = document.createElementNS(SVG, "svg");
    lienzo.setAttribute("aria-hidden", "true");
    const izquierda = crear("div", "columna simbolos");
    const derecha = crear("div", "columna significados");
    tablero.append(lienzo, izquierda, derecha);

    const simbolos = [], significados = [];
    const ficha = (lado, id) => {
      const caja = crear("div", "ficha");
      caja.dataset.lado = lado;
      caja.dataset.id = id;
      const b = boton("", () => tocar(lado, id), "cara");
      caja.append(b, crear("i", "punto"));
      caja.addEventListener("pointerdown", (e) => empezar(e, caja));
      return caja;
    };
    parte.pares.forEach((par, id) => {
      const caja = ficha("simbolo", id);
      const cara = caja.querySelector(".cara");
      if (par.icono) {
        const icono = crear("span", "icono", par.icono);
        icono.setAttribute("aria-hidden", "true");
        cara.append(icono);
      }
      cara.append(crear("span", "nombre", par.simbolo));
      const cita = boton(par.cita, () => leer(par), "cita");
      cita.setAttribute("aria-label", `Leer ${par.cita}`);
      caja.append(cita);
      simbolos[id] = caja;
      izquierda.append(caja);
    });
    let orden;
    if (previo) orden = previo.orden;
    else do { orden = mezclar(parte.pares.keys()); } while (total > 1 && orden.every((v, i) => v === i));
    orden.forEach((id) => {
      const caja = ficha("significado", id);
      caja.querySelector(".cara").append(crear("span", "nombre", parte.pares[id].significado));
      significados[id] = caja;
      derecha.append(caja);
    });

    const aviso = crear("p", "aviso");
    aviso.setAttribute("role", "status");
    const acciones = crear("div", "acciones");
    const comprobar = boton("Comprobar", revisar);
    acciones.append(comprobar);
    zona.append(tablero, aviso, acciones);

    const cajaDe = (lado, id) => (lado === "simbolo" ? simbolos : significados)[id];
    const fija = (lado, id) => lado === "simbolo" ? correctos.has(id)
      : [...uniones].some(([s, m]) => m === id && correctos.has(s));

    function centro(caja) {
      const p = caja.querySelector(".punto").getBoundingClientRect();
      const t = tablero.getBoundingClientRect();
      return { x: p.left + p.width / 2 - t.left, y: p.top + p.height / 2 - t.top };
    }
    function linea(a, b, clase) {
      const l = document.createElementNS(SVG, "line");
      l.setAttribute("x1", a.x); l.setAttribute("y1", a.y);
      l.setAttribute("x2", b.x); l.setAttribute("y2", b.y);
      l.setAttribute("class", clase);
      lienzo.append(l);
    }
    function pintar() {
      lienzo.replaceChildren();
      const usados = new Map([...uniones].map(([s, m]) => [m, s]));
      uniones.forEach((m, s) => linea(centro(simbolos[s]), centro(significados[m]),
        correctos.has(s) ? "bien" : errados.has(s) ? "mal" : ""));
      if (arrastre?.activo) linea(centro(arrastre.caja), arrastre.pos, "suelta");

      const estado = (caja, lado, id, s, otra) => {
        const bien = s != null && correctos.has(s), mal = s != null && errados.has(s);
        caja.classList.toggle("unida", s != null);
        caja.classList.toggle("bien", bien);
        caja.classList.toggle("mal", mal);
        const activa = (elegida && elegida.lado === lado && elegida.id === id)
          || (arrastre?.activo && arrastre.caja === caja);
        caja.classList.toggle("elegida", !!activa);
        const cara = caja.querySelector(".cara");
        cara.setAttribute("aria-pressed", String(!!activa));
        const nombre = lado === "simbolo" ? parte.pares[id].simbolo : parte.pares[id].significado;
        cara.setAttribute("aria-label", nombre + (otra ? `, unido con ${otra}` : "")
          + (bien ? ", correcto" : mal ? ", incorrecto" : ""));
      };
      parte.pares.forEach((_, id) => {
        const m = uniones.get(id), s = usados.get(id);
        estado(simbolos[id], "simbolo", id, m == null ? null : id, m == null ? "" : parte.pares[m].significado);
        estado(significados[id], "significado", id, s ?? null, s == null ? "" : parte.pares[s].simbolo);
      });
      comprobar.disabled = uniones.size < total;
    }

    function unir(a, b) {
      const s = a.lado === "simbolo" ? a.id : b.id;
      const m = a.lado === "simbolo" ? b.id : a.id;
      for (const [s2, m2] of uniones) if (m2 === m) { uniones.delete(s2); errados.delete(s2); }
      uniones.set(s, m);
      errados.delete(s);
      const faltan = total - uniones.size;
      aviso.textContent = faltan ? `Faltan ${faltan} por unir.`.replace("Faltan 1 ", "Falta 1 ")
        : "Ya están todos unidos. Comprueba tus respuestas.";
      anotar();
    }
    function anotar(terminada = false) {
      progreso.guardar({ empezada: true, completada: terminada || !!progreso.leer().completada, terminada,
        parte: indice, orden, uniones: [...uniones], correctos: [...correctos] });
    }
    function tocar(lado, id) {
      if (ignorarClic || fija(lado, id)) return;
      if (elegida && elegida.lado !== lado) { unir(elegida, { lado, id }); elegida = null; }
      else elegida = elegida && elegida.id === id ? null : { lado, id };
      pintar();
    }

    function empezar(e, caja) {
      const lado = caja.dataset.lado, id = Number(caja.dataset.id);
      ignorarClic = false;
      if (e.button || arrastre || e.target.closest(".cita") || fija(lado, id)) return;
      arrastre = { caja, lado, id, puntero: e.pointerId, x: e.clientX, y: e.clientY, activo: false };
      // En window y sin capturar el puntero: capturarlo impediría el clic del botón.
      window.addEventListener("pointermove", mover);
      window.addEventListener("pointerup", soltar);
      window.addEventListener("pointercancel", soltar);
    }
    function destino(e) {
      const c = document.elementFromPoint(e.clientX, e.clientY)?.closest(".ficha");
      if (!c || c.dataset.lado === arrastre.lado || fija(c.dataset.lado, Number(c.dataset.id))) return null;
      return c;
    }
    function mover(e) {
      if (!arrastre || e.pointerId !== arrastre.puntero) return;
      if (!arrastre.activo && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) < 8) return;
      arrastre.activo = true;
      elegida = null;
      const t = tablero.getBoundingClientRect();
      arrastre.pos = { x: e.clientX - t.left, y: e.clientY - t.top };
      const d = destino(e);
      tablero.querySelectorAll(".encima").forEach((n) => n !== d && n.classList.remove("encima"));
      d?.classList.add("encima");
      pintar();
    }
    function soltar(e) {
      if (!arrastre || e.pointerId !== arrastre.puntero) return;
      const { activo, lado, id } = arrastre;
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      tablero.querySelectorAll(".encima").forEach((n) => n.classList.remove("encima"));
      if (activo) {
        const d = e.type === "pointerup" ? destino(e) : null;
        if (d) unir({ lado, id }, { lado: d.dataset.lado, id: Number(d.dataset.id) });
        ignorarClic = true; // el navegador puede lanzar un clic al terminar de arrastrar
        setTimeout(() => { ignorarClic = false; }, 0);
      }
      arrastre = null;
      pintar();
    }

    function revisar() {
      elegida = null;
      errados.clear();
      uniones.forEach((m, s) => {
        // Se compara el texto por si dos símbolos comparten el mismo significado.
        if (parte.pares[m].significado === parte.pares[s].significado) correctos.add(s);
        else errados.add(s);
      });
      pintar();
      anotar(!errados.size && indice === datos.partes.length - 1);
      if (errados.size) {
        aviso.textContent = `${correctos.size} de ${total} correctas. Lee otra vez los versículos marcados con ✗ y cambia esas uniones.`;
        return;
      }
      ganar();
    }
    function ganar() {
      aviso.textContent = `¡Muy bien! Las ${total} son correctas.`;
      const ultima = indice === datos.partes.length - 1;
      if (ultima) datos.alCompletar?.();
      const seguir = boton(ultima ? "Ver el repaso" : `Seguir con ${datos.partes[indice + 1].titulo}`,
        () => (ultima ? mostrarRepaso() : mostrarParte(indice + 1)));
      acciones.replaceChildren(seguir);
      seguir.focus({ preventScroll: true });
    }

    previo?.uniones.forEach(([s, m]) => uniones.set(s, m));
    previo?.correctos.forEach((s) => correctos.add(s));
    if (correctos.size === total) ganar();
    observador = new ResizeObserver(pintar);
    observador.observe(tablero);
    document.fonts?.ready.then(pintar);
    pintar();
    if (indice && !previo) { titulo.focus({ preventScroll: true }); titulo.scrollIntoView({ block: "start" }); }
  }

  function mostrarRepaso() {
    observador?.disconnect();
    zona.replaceChildren();
    const titulo = crear("h2", "", "Repaso");
    titulo.tabIndex = -1;
    zona.append(titulo);
    datos.partes.forEach((parte) => {
      const lista = crear("dl", "repaso");
      parte.pares.forEach((par) => {
        const dt = crear("dt", "", `${par.icono ? par.icono + " " : ""}${par.simbolo}`);
        const dd = crear("dd");
        dd.append(crear("strong", "", par.significado), boton(par.cita, () => leer(par), "cita"));
        if (par.nota) dd.append(crear("p", "", par.nota));
        lista.append(dt, dd);
      });
      zona.append(crear("h3", "", parte.titulo), lista);
    });
    if (datos.preguntas?.length) {
      const lista = crear("ol", "preguntas");
      datos.preguntas.forEach((p) => lista.append(crear("li", "", p)));
      zona.append(crear("h3", "", "Para conversar en la clase"), lista);
    }
    const acciones = crear("div", "acciones");
    acciones.append(boton("Jugar otra vez", () => mostrarParte(0)));
    zona.append(acciones, crear("p", "fuente", "Versículos: Reina-Valera 1909, con ortografía actualizada."));
    titulo.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // Retoma lo guardado, salvo que la actividad haya cambiado desde entonces.
  const previo = progreso.leer();
  const pares = datos.partes[previo.parte]?.pares;
  if (previo.terminada) mostrarRepaso();
  else if (pares && esOrden(previo.orden, pares.length)) mostrarParte(previo.parte, previo);
  else mostrarParte(0);
};
