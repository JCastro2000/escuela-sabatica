// Lista de semanas que aparece en la portada.
// Cuando una semana tenga actividades, agrega la lista  actividades: [...]
// Para el perfil: "enClase: true" en los juegos grupales, que no cuentan para la racha, y en las
// preguntas "semana" (la misma del archivo) y "preguntas" (cuántas son).
// "archivo" es el nombre del archivo que está en esta carpeta, sin ".js".
window.TRIMESTRE = {
  titulo: "Grandes profecías apocalípticas",
  fechas: "Primer trimestre de 2027",
  semanas: [
    { inicio: "2026-12-26", titulo: "La interpretación de las profecías apocalípticas", actividades: [
      { nombre: "Une los símbolos", archivo: "2027-t1-01" },
      { nombre: "Ordena los acontecimientos", archivo: "2027-t1-01-orden" },
      { nombre: "¿Quién es Él? (por equipos)", archivo: "2027-t1-01-equipos", enClase: true }
    ] },
    { inicio: "2027-01-02", titulo: "El ABC de las profecías apocalípticas", actividades: [
      { nombre: "3 preguntas de la semana", archivo: "2027-t1-02-preguntas", semana: "2027-t1-02", preguntas: 3 }
    ] },
    { inicio: "2027-01-09", titulo: "El Hijo del hombre y el juicio final" },
    { inicio: "2027-01-16", titulo: "El Príncipe del ejército celestial" },
    { inicio: "2027-01-23", titulo: "La venida del Mesías" },
    { inicio: "2027-01-30", titulo: "El Día escatológico de la Expiación" },
    { inicio: "2027-02-06", titulo: "El sermón apocalíptico de Jesús" },
    { inicio: "2027-02-13", titulo: "El Hijo, la iglesia y el dragón" },
    { inicio: "2027-02-20", titulo: "La bestia del mar" },
    { inicio: "2027-02-27", titulo: "La bestia de la tierra" },
    { inicio: "2027-03-06", titulo: "El mensaje de los tres ángeles" },
    { inicio: "2027-03-13", titulo: "La bendita esperanza de la Segunda Venida" },
    { inicio: "2027-03-20", titulo: "Preparación para su regreso" }
  ]
};
