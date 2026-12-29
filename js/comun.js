// Funciones que comparten todas las actividades.
window.Util = (() => {
  const crear = (etiqueta, clase, texto) => {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  };
  const boton = (texto, accion, clase = "boton") => {
    const b = crear("button", clase, texto);
    b.type = "button";
    b.addEventListener("click", accion);
    return b;
  };
  const mezclar = (lista) => {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const lector = document.getElementById("lector");
  lector?.addEventListener("click", (e) => { if (e.target === lector) lector.close(); });
  const leer = (pasaje) => {
    document.getElementById("lector-cita").textContent = pasaje.cita;
    document.getElementById("lector-texto").textContent = pasaje.texto;
    lector.showModal();
  };
  return { crear, boton, mezclar, leer };
})();
