# drinking-web

Web pública de **Drinking** para landing, registro por invitación y confirmación de alta. Es un sitio estático construido con Astro y Tailwind CSS que se conecta desde el navegador a Supabase Edge Functions.

## Qué hace

- Muestra una landing simple de la app en `/`.
- Valida enlaces de invitación en `/register?code=CODIGO`.
- Permite crear una cuenta usando una invitación válida.
- Redirige a `/success` tras completar el registro.
- Publica la política de privacidad en `/privacy`.

El backend de invitaciones no vive en este repositorio. La web llama a Edge Functions desplegadas en Supabase.

## Stack

- Astro 5 con salida estática.
- TypeScript.
- Tailwind CSS.
- Supabase JS para invocar Edge Functions.
- Docker multi-stage para build.
- nginx para servir el `dist` en producción.
- Cloudflare Tunnel previsto como entrada pública hacia el servidor.

## Estructura

```text
.
├── src/
│   ├── layouts/
│   │   └── Layout.astro          # Layout base HTML, fuente y estilos globales
│   ├── lib/
│   │   └── supabase.ts           # Cliente Supabase y wrappers de Edge Functions
│   ├── pages/
│   │   ├── index.astro           # Landing
│   │   ├── register.astro        # Validación de invitación y formulario de registro
│   │   ├── success.astro         # Pantalla post-registro
│   │   └── privacy.astro         # Política de privacidad
│   └── styles/
│       └── global.css            # Tokens visuales y componentes CSS
├── public/
│   └── favicon.svg
├── docs/
│   └── SETUP_SUPABASE.md         # Notas de setup del backend Supabase/Resend
├── astro.config.mjs
├── tailwind.config.mjs
├── Dockerfile
├── docker-compose.yml
└── nginx.conf
```

## Requisitos

- Node.js 20 o superior recomendado.
- npm.
- Docker y Docker Compose si quieres levantar la versión de producción local.
- Un proyecto Supabase con las Edge Functions esperadas si `USE_MOCKS` está en `false`.

## Variables de entorno

Copia el ejemplo y rellena los valores:

```powershell
Copy-Item .env.example .env
```

Variables usadas por Astro:

```env
PUBLIC_SUPABASE_URL=https://stabiasknhqrexfktmnm.supabase.co
PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxxxxxxxxxxxxxxx
PUBLIC_SITE_URL=https://drinkking.app
```

Las variables con prefijo `PUBLIC_` quedan expuestas en el JavaScript del navegador. No pongas nunca una `service_role key` ni secretos privados en `.env`.

## Levantar en local

Instala dependencias:

```powershell
npm install
```

Arranca el servidor de desarrollo:

```powershell
npm run dev
```

Astro queda disponible en:

```text
http://localhost:4321
```

Para probar el formulario necesitas abrir una URL con código:

```text
http://localhost:4321/register?code=CODIGO
```

Con la configuración actual, `src/lib/supabase.ts` tiene:

```ts
export const USE_MOCKS = false;
```

Eso significa que el formulario llama a Supabase real. Para desarrollar sin backend, cambia temporalmente ese valor a `true`. En modo mock:

| Código | Resultado |
| --- | --- |
| `EXPIRED` | Invitación caducada |
| `USED` | Invitación ya usada |
| `NOTFOUND` | Invitación no encontrada |
| Cualquier otro código de 4+ caracteres | Invitación válida |

## Scripts disponibles

```powershell
npm run dev      # Servidor local de Astro en modo desarrollo
npm run start    # Alias de npm run dev
npm run build    # Genera el sitio estático en dist/
npm run preview  # Sirve el build localmente para revisarlo
npm run astro    # Acceso directo al CLI de Astro
```

## Build local

Genera el build estático:

```powershell
npm run build
```

El resultado queda en:

```text
dist/
```

Revisa el build con:

```powershell
npm run preview
```

## Levantar con Docker

El `docker-compose.yml` construye la app y la sirve con nginx en `127.0.0.1:8080`.

Primero asegúrate de tener `.env` con las variables `PUBLIC_*`, porque Docker las pasa como argumentos de build:

```powershell
Copy-Item .env.example .env
```

Levanta el contenedor:

```powershell
docker compose up -d --build
```

Abre:

```text
http://127.0.0.1:8080
```

Ver logs:

```powershell
docker compose logs -f web
```

Parar:

```powershell
docker compose down
```

## Producción

El despliegue esperado es:

```text
Usuario
  -> drinkking.app
  -> Cloudflare SSL/CDN
  -> Cloudflare Tunnel
  -> Windows Server
  -> Docker
  -> nginx:8080
  -> dist/ de Astro
```

El contenedor solo publica:

```text
127.0.0.1:8080:8080
```

Esto evita exponer el puerto en la red. El acceso público debe entrar por Cloudflare Tunnel apuntando a `http://localhost:8080`.

## Integración con Supabase

La web usa dos Edge Functions desde `src/lib/supabase.ts`:

| Function | Cuándo se llama | JWT |
| --- | --- | --- |
| `validate-invite` | Al cargar `/register?code=...` | No |
| `register-with-invite` | Al enviar el formulario de registro | No |

También existe una función relacionada con el sistema de invitaciones, llamada desde la app móvil:

| Function | Cuándo se llama | JWT |
| --- | --- | --- |
| `send-invite` | La app Flutter envía una invitación por email | Sí |

Más detalle del setup de Supabase y Resend en `docs/SETUP_SUPABASE.md`.

## nginx

`nginx.conf` sirve los archivos estáticos y añade:

- gzip para assets.
- cache agresiva para JS/CSS/imágenes con hash.
- HTML sin cache fuerte.
- security headers básicos.
- CSP permitiendo llamadas a `*.supabase.co`.
- rate limiting por IP.
- bloqueo básico de rutas típicas de scanners.
- redirects relativos para evitar que nginx genere `Location` con `:8080` detrás de Cloudflare.

## Notas de desarrollo

- La app es estática: no hay backend Node en runtime.
- Las variables `PUBLIC_*` se resuelven en build time.
- Si cambias `.env`, vuelve a ejecutar `npm run dev` o reconstruye Docker.
- La ruta `/terms` aparece enlazada en la UI, pero actualmente no existe `src/pages/terms.astro`.
- `@astrojs/check` está instalado, pero no hay script dedicado de typecheck en `package.json`.
