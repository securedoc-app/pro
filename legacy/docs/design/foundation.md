# Fase 1 · Fundación

**Estado:** integrada en la mesa piloto de Desarrollo; el resto de la app sigue en legacy.
**Objetivo:** tener tokens y componentes estables antes de tocar pantallas reales.

## Archivos

```text
css/
├── sd-tokens.css       # --sd-* semánticos, claro/oscuro/preferencia
├── sd-base.css         # base limitada a .sd-root
└── sd-components.css   # componentes con prefijo .sd-
```

Demostración: `foundation.html`.

## Decisiones

- La mesa nueva usa `--sd-*`.
- La app legacy conserva Bootswatch y sus 25 temas.
- No se definen ni sobrescriben `--bs-*` globales.
- La base no usa selectores globales de `body`/`h1`; todo entra por `.sd-root`.
- Los componentes llevan prefijo `sd-` para no colisionar con Bootstrap.
- El puente entre legacy y mesa nueva será scoped, por componente, no global.

## Componentes disponibles

- Botones: primario, secundario, ghost, peligro, deshabilitado.
- Estados: neutral, éxito, aviso, peligro.
- Superficies y secciones.
- Listas de datos.
- Campos de formulario.
- Estados vacío/error y spinner.
- Tabs accesibles.
- Sello de expediente.
- Diálogo visual.
- Toast.

## Lo que todavía no hace

- Ya está enlazado desde `index.html` para la mesa piloto.
- No reemplaza componentes existentes.
- No se ha probado contra los 25 temas Bootswatch.
- No incluye aún tablas complejas, editor de código ni previsualización.

## Siguiente paso

Fase 2: integrar una sola pantalla real —Desarrollo— usando esta fundación, con una rama/feature flag, capturas antes/después y pruebas. No se migra el resto hasta validar esa pantalla.
