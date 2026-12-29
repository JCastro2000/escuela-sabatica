# Actividades de Escuela Sabática

Sitio estático con una actividad interactiva por semana. No hay que instalar ni compilar nada.

## Agregar una semana

1. Copia `semanas/2027-t1-01.js` con el número de la semana nueva, por ejemplo `semanas/2027-t1-02.js`.
2. Cambia el título, las partes, los pares y las preguntas. Cada par tiene:
   - `simbolo` y `significado`: lo que se une.
   - `cita` y `texto`: el versículo que se abre al tocar la referencia.
   - `icono` y `nota`: opcionales. La nota aparece en el repaso final.
3. En `semanas/indice.js`, agrega a esa semana
   `actividades: [{ nombre: "Une los símbolos", archivo: "2027-t1-02" }]`.
   Una semana puede tener varias actividades.

Conviene poner como máximo siete pares por parte para que quepan en un celular.

## Tipos de actividad

- `conectar`: unir símbolos con significados. Ejemplo: `semanas/2027-t1-01.js`.
- `ordenar`: poner frases en orden. Ejemplo: `semanas/2027-t1-01-orden.js`.
- `equipos`: pistas para proyectar, con marcador. Ejemplo: `semanas/2027-t1-01-equipos.js`.
- `preguntas`: preguntas para responder en la semana, de alternativas o abiertas. Cada persona
  escribe su nombre o apodo y sus respuestas quedan en su dispositivo y, si conectas una planilla,
  también te llegan. Ejemplo: `semanas/2027-t1-02-preguntas.js`. En cada archivo nuevo cambia
  `semana`, que identifica las respuestas.

## Conectar la planilla de respuestas

1. Crea una planilla nueva en Google Sheets. No la compartas: tiene nombres y respuestas.
2. En la planilla, abre **Extensiones → Apps Script**, borra lo que haya, pega el contenido de
   `apps-script/Codigo.gs` y guarda.
3. Toca **Implementar → Nueva implementación**, elige el tipo **Aplicación web**, con
   **Ejecutar como: Yo** y **Quién tiene acceso: Cualquier persona**. Autoriza el script cuando lo pida.
4. Copia la URL que termina en `/exec` y pégala en `js/config.js`:
   `window.CONFIG = { urlRespuestas: "https://script.google.com/macros/s/.../exec" };`
5. Publica el cambio y responde una pregunta de prueba. Debe aparecer una fila en la hoja `Respuestas`.

Si después cambias el script, usa **Implementar → Administrar implementaciones → Editar →
Nueva versión** para conservar la misma URL.

La URL queda visible en el sitio, así que cualquiera que la conozca puede enviar filas, pero no leerlas.
Los nombres no se verifican. Las respuestas dadas antes de conectar la planilla se envían cuando
esa persona vuelve a abrir una actividad.

## Versículos

Se usa la Reina-Valera 1909, que es de dominio público.
