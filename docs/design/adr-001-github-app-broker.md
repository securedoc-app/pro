# ADR 001 · GitHub App + broker, sin PAT en la shell nueva

**Estado:** aceptado para la nueva shell. La app legacy conserva su PAT hasta la migración.

## Contexto

La app actual usa un PAT de GitHub en memoria del navegador. El workspace nuevo contendría todas las apps del usuario; un PAT comprometido permitiría reescribir specs, prompts, código y tags.

## Decisión

- GitHub App instalada por usuario.
- Broker server-side (Cloud Functions/Cloud Run) que valida el ID token de Firebase, resuelve la instalación y obtiene tokens de corta duración.
- El token de GitHub nunca llega al navegador.
- Los commits, tags y publicaciones se hacen server-side.
- Secretos de la App en Secret Manager.
- Permisos mínimos: Metadata read, Contents read/write.
- Archivos también pasan por el broker; no se reutiliza el PAT en la shell nueva.

## Consecuencias

- Se añade un backend pequeño y un SLO.
- El onboarding exige instalar una GitHub App y vincular repos.
- La revocación/suspensión se propaga en la siguiente petición.
- El broker es un punto de fallo de escritura; la lectura tiene último snapshot.
- El PAT queda solo en legacy y se puede revocar al terminar la migración.

## Alternativas descartadas

- **PAT fine-grained en navegador:** menor esfuerzo, pero el token sigue expuesto a XSS y no limita por app dentro del workspace.
- **GitHub OAuth App:** requiere client secret; no resuelve el acceso a repos privados con permisos granulares.
- **Proxy de solo lectura:** no sirve para commits/tags.

## Verificación

- Test de autorización con ID token inválido.
- Test de path traversal y repo no instalado.
- Test de revocación.
- Grep del bundle nuevo sin `gh.token` ni `Authorization: Bearer` de GitHub.
- Test de dos tenants.
