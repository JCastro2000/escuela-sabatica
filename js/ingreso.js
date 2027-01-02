// Ingreso con nombre y contraseña, y envío de respuestas a la planilla. Lo usan la portada y las actividades.
window.Ingreso = (() => {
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

  const prueba = () => window.CONFIG?.prueba;
  const url = () => (prueba() ? "" : window.CONFIG?.urlRespuestas || "");
  const nuevoId = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  // Igual que en apps-script/Codigo.gs: minúsculas, sin tildes y con espacios simples.
  const normalizar = (nombre) => String(nombre).normalize("NFKC").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/^[' ]+/, "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u0302\u0308]/g, "").normalize("NFC");
  const claveAvance = (semana, persona) => `es.avance:${semana}:${persona}`;
  const personaDe = (item) => item.persona || normalizar(item.nombre);
  const numeroDe = (item) => Number.parseInt(item.pregunta, 10) || 0; // 0: juego completado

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
  // Lo que cada página quiere hacer cuando se envía algo o vence la sesión.
  const al = { enviar() {}, vencer() {} };

  async function pedir(cuerpo, keepalive = false) {
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), 30000);
    try {
      const res = await fetch(url(), {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(cuerpo),
        signal: control.signal,
        keepalive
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
    al.vencer();
  }

  // Historia para el perfil: qué se hizo y cuándo, una entrada por pregunta o juego.
  const claveHistoria = (persona) => `es.historia:${persona}`;
  const historia = (persona) => cargar(claveHistoria(persona), []);
  function anotarHistoria(persona, entradas, reemplazar) {
    const mapa = new Map(historia(persona).map((h) => [`${h.semana}:${h.numero}`, h]));
    entradas.forEach(({ semana, numero, fecha, correcta }) => {
      const clave = `${semana}:${numero}`;
      if (fecha && (reemplazar || !mapa.has(clave))) mapa.set(clave, { semana, numero, fecha, correcta });
    });
    guardar(claveHistoria(persona), [...mapa.values()]);
  }

  // Deja algo en la cola de envío y en la historia de quien tiene la sesión abierta.
  function registrar({ id = nuevoId(), semana, pregunta, respuesta, correcta = null }) {
    const sesion = leerSesion();
    const item = { id, semana, pregunta, respuesta, correcta, fecha: Date.now(), nombre: sesion.nombre, persona: sesion.persona };
    guardar("es.cola", [...cargar("es.cola", []), item]);
    anotarHistoria(sesion.persona, [{ ...item, numero: numeroDe(item),
      correcta: correcta === true ? "Sí" : correcta === false ? "No" : "" }], false);
  }

  // Anota un juego terminado. Devuelve false si no hay sesión.
  function completar(actividad, titulo) {
    const sesion = leerSesion();
    if (!url() || !sesion) return false;
    if (!historia(sesion.persona).some((h) => h.semana === actividad && !h.numero)) {
      registrar({ semana: actividad, pregunta: "Actividad completada", respuesta: titulo });
      enviar();
    }
    return true;
  }

  // Progreso de un juego sin ingreso: queda solo en este dispositivo.
  const progreso = (actividad) => ({
    leer: () => cargar(`es.juego:${actividad}`, {}),
    guardar: (estado) => guardar(`es.juego:${actividad}`, estado)
  });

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
      if (vistas.has(pregunta)) return;
      vistas.add(pregunta);
      anotarHistoria(persona, [f], true);
      if (f.numero) anotar(f.semana, f.numero - 1, f.id, f.respuesta, true);
    });
    const enviados = new Set(cargar("es.enviados", []));
    filas.forEach((f) => enviados.add(f.id));
    guardar("es.enviados", [...enviados]);
    const cola = cargar("es.cola", []).filter((r) =>
      personaDe(r) !== persona || !vistas.has(`${r.semana}:${numeroDe(r)}`));
    guardar("es.cola", cola);
    cola.filter((r) => personaDe(r) === persona && numeroDe(r))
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
        const { id, semana, pregunta, respuesta, correcta, fecha } = item;
        const res = await pedir({ accion: "responder", token: sesion.token, id, semana, pregunta, respuesta, correcta, fecha });
        if (res.error === "sesion") { vencer(sesion); break; }
        if (res.ok !== true) continue;
        if (leerSesion()?.token !== sesion.token) break;
        guardar("es.enviados", [...cargar("es.enviados", []), id]);
        guardar("es.cola", cargar("es.cola", []).filter((r) => r.id !== id));
        // Si ya se había respondido en otro teléfono, se muestra esa primera respuesta.
        if (res.previa && unir(sesion.persona, [res.previa])) al.enviar(true);
        else al.enviar();
      }
    } catch {
      // Sin conexión o respuesta ilegible: la cola se conserva para el próximo intento.
    } finally {
      enviando = false;
      al.enviar();
      const actual = leerSesion();
      if (actual && actual.token !== sesion.token) enviar();
    }
  }

  // Estudio que marca cada uno: { día de la lección: fecha real }.
  // "pendientes" son los cambios que la planilla aún no confirma (null: desmarcado).
  const claveEstudio = (persona) => `es.estudio:${persona}`;
  const datosEstudio = (persona) => ({ dias: {}, pendientes: {}, ...cargar(claveEstudio(persona), {}) });
  const estudio = (persona) => {
    const { dias, pendientes } = datosEstudio(persona);
    return Object.fromEntries(Object.entries({ ...dias, ...pendientes }).filter(([, real]) => real));
  };
  let enviandoEstudio = false;
  let cambiosEstudio = 0;
  const estudioPendiente = (persona) =>
    Object.keys(datosEstudio(persona).pendientes).length ? (enviandoEstudio ? "enviando" : "guardado") : "";

  function marcarEstudio(dia, real) {
    const sesion = leerSesion();
    if (!sesion) return al.vencer();
    const d = datosEstudio(sesion.persona);
    d.pendientes[dia] = real;
    guardar(claveEstudio(sesion.persona), d);
    enviarEstudio();
  }

  async function enviarEstudio() {
    const sesion = leerSesion();
    if (enviandoEstudio || !url() || !sesion) return;
    enviandoEstudio = true;
    const { persona, token } = sesion;
    try {
      let par;
      while (leerSesion()?.token === token && (par = Object.entries(datosEstudio(persona).pendientes)[0])) {
        const [dia, real] = par;
        const res = await pedir({ accion: "estudiar", token, dia, real, marcado: !!real });
        if (res.error === "sesion") { vencer(sesion); break; }
        if (res.ok !== true && res.error !== "datos") break;
        if (leerSesion()?.token !== token) break;
        cambiosEstudio++;
        const d = datosEstudio(persona);
        if (res.ok && real) d.dias[dia] = real;
        else if (res.ok) delete d.dias[dia];
        if (d.pendientes[dia] === real || !res.ok) delete d.pendientes[dia]; // si cambió mientras tanto, se manda de nuevo
        guardar(claveEstudio(persona), d);
      }
    } catch {
      // Sin conexión: los cambios quedan pendientes.
    } finally {
      enviandoEstudio = false;
      al.enviar();
      const actual = leerSesion();
      if (actual && actual.token !== token) enviarEstudio();
    }
  }

  function unirEstudio(persona, filas) {
    if (!Array.isArray(filas)) return;
    const dias = Object.fromEntries(filas.map((f) => [f.dia, f.real]));
    guardar(claveEstudio(persona), { ...datosEstudio(persona), dias });
  }

  // Trae lo último de la planilla, por si se usó otro teléfono. Devuelve true si llegó.
  async function sincronizar(sesion) {
    const antes = cambiosEstudio;
    try {
      const res = await pedir({ accion: "avance", token: sesion.token });
      if (leerSesion()?.token !== sesion.token) return false;
      if (res.error === "sesion") vencer(sesion);
      if (!res.ok) return false;
      unir(sesion.persona, res.avance);
      if (antes === cambiosEstudio) unirEstudio(sesion.persona, res.estudio);
      return true;
    } catch { return false; } // sin conexión: se usa lo guardado aquí
  }

  const enviarTodo = () => { enviar(); enviarEstudio(); };
  window.addEventListener("online", enviarTodo);
  enviarTodo();

  function formulario(zona, alEntrar, mensaje = "", primeraVez = !cargar("es.conocido", false), escrito = vencida || cargar("es.nombre", "")) {
    const { crear, boton } = window.Util;
    al.enviar = () => {};
    const elegir = crear("div", "acciones");
    [["Es mi primera vez", true], ["Ya tengo mi acceso", false]].forEach(([rotulo, valor]) => {
      const b = boton(rotulo, () => formulario(zona, alEntrar, "", valor, campo.value), valor === primeraVez ? "boton" : "boton claro");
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
        const sesion = abrirSesion(res, recordar.checked);
        guardar("es.conocido", true);
        unir(sesion.persona, res.avance || []);
        unirEstudio(sesion.persona, res.estudio);
        alEntrar(sesion);
        enviarTodo();
        return;
      }
      const errores = {
        credenciales: "Nombre o contraseña incorrectos.",
        existe: "Ese nombre ya está registrado. Si es tuyo, elige «Ya tengo mi acceso». Si no, usa otro, por ejemplo con tu apellido.",
        bloqueado: "Demasiados intentos. Espera 10 minutos y vuelve a probar.",
        datos: "Escribe tu nombre y una contraseña de 4 a 64 caracteres."
      };
      aviso.textContent = !res ? "No pudimos conectar. Revisa tu internet y vuelve a intentarlo."
        : errores[res.error] || "No se pudo entrar. Vuelve a intentarlo en un momento.";
      reintentar.hidden = !!res && res.error in errores;
    });
    zona.replaceChildren(crear("p", "privacidad", "Usa una contraseña simple que no uses en otros sitios. El profesor verá tu nombre, tus respuestas y los días de estudio que marques, no tu contraseña."),
      elegir, form);
  }

  function salir() {
    const actual = leerSesion();
    if (!actual) return location.reload();
    const pendientes = cargar("es.cola", []).filter((r) => personaDe(r) === actual.persona).length +
      Object.keys(datosEstudio(actual.persona).pendientes).length;
    if (pendientes && !window.confirm(`Tienes ${pendientes === 1 ? "1 dato" : `${pendientes} datos`} sin enviar. Si sales ahora, se borran de este teléfono y no quedarán en tu perfil. ¿Salir de todos modos?`)) return;
    borrarSesion();
    vencida = "";
    guardar("es.cola", cargar("es.cola", []).filter((r) => personaDe(r) !== actual.persona));
    const borrar = new Set();
    const esSuya = (k) => k === claveHistoria(actual.persona) || k === claveEstudio(actual.persona) ||
      (k.startsWith("es.avance:") && normalizar(k.slice(k.indexOf(":", 10) + 1)) === actual.persona);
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
    pedir({ accion: "salir", token: actual.token }, true).catch(() => {});
    location.href = "index.html";
  }

  // Primera pantalla del sitio: sin sesión no se muestra el contenido.
  // Si no hay planilla conectada, se pasa directo.
  function exigir(zona, seguir) {
    const sesion = prueba() ? null : leerSesion();
    if (!url() || sesion) return seguir(sesion);
    const { crear } = window.Util;
    const caja = crear("div");
    zona.replaceChildren(crear("h1", "", "Bienvenido a tu clase"),
      crear("p", "bajada", "Entra con tu nombre para ver las actividades de cada semana."), caja);
    formulario(caja, (nueva) => {
      zona.replaceChildren();
      seguir(nueva);
      window.scrollTo(0, 0);
    });
  }

  function saludo(sesion) {
    const { crear, boton } = window.Util;
    const barra = crear("div", "saludo");
    const texto = crear("span", "", "Hola, ");
    texto.append(crear("strong", "", sesion.nombre));
    const perfil = crear("a", "boton claro", "Mi perfil");
    perfil.href = "perfil.html";
    const acciones = crear("span", "acciones");
    acciones.append(perfil, boton("Salir", salir, "boton claro"));
    barra.append(texto, acciones);
    return barra;
  }

  return { url, prueba, progreso, cargar, guardar, memoria, claveAvance, nuevoId, leerSesion, pedir, vencer, unir, enviar, al,
    formulario, salir, exigir, saludo, historia, registrar, completar,
    estudio, estudioPendiente, marcarEstudio, sincronizar, vencida: () => vencida };
})();
