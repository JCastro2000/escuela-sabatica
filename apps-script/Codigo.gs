/** @OnlyCurrentDoc El permiso queda limitado a esta planilla. */

// Script vinculado a la planilla del profesor. Cada persona entra con nombre y contraseña
// y solo puede leer sus propias respuestas.
const HOJA = "Respuestas";
const ENCABEZADOS = ["Fecha", "Id", "Semana", "Nombre", "Pregunta", "Respuesta", "Correcta"];
const HOJA_PERSONAS = "Personas";
const ENCABEZADOS_PERSONAS = ["Nombre", "Sal", "Huella", "Sesiones"];
const HOJA_ESTUDIO = "Estudio";
const ENCABEZADOS_ESTUDIO = ["Nombre", "Fecha de la lección", "Día de la lección", "Fecha en que estudió", "Día en que estudió",
  "Estudió", "Anotado"];
const VUELTAS = 300;
const MAX_FALLOS = 5;
const BLOQUEO_SEGUNDOS = 600;
const MAX_SESIONES = 5;
const DIA = 24 * 60 * 60 * 1000;

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const acciones = { crear: crear, entrar: entrar, responder: responder, estudiar: estudiar, avance: avance, salir: salir };
    if (!Object.prototype.hasOwnProperty.call(acciones, d.accion)) return contestar(fallo("datos"));
    return contestar(acciones[d.accion](d));
  } catch (error) {
    // Solo el tipo de error: el mensaje podría repetir parte de lo recibido, incluida la contraseña.
    console.error(error.name);
    return contestar(fallo("error"));
  }
}

function doGet() {
  return ContentService.createTextOutput("Este enlace solo recibe respuestas.");
}

function crear(d) {
  const nombre = limpiarNombre(d.nombre);
  const clave = d.clave;
  if (!nombre || !claveValida(clave)) return fallo("datos");
  return conCandado(() => {
    if (buscarPersona(nombre)) return fallo("existe");
    const sal = Utilities.getUuid();
    const hoja = obtenerHoja(HOJA_PERSONAS, ENCABEZADOS_PERSONAS);
    hoja.appendRow([texto(nombre), texto(sal), texto(huellaClave(clave, sal)), "[]"]);
    CacheService.getScriptCache().remove(claveFallos(nombre));
    return abrirSesion(buscarPersona(nombre), d.recordar);
  });
}

function entrar(d) {
  const nombre = limpiarNombre(d.nombre);
  const clave = d.clave;
  if (!nombre || !claveValida(clave)) return credenciales();
  return conCandado(() => {
    const cache = CacheService.getScriptCache();
    const fallos = Number(cache.get(claveFallos(nombre))) || 0;
    if (fallos >= MAX_FALLOS) return fallo("bloqueado");
    const persona = buscarPersona(nombre);
    // Se calcula también si el nombre no existe, para que la respuesta no lo delate.
    const huella = huellaClave(clave, persona ? persona.sal : "sin-persona");
    if (!persona || huella !== persona.huella) {
      cache.put(claveFallos(nombre), String(fallos + 1), BLOQUEO_SEGUNDOS);
      return credenciales();
    }
    cache.remove(claveFallos(nombre));
    return abrirSesion(persona, d.recordar);
  });
}

function responder(d) {
  const id = limpiar(d.id, 64);
  const semana = limpiar(d.semana, 20);
  const pregunta = limpiar(d.pregunta, 300);
  const respuesta = limpiar(d.respuesta, 500);
  const correcta = d.correcta === true ? "Sí" : d.correcta === false ? "No" : "";
  return conCandado(() => {
    const persona = personaDeToken(d.token); // el nombre sale de aquí, nunca del cliente
    if (!persona) return fallo("sesion");
    if (!/^[a-z0-9-]{8,64}$/i.test(id) || !/^[a-z0-9-]+$/i.test(semana) || !pregunta || !respuesta) return fallo("datos");
    if (filasDeRespuestas().some((f) => String(f[1]) === id)) return { ok: true };
    // Cuenta la primera respuesta de cada persona a cada pregunta. Los juegos completados
    // llegan sin número (0) y también se anotan una sola vez.
    const numero = numeroDe(pregunta);
    const previa = respuestasDe(persona.nombre).find((r) => r.semana === semana && r.numero === numero);
    if (previa) return { ok: true, previa: previa };
    obtenerHoja(HOJA, ENCABEZADOS).appendRow([fechaDe(d.fecha), texto(id), texto(semana), texto(persona.nombre),
      texto(pregunta), texto(respuesta), correcta]);
    return { ok: true };
  });
}

// Cada uno marca el día de la lección que estudió ("dia") y se guarda la fecha real en que lo
// marcó ("real"). Hay una sola fila por persona y día de la lección.
function estudiar(d) {
  const dia = limpiar(d.dia, 10);
  const real = limpiar(d.real, 10);
  return conCandado(() => {
    const persona = personaDeToken(d.token);
    if (!persona) return fallo("sesion");
    if (typeof d.marcado !== "boolean" || !fechaCercana(dia, 8) || (d.marcado && !fechaCercana(real, 1))) return fallo("datos");
    const hoja = obtenerHoja(HOJA_ESTUDIO, ENCABEZADOS_ESTUDIO);
    const buscada = normalizar(persona.nombre);
    const i = leerFilas(HOJA_ESTUDIO, ENCABEZADOS_ESTUDIO)
      .findIndex((f) => normalizar(limpiarNombre(String(f[0]))) === buscada && diaDe(f[1]) === dia);
    if (i < 0 && !d.marcado) return { ok: true };
    const fila = [texto(persona.nombre), texto(dia), nombreDia(dia), d.marcado ? texto(real) : "",
      d.marcado ? nombreDia(real) : "", d.marcado ? "Sí" : "No", new Date()];
    if (i >= 0) hoja.getRange(i + 2, 1, 1, fila.length).setValues([fila]);
    else hoja.appendRow(fila);
    return { ok: true };
  });
}

// Fecha real del calendario, hasta 21 días atrás (por lo marcado sin internet) y "adelante" días después.
function fechaCercana(dia, adelante) {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? Date.parse(dia + "T00:00:00Z") : NaN;
  return t <= Date.now() + adelante * DIA && t > Date.now() - 21 * DIA && new Date(t).toISOString().slice(0, 10) === dia;
}

function nombreDia(dia) {
  return ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][new Date(dia + "T00:00:00Z").getUTCDay()];
}

function diaDe(valor) {
  return valor instanceof Date ? Utilities.formatDate(valor, Session.getScriptTimeZone(), "yyyy-MM-dd") : String(valor);
}

function estudioDe(nombre) {
  const buscada = normalizar(nombre);
  return leerFilas(HOJA_ESTUDIO, ENCABEZADOS_ESTUDIO)
    .filter((f) => normalizar(limpiarNombre(String(f[0]))) === buscada && f[5] === "Sí")
    .map((f) => ({ dia: diaDe(f[1]), real: diaDe(f[3]) }));
}

function avance(d) {
  const persona = personaDeToken(d.token);
  if (!persona) return fallo("sesion");
  return { ok: true, nombre: persona.nombre, avance: respuestasDe(persona.nombre), estudio: estudioDe(persona.nombre) };
}

function salir(d) {
  return conCandado(() => {
    const persona = personaDeToken(d.token);
    if (persona) {
      const huella = resumen(d.token);
      guardarSesiones(persona, persona.sesiones.filter((s) => s.h !== huella));
    }
    return { ok: true };
  });
}

function conCandado(tarea) {
  const candado = LockService.getScriptLock();
  candado.waitLock(25000);
  try {
    const resultado = tarea();
    SpreadsheetApp.flush();
    return resultado;
  } finally {
    candado.releaseLock();
  }
}

function abrirSesion(persona, recordar) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  const sesiones = persona.sesiones.filter((s) => s.vence > Date.now());
  sesiones.push({ h: resumen(token), vence: Date.now() + (recordar === true ? 180 : 1) * DIA });
  guardarSesiones(persona, sesiones.slice(-MAX_SESIONES));
  return {
    ok: true, token: token, nombre: persona.nombre,
    avance: respuestasDe(persona.nombre), estudio: estudioDe(persona.nombre)
  };
}

function guardarSesiones(persona, sesiones) {
  obtenerHoja(HOJA_PERSONAS, ENCABEZADOS_PERSONAS).getRange(persona.fila, 4, 1, 1).setValues([[JSON.stringify(sesiones)]]);
}

function personas() {
  return leerFilas(HOJA_PERSONAS, ENCABEZADOS_PERSONAS).map((f, i) => {
    let sesiones = [];
    try { sesiones = JSON.parse(f[3]) || []; } catch (error) { /* celda vacía o editada a mano */ }
    return { fila: i + 2, nombre: limpiarNombre(String(f[0])), sal: String(f[1]), huella: String(f[2]), sesiones: sesiones };
  });
}

function buscarPersona(nombre) {
  const buscada = normalizar(nombre);
  return personas().find((p) => normalizar(p.nombre) === buscada);
}

function personaDeToken(token) {
  if (typeof token !== "string" || token.length < 32 || token.length > 100) return null;
  const huella = resumen(token);
  return personas().find((p) => p.sesiones.some((s) => s.h === huella && s.vence > Date.now())) || null;
}

function filasDeRespuestas() {
  return leerFilas(HOJA, ENCABEZADOS);
}

function respuestasDe(nombre) {
  const buscada = normalizar(nombre);
  return filasDeRespuestas()
    .filter((f) => normalizar(limpiarNombre(String(f[3]))) === buscada)
    .map((f) => ({
      id: String(f[1]), semana: String(f[2]), numero: numeroDe(String(f[4])), respuesta: String(f[5]),
      fecha: f[0] instanceof Date ? f[0].getTime() : 0, correcta: String(f[6])
    }));
}

function numeroDe(pregunta) {
  return Number((/^(\d+)\./.exec(pregunta) || [])[1]) || 0;
}

// Respeta la hora en que se respondió sin internet, hasta 7 días atrás.
function fechaDe(valor) {
  const ahora = Date.now();
  return typeof valor === "number" && valor <= ahora && valor > ahora - 7 * DIA ? new Date(valor) : new Date(ahora);
}

function claveValida(clave) {
  return typeof clave === "string" && clave.length >= 4 && clave.length <= 64;
}

function limpiarNombre(valor) {
  if (typeof valor !== "string") return "";
  return valor.normalize("NFKC").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/^[' ]+/, "").slice(0, 40).trim();
}

// Para comparar nombres: minúsculas y sin tildes (la ñ se conserva). Igual en js/preguntas.js.
function normalizar(nombre) {
  return nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u0302\u0308]/g, "").normalize("NFC");
}

// Sal propia y SHA-256 repetido. La contraseña nunca se guarda.
function huellaClave(clave, sal) {
  const salBytes = Utilities.newBlob(sal).getBytes();
  let bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + clave, Utilities.Charset.UTF_8);
  for (let i = 1; i < VUELTAS; i++) {
    bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes.concat(salBytes));
  }
  return Utilities.base64Encode(bytes);
}

function resumen(valor) {
  return Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, valor, Utilities.Charset.UTF_8));
}

function claveFallos(nombre) {
  return "fallos:" + resumen(normalizar(nombre));
}

function limpiar(valor, maximo) {
  return typeof valor === "string" ? valor.trim().slice(0, maximo) : "";
}

// El apóstrofo inicial hace que la planilla lo trate como texto: ni fórmula, ni número, ni fecha.
function texto(valor) {
  return "'" + valor;
}

function obtenerHoja(nombre, encabezados) {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(nombre);
  if (!hoja) hoja = libro.insertSheet(nombre);
  if (hoja.getLastRow() === 0) hoja.appendRow(encabezados);
  return hoja;
}

function leerFilas(nombre, encabezados) {
  const hoja = obtenerHoja(nombre, encabezados);
  const filas = hoja.getLastRow() - 1;
  return filas > 0 ? hoja.getRange(2, 1, filas, encabezados.length).getValues() : [];
}

function fallo(error) {
  return { ok: false, error: error };
}

function credenciales() {
  return { ok: false, error: "credenciales", mensaje: "Nombre o contraseña incorrectos" };
}

function contestar(respuesta) {
  return ContentService.createTextOutput(JSON.stringify(respuesta))
    .setMimeType(ContentService.MimeType.JSON);
}
