# Modificación de apps existentes · Bloque 1

**Fecha:** 2026-12-11  
**Alcance:** Desarrollo web, builder actual, prompts, estados draft/prod, datos de apps y catálogo.  
**Regla de esta fase:** no se proponen soluciones definitivas; se documenta el estado y las decisiones que faltan.

## 1. Veredicto ejecutivo

Hoy existe un **modo “Modificar lo existente”**, pero no un proceso de modificación completo.

El modo actual:

- está escondido dentro de un `<details>` de la fase 1;
- siempre arranca en “Crear desde cero”;
- depende de que existan definición y código;
- genera un prompt de cambio que incluye la especificación actual;
- deja al usuario descargar el HTML y adjuntarlo a una IA externa;
- recibe de vuelta una especificación completa;
- sigue el flujo normal de creación y termina regenerando el código.

Es una **atajo de prompt**, no un ciclo con línea base, alcance, impacto, migración, aceptación y rollback.

La consecuencia principal no es visual: es de **integridad de datos y regresiones silenciosas**.

## 2. Flujo actual observado

```text
Proyecto existente
  │
  ├─ Abrir builder
  │    └─ Fase 1 inicia en "Crear desde cero"
  │         └─ Avanzado → "Modificar lo existente"
  │              ├─ Requiere HTML + spec vigentes
  │              ├─ Descargar HTML actual
  │              ├─ Descargar/copiar spec actual
  │              ├─ Escribir el cambio en bp-brief
  │              └─ Generar prompt de cambio
  │
  ├─ IA externa
  │    ├─ recibe prompt + (supuestamente) HTML adjunto
  │    └─ devuelve spec completa "actualizada"
  │
  ├─ Pegar spec
  │    ├─ parseSpec normaliza
  │    ├─ borra specText/specHistory
  │    └─ reemplaza la definición guardada
  │
  ├─ Fases normales: afinar, código, preview
  └─ Publicar
       ├─ reemplaza env.prod
       ├─ incrementa versión
       └─ no migra datos
```

## 3. Arquitectura, lógica y UX

### 3.1 Fortalezas reales

- Existe separación **draft/prod** y validación de seguridad del código.
- El prompt de cambio parte de la spec actual e indica “conserva lo que ya funciona”.
- El usuario puede descargar el HTML y la definición vigentes.
- `canModifyApp` bloquea el modo si falta definición o código.
- El editor conserva el código pegado como borrador y tiene preview antes de publicar.
- Hay pruebas automatizadas del builder, aunque **no cubren el camino de modificación**.

### 3.2 Hallazgos de lógica

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| L1 | El modo modificar está enterrado en “Avanzado”. | `index.html` ~2054 | El usuario no encuentra el proceso; parece una función oculta. |
| L2 | El builder siempre reinicia en “Crear desde cero”. | `js/dev.js` ~884 | Cada modificación exige redescubrir el modo. |
| L3 | El prompt de cambio no incorpora el código actual; solo lo referencia como adjunto externo. | `js/prompt-engine.js` ~347 | La IA puede responder sin haber leído el código. |
| L4 | El cambio se guarda en `bp-brief`, el mismo campo de la idea original. | `js/dev.js` ~1337 y `builderSnapshot` ~776 | El brief original se puede sobrescribir con el texto del cambio. |
| L5 | El prompt de cambio reemplaza `discoveryPrompt`, que era el prompt de creación. | `js/dev.js` ~776, ~1350 | Se pierde la trazabilidad del prompt original. |
| L6 | `parseSpecUI` borra `specText` y `specHistory`. | `js/dev.js` ~1419 | No queda línea base de la definición anterior. |
| L7 | La spec devuelta se acepta completa; no se compara con la anterior ni se verifica preservación. | `js/dev.js` ~1370-1420 | Una IA puede eliminar entidades, pantallas o reglas sin que el sistema lo detecte. |
| L8 | `publishToProd` reemplaza el HTML de producción y solo agrega un hash al historial. | `js/dev.js` ~105-136 | No hay snapshot restaurable ni rollback de código/spec. |
| L9 | No existe un objeto de solicitud de cambio persistido: título, alcance, criterios, estado, autor, fecha. | No hay modelo en `devProjects` | El proceso no se puede retomar, auditar ni medir. |
| L10 | No hay pruebas e2e/unitarias del modo modificar. | `tests/` sin referencias a `bp-mode1` o `buildChangeDiscovery` | Es el camino de mayor riesgo y el menos cubierto. |

### 3.3 Hallazgos de experiencia

- El usuario no empieza por “¿qué quieres cambiar?”. Empieza abriendo un builder de creación.
- No hay resumen de alcance antes de generar el prompt.
- No hay separación visual entre “cambio funcional”, “cambio estético” y “cambio técnico”.
- No hay comparación antes/después de la definición.
- No hay señal de qué partes existentes quedan intactas.
- La vista previa usa datos de prueba; no valida datos existentes ni compatibilidad.
- No hay paso de aceptación funcional ni de migración.
- El texto “Prompt de definición” sigue apareciendo en modo modificar.
- El usuario debe salir a una IA externa y volver a pegar; el proceso se siente artesanal, no asistido.

## 4. Estructura de datos e impacto

### 4.1 Modelo actual relevante

```text
users/{uid}
  devProjects[]:
    id, name, slug, collection, imported, source, status
    icon, appIcon
    env.draft { html, updatedAt, syncedToProd }
    env.prod  { html, version, publishedAt, sha256, sizeBytes }
    builder { brief, discoveryPrompt, devPrompt, spec, specText?, pieces, ... }
    publishHistory[≤20] { version, publishedAt, sha256, sizeBytes }
    catalog, groupId, createdAt, updatedAt

users/{uid}/projectHtml/{projectId}
  { draftHtml, prodHtml, updatedAt }       // 950 KB de margen por app

users/{uid}/projectArtifacts/{projectId}
  artefactos actuales, sin versiones

users/{uid}/projectCodeDraft/{projectId}
  código pegado sin preparar
```

Los datos de cada app viven en el Firebase del usuario:

```text
app-<slug>           datos reales
app-<slug>__preview  datos de prueba
```

### 4.2 Límites que condicionan el diseño

- Firestore: 1 MiB por documento.
- Metadatos de proyectos: margen interno de **700 KB**.
- HTML por app: margen interno de **950 KB**.
- Artefactos: ~900 KB.
- `publishHistory`: máximo 20 entradas, solo hashes y tamaños.
- Si los metadatos superan 700 KB, el guardado **elimina `devPrompt`, `discoveryPrompt` y `pieces`** para intentar entrar. Es una compactación con pérdida de información, no una ampliación de capacidad.
- El HTML de 950 KB, sumado a una spec y un prompt, puede superar el contexto de muchos modelos. No hay conteo de tokens ni división por piezas en la ruta de modificación.

### 4.3 Integridad y migración

| Cambio | Impacto en datos | Cobertura actual |
|---|---|---|
| Texto, estilo, orden de pantallas | Bajo | Ninguna validación específica |
| Nuevo campo opcional | Medio | El código debe tolerar ausencia; no se comprueba |
| Nuevo campo obligatorio | Alto | Datos antiguos quedan incompletos |
| Renombrar campo | Alto | El código nuevo puede ignorar el dato viejo |
| Renombrar entidad o colección | Muy alto | Los documentos quedan huérfanos |
| Cambiar tipo de dato | Alto | Puede romper lectura o escritura |
| Eliminar entidad/campo | Muy alto | Pérdida o datos inaccesibles |
| Cambiar relaciones/IDs | Alto | Se rompe integridad referencial |
| Cambiar slug | Bloqueado después de publicar | Correcto para no perder la colección |
| Cambiar servicios/librerías | Medio | Dependencias externas y tokens |
| Actualizar desde catálogo | Alto para el importador | Solo reemplaza código; no migra datos |

**Conclusión:** el sistema no puede saber si una modificación es compatible con los datos existentes. La app generada puede leer datos viejos, pero no hay contrato de esquema, migrador ni verificación.

### 4.4 Confidencialidad y superficie de exposición

- Los tokens de GitHub/Firebase se cifran, pero la definición funcional, los prompts y el HTML de las apps se guardan como datos del proyecto; la protección depende de las reglas de Firestore del propietario, no de un cifrado de aplicación.
- La spec puede describir procesos internos, campos de negocio y reglas operativas. En el modo actual el usuario copia prompt, spec y código a una IA externa sin una advertencia ni una política de redacción.
- El prompt de cambio se guarda en el mismo documento que el prompt de creación; la modificación aumenta la superficie de datos sin una separación de finalidad.
- El historial de versiones actual no conserva el contenido; no permite reconstruir qué se envió a la IA en una modificación anterior.

### 4.5 Volumen y presión sobre Firestore

- La spec y los prompts compiten con todos los proyectos en un único documento de 700 KB.
- Guardar una línea base, solicitudes de cambio, historial de specs y snapshots en `devProjects` agravaría el límite.
- El HTML ya vive fuera del documento raíz, lo que demuestra que el modelo necesita subcolecciones, pero la modificación no tiene un lugar equivalente.
- No hay métricas de cuántos proyectos tienen spec, cuántos superan límites ni cuántos datos tienen sus colecciones.

## 5. Cuellos de botella y deuda técnica

### P0 · Riesgo de pérdida o corrupción

1. **Brief y prompt original sobrescritos** por el texto del cambio.
2. **Spec anterior borrada**; no hay línea base.
3. **Sin migración de datos** al publicar una estructura nueva.
4. **Sin rollback real**: solo hashes de las últimas 20 publicaciones.
5. **Compactación silenciosa** de prompts/piezas al superar 700 KB.

### P1 · Calidad del proceso

6. El cambio se valida solo como JSON estructural, no semánticamente.
7. La IA puede regenerar toda la app y romper funciones no afectadas.
8. El código actual no está garantizado en el contexto de la IA.
9. No hay criterios de aceptación ni pruebas de no regresión funcional.
10. El modo está oculto y no se persiste como proceso.

### P2 · Operación

11. Guardado por documento raíz y subcolección sin transacción atómica.
12. Sin bloqueo entre pestañas; dos sesiones pueden pisarse.
13. Sin auditoría de cambios por usuario/fecha/motivo.
14. Sin telemetría de uso, tamaños o fallos.
15. Sin política de privacidad para enviar specs/código a IA externa.

## 6. Puntos ciegos y supuestos

### Supuestos que hoy no están demostrados

- **S1:** la mayoría de proyectos existentes tienen `builder.spec` y HTML; si no, “Modificar” queda deshabilitado.
- **S2:** la spec guardada representa realmente el código en producción.
- **S3:** el usuario adjunta el HTML correcto y la IA lo lee.
- **S4:** el modelo de IA soporta spec + HTML + conversación dentro de su contexto.
- **S5:** los cambios de entidades/campos no requieren migración.
- **S6:** el usuario entiende que la IA devuelve la app completa, no un parche.
- **S7:** no hay dos pestañas modificando el mismo proyecto.
- **S8:** los datos de las apps son pequeños y toleran cambios de esquema.
- **S9:** el catálogo no exige compatibilidad para importadores existentes.
- **S10:** el usuario acepta enviar definición y código a una IA externa.
- **S11:** el historial de versiones descrito en los diseños (`docs/design/functional-map.md`) es una aspiración, no una capacidad implementada.
- **S12:** el equipo puede operar migraciones desde el cliente, sin backend.

### Información que falta para cerrar el bloque

- Número de apps existentes con spec y código; distribución de tamaños.
- Muestras reales de specs y códigos, con variedad de entidades y pantallas.
- Esquemas reales de las colecciones `app-*` y su volumen.
- Historial de cambios que los usuarios esperan (funcional, estético, datos).
- Modelo de IA y presupuesto de contexto disponibles.
- Si se aceptará modificación de apps importadas o solo propias.
- Si se requiere rollback, auditoría y migración desde el primer alcance.
- Si la modificación puede afectar datos de producción o solo el código.

## 7. Decisiones que el siguiente bloque debe tomar

Sin diseñar todavía la solución, hay decisiones que no se pueden posponer:

1. ¿La modificación se define como **cambio funcional**, **cambio de código** o ambos?
2. ¿La línea base es la **spec**, el **código** o una relación verificada entre ambos?
3. ¿Qué significa “preservar lo existente” y cómo se comprueba?
4. ¿Quién declara compatible un cambio de datos: el usuario, la IA o una validación?
5. ¿Qué se guarda como historial y durante cuánto tiempo?
6. ¿Qué se puede deshacer y hasta qué punto?
7. ¿La modificación de una app publicada puede tocar datos o solo código?
8. ¿Qué ocurre con las copias importadas del catálogo?
9. ¿Dónde vive el proceso: en Desarrollo, en una mesa de cambio o en ambos?
10. ¿Qué señales necesita el usuario para confiar antes de publicar?

## 8. Evidencia principal

- `index.html` — modo modificar dentro de “Avanzado”.
- `js/dev.js` — `canModifyApp`, `applyBuilderMode1`, `builderSnapshot`, `parseSpecUI`, `publishToProd`.
- `js/prompt-engine.js` — `DISCOVERY_CHANGE_LINES`, `buildChangeDiscovery`.
- `js/app.js` — límites de 700/950 KB, `saveProjects`, `projectHtml`, importación y catálogo.
- `js/dev-pilot.js` — mesa del proyecto y estados.
- `tests/` — ausencia de pruebas del camino de modificación.
- `docs/design/functional-map.md` — historial/versiones aspiracionales.

## 9. Cierre del bloque 1

El sistema tiene una base útil: spec canónica, draft/prod, preview y prompts. Pero el camino actual no protege la información existente ni demuestra que una modificación preserve funcionalidad y datos.

**No hay todavía una recomendación de diseño.** El siguiente paso es completar la información faltante y decidir el alcance de seguridad, historial y migración antes de proponer una arquitectura.
