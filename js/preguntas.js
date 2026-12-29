// Actividad "preguntas": respuestas guardadas en el dispositivo y enviadas a la planilla del profesor.
window.actividadPreguntas = (() => {
  // Si el navegador no deja usar localStorage, los datos duran mientras la página esté abierta.
  const memoria = new Map();
  const cargar = (clave, vacio) => {
    try {
      const texto = memoria.has(clave) ? memoria.get(clave) : localStorage.getItem(clave);
      return JSON.parse(texto) ?? vacio;
    } catch { return vacio; }
  };
  const guardar = (clave, valor) => {
    const texto = JSON.stringify(valor);
    try {
      localStorage.setItem(clave, texto);
      memoria.delete(clave);
    } catch { memoria.set(clave, texto); }
  };

  const url = () => window.CONFIG?.urlRespuestas || "";
  const nuevoId = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let enviando = false;
  let alEnviar = () => {};

  // Manda la cola de a una. Una respuesta solo sale si el servidor contesta ok:true.
  async function enviar() {
    if (enviando || !url()) return;
    enviando = true;
    const probadas = new Set();
    try {
      let item;
      while ((item = cargar("es.cola", []).find((r) => !probadas.has(r.id)))) {
        probadas.add(item.id);
        const control = new AbortController();
        const reloj = setTimeout(() => control.abort(), 20000);
        try {
          const res = await fetch(url(), {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(item),
            signal: control.signal
          });
          if ((await res.json()).ok !== true) continue;
        } finally {
          clearTimeout(reloj);
        }
        guardar("es.enviados", [...cargar("es.enviados", []), item.id]);
        guardar("es.cola", cargar("es.cola", []).filter((r) => r.id !== item.id));
        alEnviar();
      }
    } catch {
      // Sin conexión o respuesta ilegible: la cola se conserva para el próximo intento.
    } finally {
      enviando = false;
      alEnviar();
    }
  }
  window.addEventListener("online", enviar);
  enviar();

  return (raiz, datos) => {
    const { crear, boton, leer } = window.Util;
    const total = datos.preguntas.length;
    raiz.append(crear("p", "leccion", datos.leccion), crear("h1", "", datos.titulo), crear("p", "bajada", datos.instrucciones));
    raiz.append(crear("p", "privacidad", url()
      ? "El profesor verá tu nombre y tus respuestas."
      : "Por ahora tu nombre y tus respuestas se guardan solo en este dispositivo."));
    const zona = crear("div");
    raiz.append(zona);

    let nombre = cargar("es.nombre", "");
    const claveAvance = () => `es.avance:${datos.semana}:${nombre.toLowerCase()}`;

    function pedirNombre() {
      alEnviar = () => {};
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
      const avance = cargar(claveAvance(), {});
      if (!avance[i]) { // cuenta la primera respuesta
        const id = nuevoId();
        avance[i] = { id, respuesta };
        guardar(claveAvance(), avance);
        guardar("es.cola", [...cargar("es.cola", []), {
          id, nombre, semana: datos.semana,
          pregunta: `${i + 1}. ${datos.preguntas[i].pregunta}`,
          respuesta, correcta
        }]);
      }
      mostrar();
      document.getElementById(`resultado-${i}`).focus();
      enviar();
    }

    function mostrar() {
      const avance = cargar(claveAvance(), {});
      const quien = crear("p", "quien");
      quien.append(crear("span", "", "Respondes como "), crear("strong", "", nombre));
      const contador = crear("p", "aviso", `${datos.preguntas.filter((p, i) => avance[i]).length} de ${total} respondidas`);
      contador.setAttribute("role", "status");
      zona.replaceChildren(quien, boton("Cambiar nombre", pedirNombre, "boton claro"), contador);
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

      alEnviar = () => {
        const enviados = cargar("es.enviados", []);
        estados.forEach(([nodo, id]) => {
          nodo.textContent = enviados.includes(id) ? "Enviado al profesor."
            : memoria.has("es.cola") ? "Pendiente de enviar. Este navegador no deja guardar: no cierres la página."
            : "Guardado aquí, pendiente de enviar.";
        });
      };
      alEnviar();
    }

    if (nombre) mostrar(); else pedirNombre();
  };
})();
