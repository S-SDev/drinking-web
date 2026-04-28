# syntax=docker/dockerfile:1.7
# ============================================================
# Stage 1 — build estático de Astro
# ============================================================
FROM node:20-alpine AS builder
WORKDIR /app

# Dependencias (cache-friendly)
COPY package.json ./
RUN npm install --no-audit --no-fund

# Código fuente + build
COPY . .
# Las env vars PUBLIC_* deben estar disponibles en build time para Astro
ARG PUBLIC_SUPABASE_URL
ARG PUBLIC_SUPABASE_ANON_KEY
ARG PUBLIC_SITE_URL
ENV PUBLIC_SUPABASE_URL=$PUBLIC_SUPABASE_URL
ENV PUBLIC_SUPABASE_ANON_KEY=$PUBLIC_SUPABASE_ANON_KEY
ENV PUBLIC_SITE_URL=$PUBLIC_SITE_URL
RUN npm run build

# ============================================================
# Stage 2 — nginx:alpine sirviendo el build estático
# ============================================================
FROM nginx:1.27-alpine AS runner
# Config personalizada
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Archivos estáticos
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:8080/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
