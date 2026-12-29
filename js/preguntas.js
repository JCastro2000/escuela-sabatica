// Actividad "preguntas": respuestas guardadas en el dispositivo y enviadas a la planilla del profesor.
window.actividadPreguntas = (raiz, datos) => {
  const { crear, boton, leer } = window.Util;
  const { url, cargar, guardar, memoria, claveAvance, nuevoId, leerSesion, pedir, vencer, unir, enviar, al,
    formulario, salir, vencida } = window.Ingreso;
  const total = datos.preguntas.length;
  raiz.append(crear("p", "leccion", datos.leccion), crear("h1", "", datos.titulo), crear("p", "bajada", datos.instrucciones));
  if (!url()) raiz.append(crear("p", "privacidad", "Por ahora tu nombre y tus respuestas se guardan solo en este dispositivo."));
  const zona = crear("div");
  raiz.append(zona);

  let sesion = null; // solo se usa cuando hay planilla conectada
  let nombre = url() ? "" : cargar("es.nombre", "");
  const claveActual = () => claveAvance(datos.semana, url() ? sesion.persona : nombre.toLowerCase());

  function pedirAcceso(mensaje) {
    sesion = null;
    formulario(zona, (nueva) => { sesion = nueva; mostrar(); }, mensaje, false);
  }

  function pedirNombre() {
    al.enviar = () => {};
    const form = crear("form", "nombres");
    const etiqueta = crear("label", "", "Escribe tu nombre o apodo");
    const campo = crear("input");
    campo.id = etiqueta.htmlFor = "nombre";
    campo.maxLength = 40;
    campo.required = true;
    campo.autocomplete = "nickname";
    campo.value = nombre;
    const seguir = crear("button", "boton", "Continuar");
    form.append(etiqueta, campo, seguir);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const valor = campo.value.trim().replace(/\s+/g, " ").slice(0, 40);
      if (!valor) { campo.value = ""; form.reportValidity(); return; }
      nombre = valor;
      guardar("es.nombre", nombre);
      mostrar();
    });
    zona.replaceChildren(form);
    if (nombre) campo.focus();
  }

  function responder(i, respuesta, correcta) {
    // Si en otra pestaña se salió o entró otra persona, no se mezclan las respuestas.
    if (url() && leerSesion()?.token !== sesion.token) return iniciar();
    const avance = cargar(claveActual(), {});
    if (!avance[i]) { // cuenta la primera respuesta
      const id = nuevoId();
      avance[i] = { id, respuesta };
      guardar(claveActual(), avance);
      guardar("es.cola", [...cargar("es.cola", []), {
        id, nombre: url() ? sesion.nombre : nombre, persona: url() ? sesion.persona : undefined, semana: datos.semana,
        pregunta: `${i + 1}. ${datos.preguntas[i].pregunta}`,
        respuesta, correcta
      }]);
    }
    mostrar();
    document.getElementById(`resultado-${i}`).focus();
    enviar();
  }

  function mostrar() {
    const avance = cargar(claveActual(), {});
    const quien = crear("p", "quien");
    quien.append(crear("span", "", "Respondes como "), crear("strong", "", url() ? sesion.nombre : nombre));
    const contador = crear("p", "aviso", `${datos.preguntas.filter((p, i) => avance[i]).length} de ${total} respondidas`);
    contador.setAttribute("role", "status");
    zona.replaceChildren(quien, url() ? boton("Salir", salir, "boton claro") : boton("Cambiar nombre", pedirNombre, "boton claro"), contador);
    const estados = [];

    datos.preguntas.forEach((p, i) => {
      const hecha = avance[i];
      const seccion = crear("section", "consulta");
      seccion.append(crear("h2", "", `${p.dia}: pregunta ${i + 1}`),
        boton(`Leer ${p.pasaje.cita}`, () => leer(p.pasaje), "boton claro"));
      const enunciado = crear("p", "enunciado", p.pregunta);
      enunciado.id = `pregunta-${i}`;
      seccion.append(enunciado);

      if (p.opciones) {
        const opciones = crear("div", "opciones");
        p.opciones.forEach((texto, n) => {
          const b = boton(texto, () => responder(i, texto, n === p.correcta), "opcion");
          if (hecha) {
            b.disabled = true;
            const mia = hecha.respuesta === texto;
            if (n === p.correcta) {
              b.classList.add("bien");
              b.append(mia ? " ✓ (tu respuesta)" : " ✓");
            } else if (mia) {
              b.classList.add("mal");
              b.append(" ✗ (tu respuesta)");
            }
          }
          opciones.append(b);
        });
        seccion.append(opciones);
      } else if (!hecha) {
        const form = crear("form", "abierta");
        const campo = crear("textarea");
        campo.maxLength = 280;
        campo.rows = 3;
        campo.required = true;
        campo.setAttribute("aria-labelledby", enunciado.id);
        form.append(campo, crear("p", "fuente", "Máximo 280 letras. Revísala antes de guardar: después no se puede cambiar."),
          crear("button", "boton", "Guardar respuesta"));
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const valor = campo.value.trim();
          if (!valor) { campo.value = ""; form.reportValidity(); return; }
          responder(i, valor, null);
        });
        seccion.append(form);
      } else {
        seccion.append(crear("p", "escrita", hecha.respuesta));
      }

      if (hecha) {
        const resultado = crear("div", "resultado");
        resultado.id = `resultado-${i}`;
        resultado.tabIndex = -1;
        if (p.opciones) {
          const acierto = hecha.respuesta === p.opciones[p.correcta];
          resultado.append(crear("p", "", `${acierto ? "¡Muy bien!" : "No es esa."} ${p.explicacion}`));
        }
        const estado = crear("p", "fuente");
        estado.setAttribute("role", "status");
        estados.push([estado, hecha.id]);
        resultado.append(estado);
        seccion.append(resultado);
      }
      zona.append(seccion);
    });

    al.enviar = (cambio) => {
      if (cambio) return mostrar();
      const enviados = cargar("es.enviados", []);
      estados.forEach(([nodo, id]) => {
        nodo.textContent = enviados.includes(id) ? "Enviado al profesor."
          : memoria.has("es.cola") ? "Pendiente de enviar. Este navegador no deja guardar: no cierres la página."
          : "Guardado aquí, pendiente de enviar.";
      });
    };
    al.enviar();
  }

  const MENSAJE_VENCIDA = "Tu sesión venció. Entra de nuevo; tus respuestas pendientes siguen guardadas.";
  async function iniciar() {
    if (!url()) return nombre ? mostrar() : pedirNombre();
    sesion = leerSesion();
    if (!sesion) return pedirAcceso(vencida() ? MENSAJE_VENCIDA : "");
    mostrar();
    enviar();
    const actual = sesion;
    try {
      const res = await pedir({ accion: "avance", token: actual.token });
      if (leerSesion()?.token !== actual.token) return;
      if (res.error === "sesion") vencer(actual);
      else if (res.ok && unir(actual.persona, res.avance)) mostrar();
    } catch { /* sin conexión: se muestra lo guardado aquí */ }
  }
  al.vencer = () => pedirAcceso(MENSAJE_VENCIDA);
  iniciar();
};
