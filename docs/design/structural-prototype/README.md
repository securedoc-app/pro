# Prototipo estructural · SecureDoc Studio

Prototipo navegable de la nueva shell propuesta en `../structural-improvement-proposal.md`.

## Abrir

Abre `index.html` en el navegador. No necesita servidor ni dependencias.

## Recorrido

- **Estudio:** home editorial con cambio en curso, release, apps y documentos.
- **Apps:** lista de apps con versiones.
- **Expediente:** clic en una app; pestañas Resumen, Definición, Cambios, Versiones, Datos y Publicación.
- **Nuevo cambio:** flujo de cuatro pasos: Intención → Contexto → Propuesta → Validación.
- **Documentos y Catálogo:** vistas de apoyo.
- **Móvil:** menú lateral, layout de una columna y modal inferior.

## Naturaleza

Es un prototipo de arquitectura de información y lenguaje visual. No ejecuta GitHub, Firebase ni IA reales. Los datos son de ejemplo.

## Validación

- Capturas en `../screenshots/structural-*.png`.
- Prueba e2e: `tests/e2e/structural-prototype.spec.mjs`.
- Objetivo: validar jerarquía, flujo de cambio y estados antes de construir la shell productiva.

## Estados y temas

- Selector **ESTADO** en la barra superior: normal, GitHub no disponible, baseline desactualizado, migración requerida, conflicto y sin workspace.
- Tema **papel** y **noche** con el botón ◐.
- Búsqueda global de apps, cambios, documentos y catálogo.
- Flujo de cambio con propuesta pegada, diff de spec y código, y release candidata.

## Alcance visual

El prototipo implementa dos temas base, **papel** y **noche**, sobre los tokens `--sd-*`. La matriz de 25 temas Bootswatch sigue siendo del sistema legacy y se audita en `../theme-audit.md`; la shell nueva se validará contra esos tokens cuando se integre.
