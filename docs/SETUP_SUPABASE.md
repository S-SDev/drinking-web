# Setup del backend (Supabase + Resend)

Guia paso a paso para dejar operativo el sistema de invitaciones en produccion.
Solo hay que hacerlo una vez, al principio. Despues de esto, la web + Flutter pueden
invocar las Edge Functions con normalidad.

---

## 1. Secrets necesarios

Las Edge Functions leen estos secrets desde el entorno de Supabase. Los 2 primeros
(`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`) se inyectan **de forma automatica**
por Supabase — NO hace falta configurarlos manualmente. Los que si hay que anadir son:

| Secret            | Requerido por    | De donde sale                                 |
|-------------------|------------------|-----------------------------------------------|
| `RESEND_API_KEY`  | `send-invite`    | Dashboard de Resend → API Keys                |
| `RESEND_FROM`     | `send-invite`    | Ej: `Drinking <hola@drinkking.app>` *(opcional, default `noreply@drinkking.app`)* |
| `SITE_URL`        | `send-invite`    | `https://drinkking.app` *(opcional, default ya apunta ahi)* |

### Anadir los secrets

**Opcion A — CLI (recomendada)**:

```bash
npx supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxxxxxxx \
                         RESEND_FROM="Drinking <hola@drinkking.app>" \
                         --project-ref stabiasknhqrexfktmnm
```

**Opcion B — Dashboard**:

1. Dashboard → **Edge Functions** → **Manage secrets**.
2. Anadir cada secret de la tabla.
3. Redeploy de la function `send-invite` para que coja los valores nuevos.

---

## 2. Configurar Resend

### 2.1 Crear cuenta y proyecto

1. Registrarse en https://resend.com (plan Free = 3k emails/mes, 100/dia).
2. Verificar el email de registro.

### 2.2 Verificar el dominio `drinkking.app`

**IMPORTANTE**: sin dominio verificado, Resend solo envia a la direccion del dueno
de la cuenta. Para que los invitados reciban el email hay que verificarlo.

1. Resend → **Domains** → **Add Domain** → `drinkking.app`.
2. Resend te da 3–4 registros DNS (SPF, DKIM, opcional DMARC).
3. En Cloudflare (donde esta el dominio), **Zone** → **DNS** → anadir los records tal cual:
   - **TXT** `send` → `v=spf1 include:amazonses.com ~all`
   - **TXT** `resend._domainkey` → `p=MIGfMA0GCSqGSIb3...` (la key larga)
   - **MX** `send` → `feedback-smtp.eu-west-1.amazonses.com` con priority `10`
   - *(opcional)* **TXT** `_dmarc` → `v=DMARC1; p=none;`
4. **IMPORTANTE**: desactiva el **proxy de Cloudflare** (nube gris, no naranja) en estos records. Los MX / TXT no funcionan con el proxy activo.
5. Volver a Resend → **Verify DNS records**. Tarda 5–30 minutos.

### 2.3 Crear la API key

1. Resend → **API Keys** → **Create API Key**.
2. Nombre: `drinking-prod` (o lo que quieras).
3. Permission: **Sending access** (no hace falta full access).
4. Domain: `drinkking.app`.
5. Copiar la key (`re_...`) — solo se ve una vez. Guardala en un gestor de secretos, no en el repositorio.

### 2.4 Anadirla como secret en Supabase

```bash
npx supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxxxxxxx --project-ref stabiasknhqrexfktmnm
```

---

## 3. Verificar que funciona

### 3.1 Smoke test de `validate-invite`

```bash
curl -X POST https://stabiasknhqrexfktmnm.supabase.co/functions/v1/validate-invite \
  -H "apikey: sb_publishable_xxxxxxxxxxxxxxxxxxxxxx" \
  -H "Authorization: Bearer sb_publishable_xxxxxxxxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{"code": "NOEXISTE"}'
```

Respuesta esperada:
```json
{"valid":false,"reason":"not_found"}
```

### 3.2 Smoke test end-to-end (desde SQL)

En **SQL Editor** del dashboard:

```sql
-- Crear invite de prueba
select * from public.create_invite(
  (select id from public.profiles limit 1),
  'tu-email-real@example.com'
);

-- Copia el code del resultado, luego llama a send-invite desde la app / Flutter
-- con el user autenticado. El email deberia llegar.
```

### 3.3 Ver logs de la Edge Function

Dashboard → **Edge Functions** → `send-invite` → **Logs**.

Si `RESEND_API_KEY` no esta seteada veras:
```
RESEND_API_KEY not set — skipping email send
```

Si hay error de Resend veras el status code y el body.

---

## 4. Funciones desplegadas

| Function                | JWT      | Descripcion                                                  |
|-------------------------|----------|--------------------------------------------------------------|
| `validate-invite`       | No       | Lee codigo → devuelve email y nombre del invitador          |
| `send-invite`           | **Si**   | Usuario auth envia invitacion → genera codigo + email        |
| `register-with-invite`  | No       | Crea `auth.users` + profile + consume invite                 |

URLs publicas (formato): `https://stabiasknhqrexfktmnm.supabase.co/functions/v1/<nombre>`

---

## 5. Tablas RLS

- `invites`: RLS activo. Los usuarios autenticados solo pueden **ver** sus propios invites (policy `invites_owner_select`). Los INSERT/UPDATE van **siempre** vía Edge Function con `service_role` (que bypasea RLS).
- `profiles`: RLS activo (ya existia).

---

## 6. Limite de invitaciones

`can_user_send_invite(user_id)` actualmente permite **5 invites totales por usuario**
(contando pending + used + expired). Para cambiarlo, editar la funcion en SQL Editor.
