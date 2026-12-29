# Integración piloto de Desarrollo

**Estado:** entrada principal de Desarrollo, desplegada en `v1.0.166`.
**Objetivo:** demostrar que la fundación puede leer datos reales y delegar el builder existente sin reemplazarlo.

## Qué integra

- La sección **Desarrollo** abre directamente la mesa, embebida con `.sd-root` y componentes `sd-*`.
- La consola clásica queda como acceso secundario para crear, importar y operar el builder.
- Home con proyectos, librerías y servicios reales.
- Workspace completo: Resumen, Planificar, Construir y Entregar.
- Resumen calcula preparación y siguiente movimiento con datos reales.
- Planificar, Construir y Entregar muestran definición, código y publicación reales.
- “Editar en la mesa” rehostea el builder existente dentro del workspace: mismo modal, misma lógica, misma vista previa.
- Al cerrar el builder, se vuelve a la etapa y la mesa sigue visible.
- “Consola clásica” devuelve el foco al acceso y restaura la consola legacy.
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
- Rehostea el modal actual dentro de la mesa; no lo duplica.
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
