# SecureDoc Next · Etapa 1

Shell de **solo lectura** para validar la nueva arquitectura con un usuario piloto.

## Qué hace

- Reutiliza la sesión de Firebase Auth de SecureDoc.
- Lee `users/{uid}` desde Firestore.
- Construye el workspace con `next/domain/legacy-read-model.js`.
- Muestra apps propias e importadas, versiones publicadas y repositorios de Archivos.
- Incluye estados de carga, sin sesión, error de lectura y vacío.
- No escribe en Firebase ni GitHub.
- No muestra botones de publicación, edición o subida.
- Incluye `FilesBrokerClient` como contrato, sin conectar a un broker desplegado.
- Incluye dry-run de migración legacy y contratos de locks/outbox.

## Qué no hace todavía

- No ejecuta apps.
- No lee documentos de Archivos.
- No tiene broker real: falta desplegar la GitHub App y su servicio.
- No crea punteros, locks ni outbox reales; solo existen los contratos de lectura.
- No migra al primer usuario real; el dry-run está listo para ejecutarse con su documento.
- No migra proyectos al workspace versionado.
- No abre el catálogo ni publica releases Git.

## Ejecutar

Con el servidor de desarrollo:

```text
http://localhost:8000/next/
```

La sesión debe existir en la consola principal. Si no, la shell muestra el acceso a la consola.

## Pruebas

- `tests/e2e/next-shell.spec.mjs`: usuario piloto, apps/versiones, repositorios, sin escritura, vacío, sin sesión y error.
- `tests/unit/next-readonly.test.mjs`: ausencia de escrituras y de PAT.
- `tests/unit/next-domain.test.mjs`: contratos de dominio.
