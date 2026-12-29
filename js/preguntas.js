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
  // Igual que en apps-script/Codigo.gs: minúsculas, sin tildes y con espacios simples.
  const normalizar = (nombre) => String(nombre).normalize("NFKC").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/^[' ]+/, "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u0302\u0308]/g, "").normalize("NFC");
  const claveAvance = (semana, persona) => `es.avance:${semana}:${persona}`;
  const personaDe = (item) => item.persona || normalizar(item.nombre);
  const numeroDe = (item) => Number.parseInt(item.pregunta, 10);

  // La sesión guarda solo el token y el nombre, nunca la contraseña.
  // Con "Recordarme" va a localStorage; sin eso, a sessionStorage.
  let sesionMemoria = null;
  let vencida = "";
  const leerSesion = () => {
    for (const almacen of ["sessionStorage", "localStorage"]) {
      try {
        const s = JSON.parse(window[almacen].getItem("es.sesion"));
        if (s?.token) return s;
      } catch { /* sin acceso al almacenamiento */ }
    }
    return sesionMemoria;
  };
  const borrarSesion = () => {
    sesionMemoria = null;
    for (const almacen of ["sessionStorage", "localStorage"]) {
      try { window[almacen].removeItem("es.sesion"); } catch { /* sin acceso */ }
    }
  };
  const abrirSesion = (datos, recordar) => {
    const s = { token: datos.token, nombre: datos.nombre, persona: normalizar(datos.nombre) };
    borrarSesion();
    vencida = "";
    try {
      window[recordar ? "localStorage" : "sessionStorage"].setItem("es.sesion", JSON.stringify(s));
    } catch { sesionMemoria = s; }
    return s;
  };

  let enviando = false;
  let alEnviar = () => {};
  let alVencer = () => {};

  async function pedir(cuerpo) {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), 30000);
    try {
      const res = await fetch(url(), {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(cuerpo),
        signal: control.signal
      });
      return await res.json();
    } finally {
      clearTimeout(reloj);
    }
  }

  function vencer(sesion) {
    if (leerSesion()?.token !== sesion.token) return;
    borrarSesion();
    vencida = sesion.nombre;
    alVencer();
  }

  // Une lo que hay en la planilla con lo del dispositivo. La primera respuesta manda,
  // y la que ya está en la planilla es la primera. Devuelve true si cambió algo.
  function unir(persona, filas) {
    let cambio = false;
    const anotar = (semana, i, id, respuesta, reemplazar) => {
      const clave = claveAvance(semana, persona);
      const avance = cargar(clave, {});
      if (avance[i] && (!reemplazar || (avance[i].id === id && avance[i].respuesta === respuesta))) return;
      avance[i] = { id, respuesta };
      guardar(clave, avance);
      cambio = true;
    };
    const vistas = new Set();
    filas.forEach((f) => {
      const pregunta = `${f.semana}:${f.numero}`;
      if (!f.numero || vistas.has(pregunta)) return;
      vistas.add(pregunta);
      anotar(f.semana, f.numero - 1, f.id, f.respuesta, true);
    });
    const enviados = new Set(cargar("es.enviados", []));
    filas.forEach((f) => enviados.add(f.id));
    guardar("es.enviados", [...enviados]);
    const cola = cargar("es.cola", []).filter((r) =>
      personaDe(r) !== persona || !vistas.has(`${r.semana}:${numeroDe(r)}`));
    guardar("es.cola", cola);
    cola.filter((r) => personaDe(r) === persona)
      .forEach((r) => anotar(r.semana, numeroDe(r) - 1, r.id, r.respuesta, false));
    return cambio;
  }

  // Manda de a una las respuestas de quien tiene la sesión abierta.
  // Una respuesta solo sale de la cola si el servidor contesta ok:true.
  async function enviar() {
    const sesion = leerSesion();
    if (enviando || !url() || !sesion) return;
    enviando = true;
    const probadas = new Set();
    try {
      let item;
      while (leerSesion()?.token === sesion.token &&
        (item = cargar("es.cola", []).find((r) => personaDe(r) === sesion.persona && !probadas.has(r.id)))) {
        probadas.add(item.id);
        const { id, semana, pregunta, respuesta, correcta } = item;
        const res = await pedir({ accion: "responder", token: sesion.token, id, semana, pregunta, respuesta, correcta });
        if (res.error === "sesion") { vencer(sesion); break; }
        if (res.ok !== true) continue;
        if (leerSesion()?.token !== sesion.token) break;
        guardar("es.enviados", [...cargar("es.enviados", []), id]);
        guardar("es.cola", cargar("es.cola", []).filter((r) => r.id !== id));
        // Si ya se había respondido en otro teléfono, se muestra esa primera respuesta.
        if (res.previa && unir(sesion.persona, [res.previa])) alEnviar(true);
        else alEnviar();
      }
    } catch {
      // Sin conexión o respuesta ilegible: la cola se conserva para el próximo intento.
    } finally {
      enviando = false;
      alEnviar();
      const actual = leerSesion();
      if (actual && actual.token !== sesion.token) enviar();
    }
  }
  window.addEventListener("online", enviar);
  enviar();

  return (raiz, datos) => {
    const { crear, boton, leer } = window.Util;
    const total = datos.preguntas.length;
    raiz.append(crear("p", "leccion", datos.leccion), crear("h1", "", datos.titulo), crear("p", "bajada", datos.instrucciones));
    raiz.append(crear("p", "privacidad", url()
      ? "Usa una contraseña simple que no uses en otros sitios. El profesor verá tu nombre y tus respuestas, no tu contraseña."
      : "Por ahora tu nombre y tus respuestas se guardan solo en este dispositivo."));
    const zona = crear("div");
    raiz.append(zona);

    let sesion = null; // solo se usa cuando hay planilla conectada
    let nombre = url() ? "" : cargar("es.nombre", "");
    const claveActual = () => claveAvance(datos.semana, url() ? sesion.persona : nombre.toLowerCase());

    function pedirAcceso(mensaje = "", primeraVez = false, escrito = vencida || cargar("es.nombre", "")) {
      alEnviar = () => {};
      sesion = null;
      const elegir = crear("div", "acciones");
      [["Entrar", false], ["Es mi primera vez", true]].forEach(([rotulo, valor]) => {
        const b = boton(rotulo, () => pedirAcceso("", valor, campo.value), valor === primeraVez ? "boton" : "boton claro");
        b.setAttribute("aria-pressed", valor === primeraVez);
        elegir.append(b);
      });

      const form = crear("form", "nombres");
      form.method = "post";
      const entrada = (id, rotulo, tipo, autocompletar, maximo) => {
        const etiqueta = crear("label", "", rotulo);
        const i = crear("input");
        i.id = etiqueta.htmlFor = id;
        i.name = autocompletar === "username" ? "username" : "password";
        i.type = tipo;
        i.autocomplete = autocompletar;
        i.maxLength = maximo;
        i.required = true;
        form.append(etiqueta, i);
        return i;
      };
      const campo = entrada("nombre", primeraVez ? "Elige tu nombre o apodo" : "Tu nombre o apodo", "text", "username", 40);
      campo.value = escrito;
      campo.autocapitalize = "words";
      const clave = entrada("clave", primeraVez ? "Crea una contraseña (4 caracteres o más)" : "Tu contraseña",
        "password", primeraVez ? "new-password" : "current-password", 64);
      clave.minLength = 4;
      const ver = boton("Mostrar contraseña", () => {
        const oculta = clave.type === "password";
        clave.type = oculta ? "text" : "password";
        ver.textContent = oculta ? "Ocultar contraseña" : "Mostrar contraseña";
      }, "boton claro");
      const casilla = crear("label", "casilla");
      const recordar = crear("input");
      recordar.type = "checkbox";
      casilla.append(recordar, crear("span", "", "Recordarme en este teléfono"));
      const rotulo = primeraVez ? "Crear mi acceso" : "Entrar";
      const seguir = crear("button", "boton", rotulo);
      const aviso = crear("p", "aviso", mensaje);
      aviso.setAttribute("role", "alert");
      const reintentar = boton("Reintentar", () => form.requestSubmit(), "boton claro");
      reintentar.hidden = true;
      form.append(ver, casilla, crear("p", "fuente", "No la marques en un teléfono compartido."), seguir, aviso, reintentar);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (seguir.disabled) return;
        const valor = campo.value.trim().replace(/\s+/g, " ");
        if (!normalizar(valor)) { campo.value = ""; form.reportValidity(); return; }
        const controles = [seguir, ...elegir.children];
        controles.forEach((b) => { b.disabled = true; });
        seguir.textContent = "Entrando...";
        aviso.textContent = "";
        reintentar.hidden = true;
        let res = null;
        try {
          res = await pedir({ accion: primeraVez ? "crear" : "entrar", nombre: valor, clave: clave.value, recordar: recordar.checked });
        } catch { /* sin conexión */ }
        controles.forEach((b) => { b.disabled = false; });
        seguir.textContent = rotulo;
        if (res?.ok) {
          clave.value = "";
          sesion = abrirSesion(res, recordar.checked);
          unir(sesion.persona, res.avance || []);
          mostrar();
          enviar();
          return;
        }
        const errores = {
          credenciales: "Nombre o contraseña incorrectos.",
          existe: "Ese nombre ya está registrado. Si es tuyo, elige Entrar. Si no, usa otro, por ejemplo con tu apellido.",
          bloqueado: "Demasiados intentos. Espera 10 minutos y vuelve a probar.",
          datos: "Escribe tu nombre y una contraseña de 4 a 64 caracteres."
        };
        aviso.textContent = !res ? "No pudimos conectar. Revisa tu internet y vuelve a intentarlo."
          : errores[res.error] || "No se pudo entrar. Vuelve a intentarlo en un momento.";
        reintentar.hidden = !!res && res.error in errores;
      });
      zona.replaceChildren(elegir, form);
    }

    function salir() {
      const actual = sesion;
      const pendientes = cargar("es.cola", []).filter((r) => personaDe(r) === actual.persona).length;
      if (pendientes && !window.confirm(`Tienes ${pendientes === 1 ? "1 respuesta" : `${pendientes} respuestas`} sin enviar. Si sales ahora, se borran de este teléfono y el profesor no las verá. ¿Salir de todos modos?`)) return;
      borrarSesion();
      vencida = "";
      guardar("es.cola", cargar("es.cola", []).filter((r) => personaDe(r) !== actual.persona));
      const borrar = new Set();
      const esSuya = (k) => k.startsWith("es.avance:") && normalizar(k.slice(k.indexOf(":", 10) + 1)) === actual.persona;
      try { Object.keys(localStorage).filter(esSuya).forEach((k) => borrar.add(k)); } catch { /* sin acceso */ }
      [...memoria.keys()].filter(esSuya).forEach((k) => borrar.add(k));
      borrar.forEach((k) => {
        memoria.delete(k);
        try { localStorage.removeItem(k); } catch { /* sin acceso */ }
      });
      if (normalizar(cargar("es.nombre", "")) === actual.persona) {
        memoria.delete("es.nombre");
        try { localStorage.removeItem("es.nombre"); } catch { /* sin acceso */ }
      }
      pedir({ accion: "salir", token: actual.token }).catch(() => {});
      pedirAcceso("", false, "");
    }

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

      alEnviar = (cambio) => {
        if (cambio) return mostrar();
        const enviados = cargar("es.enviados", []);
        estados.forEach(([nodo, id]) => {
          nodo.textContent = enviados.includes(id) ? "Enviado al profesor."
            : memoria.has("es.cola") ? "Pendiente de enviar. Este navegador no deja guardar: no cierres la página."
            : "Guardado aquí, pendiente de enviar.";
        });
      };
      alEnviar();
    }

    const MENSAJE_VENCIDA = "Tu sesión venció. Entra de nuevo; tus respuestas pendientes siguen guardadas.";
    async function iniciar() {
      if (!url()) return nombre ? mostrar() : pedirNombre();
      sesion = leerSesion();
      if (!sesion) return pedirAcceso(vencida ? MENSAJE_VENCIDA : "");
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
    alVencer = () => pedirAcceso(MENSAJE_VENCIDA);
    iniciar();
  };
})();
