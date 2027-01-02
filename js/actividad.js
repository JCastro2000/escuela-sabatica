// Carga los datos de la semana indicada en ?s= y arranca el tipo de actividad.
(() => {
  const raiz = document.getElementById("actividad");
  const propio = document.currentScript.src;
  const TIPOS = {
    conectar: window.actividadConectar,
    equipos: window.actividadEquipos,
    ordenar: window.actividadOrdenar,
    preguntas: window.actividadPreguntas
  };
  const semana = new URLSearchParams(location.search).get("s") || "";

  function error() {
    const p = document.createElement("p");
    p.textContent = "No encontramos esta actividad. Vuelve a la lista y elige otra semana.";
    raiz.append(p);
  }

  const prueba = window.Ingreso.prueba();
  if (!/^[a-z0-9-]+$/i.test(semana) || (prueba && !prueba.includes(semana))) return error();
  const script = document.createElement("script");
  script.src = `semanas/${semana}.js${new URL(propio).search}`; // mismo ?v= que este archivo
  script.onerror = error;
  script.onload = () => {
    const datos = window.ACTIVIDAD;
    if (!datos || !TIPOS[datos.tipo]) return error();
    document.title = datos.titulo;
    const zona = document.createElement("div");
    raiz.append(zona);
    datos.alCompletar = () => {
      if (!window.Ingreso.completar(semana, datos.titulo) || raiz.querySelector(".anotada")) return;
      const p = document.createElement("p");
      p.className = "anotada";
      const a = document.createElement("a");
      a.href = "perfil.html";
      a.textContent = "Ver mi perfil";
      p.append("Actividad anotada en tu perfil. ", a);
      raiz.append(p);
    };
    window.Ingreso.exigir(zona, (sesion) => {
      if (!sesion) datos.progreso = window.Ingreso.progreso(semana);
      TIPOS[datos.tipo](zona, datos);
    });
  };
  document.head.append(script);
})();
