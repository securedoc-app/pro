# Principio de propiedad de datos · verificación

Fecha: 2026-12-12
Principio del producto:

> La mayoría de los datos privados debe vivir en el GitHub y el Firebase del
> usuario. La base central solo debe conservar información compartida,
> coordinación y catálogo público.

## Veredicto

El principio **no se cumple todavía**.

- Los datos operativos de las apps sí están en el Firebase de cada usuario.
- El HTML, specs, metadatos privados y parte de Archivos siguen en el centro
  o en repositorios de la cuenta plataforma.
- La migración a `securedoc-workspace` centralizó contenido privado en un
  repositorio de plataforma, en dirección contraria al principio.

## Matriz de cumplimiento

| Dato | Dónde está hoy | ¿Cumple? |
|---|---|---|
| Datos de app | Firebase del usuario | Sí |
| Datos preview | Firebase del usuario | Sí |
| HTML de app | `projectHtml` central + repo dev/prod + workspace | No |
| Spec y brief | `devProjects[].builder` central | No |
| Artefactos y borradores | subcolecciones centrales | No |
| Manifiesto/release | workspace central | Parcial |
| Archivos | repos GitHub de `securedoc-app` + `fileRepos` central | Parcial |
| Catálogo público | `catalog` central + `securedoc-catalog` | Sí, es compartido |
| Nombres de catálogo | `catalogNames` central | Sí, es compartido |
| Comunidad/soporte | central | Sí, es compartido |
| Punteros/releases/outbox | central | Aceptable como control |
| Credenciales Firebase/GitHub | central cifrado | Parcial; deberían ir a Secret Manager |

## Evidencia

### Firebase del usuario

```text
doc-data-d255f
  app-tetris               11 documentos
  app-tetris__preview       2 documentos
  app-condominio           72 documentos
  ...
```

Esto sí cumple el principio.

### GitHub

Los repositorios de apps y Archivos están en la cuenta `securedoc-app`:

```text
securedoc-app/tetris-dev
securedoc-app/tetris
securedoc-app/condominio-dev
securedoc-app/condominio
securedoc-app/mis-documentos
```

No están en la cuenta GitHub de cada usuario.

### Central

```text
users/{uid}
  ├── devProjects
  ├── projectHtml
  ├── projectArtifacts
  ├── projectCodeDraft
  ├── fileRepos
  ├── libraries
  ├── firebase (cifrado)
  └── github (cifrado)
```

`projectHtml`, `devProjects` y los artefactos son datos privados en el centro.

### Workspace nuevo

```text
securedoc-workspace/apps/<appId>/...
```

Es un repositorio de plataforma, no un espacio del usuario.

## Qué significa “repositorio del usuario”

Hay dos interpretaciones:

### A. Cuenta GitHub propia del usuario

Cada usuario instala una GitHub App o autoriza OAuth en su cuenta.

- Máxima propiedad.
- Mayor complejidad operativa.
- Requiere instalaciones y credenciales por usuario.
- Hoy no existe.

### B. Espacio aislado por usuario en la cuenta plataforma

```text
securedoc-workspace/users/<uid>/apps/<appId>/...
```

- Aislamiento lógico.
- Una sola GitHub App.
- El usuario no es dueño legal del repositorio, pero sus datos están separados.
- Es la opción viable para el piloto.

## Cómo debería quedar

### Centro

Solo:

- identidad y perfil mínimo;
- `uid → projectId` y referencia de credenciales;
- punteros, releases y outbox;
- catálogo público y nombres;
- comunidad y soporte;
- feature flags.

### GitHub del usuario/espacio

- HTML de apps;
- manifiestos;
- specs;
- artefactos;
- Archivos;
- backups privados.

### Firebase del usuario

- `app-<slug>`;
- `app-<slug>__preview`;
- cuentas owner y reglas.

### Catálogo central

- metadatos de apps públicas;
- HTML público en `securedoc-catalog`;
- nombres reservados.

## Corrección de lo construido

1. `projectHtml` central debe migrarse al espacio del usuario y luego retirarse.
2. `devProjects` debe quedar como índice mínimo; spec y artefactos al workspace.
3. `securedoc-workspace` debe pasar a layout por usuario, no apps globales.
4. `fileRepos` debe apuntar a repositorios del espacio del usuario.
5. El broker necesita resolver tenant y credenciales.
6. La shell necesita `UserFirebase` para datos.
7. El catálogo público puede seguir central.

## Decisión necesaria

Elegir A o B:

```text
A. GitHub propio por usuario
B. Espacio aislado por usuario en la cuenta plataforma
```

Recomendación para el piloto: **B**, con layout por UID, y migrar a A solo si
el producto exige propiedad legal del repositorio.

## Conclusión

El principio es correcto y debe gobernar el diseño.

Lo construido sirve como snapshot y catálogo, pero no cumple todavía la
propiedad de datos: centraliza HTML y metadatos privados y no conecta la shell
al Firebase del usuario.
