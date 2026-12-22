# Cloudflare API token para desplegar el broker

## Qué NO usar

No usar:

- Global API Key;
- el token de una cuenta personal completa;
- un token con permisos de DNS, R2, KV o Zones si no se necesitan.

El Worker `securedoc-broker` solo usa:

- Workers Scripts;
- Account Settings de lectura;
- secretos del Worker;
- cron triggers.

No tiene bindings de KV, R2, D1 ni rutas de zona.

## Crear el token

1. Entrar a <https://dash.cloudflare.com/profile/api-tokens>.
2. Pulsar **Create Token**.
3. Elegir **Create Custom Token**.
4. Nombre:

   ```text
   securedoc-broker-deploy
   ```

5. Permisos:

   ```text
   Account · Workers Scripts · Edit
   Account · Account Settings · Read
   ```

6. Account Resources:

   ```text
   Include · la cuenta de SecureDoc
   ```

7. Zone Resources:

   ```text
   No seleccionar ninguna zona
   ```

8. TTL: el que prefieras; por ejemplo 90 días.
9. Crear y copiar el token una sola vez.

## Account ID

Está en el panel de Cloudflare, en **Workers & Pages**, o en la barra lateral de
la cuenta.

El Account ID del proyecto es:

```text
54b06fcc53e476643a8d8bf33cb87a89
```

Verificar en el panel antes de usarlo.

## Guardarlo localmente

No pegarlo en el chat ni en el repositorio.

```bash
mkdir -p ~/.config/securedoc
chmod 700 ~/.config/securedoc
cat > ~/.config/securedoc/cloudflare.env <<'EOF'
export CLOUDFLARE_API_TOKEN='PEGA_AQUI_EL_TOKEN'
export CLOUDFLARE_ACCOUNT_ID='54b06fcc53e476643a8d8bf33cb87a89'
EOF
chmod 600 ~/.config/securedoc/cloudflare.env
```

Comprobar que no está en Git:

```bash
git check-ignore -v ~/.config/securedoc/cloudflare.env || true
```

## Cargar en cada terminal

```bash
set -a
. ~/.config/securedoc/cloudflare.env
set +a
```

## Verificar el token

```bash
curl -s https://api.cloudflare.com/client/v4/user/tokens/verify \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | jq
```

Debe devolver:

```json
{ "success": true }
```

## Verificar Wrangler

```bash
npx wrangler whoami
```

Debe mostrar la cuenta correcta.

## Desplegar

```bash
npx wrangler deploy --config broker/wrangler.toml
```

## Errores comunes

| Error | Causa |
|---|---|
| `Authentication error` | token mal copiado o vencido |
| `10000` | token inválido |
| `403` al desplegar | falta `Workers Scripts: Edit` |
| No aparece la cuenta | falta `Account Settings: Read` o Account ID incorrecto |
| Pide login interactivo | no se cargó `CLOUDFLARE_API_TOKEN` en esa terminal |

## Seguridad

- El token se muestra una sola vez.
- No se versiona.
- Se guarda con permisos `600`.
- Se rota si se filtra.
- No se comparte con el navegador ni con el Worker.
- El Worker usa sus propios secretos, no este token.
