# Fase 0 · Auditoría y propuesta de interfaz

**Estado:** prototipo, no producción.
**Decisiones acordadas:** R1-A, R2-A, R3-A, R4-A.
**Alcance:** sistema de diseño y mesa de Desarrollo. Archivos se usa como referencia para estandarizar, no para rediseñar su concepto.

## 1. Decisiones

- **R1-A:** Fase 0 + prototipo de Desarrollo.
- **R2-A:** dirección editorial serena.
- **R3-A:** primero web; la PWA mantiene lanzador, catálogo, apps y chat.
- **R4-A:** índigo SecureDoc como base; ámbar como acento móvil.

## 2. Diagnóstico

### Fortalezas

- Archivos ya tiene una estructura reconocible: repositorios, carpetas y documentos.
- Catálogo, chat y PWA tienen identidad y estados recientes.
- La app tiene flujos reales, permisos, seguridad y una gran cobertura funcional.
- Existen pruebas e2e, unitarias y de reglas que permiten iterar con red de seguridad.

### Problemas principales

1. **WEB y PWA no comparten un sistema formal.** La web usa Bootstrap/Bootswatch; la PWA tiene CSS, iconos y ritmos propios. Es esperable que divergan.
2. **Desarrollo compite consigo mismo.** Tabs de sección, tabs del builder, pasos, tarjetas, prompts, textareas y acciones avanzadas están al mismo nivel. El usuario no sabe cuál es el siguiente movimiento.
3. **El builder es un modal largo con scroll.** La vista previa y el estado se pierden; la pantalla no se siente como un espacio de trabajo.
4. **Hay demasiadas decisiones visibles a la vez.** La información importante está, pero enterrada.
5. **Los formatos no están estandarizados.** Cabeceras, acciones, badges, estados vacíos, filas, fechas y metadatos varían entre módulos.
6. **El CSS acumula capas y overrides.** Cada mejora futura es más frágil.
7. **La PWA no tiene el mismo lenguaje visual que la web.** Debe compartir tokens/componentes, no copiar el layout.

### Lo que no vamos a hacer

- No eliminar funciones para “limpiar” la interfaz.
- No convertir todo en tarjetas grandes.
- No usar animaciones como sustituto de jerarquía.
- No rediseñar web y PWA a la vez.
- No tocar producción en Fase 0.

## 3. Idea rectora

> **SecureDoc: un lugar de trabajo seguro, sereno y con densidad progresiva.**
> La potencia está disponible; la interfaz muestra solo lo necesario para el siguiente movimiento.

### Principios

1. **Una decisión principal por pantalla.**
2. **Resumen antes que detalle.**
3. **Avanzado plegado.**
4. **Vista previa y estado siempre a la vista.**
5. **Una sola acción primaria por etapa.**
6. **La marca sobrevive sin el logo:** reglas, metadatos, códigos, jerarquía.
7. **Accesibilidad y temas son parte del diseño, no una pasada final.**

## 4. Sistema de diseño propuesto

### Tokens compartidos

| Token | Web | PWA | Uso |
|---|---|---|---|
| Marca | `#4f46e5` | `#4f46e5` / ámbar de acento | Identidad |
| Fondo | `--bs-body-bg` | `#0b1219` / claro | Superficie base |
| Texto | `--bs-body-color` | `#e9f0f7` / oscuro | Lectura |
| Secundario | `--bs-secondary-color` | `#a9b8c6` | Metadatos |
| Éxito | `--bs-success` | `#22e0a1` | Listo |
| Peligro | `--bs-danger` | `#ff5470` | Destructivo |
| Aviso | `--bs-warning` | `#ffb020` | Pendiente |
| Radio | 8/12/16 px | 12/18/22 px | Superficies |
| Espaciado | 4/8/12/16/24/32 | igual | Ritmo |
| Tipografía UI | Inter | Inter | Base |
| Título | 32–42 px | 28–34 px | Entrada |

### Componentes mínimos

- PageHeader / SectionHeader.
- Toolbar / FilterBar.
- Botón primario, secundario, ghost, texto y peligro.
- Badge/status pill.
- Card y DataRow.
- Lista/tabla.
- EmptyState / Loading / Error.
- Modal y bottom sheet.
- Stepper y tablist.
- Form field + help/error.
- Detail/Disclosure.
- CodeBlock.
- Confirm dialog.
- Toast.
- Preview frame.
- Metadata/case rail.

### Reglas

- Un solo primario por vista.
- Máximo dos niveles de tabs; el segundo se convierte en segmented control o rail.
- Metadatos a 11–12 px mínimo.
- Cuerpo a 14–15 px.
- Contraste AA en todos los temas.
- Foco visible y objetivos de 44 px en móvil.
- Nada crítico depende solo del color.

## 5. Nueva arquitectura de Desarrollo

### Escritorio

```text
Topbar
┌───────────────┬────────────────────────────┬──────────────────┐
│ Rail          │ Etapa actual               │ Inspector        │
│ proyecto      │ Resumen / Planificar /     │ vista previa     │
│ etapas        │ Construir / Entregar       │ salud / ficha    │
└───────────────┴────────────────────────────┴──────────────────┘
```

### Etapas

1. **Resumen**
   - Estado del expediente.
   - Siguiente movimiento.
   - Preparación para publicar.
   - Actividad.
   - Opciones avanzadas plegadas.

2. **Planificar**
   - Una tarea visible: definir.
   - Resumen lateral de la definición.
   - Avanzado plegado.
   - Guardado automático.
   - CTA claro a construir.

3. **Construir**
   - Código y prueba en el centro.
   - Vista previa persistente.
   - Estado de validación.
   - CTA a entrega.

4. **Entregar**
   - Revisión final.
   - Destino.
   - Catálogo.
   - Zona sensible separada.

### Reglas de interacción

- La etapa activa vive en la URL/estado, no en un modal.
- El rail conserva proyecto y progreso.
- El inspector no repite el formulario; muestra contexto.
- El botón primario cambia por etapa.
- Las acciones secundarias van a menús o detalles.

### Móvil web

- Rail horizontal con etapas.
- Una etapa a la vez.
- Inspector debajo del contenido.
- CTA fijo al final si la etapa lo necesita.
- Sin formularios de dos columnas.

## 6. Archivos

No se rediseña el concepto. Se estandariza:

- cabecera y acciones;
- filas y selección;
- fechas, tamaños y estados;
- empty states;
- modales y confirmaciones;
- misma tipografía y espaciado que el resto.

## 7. Criterios de aceptación

El árbitro adversarial evalúa:

1. Jerarquía y claridad.
2. Originalidad e identidad.
3. Consistencia con el sistema.
4. Accesibilidad AA y teclado.
5. Responsive y temas.
6. Rendimiento y robustez.
7. Cero regresiones funcionales.

**PASS:** ningún P0/P1, rúbrica mínima, pruebas verdes, capturas de todos los estados.

Evidencia: `tests/e2e/design-phase0.spec.mjs` (5 pruebas de comportamiento) y `tests/unit/design-phase0.test.mjs` (4 pruebas de contrato).

Máximo 4 rondas en Fase 0; si no hay PASS, se replantea el concepto.

## 7b. Conservación funcional, rutas, estados y arquitectura CSS

- `functional-map.md`: matriz completa función → destino, rutas, modelo de estado e invariantes.
- `wireframes.md`: home, mesa, móvil y preflight.
- `components.md`: anatomía y estados de los componentes base.
- `css-architecture.md`: una fuente por superficie; `--sd-*` en la mesa nueva, Bootswatch en legacy y puente scoped. El CSS del prototipo no se copia a producción.

## 7c. Ronda 3 · cierre de la puerta

La tercera auditoría adversarial no encontró P0 estructurales. Se corrigieron los P1 de cierre:

- modales con foco atrapado, `inert`, scroll lock y restauración de foco;
- Planificar con un solo movimiento: “Ir a Construir”; autosave como estado;
- destino `sin confirmar → confirmado → publicado` propagado a la fila, inspector, modal, sello, versión y Resumen;
- Librerías/Servicios conservan explícitamente sus builders actuales;
- decisión de conservar Bootswatch en legacy y `--sd-*` en la mesa nueva, con puente scoped;
- estados vacío/cargando/error/stale/validación/prueba fallida/publicado;
- pruebas de comportamiento: teclado, modales, destino, publicación, borrado, URL, móvil, tabs y vuelta al home;
- home con tabs reales y builders conservados enlazados;
- foco posterior a la publicación y estado publicado en Resumen/rail;
- decisión de una fuente por superficie: `--sd-*` en la mesa nueva, Bootswatch en legacy.

## 7d. Fase 1 · fundación montada

- `css/sd-tokens.css`: tokens `--sd-*` claro/oscuro/preferencia.
- `css/sd-base.css`: base limitada a `.sd-root`.
- `css/sd-components.css`: botones, estados, superficies, datos, formularios, empty/error, tabs, sello, diálogo y toast.
- `foundation.html`: demostración no productiva.
- `foundation.md`: alcance, decisiones y límites.
- `tests/unit/design-foundation.test.mjs`: 4 pruebas.
- La fundación **no está enlazada** a producción.

### P2-1 corregido

El prototipo hidrata nombre, código, definición, preview, KPIs, decisiones, versión y estado por proyecto. “Catálogo de proveedores” y “Ruta de reparto” ya no reutilizan el contenido de Inventario. El test e2e lo comprueba.

## 7e. P2 cerrados

- Home: título, breadcrumb, buscador y acción primaria cambian con el tab; tabs con flechas, roving tabindex, hash y búsqueda.
- Builders conservados: librería y servicio cambian de fase; sin tabs muertos.
- Publicado: persiste por proyecto en localStorage, destino confirmado, controles de cambio deshabilitados y foco en el estado.
- Tokens del prototipo alineados a `--sd-*`; metadatos a 11 px.
- `states.html` con tema claro/oscuro.
- Capturas actualizadas.

## 7f. Integración piloto

- `pilot.md`
- `js/dev-pilot.js`
- `css/dev-pilot.css`
- Puente `window.SecureDocDevPilot` en `js/app.js`.
- `DevModule.getResources` para proyectos, librerías y servicios reales.
- No escribe datos; abre el builder existente.
- Entrada principal de Desarrollo, desplegada en `v1.0.166`.

## 8. Prototipo

- `foundation.html`
- `foundation.md`
- `pilot.md`
- `js/dev-pilot.js` / `css/dev-pilot.css` (integración real desplegada)

- `development-home.html`
- `development-workspace.html`
- `development-workspace.css`
- `development-workspace.js`
- `states.html`
- `preserved-builder.html`
- Capturas persistentes en `screenshots/`: home, builders, inventario/proveedores/ruta, etapas, publish/published/delete, dark, móvil, 12 estados, fundación y piloto (`dev-pilot.png`, `dev-pilot-mobile.png`).

## 9. Puerta de aprobación

No se toca producción hasta que se apruebe:

- la dirección editorial;
- la arquitectura de tres zonas;
- la etapa Resumen;
- el flujo Planificar → Construir → Entregar;
- el sistema de tokens/componentes.

Después de la aprobación: Fase 1, fundación y componentes, sin rediseño masivo.
