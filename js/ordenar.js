// Actividad "ordenar": poner las frases en el orden del pasaje.
window.actividadOrdenar = (raiz, datos) => {
  const { crear, boton, mezclar, esOrden, leer } = window.Util;
  raiz.append(crear("p", "leccion", datos.leccion), crear("h1", "", datos.titulo));
  const zona = crear("div");
  raiz.append(zona);

  const progreso = datos.progreso || { leer: () => ({}), guardar() {} };

  function iniciar(previo) {
    const total = datos.elementos.length;
    let terminado = false, arrastre = null, orden;
    if (previo) orden = previo.orden;
    else do { orden = mezclar(datos.elementos.keys()); } while (total > 1 && orden.every((v, i) => v === i));

    const lista = crear("ol", "orden");
    const aviso = crear("p", "aviso");
    aviso.setAttribute("role", "status");
    const acciones = crear("div", "acciones");
    const comprobar = boton("Comprobar", revisar);
    acciones.append(comprobar, boton(`Leer ${datos.pasaje.cita}`, () => leer(datos.pasaje), "boton claro"));

    orden.forEach((id) => {
      const li = crear("li");
      li.dataset.id = id;
      const flecha = (signo, nombre, paso) => {
        const b = boton(signo, () => mover(li, paso, b), "flecha");
        b.setAttribute("aria-label", `${nombre}: ${datos.elementos[id]}`);
        return b;
      };
      li.append(crear("span", "puesto"), crear("span", "texto", datos.elementos[id]), crear("span", "marca"),
        flecha("↑", "Subir", -1), flecha("↓", "Bajar", 1));
      li.addEventListener("pointerdown", (e) => empezar(e, li));
      lista.append(li);
    });
    zona.replaceChildren(crear("p", "bajada", datos.instrucciones), lista, aviso, acciones);
    numerar();
    if (previo?.terminada) revisar();

    function anotar(terminada = false) {
      progreso.guardar({ empezada: true, completada: terminada || !!progreso.leer().completada, terminada,
        orden: [...lista.children].map((li) => Number(li.dataset.id)) });
    }
    function numerar() {
      [...lista.children].forEach((li, i) => {
        li.querySelector(".puesto").textContent = i + 1;
        const [subir, bajar] = li.querySelectorAll(".flecha");
        subir.disabled = terminado || i === 0;
        bajar.disabled = terminado || i === total - 1;
      });
    }
    function limpiar() {
      aviso.textContent = "";
      lista.querySelectorAll("li").forEach((li) => {
        li.classList.remove("bien", "mal");
        li.querySelector(".marca").textContent = "";
      });
    }
    function mover(li, paso, origen) {
      const otra = paso < 0 ? li.previousElementSibling : li.nextElementSibling;
      if (terminado || !otra) return;
      if (paso < 0) otra.before(li); else otra.after(li);
      limpiar();
      numerar();
      anotar();
      if (!origen.disabled) origen.focus();
    }
    function empezar(e, li) {
      if (terminado || arrastre || e.button || e.target.closest("button")) return;
      // Con el dedo solo se arrastra desde el número; el resto sirve para desplazar la página.
      if (e.pointerType === "touch" && !e.target.closest(".puesto")) return;
      arrastre = { li, puntero: e.pointerId };
      li.classList.add("moviendo");
      window.addEventListener("pointermove", seguir);
      window.addEventListener("pointerup", soltar);
      window.addEventListener("pointercancel", soltar);
    }
    function seguir(e) {
      if (e.pointerId !== arrastre?.puntero) return;
      const { li } = arrastre;
      // Se ubica antes de la primera frase cuyo centro queda debajo del dedo.
      const resto = [...lista.children].filter((n) => n !== li);
      const siguiente = resto.find((n) => {
        const r = n.getBoundingClientRect();
        return e.clientY < r.top + r.height / 2;
      }) || null;
      if (li.nextElementSibling !== siguiente) {
        lista.insertBefore(li, siguiente);
        limpiar();
        numerar();
        anotar();
      }
    }
    function soltar(e) {
      if (e.pointerId !== arrastre?.puntero) return;
      arrastre.li.classList.remove("moviendo");
      arrastre = null;
      window.removeEventListener("pointermove", seguir);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    }
    function revisar() {
      let bien = 0;
      [...lista.children].forEach((li, i) => {
        const ok = Number(li.dataset.id) === i;
        bien += ok;
        li.classList.toggle("bien", ok);
        li.classList.toggle("mal", !ok);
        li.querySelector(".marca").textContent = ok ? "✓" : "✗";
      });
      anotar(bien === total);
      if (bien < total) {
        aviso.textContent = `${bien} de ${total} en su lugar. Lee otra vez el pasaje y mueve las marcadas con ✗.`;
        return;
      }
      terminado = true;
      datos.alCompletar?.();
      numerar();
      aviso.textContent = "¡Muy bien! Ese es el orden del texto.";
      const preguntas = crear("ol", "preguntas");
      (datos.preguntas || []).forEach((p) => preguntas.append(crear("li", "", p)));
      comprobar.replaceWith(boton("Jugar otra vez", () => iniciar()));
      if (preguntas.children.length) acciones.before(crear("h2", "", "Para conversar"), preguntas);
      if (datos.invitacion) {
        const caja = crear("div", "invitacion");
        caja.append(crear("h2", "", "¿Quieres entenderlo mejor?"), crear("p", "", datos.invitacion));
        acciones.before(caja);
      }
    }
  }
  const guardado = progreso.leer();
  iniciar(esOrden(guardado.orden, datos.elementos.length) ? guardado : undefined);
};
