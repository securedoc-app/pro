# Librerías y servicios: propiedad y catálogo

Fecha: 2026-12-13

## Distinción

```text
Librería = código que se ejecuta dentro de una app.
Servicio  = API externa que la app llama.
```

## Librerías actuales

Hoy las librerías públicas viven en:

```text
securedoc-app/securedoc-libs
```

Son **compartidas**, no privadas. No contienen datos de usuario ni secretos.

El centro guarda solo metadatos:

```text
users/{uid}.libraries
  slug
  nombre
  versión
  scriptUrl
  path
  estado
```

El código se referencia por URL y versión; no se copia al catálogo.

## Regla de publicación

Una app puede publicarse si sus librerías son:

```text
públicas o compartidas
status distinto de draft
```

Se bloquea si:

```text
status === "draft"
visibility === "private"
```

El manifiesto del catálogo registra:

```json
{
  "slug": "tabla-de-datos",
  "version": 13,
  "visibility": "public",
  "source": "shared"
}
```

## Librerías privadas

Una librería privada no pertenece al código compartido. Para publicar una app
que la use hay dos caminos:

1. publicar la librería como compartida;
2. incluir el código dentro de la app publicada, con la licencia que el autor
   decida.

No se permite una dependencia privada oculta.

## Servicios

Un servicio tiene:

```text
definición pública: URL, método, parámetros
credencial: token del consumidor o ninguno
```

Nunca se comparte el token del autor.

El manifiesto registra:

```json
{
  "name": "danzas",
  "auth": "consumer-token",
  "url": "https://ilovebiodanza.top/...",
  "tokenIn": "header"
}
```

El importador configura su propio token en `services.html`.

## Deuda pendiente

- Las librerías públicas siguen en el repositorio de plataforma, no en un
  repositorio por autor. Es aceptable mientras sean compartidas, pero no cumple
  el ideal de propiedad para librerías privadas.
- No hay un catálogo navegable de librerías.
- No hay licencia explícita por librería.
- No hay resolución de código por autor; solo versión fijada.

## Próximo corte

1. Añadir visibilidad explícita a las librerías.
2. Crear catálogo de librerías compartidas.
3. Evaluar repositorios por autor para librerías privadas.
4. Probar publicación e importación con una librería real.
