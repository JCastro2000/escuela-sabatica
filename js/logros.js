// Calcula racha, insignias y estadísticas de una persona.
// estudio: { día de la lección: fecha real en que lo marcó }. La racha usa las fechas reales.
// historia: [{ semana, numero, fecha, correcta }]. "numero" es 0 en los juegos completados.
window.calcularLogros = (historia, estudio, trimestre, ahora = new Date()) => {
  const mas = (f, dias) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + dias);
  const dia = (ms) => new Date(ms).toDateString();

  const semanas = trimestre.semanas.map((s, i) => {
    const inicio = new Date(s.inicio + "T00:00:00");
    const fin = mas(inicio, 7); // el sábado de la clase ya no cuenta
    const actividades = (s.actividades || []).filter((a) => !a.enClase);
    const de = (a) => historia.filter((h) => h.semana === (a.semana || a.archivo) && !!h.numero === !!a.preguntas);
    const lista = (a) => a.preguntas || 1;
    const aTiempo = actividades.map((a) => de(a).filter((h) => h.fecha < fin.getTime()));
    const dias = new Set(aTiempo.flat().map((h) => dia(h.fecha)));
    const posibles = actividades.reduce((n, a) => n + lista(a), 0);
    return {
      numero: i + 1, titulo: s.titulo, inicio, fin, posibles,
      hechas: aTiempo.flat().length,
      dias,
      actual: ahora >= inicio && ahora < fin,
      futura: ahora < inicio,
      completa: posibles > 0 && actividades.every((a, n) => aTiempo[n].length >= lista(a)),
      constante: posibles > 0 && dias.size >= Math.min(2, posibles),
      temprana: aTiempo.flat().some((h) => h.fecha < mas(inicio, 3).getTime())
    };
  });

  const reales = [...new Set(Object.values(estudio))];
  const { actual: racha, mejor } = window.Estudio.racha(reales, ahora);
  // Días reales de estudio en cada semana, de sábado a viernes.
  const marcados = (s) => reales.filter((d) => {
    const f = new Date(d + "T00:00:00");
    return f >= s.inicio && f < s.fin;
  }).length;

  const cuantas = (prueba) => semanas.filter(prueba).length;
  const conNota = historia.filter((h) => h.correcta === "Sí" || h.correcta === "No");
  return {
    racha, mejor, semanas,
    actual: semanas.find((s) => s.actual) || null,
    juegos: historia.filter((h) => !h.numero).length,
    respuestas: historia.filter((h) => h.numero).length,
    aciertos: conNota.length ? Math.round(100 * conNota.filter((h) => h.correcta === "Sí").length / conNota.length) : null,
    diasEstudio: reales.length,
    partes: Object.keys(estudio).length,
    insignias: [
      { material: "barro", nombre: "Primer paso", como: "Haz tu primera actividad.", veces: historia.length ? 1 : 0 },
      { material: "hierro", nombre: "Buen comienzo", como: "Haz una actividad entre el sábado y el lunes.", veces: cuantas((s) => s.temprana) },
      { material: "bronce", nombre: "Paso a paso", como: "Estudia en 4 días distintos de la misma semana.", veces: cuantas((s) => marcados(s) >= 4) },
      { material: "plata", nombre: "Semana completa", como: "Termina todo antes del sábado, repartido en 2 días o más.", veces: cuantas((s) => s.completa && s.constante) },
      { material: "oro", nombre: "Racha de 7", como: "Estudia 7 días seguidos.", veces: mejor >= 7 ? 1 : 0 },
      { material: "piedra", nombre: "Racha de 30", como: "Estudia 30 días seguidos. Es la piedra que llenó toda la tierra.", veces: mejor >= 30 ? 1 : 0 }
    ]
  };
};
