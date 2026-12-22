# GitHub App vs. apps generadas

Fecha: 2026-12-12
Objetivo: evitar confusiones de terminología.

## Dos cosas distintas

### 1. GitHub App de SecureDoc

Es **una sola integración**, propiedad de `@securedoc-app`.

```text
Nombre: securedoc-next-securedoc-app
App ID: 6174167
Dueño: @securedoc-app
```

Es equivalente a un bot de plataforma. Se instala **una vez por cuenta
GitHub** que quiera conectar sus repositorios.

No es una app generada por un usuario.

### 2. Apps generadas por los usuarios

Son los proyectos que cada usuario crea en SecureDoc:

```text
Tetris
Condominio
Dashboard
...
```

Cada una tiene repositorios en GitHub:

```text
<owner>/<slug>-dev
<owner>/<slug>
```

No tienen una GitHub App propia.

## Instalaciones

La misma GitHub App puede instalarse en varias cuentas:

```text
GitHub App: securedoc-next-securedoc-app
  ├── instalación 191826257 → @securedoc-app
  └── instalación 192148950 → @suarezfco65
```

Cada instalación:

- tiene un `installation_id`;
- recibe tokens limitados;
- solo accede a los repositorios seleccionados;
- puede revocarse sin afectar a las demás.

No hay una App ID ni una private key por usuario.

## Qué se instaló en @suarezfco65

No se instaló una app generada.

Se instaló la integración de SecureDoc para que el broker pueda acceder a:

```text
suarezfco65/securedoc-workspace
```

y, cuando se seleccionen, a los repositorios de Archivos.

## Qué no ocurre

- No se crea una GitHub App por usuario.
- No se crea una GitHub App por app generada.
- No se comparte la private key con el usuario.
- No se da acceso a todos los repositorios.
- No se instala nada en el navegador del usuario.

## Modelo correcto

```text
Una GitHub App de plataforma
  ├── installation_id por cuenta GitHub
  └── token por instalación

Un proyecto Firebase por usuario
  └── datos de sus apps

Un repositorio por app generada
  ├── slug-dev
  └── slug
```

## Siguiente corte

El broker debe resolver:

```text
uid
 ├── installation_id
 ├── githubOwner
 ├── workspaceRepo
 └── firebaseProjectId
```

Y usar la instalación correspondiente. Sigue siendo una sola GitHub App.
