# Auditoría legacy · Configuración · 25 temas Bootswatch

**Método:** la consola real, con un usuario simulado, abierta en Configuración → Perfil. Para cada tema se aplicó `Theme.apply(tema)` y se capturó la pantalla completa visible.

Capturas: `legacy-theme-audit/config-<tema>.png`.

## Temas revisados

**Claros:** cerulean, cosmo, flatly, journal, litera, lumen, lux, materia, minty, morph, pulse, sandstone, simplex, sketchy, spacelab, united, yeti, zephyr.

**Oscuros:** cyborg, darkly, quartz, slate, solar, superhero, vapor.

## Hallazgos

1. **Configuración sigue usando el lenguaje legacy de Bootstrap.** No comparte `sd-page-head`, `sd-item-card` ni los tokens de la mesa.
2. **La estructura visual es pobre en contenido:** una sola tarjeta de perfil deja un vacío enorme.
3. **Los botones “Cambiar foto/logo” y “Editar” aparecen deshabilitados en la captura** porque el usuario simulado no tiene token de GitHub; no es un fallo de tema.
4. **Los temas oscuros mantienen superficies y texto legibles** en la muestra; no se detectaron textos invisibles en Perfil.
5. **El header “Configuración” no tiene el patrón de página** de Desarrollo/Aplicaciones/Archivos.
6. **Las capturas con títulos dinámicos y avatar roto** reflejan datos del stub, no el diseño.

## Correcciones aplicadas

- No se cambió Configuración en esta iteración; solo se auditó.
- Se corrigieron previamente los tokens `--sd-*` para responder a `data-theme="dark"`.
- El builder y las fichas compartidas ya adaptan tema claro/oscuro.

## Siguiente bloque

- Llevar `sd-page-head` a Configuración.
- Reorganizar Perfil en una ficha con más información útil.
- Auditar Administración y Catálogo con la misma matriz.
- Revisar botones deshabilitados con un usuario con token, no con stub.

## Administración · 25 temas

Capturas: `legacy-theme-audit/admin-<tema>.png`.

- La tabla de administradores y el panel de ayuda mantienen contraste en claros y oscuros.
- Los controles de asignar, actualizar y quitar rol conservan jerarquía.
- El header de Configuración ya se actualizó después de esta captura; Administración sigue usando las tarjetas legacy.

## Catálogo · 25 temas

Capturas: `legacy-theme-audit/catalog-<tema>.png`.

- La sesión simulada no tiene Firebase de usuario desbloqueado, así que la carga real del catálogo se bloquea.
- Para la matriz visual se abrió el modal real y se inyectó contenido de muestra; se revisaron chrome, buscador, tarjetas y botón Importar.
- No se detectaron textos invisibles ni desbordes en los 25 temas.
- El catálogo sigue siendo una pantalla legacy; no comparte todavía `sd-page-head` ni la ficha compartida.

## PWA

Revisada visualmente con el lanzador real en 390×844:

- Header, buscador, filtros, rejilla y tarjetas mantienen jerarquía.
- El estado de instalación y el footer se ven correctamente.
- No se modificó en esta iteración; sigue con `sd-movil-v21`.

## Actualización posterior

- Administración incorpora `sd-page-head` y ficha compartida; las capturas `admin-*.png` se regeneraron con la cabecera nueva.
- Catálogo incorpora `sd-page-head`, aviso plegable y fichas `sd-item-card--catalog`; las capturas `catalog-*.png` se regeneraron con contenido de muestra.
- Configuración → Perfil incorpora la cabecera única y la ficha de cuenta; su captura debe regenerarse en la próxima matriz.
- PWA revisada: se añadieron iconos a Catálogo/Actualizar y foco visible; sin cambios funcionales. Cache `sd-movil-v22`.
