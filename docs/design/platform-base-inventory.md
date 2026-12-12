# SecureDoc · Base estructural y funcional para una nueva app

**Fecha:** 2026-12-11  
**Objetivo:** inventariar los activos reales de la plataforma actual para decidir qué se conserva, qué se adapta y qué se rediseña si se construye una nueva aplicación que combine Archivos y Desarrollo/Aplicaciones.  
**Naturaleza:** inventario, no propuesta de arquitectura definitiva.

## 1. Resumen

La plataforma actual no es solo una consola de desarrollo. Ya tiene:

- identidad propia y cifrado de secretos;
- un modelo de archivos personales sobre GitHub;
- un motor de ejecución aislada para apps generadas;
- un catálogo de apps con reserva de nombres e integridad;
- soporte privado con adjuntos;
- una PWA con lanzador y desbloqueo biométrico;
- pruebas, build, despliegue y rollback.

La nueva app puede partir de esa base, pero no conviene arrastrar el modelo monolítico de `app.js`, el builder modal ni el modelo de datos de proyectos basado en un único documento raíz.

## 2. Capas estructurales

### 2.1 Frontend

- Aplicación web estática, sin bundler de aplicación.
- Bootstrap 5 + Bootswatch para la consola.
- Sistema de diseño propio `sd-*`:
  - `css/sd-tokens.css`;
  - `css/sd-base.css`;
  - `css/sd-components.css`;
  - `css/dev-pilot.css`.
- Shell única con secciones: Desarrollo, Aplicaciones, Archivos, Configuración.
- PWA separada en `/movil/`, con CSS propio y soporte compartido.
- Temas claros/oscuros; 25 temas revisados.
- Componentes compartidos: cabecera, fichas, estado, diálogo de texto, botones, campos, tablas.

### 2.2 Identidad y seguridad

- Firebase Authentication con correo/contraseña.
- Verificación de correo.
- Frase maestra nunca almacenada.
- Derivación PBKDF2-SHA256:
  - v1: 250.000 iteraciones;
  - v2: 600.000 iteraciones.
- Cifrado AES-256-GCM con AAD por versión/salt.
- Cifrado de:
  - token de GitHub;
  - configuración de Firebase del usuario;
  - tokens de servicios externos;
  - respaldo de seguridad.
- Frase de recuperación, refuerzo, cambio y respaldo.
- Bloqueo de sesión y cierre de sesión.
- Roles: fundador fijo y administradores en `admins/{email}`.
- Retiro de cuenta con confirmación.

### 2.3 Backends y almacenamiento

La plataforma usa **cuatro almacenes** con responsabilidades distintas:

| Almacén | Contenido | Propiedad |
|---|---|---|
| Firebase de plataforma | usuarios, catálogo, soporte, configuración | SecureDoc |
| Firebase del usuario | datos de sus apps (`app-*`) | cada usuario |
| GitHub del usuario | archivos, librerías, código de catálogo, repos opcionales | cada usuario |
| Navegador | tema, vista de apps, cache PWA, biometría | dispositivo |

### 2.4 Ejecución de apps

- `app-runner.js` ejecuta el HTML en un iframe con origen opaco y `sandbox`.
- Contrato cerrado por `postMessage`.
- La app no recibe URL ni token de servicios.
- La consola actúa como pasarela de datos.
- APIs disponibles:
  - `SecureDoc.data.*` para sus propios datos;
  - `SecureDoc.api.call()` para servicios externos;
  - `SecureDoc.files.*` para archivos del usuario;
  - `SecureDoc.db.*` para datos de otras apps autorizadas;
  - `SecureDoc.geo.*`;
  - impresión segura;
  - tema heredado.
- Límites: 5 `watch()`, lectura de archivos de 1 MB, validación de host y de escritura.
- CSP, saneo de impresión y cliente inyectado con nonce.

### 2.5 Build, despliegue y calidad

- `scripts/build.mjs`: build de producción, ofuscación y copia de estáticos.
- `scripts/check-dist.mjs`, `check-syntax.mjs`, `check-external-libraries.mjs`.
- `deploy.sh`: tag, build, push a producción y rollback.
- GitHub Pages para producción.
- Vitest: 313 pruebas unitarias.
- Playwright: 70 pruebas e2e.
- Pruebas de reglas de Firestore.
- Manuales y documentación de diseño.

## 3. Capacidades funcionales existentes

### 3.1 Archivos

- Repositorios públicos y privados en GitHub.
- Carpetas y subcarpetas.
- Subida individual y múltiple.
- Arrastrar y soltar.
- Visor de imágenes, PDF, audio, vídeo y texto.
- Descarga.
- Copiar a otra carpeta o repositorio.
- Eliminar documento, carpeta o repositorio con confirmación.
- Compartir con enlace y QR.
- Publicación de repositorios públicos con GitHub Pages.
- Caducidad de documentos y limpieza mediante GitHub Actions.
- Tabla de documentos con búsqueda visual y menú de acciones.
- Puente `SecureDoc.files.*` para apps.
- Repositorios creados por apps, marcados como `ownerApp`.
- Límites de archivos y lectura.

### 3.2 Desarrollo

- Proyectos con nombre, slug, descripción, icono y colección.
- Icono predeterminado de Desarrollo y personalización `appIcon` por copia.
- Builder por fases:
  - Definir;
  - Decisiones;
  - Código;
  - Prueba;
  - Entregar;
  - Artefactos.
- Prompt de descubrimiento y prompt de código.
- Especificación funcional JSON validada y normalizada.
- Librerías reutilizables propias.
- Catálogo de servicios reutilizables.
- Librerías externas desde archivo estático.
- Apps vinculadas y contexto progresivo.
- Generación por piezas.
- Vista previa en iframe con datos de prueba.
- Validación de seguridad del HTML.
- Artefactos deterministas.
- Separación borrador/producción.
- Publicación con versión e integridad SHA-256.
- Historial de publicación de hasta 20 hashes.
- Repositorios GitHub de app opcionales.
- Grupos de apps/módulos.
- Importación y actualización de apps del catálogo.

### 3.3 Aplicaciones

- Lanzador de apps.
- Vista rejilla y lista.
- Búsqueda.
- Favoritas.
- Ejecución segura.
- Apps importadas.
- Exportar e importar datos.
- Compartir enlace.
- Imprimir.
- Icono por app.
- Grupos/módulos.
- Acceso al catálogo.
- Actualización de copias importadas.

### 3.4 Catálogo

- Publicación y actualización de apps.
- Retirada del catálogo.
- Alias público, nunca correo.
- Reserva única de nombres.
- Código fuente en GitHub.
- Documento de catálogo liviano.
- SHA-256, tamaño y commit de fuente.
- Importación de copias.
- Aviso de entradas sin verificación.
- Auditoría y backfill en seco.
- Catálogo también visible desde la PWA.

### 3.5 Soporte

- Chat privado usuario ↔ administración.
- Un hilo por usuario.
- Presencia en línea.
- Adjuntos de imagen con chunks privados.
- Anotación de imágenes.
- Límites de texto, tamaño y frecuencia.
- Retención de 365 días.
- Interruptor global de comunicación.
- Panel de administración.

### 3.6 Configuración

- Perfil, alias y correo.
- GitHub y vencimiento del token.
- Firebase del usuario.
- Seguridad y frase maestra.
- Administradores.
- Apariencia y temas.
- Zona de peligro.

### 3.7 PWA

- Lanzador móvil.
- Login y desbloqueo con frase.
- Desbloqueo biométrico WebAuthn con extensión PRF, cuando el dispositivo lo soporta.
- Fallback a frase maestra.
- Vista rejilla/lista.
- Favoritas y búsqueda.
- Catálogo.
- Deep links a apps.
- Ejecución de apps.
- Cache del shell y de la lista.
- Instalación.
- Chat de soporte.
- Botones Catálogo y Actualizar con iconos y foco.

### 3.8 Infraestructura de soporte al producto

- Administradores.
- Chat.
- Metadatos de catálogo.
- Reserva de nombres.
- Documentación.
- Manuales.
- Auditorías de temas y catálogo.
- Scripts de autodiagnóstico.

## 4. Servicios internos reutilizables

| Módulo | Función | Valor para una nueva app |
|---|---|---|
| `crypto.js` | PBKDF2 + AES-GCM, respaldo, rotación | Alto |
| `sealedbox.js` | Cifrado de secretos para GitHub Actions | Alto |
| `app-runner.js` | Iframe aislado, puente de datos/servicios/archivos | Muy alto |
| `github.js` | Cliente REST de GitHub | Alto |
| `user-firebase.js` | Firebase propio por usuario | Alto |
| `files.js` | Archivos, share, QR, expiración, Pages | Alto, con rediseño de UI |
| `servicescat.js` | Catálogo de servicios y tokens cifrados | Alto |
| `connections.js` | Validación, confirmación y límites de APIs | Alto |
| `libs.js` | Librerías reutilizables | Alto |
| `prompt-engine.js` | Prompts, esquema, validación y contexto | Medio-alto, con revisión |
| `context-pack.js` | Contexto progresivo para IA | Alto |
| `spec-merge.js` | Conservar decisiones al releer spec | Alto |
| `pieces.js` | Generación por piezas | Medio |
| `artifacts.js` | README, spec, changelog y mantenimiento | Alto |
| `paging.js` | Lectura paginada de Firestore | Alto |
| `qr.js` | QR sin dependencias | Alto |
| `print-safe.js` | Saneo de impresión | Muy alto |
| `community.js` | Soporte con presencia y adjuntos | Alto |
| `provisioning.js` | Repos GitHub idempotentes | Medio |
| `external-catalog.js` | Librerías externas versionadas | Medio |
| `app-groups.js` | Agrupación de módulos | Medio |
| `dev-sections.js` | Secciones del builder | Bajo-medio |

## 5. Activos de datos que habría que preservar

Si se crea una nueva app, estos datos son activos, no código desechable:

- cuentas, salt, validación, iteraciones y versión KDF;
- tokens cifrados y configuración de Firebase;
- perfil y alias;
- repositorios de archivos y manifiestos de caducidad;
- proyectos y su HTML;
- definiciones, prompts, piezas y artefactos;
- historial de publicación;
- grupos de apps;
- catálogo y reservas de nombres;
- conversaciones de soporte y adjuntos;
- preferencias de tema/vista;
- cache PWA.

### Límites y presiones actuales

- Firestore: 1 MiB por documento.
- Metadatos de proyectos: 700 KB.
- HTML por app: 950 KB.
- Artefactos: ~900 KB.
- `publishHistory`: 20 entradas de hashes.
- El guardado puede descartar prompts/piezas para entrar en 700 KB.
- La spec y el historial compiten por el documento raíz.
- Los datos de apps viven en el Firebase del usuario; no hay esquema versionado ni migrador.

## 6. Controles de seguridad existentes

- Frase maestra nunca persistida.
- AES-256-GCM con AAD.
- Tokens de GitHub, Firebase y servicios cifrados.
- Reglas de Firestore por propietario.
- HTML de apps en documentos separados.
- Iframe sandbox con origen opaco.
- CSP y nonce.
- Sin tokens dentro del iframe.
- Confirmación de host y de escritura para servicios externos.
- Validación de enlaces externos.
- Saneo del HTML de impresión.
- Reserva atómica de nombres de catálogo.
- Huella SHA-256 y commit de fuente del catálogo.
- Aviso para entradas sin verificación.
- Biometría WebAuthn PRF en PWA, con fallback a frase.

### Límites de seguridad que conviene no confundir

- Los archivos privados dependen de la privacidad del repositorio de GitHub y del token; no hay cifrado de contenido de archivos en la app.
- La spec y el HTML de proyectos no están cifrados con la frase maestra; dependen de reglas de Firestore y del control de la cuenta.
- Enviar spec/código a una IA externa queda fuera del perímetro de SecureDoc.
- La PWA biométrica depende de WebAuthn PRF y del navegador; no es universal.

## 7. Deuda estructural visible

### Monolito y acoplamiento

- `app.js` concentra autenticación, cuenta, archivos, catálogo, soporte, desarrollo y aplicaciones.
- `dev.js` mezcla UI, persistencia, publicación, piezas y validación.
- El shell HTML contiene muchos modales y estados.
- La consola web tiene dos lenguajes visuales: Bootstrap legacy y `sd-*`.

### Persistencia

- `devProjects` en un único documento raíz.
- Compactación con pérdida de prompts/piezas.
- Sin esquema versionado por proyecto.
- Sin migrador de datos de apps.
- Sin transacción entre documento raíz y `projectHtml`.
- Sin concurrencia optimista entre pestañas.
- Historial de versiones reducido a hashes.

### Proceso de desarrollo

- El modo “Modificar existente” está oculto y no tiene ciclo propio.
- No hay línea base, alcance, aceptación, migración ni rollback.
- No hay pruebas del camino de modificación.
- La IA externa no está integrada; el usuario descarga y adjunta.
- La spec puede divergir del código.
- Las apps importadas no se editan.

### Producto

- Archivos y Desarrollo comparten shell, pero no un modelo de identidad de “documento” y “app” unificado.
- Catálogo, PWA y consola tienen implementaciones parcialmente duplicadas.
- No hay telemetría de uso ni de tamaños.
- No hay plan de migración para una nueva generación de datos.

## 8. Qué conservar, adaptar y rediseñar

### Conservar casi tal cual

- `crypto.js` y `sealedbox.js`.
- `app-runner.js` y sus puentes.
- `github.js`.
- `paging.js`, `qr.js`, `print-safe.js`.
- `files.js` como lógica de negocio, separando su UI.
- `user-firebase.js`.
- `community.js`.
- `artifacts.js`.
- Pruebas y pipeline de build.
- PWA biométrica y cache.

### Adaptar

- Sistema `sd-*` y temas.
- Catálogo: modelo, integridad y API.
- Servicios y librerías.
- AppIcons, grupos y navegación.
- PWA para que comparta contratos, no código duplicado.
- Manuales y documentación.

### Rediseñar

- Modelo de proyecto y de datos de app.
- Ciclo de vida de modificación.
- Persistencia y versionado.
- Migraciones de esquema.
- Separación entre “documento”, “app” y “publicación”.
- Navegación y arquitectura de la consola.
- Estrategia de IA: contexto, salida, validación y aceptación.
- Modelo de permisos y compartición si se quiere multiusuario.

### No arrastrar sin decisión

- `app.js` monolítico.
- `devProjects` como documento raíz.
- Builder modal como centro del proceso.
- Compactación silenciosa de prompts.
- Historial basado solo en hashes.
- Doble capa CSS legacy/nueva.
- Dos implementaciones de launcher web/PWA.

## 9. Restricciones que la nueva app hereda

1. Firestore sigue teniendo 1 MiB por documento.
2. El usuario puede tener su propio Firebase; no es obligatorio centralizar todos los datos.
3. GitHub sigue siendo el almacenamiento de archivos y librerías si se conserva Archivos.
4. La IA sigue siendo externa salvo que se decida integrar un proveedor.
5. La PWA no puede ejecutar código nativo ni asumir WebAuthn PRF en todos los dispositivos.
6. La app debe funcionar sin backend propio si se mantiene el modelo actual.
7. Los datos existentes deben migrarse sin romper cuentas, catálogo, archivos ni historial.
8. El cifrado de secretos no protege automáticamente los documentos de Archivos.

## 10. Decisiones que una nueva app tendría que tomar

- ¿La unidad central es el **documento**, la **app** o el **proyecto**?
- ¿Archivos y Desarrollo comparten un mismo modelo de identidad y permisos?
- ¿Los datos de app viven en el Firebase del usuario o en un backend central?
- ¿La IA se integra en el producto o sigue siendo externa?
- ¿Qué se versiona: spec, código, datos o los tres?
- ¿Qué se puede modificar sin migración y qué exige migrador?
- ¿Cómo se conserva la seguridad de documentos privados?
- ¿Qué parte de la PWA se comparte y qué parte es específica del móvil?
- ¿Se admiten varios usuarios por cuenta/equipo?
- ¿Qué datos existentes son irrenunciables en la migración?

## 11. Conclusión

La base aprovechable es amplia:

- identidad y cifrado;
- ejecución aislada;
- archivos sobre GitHub;
- catálogo con integridad;
- servicios y librerías;
- soporte;
- PWA con biometría;
- pruebas y despliegue.

Pero la nueva app no debería ser una copia del monolito actual. La decisión de fondo no es “cómo reutilizar `app.js`”, sino **qué contratos, datos y límites se quieren conservar** y cuáles se van a rediseñar.

Este documento es el inventario; no cierra la arquitectura de la nueva aplicación.
