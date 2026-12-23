# Invariante de dato privado

Fecha: 2026-12-13
Estado: **BLOQUEANTE**
Meta: el dato privado vive en el espacio del usuario; el centro solo coordina y
publica lo compartido.

## Definición

Dato privado:

- datos de las apps (`app-*`, preview);
- HTML, código y artefactos privados;
- archivos y documentos del usuario;
- secretos descifrables;
- copias y snapshots de contenido privado.

Espacio del usuario:

```text
GitHub del usuario
  workspace
  repos de apps
  repos de Archivos

Firebase del usuario
  colecciones app-*
  datos de la app
```

## Permitido en el centro

```text
users/{uid}
  identidad
  perfil mínimo
  punteros (appPointers)
  releases (metadatos)
  outbox
  tenant registry
  catálogo público
  nombres de catálogo
  comunidad/soporte
```

El centro puede guardar **metadatos** para coordinar: IDs, tags, commits,
punteros, estados, timestamps y referencias. No puede guardar el contenido
privado en claro.

## Prohibido en el centro

- `projectHtml` con HTML privado;
- `projectArtifacts` con artefactos privados;
- `projectCodeDraft` con código privado;
- snapshots de contenido privado;
- datos de colecciones `app-*`;
- archivos privados;
- cualquier HTML/código privado en Firestore o en un workspace central.

## Excepción explícita

El sobre cifrado de credenciales (`users/{uid}.github` y
`users/{uid}.firebase`) y los tokens de servicio cifrados pueden permanecer en
el centro **solo si**:

1. están cifrados con la frase del usuario;
2. el centro no puede descifrarlos;
3. no contienen HTML, datos de apps ni archivos;
4. se documentan como excepción revisable.

Si se elimina esta excepción, hay que rediseñar el arranque de sesión para que
el usuario desbloquee su configuración desde su propio espacio.

## Auditoría actual

```text
users/{uid}/projectHtml       21 documentos con draftHtml/prodHtml
users/{uid}/appPointers       23 · metadatos
users/{uid}/releases          26 · metadatos
users/{uid}/outbox            35 · metadatos
users/{uid}/tenant             1 · metadatos
workspace central             contenido legacy
snapshots                     no hay
projectArtifacts              no hay
projectCodeDraft              no hay
```

### Violaciones

- `users/{uid}/projectHtml` contiene HTML privado.
- El workspace central `securedoc-app/securedoc-workspace` sigue teniendo
  contenido privado legacy.

### Correcto

- Workspace del tenant.
- Datos en Firebase del usuario.
- Catálogo público en `securedoc-catalog`.
- Punteros, releases y outbox como metadatos.

## Regla de avance

No se declara cumplido el invariante hasta que:

1. `projectHtml` esté vacío y la consola antigua ya no lo escriba;
2. el workspace central legacy esté retirado o sea solo un backup explícito sin
   contenido privado;
3. el nuevo desarrollo/editor escriba únicamente en el workspace del tenant;
4. exista una prueba que falle si aparece HTML privado en el centro.

## Consecuencia para las pruebas

Las pruebas funcionales pueden continuar, pero **no pueden declarar paridad**
mientras el centro siga siendo una copia de contenido privado. La meta queda
bloqueada por este invariante.

## Verificación de copias (2026-12-13)

Se comparó cada `prodHtml` de `users/{uid}/projectHtml` contra
`apps/<id>/src/index.html` del workspace del usuario:

```text
documentos projectHtml   21
coinciden exactamente    21
faltantes                0
diferencias              0
borradores no vacíos     0
```

Conclusión: los 21 HTML privados del centro son duplicados exactos. No hay
borradores privados que se pierdan al retirarlos.

Sin embargo, **no se eliminan todavía** porque la consola antigua hidrata el HTML
desde `projectHtml` y su builder/editor lo usa. Borrarlo ahora rompería el
desarrollo existente.

Retiro seguro requiere primero:

1. que la consola antigua lea el HTML desde el workspace del tenant;
2. o que la consola antigua quede retirada del flujo de desarrollo;
3. después borrar `projectHtml` y verificar el builder nuevo.

## Ronda 16 · Lectura de respaldo desde workspace

Se añadió `hydrateFromWorkspace(appId)` a la consola antigua. Si un documento
de `projectHtml` no existe, la consola pide el HTML al broker:

```text
GET /v1/workspaces/:appId/file?path=apps/:appId/src/index.html
```

Usa el ID token del usuario, no la frase. Esto prepara el retiro de
`projectHtml`.

Todavía no se borra porque `saveDevProjects` sigue escribiendo el HTML en
`projectHtml`; el guardado del builder debe migrarse al workspace antes del
retiro definitivo.

## Ronda 17 · projectHtml retirado

Se migró el guardado de la consola antigua al workspace del tenant:

- `saveDevProjects` escribe `apps/<id>/src/index.html` y
  `apps/<id>/draft/index.html` mediante `/v1/workspaces/:id/import`;
- `hydrateProjects` lee ambos desde el workspace si no existe `projectHtml`;
- se borraron los 21 documentos de `users/{uid}/projectHtml`;
- se verificó que la colección quedó en 0 documentos.

Evidencia:

```text
deleted 21 of 21
remaining 2 (recreados por pestaña antigua)
remaining 0 tras segundo barrido
```

### Violación restante

El workspace central legacy `securedoc-app/securedoc-workspace` todavía contiene
copias privadas. No se eliminó porque puede ser respaldo operativo; debe
retirarse o archivarse fuera del centro antes de declarar el invariante cumplido.

## Ronda 18 · Workspace central sin uso

Se corrigió el último uso del workspace central: `proposeChange` (el diff del
diseño de mantenimiento) leía del repositorio de plataforma en vez del workspace
del tenant. Ahora usa `tenant.workspaceRepo`.

También se retiró `GITHUB_WORKSPACE_REPO` de `broker/wrangler.toml`. El código
del broker ya no referencia `securedoc-app/securedoc-workspace`.

Queda pendiente archivar o eliminar el repositorio central legacy. No se elimina
sin autorización explícita porque es una operación destructiva, aunque el
workspace del tenant ya contiene las 23 apps.

## Ronda 19 · Workspace central archivado

Verificado con la API de GitHub:

```text
full_name  securedoc-app/securedoc-workspace
archived   true
private    true
```

Además, no quedan referencias de código a `GITHUB_WORKSPACE_REPO` ni al
repositorio central en `broker`, `js`, `next` ni `scripts`.

El workspace central ya no es escribible ni usado por la aplicación. Conserva
contenido privado como respaldo read-only; el invariante estricto exige borrarlo
o moverlo fuera del centro en una fecha acordada.

Decisión del usuario: archivarlo primero (opción A), no eliminarlo todavía.

## Estado verificado el 2026-12-22

```text
Ingrid   1 documento projectHtml · sin tenant · 1 app
Malusy   2 documentos projectHtml · sin tenant · 2 apps
```

Los dos migrarán cuando accedan a la app y vinculen su tenant. Fanny ya migró
(2 apps, 2 punteros, 0 `projectHtml`) y Libidosa no tiene apps
(0 `projectHtml`). El invariante sigue abierto solo por los tres documentos
centrales de Ingrid y Malusy.


## Ronda 20 · Repositorio central borrado

El propietario confirmó el 2026-12-23 que `securedoc-app/securedoc-workspace`
ya fue eliminado. Los backups únicos permanecen en
`suarezfco65/securedoc-workspace/backups/central-control-plane/`.

Quedan tres documentos `projectHtml` centrales de Ingrid y Malusy hasta que
vinculen su tenant. Fanny ya migró y Libidosa no tiene apps.
