# Desarrollo · mapa de función → destino

Objetivo: demostrar que la nueva mesa no elimina ninguna capacidad. Las acciones se reubican; no se borran. Este mapa se valida contra el código antes de Fase 1.

## 1. Dos niveles de información

```text
Desarrollo
├── Home: Proyectos · Grupos · Librerías · Servicios
│   ├── búsqueda, filtros, nuevo, importar, catálogo, actualizar
│   └── detalle de librería/servicio
└── Mesa del proyecto
    ├── Resumen
    ├── Planificar
    │   ├── Definir
    │   └── Decisiones
    ├── Construir
    │   ├── Código
    │   ├── Validación
    │   └── Prueba
    └── Entregar
        ├── Preflight
        ├── Versión y destino
        ├── Catálogo
        └── Artefactos / historial
```

## 2. Matriz de conservación

| Función actual | Dónde está hoy | Nuevo hogar | Cómo se conserva |
|---|---|---|---|
| Lista de proyectos | `dev-list` | Home · Proyectos | Lista, búsqueda y contador |
| Crear proyecto | `btn-new-project` | Home · Nuevo | Misma acción |
| Importar / catálogo | `dev-menu` | Home · menú Nuevo | Importar desde URL/catálogo |
| Agrupar proyectos | `app-groups` | Home · Grupos | Misma entidad y acciones |
| Búsqueda de proyectos | `dev-search-projects` | Home · toolbar | Igual, persistente |
| Contadores | `dev-count-*` | Home · tabs | Igual |
| Librerías · lista | `dev-tab-libs` | Home · Librerías | Misma lista/búsqueda/contador |
| Librerías · Planificar | builder de librería | Home · Librerías · detalle | **Se conserva el builder actual**; plan, nombre, uso y prompt |
| Librerías · Construir | builder de librería | Home · Librerías · detalle | **Se conserva**; prompt, código, validación |
| Librerías · Entregar | builder de librería | Home · Librerías · detalle | **Se conserva**; publicar, versión y artefactos |
| Servicios · lista | `dev-tab-svc` | Home · Servicios | Misma lista/búsqueda/contador |
| Servicios · Definir | builder de servicio | Home · Servicios · detalle | **Se conserva**; documentación y nombre |
| Servicios · Revisar | builder de servicio | Home · Servicios · detalle | **Se conserva**; revisión de la IA |
| Servicios · Acceso | builder de servicio | Home · Servicios · detalle | **Se conserva**; público o token |
| Nombre e idea | fase 1 | Planificar · Definir | Formulario único |
| Generar prompt/spec | fase 1 | Planificar · Definir | Acción contextual; prompt en disclosure |
| Pegar HTML / código | fase 4 | Construir · Código | Editor y pegado |
| Validar HTML | fase 4 | Construir · Validación | Estado y errores |
| Vista previa | fase 4 | Construir · Prueba + inspector | Preview persistente |
| Ejecutar prueba | fase 5 | Construir · Prueba | Acción y consola |
| Decisiones | fase 3 | Planificar · Decisiones | Revisión y guardado |
| Guardar avance | builder header | Action bar / autosave | Estado dirty y guardado |
| Publicar | fase 6 | Entregar · Preflight | Confirmación previa |
| Versión | fase 6 | Entregar · Versión | v3, borrador/publicada |
| Destino | fase 6 | Entregar · Destino | Solo tú / catálogo |
| Catálogo | fase 6 | Entregar · Catálogo | Opt-in explícito, apagado por defecto |
| Artefactos | fase 6 | Entregar · Artefactos | Tabla/historial |
| Repositorios / GitHub | avanzado | Avanzado / Ajustes | Disclosure, no desaparece |
| Secretos / servicios | avanzado | Avanzado / Ajustes | Disclosure |
| Exportar | avanzado | Avanzado | Menú |
| Eliminar | fase 6 | Zona sensible | Confirmación por nombre |
| Volver / cerrar | modal | Breadcrumb + salida segura | Dirty guard |
| Historial | header | Topbar · Historial | Panel |
| Ayuda | modal | Contexto / ayuda | No compite |

## 3. Rutas y estado

```text
#/desarrollo
#/desarrollo/proyectos
#/desarrollo/librerias
#/desarrollo/servicios
#/desarrollo/proyecto/:id/resumen
#/desarrollo/proyecto/:id/planificar
#/desarrollo/proyecto/:id/construir
#/desarrollo/proyecto/:id/entregar
```

- `#/desarrollo` conserva la sección actual; si el router no está listo, el home usa el estado local existente.
- La etapa se puede enlazar y sobrevive a recarga, atrás y adelante.
- Si una etapa no es válida, redirige a Resumen.
- El proyecto inexistente muestra un estado vacío, no un modal roto.

## 4. Modelo de estado único

```text
project
├── definition: draft | complete
├── decisions: draft | complete
├── code: none | draft | validated
├── test: none | failed | passed
├── ship: blocked | ready | published
├── destination: self | catalog
├── version: number
└── dirty: boolean
```

### Derivados

- `readiness` = checks completos / total.
- `nextMove` = primera etapa incompleta; si todo está listo, “Configurar entrega”.
- `primaryAction` = una sola por etapa, derivada de `nextMove`.
- `health` = misma fuente; nunca un porcentaje hardcodeado.
- `stageStatus` = completo / actual / pendiente, calculado.

### Invariantes

- No se muestra “Listo” y “Falta” para el mismo check.
- No se muestra “Versión publicada” si `ship !== published`.
- El catálogo empieza apagado.
- El destino “Solo tú” es el valor por defecto.
- Publicar exige preflight y confirmación.
- Eliminar exige nombre y confirmación.
- El botón primario no se duplica en header, footer y dock.

## 5. Estados que Fase 1 debe cubrir

| Estado | Dónde | Comportamiento |
|---|---|---|
| Vacío | Home / proyecto | CTA para crear/importar |
| Cargando | Home / proyecto | Skeleton y estado accesible |
| Error | Home / proyecto | Mensaje, reintentar |
| Código inválido | Construir | Error inline y bloqueo de entrega |
| Prueba fallida | Construir | Consola, detalle y reintentar |
| Código stale | Construir | Aviso y acción de recarga |
| Sin destino | Entregar | Preflight bloqueado |
| Borrador sucio | Toda la mesa | Guardar / descartar / salir |
| Confirmación de publicación | Entregar | Modal con destino |
| Confirmación de borrado | Entregar | Escribir nombre |
| Sin conexión | Toda la mesa | Estado local y reintento |
| Proyecto inexistente | Ruta profunda | Empty state |

## 6. Fuera de alcance de esta fase

- **Librerías y Servicios:** no se rediseñan en esta fase. Se conservan sus builders y modales actuales, abiertos desde el detalle del home. La matriz anterior fija su destino; no se elimina ninguna fase.
- Llevar el builder completo a la PWA.
- Cambiar reglas de Firestore o el modelo de datos.

## 7. Invariante de no regresión

Cada fila de la matriz debe tener una acción equivalente en Fase 1. Si una acción no cabe en la mesa, se conserva en un disclosure, menú o modal existente. **Ninguna acción se elimina por limpieza visual.** Librerías y Servicios son la prueba: sus builders actuales siguen intactos y accesibles desde su detalle.
