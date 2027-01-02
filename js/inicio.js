window.Ingreso.exigir(document.getElementById("ingreso"), (sesion) => {
  document.getElementById("ingreso").hidden = true;
  const portada = document.getElementById("portada");
  portada.hidden = false;
  if (sesion) {
    const panel = window.Estudio.panel(sesion);
    document.getElementById("fechas").after(panel);
    portada.prepend(window.Ingreso.saludo(sesion));
    window.Ingreso.al.enviar = panel.pintar;
    window.Ingreso.al.vencer = () => location.reload();
    window.Ingreso.sincronizar(sesion).then((llego) => llego && panel.pintar());
  }
  const t = window.TRIMESTRE;
  document.getElementById("trimestre").textContent = t.titulo;
  const prueba = window.Ingreso.prueba();
  document.getElementById("fechas").textContent = prueba
    ? "Tu progreso queda guardado en este teléfono, así que puedes salir y volver cuando quieras."
    : `Actividades para la clase. ${t.fechas}.`;

  const formato = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });
  const ahora = new Date();

  t.semanas.forEach((s, i) => {
    const lista = (s.actividades || []).filter((act) => !prueba || prueba.includes(act.archivo));
    if (prueba && !lista.length) return;
    const inicio = new Date(s.inicio + "T00:00:00");
    const fin = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 7); // el sábado de la clase
    // De domingo a sábado, para que el día de la clase todavía cuente.
    const dia = (n) => new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + n);
    const actual = ahora >= dia(1) && ahora < dia(8);

    const li = document.createElement("li");
    const fila = document.createElement("div");
    fila.className = "semana" + (lista.length ? " lista" : "");

    const numero = document.createElement("span");
    numero.className = "numero";
    numero.textContent = i + 1;
    const cuerpo = document.createElement("span");
    cuerpo.className = "cuerpo";
    const titulo = document.createElement("strong");
    titulo.textContent = s.titulo;
    const detalle = document.createElement("small");
    detalle.textContent = `Clase del ${formato.format(fin)}` + (actual ? ", esta semana" : "");
    cuerpo.append(titulo, detalle);
    fila.append(numero, cuerpo);
    if (lista.length) {
      const enlaces = document.createElement("span");
      enlaces.className = "enlaces";
      lista.forEach((act) => {
        const a = document.createElement("a");
        a.href = `actividad.html?s=${encodeURIComponent(act.archivo)}`;
        a.textContent = act.nombre;
        if (!sesion) {
          const estado = window.Ingreso.progreso(act.archivo).leer();
          if (estado.completada) {
            a.setAttribute("aria-label", `${act.nombre}, completada`);
            a.textContent += " ✓";
          }
          else if (estado.empezada) a.textContent += " (sin terminar)";
        }
        enlaces.append(a);
      });
      cuerpo.append(enlaces);
    } else {
      const estado = document.createElement("span");
      estado.textContent = "Pendiente";
      fila.append(estado);
    }
    li.append(fila);
    document.getElementById("semanas").append(li);
  });
});
// Al volver con "atrás", el navegador puede mostrar la portada sin el progreso nuevo.
window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
