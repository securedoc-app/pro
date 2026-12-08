# Integración piloto de Desarrollo

**Estado:** piloto real, no desplegado.
**Objetivo:** demostrar que la fundación puede leer datos reales y delegar el builder existente sin reemplazarlo.

## Qué integra

- Botón **Mesa piloto** en la cabecera de Desarrollo.
- Overlay a pantalla completa con `.sd-root` y componentes `sd-*`.
- Home con proyectos, librerías y servicios reales.
- Workspace completo: Resumen, Planificar, Construir y Entregar.
- Resumen calcula preparación y siguiente movimiento con datos reales.
- Planificar, Construir y Entregar muestran definición, código y publicación reales.
- “Abrir builder” delega en `DevModule.openBuilder(id)`: no hay un segundo builder.
- Cerrar devuelve el foco al botón y restaura la consola.
- Tema derivado de `data-bs-theme`.

## Archivos

- `js/dev-pilot.js`
- `css/dev-pilot.css`
- Puente en `js/app.js` (`window.SecureDocDevPilot`).
- `DevModule.getResources` en `js/dev.js`.
- Botón y carga en `index.html`.

## Qué no hace

- No crea, importa, publica ni elimina.
- No modifica datos.
- No reemplaza el modal actual.
- No se ha desplegado.
- Librerías/Servicios se muestran como lectura; su builder sigue en la consola actual.

## Pruebas

- `tests/unit/dev-pilot-source.test.mjs`: puente, fundación y no escritura.
- `tests/e2e/dev-pilot.spec.mjs`: datos, búsqueda, tabs, apertura del builder, foco y cierre.
- Regresión web: `dev-sections`, `admin-role`, `app-groups`.

## Cómo probar

1. Abrir la consola.
2. Desarrollo.
3. **Mesa piloto**.
4. Abrir un proyecto: se cierra el overlay y se abre el builder existente.
5. Volver a la consola.
