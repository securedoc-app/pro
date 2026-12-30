# Registro de tenant · Opción A

Fecha: 2026-12-12
Decisión: GitHub y Firebase del usuario; centro mínimo.

## Modelo

```text
users/{uid}/tenant
  githubOwner
  githubInstallationId
  workspaceRepo
  firebaseProjectId
  firebaseSecretRef
  status
  createdAt
  updatedAt
```

En el centro solo hay referencias. No se guardan:

- token de GitHub;
- private key de Firebase;
- contraseña owner;
- frase de desbloqueo.

## Requisitos del piloto

Usuario:

```text
UID          2GWG2Ui7ysXWsLbCcY4RbNvnIki2
Firebase     doc-data-d255f
```

Falta:

```text
cuenta GitHub personal del usuario
repositorio workspace en esa cuenta
GitHub App instalada en esa cuenta
service account del proyecto Firebase registrada como secreto del broker
```

## Por qué no basta la instalación actual

La GitHub App está instalada en `securedoc-app` y accede a repositorios de esa
cuenta. Los repositorios actuales de Tetris, Condominio, etc. están allí.

Para A, el contenido del piloto debe estar en un repositorio de la cuenta
personal del usuario. No se puede seguir usando el workspace de
`securedoc-app` como si fuera del usuario.

## Estrategia de transición

1. Crear `securedoc-workspace` privado en la cuenta personal.
2. Instalar la GitHub App solo en ese repositorio y en los repos de Archivos.
3. Copiar el snapshot del piloto al nuevo workspace.
4. Registrar installation ID y repo en `users/{uid}/tenant`.
5. Mantener `securedoc-app` como respaldo hasta paridad.
6. Probar shell, datos y Archivos.
7. Repetir por usuario.

## Regla

No se declara A implementada hasta que:

- el workspace esté en la cuenta del usuario;
- el broker use su installation ID;
- la shell use su Firebase;
- Archivos use sus repos;
- el centro solo tenga referencias.

## Riesgos

- Mover repositorios existentes rompe URLs y Pages.
- Copiar duplica contenido temporalmente.
- La cuenta personal debe tener permisos para crear repos.
- El usuario debe instalar la App y elegir repositorios.
- La service account por usuario requiere gestión de secretos.

## Prueba real del piloto A

Release ejecutado con token de prueba del proyecto central:

```text
releaseId   rel_mxkyx1da
privateTag  app/tetris/rel_mxkyx1da
commit      9b06921cc38d71467c5400d006dbea8d429fff54
revision    11
```

Publicación:

```text
publicTag   catalog/2GWG2Ui7ysXWsLbCcY4RbNvnIki2/tetris/rel_mxkyx1da
publicCommit ddf092865ba746821a2c71e66709376dfeea2935
catalogId   C5Uyvw6f0rUJearP2pO0
revision    12
```

El tag privado se creó en `suarezfco65/securedoc-workspace`. El tag público
se creó en `securedoc-catalog`. No se escribió en el workspace central.
