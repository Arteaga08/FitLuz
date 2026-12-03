# Sistema de gestión para nutrióloga

CRM web de una sola usuaria para llevar expedientes, seguimiento, planes de rutina y dieta, agenda y cobros de pacientes que se atienden a distancia. Los pacientes no tienen acceso al sistema. Se entrega como un despliegue por cliente (no es SaaS): ver la sección *Producto vendible* de la spec.

Diseño completo: [docs/superpowers/specs/2026-12-03-fitluz-crm-design.md](docs/superpowers/specs/2026-12-03-fitluz-crm-design.md). Pendientes: [docs/TODO.md](docs/TODO.md).

## Estructura

```
apps/api         API Express 5 + TypeScript estricto (capas routes/controllers/services/models/validators/middlewares)
packages/shared  Contrato de tipos compartido (@app/shared)
docs             Spec, planes por hito y pendientes
```

`apps/web` (Next.js) se agrega en la fase de frontend.

## Requisitos

- Node 22 y pnpm 11 (`corepack enable`)
- MongoDB (local para desarrollo, Atlas para producción)

## Desarrollo

```bash
pnpm install
cp apps/api/.env.development.example apps/api/.env.development.local
# Edita el archivo: genera los secretos con `openssl rand -base64 48`
pnpm --filter @app/shared build
pnpm --filter @app/api dev
```

Verificación: `GET http://localhost:4000/api/v1/health` (vivo) y `/api/v1/health/ready` (base conectada).

Scripts útiles desde la raíz: `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm audit:prod`.

## Variables de entorno (`apps/api`)

El servidor se niega a arrancar si falta alguna requerida o si es inválida. Los archivos reales son `.env.<entorno>.local` (ignorados por git); solo se versionan los `.example`.

| Variable | Requerida | Descripción |
|---|---|---|
| `NODE_ENV` | sí | `development`, `production` o `test` |
| `PORT` | no | Puerto (default 4000) |
| `APP_NAME` | sí | Nombre de la marca/consultorio para logs y mensajes |
| `MONGODB_URI` | sí | Cadena de conexión **con nombre de base explícito** antes del `?` |
| `JWT_SECRET` | sí | Mínimo 48 caracteres, distinto por entorno |
| `ENCRYPTION_KEY` | sí | Mínimo 48 caracteres; cifra campos clínicos. **Si se pierde, esos datos no se recuperan** |
| `CLIENT_URL` | sí | Origen del frontend; `https` obligatorio en producción |
| `COOKIE_SECURE` | no | Default `true` fuera de desarrollo |
| `RATE_LIMIT_ENABLED` | no | Default `true` fuera de desarrollo |
| `TRUST_PROXY_HOPS` | no | Saltos de proxy delante de la API (default 0) |

## Seguridad (B0)

Cadena de middleware: helmet → CORS con lista blanca → health → JSON (10 KB) → cookies → sanitización anti NoSQL → sanitización XSS → verificación de origen (CSRF) → rate limit global → rutas → 404 → manejador de errores.

- Errores en producción sin stack ni detalles internos; logs sin datos personales ni secretos.
- Cifrado AES-256-GCM de campos (`utils/fieldCipher.ts`) y bitácora de auditoría append-only.
- Rate limit y cron en memoria: **correr una sola réplica** de la API.

## Despliegue en Railway

1. **Atlas:** cluster, usuario dedicado `readWrite` en su base, URI con el nombre de base y la contraseña codificada. El plan gratuito **no tiene respaldos**: decidir antes de cargar pacientes reales (ver `docs/TODO.md`).
2. **Secretos:** generarlos con `openssl rand -base64 48` y pegarlos en el panel de Railway; nunca por chat ni en el repo.
3. **Servicio `api`:** Root Directory `/` (vacío), variable `RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile`, Custom Start Command **vacío**, healthcheck `/api/v1/health/ready`, una sola réplica.
4. Hacer **push** de todo lo que el build necesita antes de desplegar: Railway construye lo que hay en GitHub, no tu copia local.
5. Tras el primer despliegue, confirmar `TRUST_PROXY_HOPS` mirando `x-forwarded-for` en logs reales.

## Pruebas

```bash
pnpm test
```

Las pruebas de la bitácora usan `mongodb-memory-server`, que descarga un binario de `mongod` la primera vez.
