# Auditoría del registro y credenciales por usuario

Fecha: 2026-12-12
Objetivo: verificar qué ocurre al registrarse y cómo afecta la arquitectura.

## Flujo real de registro

Código: `js/app.js`, registro y `loadDoc`.

1. El usuario define una frase de encriptado.
2. Se crea la cuenta en el Firebase **central** de la plataforma.
3. Se valida el token de GitHub contra el usuario declarado.
4. Se valida la configuración de Firebase del usuario.
5. Se genera una cuenta owner aleatoria para el Firebase del usuario.
6. Se cifran con la frase:
   - `github`: `{ username, token }`;
   - `firebase`: configuración del proyecto + owner.
7. Se guarda en `users/{uid}`:
   - `email`, `salt`, `validation`, `iterations`, `kdf`;
   - `github` cifrado;
   - `firebase` cifrado;
   - `profile.ghUser`;
   - `apps: []`.
8. En GitHub del usuario se crea el repositorio privado `securedoc` y se sube:
   - `profile/profile.json`;
   - `profile/avatar.png`.
9. El usuario queda registrado.

## Consecuencias

### Cada usuario aporta su propio GitHub

El token se valida contra el login declarado. Los repositorios `securedoc`,
`slug-dev`, `slug` y los de Archivos se crean en la cuenta GitHub de ese
usuario, no en una cuenta global.

En el usuario piloto actual el token pertenece a `securedoc-app`, por eso sus
repos aparecen como `securedoc-app/*`. Otro usuario tendrá otro owner.

### Cada usuario aporta su propio Firebase

La configuración se guarda cifrada. El proyecto `doc-data-d255f` es el del
usuario piloto. Otro usuario tendrá otro `projectId`.

### El centro no puede descifrar

La frase no se almacena. El backend central no puede leer:
- el token de GitHub;
- la configuración de Firebase;
- la contraseña del owner.

### La cuenta owner

SecureDoc crea una cuenta aleatoria en el Firebase del usuario y le aplica
reglas que solo permiten esa cuenta. La contraseña viaja cifrada en `firebase`.

## Qué significa para la reestructuración

Nuestro diseño anterior usó:

```text
una GitHub App de plataforma
un workspace central
una service account central
```

Eso no cubre a usuarios cuyos repositorios y proyectos están en sus propias
cuentas.

El broker necesita resolver por tenant:

```text
uid
 ├── GitHub: token/instalación del usuario
 ├── Firebase: projectId + credencial
 └── workspace/repos del usuario
```

Una sola credencial de plataforma no es suficiente.

## Lo que sí es central y debe quedarse

- autenticación de la plataforma;
- perfil mínimo;
- punteros, releases, outbox;
- catálogo público y nombres;
- comunidad y soporte;
- referencia cifrada de credenciales, nunca las credenciales en claro.

## Lo que no debería quedarse central

- HTML privado;
- specs y artefactos privados;
- datos de apps;
- Archivos;
- repositorios de desarrollo/producción;
- backups privados.

## Corrección necesaria

El workspace central actual solo contiene el contenido del usuario piloto
`securedoc-app`. No es un espacio multi-usuario.

La arquitectura correcta debe ser:

```text
uid
 └── espacio GitHub del usuario
       ├── apps
       ├── archivos
       └── backups

uid
 └── proyecto Firebase del usuario
       ├── app-<slug>
       └── app-<slug>__preview

centro
 └── índice, catálogo público, comunidad, soporte
```

## Decisión

No se puede usar una sola GitHub App ni una sola service account para todos
los usuarios si cada uno aporta su propia cuenta.

Hay que elegir:

### A. GitHub propio por usuario

El broker usa el token del usuario o una instalación de GitHub App en su
cuenta. Máxima propiedad; más complejidad.

### B. Espacio por UID en la cuenta plataforma

El broker usa una GitHub App de plataforma y un layout por UID. No es
propiedad legal del usuario, pero separa los datos.

Dado que el registro ya crea repositorios en la cuenta GitHub del usuario, la
opción coherente con el principio es **A**, salvo que se migre explícitamente
a un espacio de plataforma.
