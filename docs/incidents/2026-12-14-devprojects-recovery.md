# Incidente: corrupción de `devProjects` del piloto y recuperación

## Qué pasó

Durante pruebas E2E temporales se usaron scripts de limpieza con un decodificador
de Firestore que no manejaba `mapValue`. Al escribir de vuelta el array
`devProjects`, cada app quedó como la cadena `"mapValue"` en lugar de su mapa de
metadatos.

El contenido de las apps no se perdió: seguía en `suarezfco65/securedoc-workspace`
y los punteros en `users/{uid}/appPointers`.

## Detección

La UI de `next/edit.html` mostró 0 apps aunque la sesión era válida. La lectura
directa de Firestore confirmó 27 valores `"mapValue"`.

## Recuperación

Se reconstruyó `devProjects` con los 28 punteros de `appPointers`:

- id, nombre, slug, subtítulo;
- release, versión, commit y fechas;
- estado `published`/`draft`;
- `env.prod` y `env.draft` vacíos (el HTML se hidrata desde el workspace);
- `imported` y `source` para las copias importadas conocidas:
  - `condominio-2` → catálogo `LYeau4sE6pdnlRAN2Ka9`;
  - `gestion-vehiculos-2` → catálogo `cat_mxn04pfieyg1`;
  - `gestion-vehiculos-3` → catálogo `cat_mxn04pfieyg1`;
  - `mw3y7noqoba0` → importada, catálogo desconocido;
- `builder.schemaVersion` y datos mínimos.

## Qué se perdió o quedó aproximado

- `brief` de cada app.
- Icono.
- Especificación avanzada del builder (`spec`, `specText`, prompts).
- Posiblemente datos de `appGroups` por app; el grupo `Hogar al Día` permanece.
- Un puntero sin correspondencia exacta en el array corrupto: se restauraron
  todos los 28 punteros, por lo que puede aparecer una app adicional.
- `source` de `mw3y7noqoba0` no tiene catálogo asociado.

## Verificación

- `devProjects` reconstruido: 28 apps.
- `edit.html` autenticado carga 28 opciones.
- El diálogo “Actualizar copia” abre y cierra sin errores.
- El HTML y los datos de las apps no se tocaron.
- No se eliminaron archivos del workspace.

## Acción pendiente

Revisar con el propietario si falta alguna app o si sobra `mw3y7noqoba0`.
Las pruebas E2E posteriores deben usar decodificadores que manejen `mapValue`.

## Cierre del incidente (2026-12-19)

El propietario instruyó cerrar el incidente de recuperación. Se registra como
estado aceptado:

```text
devProjects          28
appPointers          28
workspace apps       28
src/index.html       28 no vacíos
projectHtml          0
specs recuperados    22
```

Se acepta la pérdida documentada de briefs, iconos y parte de specs. La app
`mw3y7noqoba0` permanece como parte del estado recuperado y requiere revisión
funcional del propietario si se detecta que sobra.

El incidente queda cerrado. Cualquier cambio posterior de apps es operación
normal, no recuperación.
