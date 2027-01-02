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
  Con `invitacion` aparece al final un mensaje para ir al día de la lección que trata el tema.
- `equipos`: pistas para proyectar, con marcador. Ejemplo: `semanas/2027-t1-01-equipos.js`.
- `preguntas`: preguntas para responder en la semana, de alternativas o abiertas. Sin planilla
  conectada, cada persona escribe su nombre o apodo y las respuestas quedan solo en su dispositivo.
  Con planilla, entra con nombre y contraseña, sus respuestas te llegan y puede verlas en otro
  teléfono. Ejemplo: `semanas/2027-t1-02-preguntas.js`. En cada archivo nuevo cambia `semana`,
  que identifica las respuestas, y empieza cada semana con las preguntas en el orden definitivo:
  la planilla las distingue por su número.

## Perfil, racha e insignias

`perfil.html` muestra a cada persona sus datos, calculados en `js/logros.js` con las fechas de la
planilla. Cada semana va desde el sábado en que empieza la lección hasta el viernes antes de la clase.

- Cada uno marca, en la portada o en su perfil, el día de la lección que estudió. Es aparte de las
  actividades. La hoja «Estudio» guarda ese día y la fecha real en que lo marcó: la lección del
  jueves se puede estudiar el viernes.
- La racha son los días reales seguidos. Varias partes marcadas el mismo día cuentan como uno. Si hoy
  aún no se marca nada, la racha de ayer sigue en pie.
- En `semanas/indice.js`, marca los juegos grupales con `enClase: true`, y en las preguntas indica
  `semana` y `preguntas` (cuántas son). Si no, la semana no se podrá completar.

## Versión de prueba

Con la línea `prueba: [...]` en `js/config.js`, el sitio muestra solo esas actividades, sin ingreso,
perfil ni envío a la planilla. El progreso queda en el navegador de cada teléfono.

Para volver al sitio completo: primero publica `apps-script/Codigo.gs` como nueva versión en Apps
Script (sin eso, el registro de estudio no se guarda) y después borra esa línea y sube el `?v=`.

## Publicar cambios en el código

Si cambias algo de `js/` o `css/`, sube el número de `?v=7` en `index.html`, `actividad.html` y `perfil.html` para
que los teléfonos no usen la versión anterior.

## Conectar la planilla de respuestas

1. Crea una planilla nueva en Google Sheets. No la compartas: tiene nombres y respuestas.
2. En la planilla, abre **Extensiones → Apps Script**, borra lo que haya, pega el contenido de
   `apps-script/Codigo.gs` y guarda.
3. Toca **Implementar → Nueva implementación**, elige el tipo **Aplicación web**, con
   **Ejecutar como: Yo** y **Quién tiene acceso: Cualquier persona**. Autoriza el script cuando lo pida.
4. Copia la URL que termina en `/exec` y pégala en `js/config.js`:
   `window.CONFIG = { urlRespuestas: "https://script.google.com/macros/s/.../exec" };`
5. Publica el cambio, entra con **Es mi primera vez** y responde una pregunta de prueba. Deben
   aparecer una fila en la hoja `Personas` y otra en `Respuestas`.

Si después cambias el script, usa **Implementar → Administrar implementaciones → Editar →
Nueva versión** para conservar la misma URL.

### Nombres y contraseñas

- Con planilla conectada, el ingreso es la primera pantalla del sitio y de todas las actividades
  (`js/ingreso.js`).
- No se guardan contraseñas: en `Personas` hay una sal y una huella de cada una, y la huella de las
  sesiones abiertas. No edites esas columnas.
- Los nombres se comparan sin mayúsculas ni tildes: "María" y "maria" son la misma persona.
- Tras 5 intentos fallidos, ese nombre queda bloqueado 10 minutos.
- Con "Recordarme en este teléfono" la sesión dura 180 días; sin eso, 1 día como máximo.
- **Contraseña olvidada:** borra la fila completa de esa persona en `Personas` (no la de
  `Respuestas`). Ella vuelve a **Es mi primera vez** con el mismo nombre y recupera sus respuestas.
  Hazlo cuando esté lista para crearla: mientras tanto, cualquiera podría registrar ese nombre.
- Si cambias un nombre en una hoja, cámbialo igual en la otra.

La URL queda visible en el sitio, así que cualquiera que la conozca puede crear un nombre nuevo y
enviar respuestas, pero no leer las de otras personas. Las respuestas dadas antes de conectar la
planilla se envían cuando alguien entra con ese mismo nombre en ese teléfono.

## Versículos

Se usa la Reina-Valera 1909, que es de dominio público.
