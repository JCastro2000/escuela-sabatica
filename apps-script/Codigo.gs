/** @OnlyCurrentDoc El permiso queda limitado a esta planilla. */

// Script vinculado a la planilla del profesor. Solo recibe respuestas; no permite leerlas.
const HOJA = "Respuestas";
const ENCABEZADOS = ["Fecha", "Id", "Semana", "Nombre", "Pregunta", "Respuesta", "Correcta"];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const id = limpiar(d.id, 64);
    const semana = limpiar(d.semana, 20);
    const nombre = limpiar(d.nombre, 40);
    const pregunta = limpiar(d.pregunta, 300);
    const respuesta = limpiar(d.respuesta, 500);
    if (!/^[a-z0-9-]{8,64}$/i.test(id) || !semana || !nombre || !pregunta || !respuesta) return contestar(false);
    const correcta = d.correcta === true ? "Sí" : d.correcta === false ? "No" : "";

    const candado = LockService.getScriptLock();
    candado.waitLock(15000);
    try {
      const hoja = obtenerHoja();
      const filas = hoja.getLastRow() - 1;
      const repetido = filas > 0 &&
        hoja.getRange(2, 2, filas, 1).getValues().some((f) => String(f[0]) === id);
      if (!repetido) {
        hoja.appendRow([new Date(), neutralizar(id), neutralizar(semana), neutralizar(nombre),
          neutralizar(pregunta), neutralizar(respuesta), correcta]);
        SpreadsheetApp.flush();
      }
    } finally {
      candado.releaseLock();
    }
    return contestar(true);
  } catch (error) {
    console.error(error);
    return contestar(false);
  }
}

function doGet() {
  return ContentService.createTextOutput("Este enlace solo recibe respuestas.");
}

function limpiar(valor, maximo) {
  return typeof valor === "string" ? valor.trim().slice(0, maximo) : "";
}

// El apóstrofo inicial hace que la planilla lo trate como texto y no como fórmula.
function neutralizar(texto) {
  return /^[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function obtenerHoja() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(HOJA);
  if (!hoja) hoja = libro.insertSheet(HOJA);
  if (hoja.getLastRow() === 0) hoja.appendRow(ENCABEZADOS);
  return hoja;
}

function contestar(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok }))
    .setMimeType(ContentService.MimeType.JSON);
}
