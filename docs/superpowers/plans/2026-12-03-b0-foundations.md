# B0 Fundaciones y seguridad — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **REGLA DE GIT (anula cualquier paso de commit por defecto):** NO ejecutar `git add`, `git commit` ni `git push`. Al final de cada tarea hay un paso **Checkpoint**: mostrar `git status --short` y `git diff --stat`, entregar a Manuel los comandos de commit sugeridos y esperar. Solo Manuel hace los commits.

**Goal:** Dejar listas las fundaciones del backend (monorepo, configuración fail-fast, cadena de middleware de seguridad, manejo de errores, logger sin PII, cifrado de campos, audit log, utilidades de listado, Dockerfile y runbook) sobre las que se construyen B1 a B8.

**Architecture:** Monorepo pnpm con `packages/shared` (contrato de tipos) y `apps/api` (Express 5, TypeScript estricto, capas `routes/controllers/services/models/validators/middlewares/utils/config`). `buildApp({ env, logger, ... })` recibe sus dependencias por inyección y no abre puerto ni conecta a la base, lo que permite probar toda la cadena con supertest. `server.ts` es el único archivo con efectos: carga `.env`, `loadEnv()`, conecta a Mongo con reintentos, escucha y apaga de forma ordenada.

**Tech Stack:** Node 22, pnpm 11, TypeScript estricto (`NodeNext`, salida CommonJS), Express 5, Mongoose, Joi, xss, helmet, cors, cookie-parser, express-rate-limit, pino, Vitest, supertest, mongodb-memory-server.

**Rama:** `feat/b0-api-foundations` (ya creada). **Spec:** `docs/superpowers/specs/2026-12-03-fitluz-crm-design.md`.

**Convenciones que aplican a todo el plan**
- Código, nombres, comentarios y logs en **inglés**. Mensajes que verá la usuaria (respuestas de la API) en **español**, en lenguaje normal, sin jerga.
- **Exportaciones al final del archivo** (`export { ... }`, `export type { ... }`, `export default x`), nunca inline.
- Archivos: utilidades, middlewares y config en `camelCase.ts`; clases y modelos en `PascalCase.ts`; servicios y controladores `nombreService.ts` / `nombreController.ts`.
- Cada archivo tiene una sola responsabilidad. Ningún archivo pasa de ~150 líneas.
- TDD: test que falla → ver el fallo → implementación mínima → ver que pasa.
- Imports de tipos con `import type` (el tsconfig usa `isolatedModules`).

---

## Mapa de archivos

```
.nvmrc
package.json                      # scripts raíz + packageManager
pnpm-workspace.yaml
tsconfig.base.json
.dockerignore
README.md                         # runbook (reemplaza el actual)
packages/shared/
  package.json  tsconfig.json
  src/index.ts                    # ApiResponse, PaginationMeta
apps/api/
  package.json  tsconfig.json  tsconfig.build.json  vitest.config.ts
  Dockerfile
  .env.development.example  .env.production.example
  src/
    config/    env.ts  loadEnvFile.ts  origins.ts  logger.ts  db.ts
    utils/     AppError.ts  asyncHandler.ts  sendResponse.ts  fieldCipher.ts  listQuery.ts
    middlewares/  mongoSanitize.ts  sanitizeInput.ts  verifyOrigin.ts  rateLimit.ts  validate.ts  notFound.ts  errorHandler.ts
    controllers/  healthController.ts
    routes/    healthRoutes.ts  index.ts
    models/    AuditLog.ts
    services/  auditService.ts
    app.ts  server.ts
  tests/
    helpers/   testEnv.ts
    config/    env.test.ts  logger.test.ts  db.test.ts
    utils/     responseUtils.test.ts  fieldCipher.test.ts  listQuery.test.ts
    middlewares/  mongoSanitize.test.ts  sanitizeInput.test.ts  verifyOrigin.test.ts  rateLimit.test.ts  validate.test.ts  errorHandler.test.ts
    services/  auditService.test.ts
    app.test.ts
```

---

### Task 1: Esqueleto del monorepo y paquete `shared`

**Files:**
- Create: `.nvmrc`, `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`

- [ ] **Step 1: Crear los archivos raíz**

`.nvmrc`
```
22
```

`pnpm-workspace.yaml`
```yaml
packages:
  - "apps/*"
  - "packages/*"
```

`package.json`
```json
{
  "name": "app-monorepo",
  "private": true,
  "packageManager": "pnpm@11.18.0",
  "engines": { "node": ">=22" },
  "scripts": {
    "build": "pnpm --filter @app/shared build && pnpm --filter @app/api build",
    "typecheck": "pnpm --filter @app/shared build && pnpm -r typecheck",
    "test": "pnpm --filter @app/shared build && pnpm -r test",
    "audit:prod": "pnpm audit --prod"
  }
}
```

`tsconfig.base.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true
  }
}
```

- [ ] **Step 2: Crear el paquete `shared`**

`packages/shared/package.json`
```json
{
  "name": "@app/shared",
  "version": "0.0.0",
  "private": true,
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  }
}
```

`packages/shared/tsconfig.json`
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true
  },
  "include": ["src"]
}
```

`packages/shared/src/index.ts`
```ts
type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  pages: number;
};

type ApiResponse<T = unknown> = {
  status: 'success' | 'error';
  message: string;
  data?: T;
  meta?: PaginationMeta;
};

export type { ApiResponse, PaginationMeta };
```

- [ ] **Step 3: Instalar TypeScript y compilar `shared`**

Run:
```bash
pnpm add -D -w typescript
pnpm --filter @app/shared build
ls packages/shared/dist
```
Expected: `index.d.ts` e `index.js` dentro de `packages/shared/dist`. Si `pnpm` avisa "Ignored build scripts", es normal por ahora.

- [ ] **Step 4: Checkpoint (sin commit)**

Run: `git status --short && git diff --stat`
Entregar a Manuel: `git add .nvmrc package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json packages/ && git commit -m "chore: scaffold pnpm monorepo and shared package"` (con la línea `Co-Authored-By` de la sesión). Esperar.

---

### Task 2: Esqueleto de `apps/api` y dependencias

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/tsconfig.build.json`, `apps/api/vitest.config.ts`
- Create: `apps/api/tests/helpers/testEnv.ts` (se completa en Task 4; aquí solo el directorio)

- [ ] **Step 1: Crear `apps/api/package.json`**

```json
{
  "name": "@app/api",
  "version": "0.0.0",
  "private": true,
  "main": "dist/server.js",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc -p tsconfig.build.json",
    "start": "node dist/server.js",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run"
  }
}
```

- [ ] **Step 2: Crear los tsconfig y la config de Vitest**

`apps/api/tsconfig.json`
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["src", "tests", "vitest.config.ts"]
}
```

`apps/api/tsconfig.build.json`
```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": false
  },
  "include": ["src"]
}
```

`apps/api/vitest.config.ts`
```ts
import { defineConfig } from 'vitest/config';

const config = defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});

export default config;
```

- [ ] **Step 3: Instalar dependencias (sin fijar versiones: se toman las vigentes)**

Run:
```bash
pnpm --filter @app/api add express helmet cors cookie-parser express-rate-limit joi xss mongoose pino
pnpm --filter @app/api add -D tsx vitest supertest mongodb-memory-server @types/express @types/cors @types/cookie-parser @types/supertest @types/node
pnpm --filter @app/api add @app/shared@workspace:*
```
Expected: instalación sin errores. Si el comando de `@app/shared` rechaza la sintaxis, usar `pnpm --filter @app/api add "@app/shared@workspace:*"`.

- [ ] **Step 4: Verificar que Express es la versión 5 y que el typecheck vacío corre**

Run:
```bash
pnpm --filter @app/api list express @types/express --depth 0
mkdir -p apps/api/src apps/api/tests/helpers
echo "export {};" > apps/api/src/placeholder.ts
pnpm --filter @app/api typecheck
rm apps/api/src/placeholder.ts
```
Expected: `express` y `@types/express` en versión `5.x`; el typecheck termina sin errores. Si Express resultó 4.x, detenerse y avisar a Manuel.

- [ ] **Step 5: Checkpoint (sin commit)**

Run: `git status --short && git diff --stat`
Sugerir: `git add apps/api pnpm-lock.yaml package.json && git commit -m "chore: scaffold api app and install dependencies"`. Esperar.

---

### Task 3: `AppError`, `asyncHandler` y `sendResponse`

**Files:**
- Create: `apps/api/src/utils/AppError.ts`, `asyncHandler.ts`, `sendResponse.ts`
- Test: `apps/api/tests/utils/responseUtils.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/utils/responseUtils.test.ts`
```ts
import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/utils/AppError';
import { asyncHandler } from '../../src/utils/asyncHandler';
import { sendResponse } from '../../src/utils/sendResponse';

const createMockResponse = () => {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe('AppError', () => {
  it('is operational by default and keeps its status code', () => {
    const error = new AppError('No encontramos eso.', 404);
    expect(error.statusCode).toBe(404);
    expect(error.isOperational).toBe(true);
    expect(error.message).toBe('No encontramos eso.');
    expect(error).toBeInstanceOf(Error);
  });

  it('defaults to 500 and can be marked non-operational', () => {
    const error = new AppError('boom', undefined, false);
    expect(error.statusCode).toBe(500);
    expect(error.isOperational).toBe(false);
  });
});

describe('sendResponse', () => {
  it('wraps data in the standard envelope with status 200 by default', () => {
    const res = createMockResponse();
    sendResponse(res as unknown as Response, { data: { id: 1 } });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ status: 'success', message: 'OK', data: { id: 1 } });
  });

  it('includes meta and a custom status code and message when given', () => {
    const res = createMockResponse();
    const meta = { total: 1, page: 1, limit: 20, pages: 1 };
    sendResponse(res as unknown as Response, { statusCode: 201, message: 'Creado', data: [], meta });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ status: 'success', message: 'Creado', data: [], meta });
  });

  it('omits data and meta when they are not provided', () => {
    const res = createMockResponse();
    sendResponse(res as unknown as Response);
    expect(res.json).toHaveBeenCalledWith({ status: 'success', message: 'OK' });
  });
});

describe('asyncHandler', () => {
  it('forwards a rejected promise to next', async () => {
    const error = new Error('fail');
    const next = vi.fn();
    const handler = asyncHandler(async () => {
      throw error;
    });
    handler({} as Request, {} as Response, next as NextFunction);
    await new Promise((resolve) => setImmediate(resolve));
    expect(next).toHaveBeenCalledWith(error);
  });

  it('does not call next when the handler succeeds', async () => {
    const next = vi.fn();
    const handler = asyncHandler(async () => undefined);
    handler({} as Request, {} as Response, next as NextFunction);
    await new Promise((resolve) => setImmediate(resolve));
    expect(next).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/utils/responseUtils.test.ts`
Expected: FAIL, "Cannot find module '../../src/utils/AppError'" (o similar).

- [ ] **Step 3: Implementar**

`apps/api/src/utils/AppError.ts`
```ts
class AppError extends Error {
  readonly statusCode: number;
  readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export { AppError };
```

`apps/api/src/utils/asyncHandler.ts`
```ts
import type { NextFunction, Request, RequestHandler, Response } from 'express';

type AsyncRequestHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

// Wraps an async controller so any rejection reaches the global error handler.
const asyncHandler =
  (handler: AsyncRequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res, next))
      .catch(next);
  };

export { asyncHandler };
```

`apps/api/src/utils/sendResponse.ts`
```ts
import type { ApiResponse, PaginationMeta } from '@app/shared';
import type { Response } from 'express';

type SendResponseOptions<T> = {
  statusCode?: number;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
};

// Single response envelope: controllers never build the JSON by hand.
const sendResponse = <T>(res: Response, options: SendResponseOptions<T> = {}): Response => {
  const { statusCode = 200, message = 'OK', data, meta } = options;
  const body: ApiResponse<T> = { status: 'success', message };
  if (data !== undefined) body.data = data;
  if (meta !== undefined) body.meta = meta;
  return res.status(statusCode).json(body);
};

export { sendResponse };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/utils/responseUtils.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Checkpoint (sin commit)**

Run: `git status --short && git diff --stat`
Sugerir: `git add apps/api/src/utils apps/api/tests/utils && git commit -m "feat(api): add AppError, asyncHandler and sendResponse"`. Esperar.

---

### Task 4: `loadEnv` fail-fast y helper de entorno para tests

**Files:**
- Create: `apps/api/src/config/env.ts`, `apps/api/src/config/loadEnvFile.ts`, `apps/api/src/config/origins.ts`
- Create: `apps/api/tests/helpers/testEnv.ts`
- Test: `apps/api/tests/config/env.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/config/env.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';
import { getAllowedOrigins } from '../../src/config/origins';

const SECRET_A = 'a'.repeat(48);
const SECRET_B = 'b'.repeat(48);

const validSource = (overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv => ({
  NODE_ENV: 'development',
  PORT: '4000',
  APP_NAME: 'Mi Consultorio',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/app_dev',
  JWT_SECRET: SECRET_A,
  ENCRYPTION_KEY: SECRET_B,
  CLIENT_URL: 'http://localhost:3000',
  ...overrides,
});

describe('loadEnv', () => {
  it('returns a frozen, typed config for a valid environment', () => {
    const env = loadEnv(validSource());
    expect(env.nodeEnv).toBe('development');
    expect(env.port).toBe(4000);
    expect(env.appName).toBe('Mi Consultorio');
    expect(env.clientUrl).toBe('http://localhost:3000');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('rejects an unexpected NODE_ENV', () => {
    expect(() => loadEnv(validSource({ NODE_ENV: 'staging' }))).toThrow(/NODE_ENV/);
  });

  it('lists every missing required variable in one error', () => {
    expect(() => loadEnv({ NODE_ENV: 'development' })).toThrow(
      /MONGODB_URI is required[\s\S]*JWT_SECRET is required[\s\S]*ENCRYPTION_KEY is required[\s\S]*APP_NAME is required[\s\S]*CLIENT_URL is required/,
    );
  });

  it('rejects secrets shorter than 32 characters', () => {
    expect(() => loadEnv(validSource({ JWT_SECRET: 'short' }))).toThrow(/JWT_SECRET must be at least 32/);
    expect(() => loadEnv(validSource({ ENCRYPTION_KEY: 'short' }))).toThrow(/ENCRYPTION_KEY must be at least 32/);
  });

  it('never echoes secret values in the error message', () => {
    try {
      loadEnv(validSource({ JWT_SECRET: 'super-secret-short' }));
    } catch (error) {
      expect((error as Error).message).not.toContain('super-secret-short');
    }
  });

  it('requires an explicit database name in the Mongo URI', () => {
    expect(() => loadEnv(validSource({ MONGODB_URI: 'mongodb://127.0.0.1:27017' }))).toThrow(/database name/);
    expect(() => loadEnv(validSource({ MONGODB_URI: 'mongodb://127.0.0.1:27017/?retryWrites=true' }))).toThrow(
      /database name/,
    );
    expect(() =>
      loadEnv(validSource({ MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/app?retryWrites=true' })),
    ).not.toThrow();
  });

  it('requires an https CLIENT_URL in production', () => {
    const production = { NODE_ENV: 'production', CLIENT_URL: 'http://app.example.com' };
    expect(() => loadEnv(validSource(production))).toThrow(/CLIENT_URL must use https/);
    expect(() => loadEnv(validSource({ ...production, CLIENT_URL: 'https://app.example.com' }))).not.toThrow();
  });

  it('defaults security toggles to safe values outside development', () => {
    const dev = loadEnv(validSource());
    expect(dev.cookieSecure).toBe(false);
    expect(dev.rateLimitEnabled).toBe(false);

    const prod = loadEnv(validSource({ NODE_ENV: 'production', CLIENT_URL: 'https://app.example.com' }));
    expect(prod.cookieSecure).toBe(true);
    expect(prod.rateLimitEnabled).toBe(true);

    const test = loadEnv(validSource({ NODE_ENV: 'test' }));
    expect(test.cookieSecure).toBe(true);
    expect(test.rateLimitEnabled).toBe(true);
  });

  it('lets explicit variables override the defaults and validates their format', () => {
    const env = loadEnv(validSource({ COOKIE_SECURE: 'true', RATE_LIMIT_ENABLED: 'true', TRUST_PROXY_HOPS: '2' }));
    expect(env.cookieSecure).toBe(true);
    expect(env.rateLimitEnabled).toBe(true);
    expect(env.trustProxyHops).toBe(2);
    expect(() => loadEnv(validSource({ COOKIE_SECURE: 'yes' }))).toThrow(/COOKIE_SECURE/);
    expect(() => loadEnv(validSource({ TRUST_PROXY_HOPS: '-1' }))).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadEnv(validSource({ PORT: '99999' }))).toThrow(/PORT/);
  });
});

describe('getAllowedOrigins', () => {
  it('includes localhost origins only outside production', () => {
    const dev = getAllowedOrigins({ nodeEnv: 'development', clientUrl: 'https://app.example.com/' });
    expect(dev).toContain('https://app.example.com');
    expect(dev).toContain('http://localhost:3000');

    const prod = getAllowedOrigins({ nodeEnv: 'production', clientUrl: 'https://app.example.com' });
    expect(prod).toEqual(['https://app.example.com']);
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/config/env.test.ts`
Expected: FAIL, "Cannot find module '../../src/config/env'".

- [ ] **Step 3: Implementar `env.ts`**

`apps/api/src/config/env.ts`
```ts
type NodeEnv = 'development' | 'production' | 'test';

type Env = Readonly<{
  nodeEnv: NodeEnv;
  port: number;
  appName: string;
  mongodbUri: string;
  jwtSecret: string;
  encryptionKey: string;
  clientUrl: string;
  cookieSecure: boolean;
  rateLimitEnabled: boolean;
  trustProxyHops: number;
}>;

const NODE_ENVS: readonly NodeEnv[] = ['development', 'production', 'test'];
const MIN_SECRET_LENGTH = 32;
const DB_NAME_PATTERN = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]+)/;

const parseBoolean = (raw: string | undefined, fallback: boolean, name: string, errors: string[]): boolean => {
  if (raw === undefined || raw.trim() === '') return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  errors.push(`${name} must be "true" or "false"`);
  return fallback;
};

const parseInteger = (
  raw: string | undefined,
  fallback: number,
  name: string,
  range: { min: number; max: number },
  errors: string[],
): number => {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < range.min || value > range.max) {
    errors.push(`${name} must be an integer between ${range.min} and ${range.max}`);
    return fallback;
  }
  return value;
};

// Fail-fast: collects every problem and throws once. Never echoes secret values.
const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => {
  const errors: string[] = [];

  const required = (name: string): string => {
    const value = source[name]?.trim();
    if (!value) {
      errors.push(`${name} is required`);
      return '';
    }
    return value;
  };

  const requiredSecret = (name: string): string => {
    const value = required(name);
    if (value && value.length < MIN_SECRET_LENGTH) {
      errors.push(`${name} must be at least ${MIN_SECRET_LENGTH} characters`);
    }
    return value;
  };

  const nodeEnv = NODE_ENVS.find((candidate) => candidate === source.NODE_ENV);
  if (!nodeEnv) errors.push(`NODE_ENV must be one of: ${NODE_ENVS.join(', ')}`);

  const mongodbUri = required('MONGODB_URI');
  if (mongodbUri && !DB_NAME_PATTERN.test(mongodbUri)) {
    errors.push('MONGODB_URI must include an explicit database name');
  }

  const jwtSecret = requiredSecret('JWT_SECRET');
  const encryptionKey = requiredSecret('ENCRYPTION_KEY');
  const appName = required('APP_NAME');

  let clientUrl = required('CLIENT_URL');
  if (clientUrl) {
    try {
      const parsed = new URL(clientUrl);
      if (nodeEnv === 'production' && parsed.protocol !== 'https:') {
        errors.push('CLIENT_URL must use https in production');
      }
      clientUrl = parsed.origin;
    } catch {
      errors.push('CLIENT_URL must be a valid URL');
    }
  }

  const isDevelopment = nodeEnv === 'development';
  const cookieSecure = parseBoolean(source.COOKIE_SECURE, !isDevelopment, 'COOKIE_SECURE', errors);
  const rateLimitEnabled = parseBoolean(source.RATE_LIMIT_ENABLED, !isDevelopment, 'RATE_LIMIT_ENABLED', errors);
  const port = parseInteger(source.PORT, 4000, 'PORT', { min: 1, max: 65535 }, errors);
  const trustProxyHops = parseInteger(
    source.TRUST_PROXY_HOPS,
    0,
    'TRUST_PROXY_HOPS',
    { min: 0, max: 10 },
    errors,
  );

  if (errors.length > 0 || nodeEnv === undefined) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
  }

  return Object.freeze({
    nodeEnv,
    port,
    appName,
    mongodbUri,
    jwtSecret,
    encryptionKey,
    clientUrl,
    cookieSecure,
    rateLimitEnabled,
    trustProxyHops,
  });
};

export { loadEnv };
export type { Env, NodeEnv };
```

`apps/api/src/config/origins.ts`
```ts
import type { Env } from './env';

const DEV_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];

// Single source of truth shared by CORS and verifyOrigin so they never drift.
const getAllowedOrigins = (env: Pick<Env, 'clientUrl' | 'nodeEnv'>): string[] => {
  const origins = [new URL(env.clientUrl).origin];
  if (env.nodeEnv !== 'production') origins.push(...DEV_ORIGINS);
  return [...new Set(origins)];
};

export { getAllowedOrigins };
```

`apps/api/src/config/loadEnvFile.ts`
```ts
import { existsSync } from 'node:fs';
import path from 'node:path';

// Loads .env.<NODE_ENV>.local if present. Existing process variables are never overridden.
const loadEnvFile = (): void => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const filePath = path.resolve(process.cwd(), `.env.${nodeEnv}.local`);
  if (existsSync(filePath)) process.loadEnvFile(filePath);
};

export { loadEnvFile };
```

- [ ] **Step 4: Crear el helper de entorno para los demás tests**

`apps/api/tests/helpers/testEnv.ts`
```ts
import { loadEnv } from '../../src/config/env';
import type { Env } from '../../src/config/env';

const createTestEnv = (overrides: Record<string, string> = {}): Env =>
  loadEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    APP_NAME: 'Test App',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/app_test',
    JWT_SECRET: 'j'.repeat(48),
    ENCRYPTION_KEY: 'e'.repeat(48),
    CLIENT_URL: 'http://localhost:3000',
    COOKIE_SECURE: 'false',
    RATE_LIMIT_ENABLED: 'false',
    ...overrides,
  });

export { createTestEnv };
```

- [ ] **Step 5: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/config/env.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (10 tests) y typecheck sin errores.

- [ ] **Step 6: Checkpoint (sin commit)**

Run: `git status --short && git diff --stat`
Sugerir: `git add apps/api/src/config apps/api/tests && git commit -m "feat(api): add fail-fast env loading and allowed origins"`. Esperar.

---

### Task 5: Logger pino sin PII

**Files:**
- Create: `apps/api/src/config/logger.ts`
- Test: `apps/api/tests/config/logger.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/config/logger.test.ts`
```ts
import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/config/logger';

const captureLogs = () => {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { lines, stream };
};

describe('createLogger', () => {
  it('redacts secrets and personal data', () => {
    const { lines, stream } = captureLogs();
    const logger = createLogger({ nodeEnv: 'production', appName: 'Test App' }, stream);

    logger.info(
      {
        password: 'p4ss',
        token: 't0k',
        patient: { email: 'ana@example.com', phone: '+525512345678', password: 'x' },
        req: { headers: { authorization: 'Bearer abc', cookie: 'jwt=abc' } },
      },
      'event',
    );

    const output = lines.join('');
    expect(output).toContain('[REDACTED]');
    for (const secret of ['p4ss', 't0k', 'ana@example.com', '+525512345678', 'Bearer abc', 'jwt=abc']) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain('Test App');
  });

  it('silences debug in production and everything in test', () => {
    const production = captureLogs();
    createLogger({ nodeEnv: 'production', appName: 'A' }, production.stream).debug('hidden');
    expect(production.lines).toHaveLength(0);

    const test = captureLogs();
    createLogger({ nodeEnv: 'test', appName: 'A' }, test.stream).error('hidden');
    expect(test.lines).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/config/logger.test.ts`
Expected: FAIL, "Cannot find module '../../src/config/logger'".

- [ ] **Step 3: Implementar**

`apps/api/src/config/logger.ts`
```ts
import pino from 'pino';
import type { DestinationStream, Logger } from 'pino';
import type { Env } from './env';

const SENSITIVE_FIELDS = [
  'password',
  'token',
  'refreshToken',
  'secret',
  'twoFactorSecret',
  'email',
  'phone',
  'firstName',
  'lastName',
];

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  ...SENSITIVE_FIELDS,
  ...SENSITIVE_FIELDS.map((field) => `*.${field}`),
];

const createLogger = (env: Pick<Env, 'nodeEnv' | 'appName'>, destination?: DestinationStream): Logger => {
  const level = env.nodeEnv === 'test' ? 'silent' : env.nodeEnv === 'development' ? 'debug' : 'info';
  return pino(
    {
      level,
      base: { app: env.appName },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    },
    destination,
  );
};

export { createLogger };
export type { Logger };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/config/logger.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (2 tests), typecheck limpio.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/config/logger.ts apps/api/tests/config/logger.test.ts && git commit -m "feat(api): add pino logger with PII redaction"`. Mostrar `git status --short` y esperar.

---

### Task 6: Cifrado de campos AES-256-GCM (TDD obligatorio)

**Files:**
- Create: `apps/api/src/utils/fieldCipher.ts`
- Test: `apps/api/tests/utils/fieldCipher.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/utils/fieldCipher.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const SECRET = 's'.repeat(48);
const OTHER_SECRET = 'o'.repeat(48);

describe('createFieldCipher', () => {
  it('round-trips plain text, including accents and empty strings', () => {
    const cipher = createFieldCipher(SECRET);
    for (const text of ['Alergia a la penicilina', 'Dolor de rodilla ñandú ✓', '']) {
      expect(cipher.decrypt(cipher.encrypt(text))).toBe(text);
    }
  });

  it('outputs ivHex:authTagHex:cipherHex with a 12-byte IV and 16-byte tag', () => {
    const payload = createFieldCipher(SECRET).encrypt('hola');
    const [iv, tag, data] = payload.split(':');
    expect(payload.split(':')).toHaveLength(3);
    expect(iv).toMatch(/^[0-9a-f]{24}$/);
    expect(tag).toMatch(/^[0-9a-f]{32}$/);
    expect(data).toMatch(/^[0-9a-f]+$/);
  });

  it('produces a different payload every time (random IV)', () => {
    const cipher = createFieldCipher(SECRET);
    expect(cipher.encrypt('igual')).not.toBe(cipher.encrypt('igual'));
  });

  it('does not contain the plain text in the payload', () => {
    const payload = createFieldCipher(SECRET).encrypt('diabetes tipo 2');
    expect(payload).not.toContain('diabetes');
  });

  it('fails to decrypt with a different secret', () => {
    const payload = createFieldCipher(SECRET).encrypt('secreto');
    expect(() => createFieldCipher(OTHER_SECRET).decrypt(payload)).toThrow();
  });

  it('detects tampering with the ciphertext or the auth tag', () => {
    const cipher = createFieldCipher(SECRET);
    const [iv, tag, data] = cipher.encrypt('secreto').split(':') as [string, string, string];
    const flip = (hex: string) => (hex.startsWith('0') ? '1' : '0') + hex.slice(1);
    expect(() => cipher.decrypt(`${iv}:${tag}:${flip(data)}`)).toThrow();
    expect(() => cipher.decrypt(`${iv}:${flip(tag)}:${data}`)).toThrow();
  });

  it('rejects malformed payloads', () => {
    const cipher = createFieldCipher(SECRET);
    expect(() => cipher.decrypt('not-a-payload')).toThrow(/Malformed/);
    expect(() => cipher.decrypt('aa:bb:cc')).toThrow(/Malformed/);
  });

  it('rejects secrets shorter than 32 characters', () => {
    expect(() => createFieldCipher('short')).toThrow(/at least 32/);
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/utils/fieldCipher.test.ts`
Expected: FAIL, "Cannot find module '../../src/utils/fieldCipher'".

- [ ] **Step 3: Implementar**

`apps/api/src/utils/fieldCipher.ts`
```ts
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MIN_SECRET_LENGTH = 32;

type FieldCipher = {
  encrypt: (plainText: string) => string;
  decrypt: (payload: string) => string;
};

// AES-256-GCM. Payload format: ivHex:authTagHex:cipherHex. The key is sha256(secret).
const createFieldCipher = (secret: string): FieldCipher => {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`Encryption secret must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  const key = createHash('sha256').update(secret).digest();

  const encrypt = (plainText: string): string => {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [iv.toString('hex'), authTag.toString('hex'), encrypted.toString('hex')].join(':');
  };

  const decrypt = (payload: string): string => {
    const parts = payload.split(':');
    if (parts.length !== 3) throw new Error('Malformed encrypted payload');
    const [ivHex, tagHex, dataHex] = parts as [string, string, string];
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    if (iv.length !== IV_BYTES || authTag.length !== TAG_BYTES) {
      throw new Error('Malformed encrypted payload');
    }
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
  };

  return { encrypt, decrypt };
};

export { createFieldCipher };
export type { FieldCipher };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/utils/fieldCipher.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (8 tests), typecheck limpio.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/utils/fieldCipher.ts apps/api/tests/utils/fieldCipher.test.ts && git commit -m "feat(api): add AES-256-GCM field cipher"`. Mostrar `git status --short` y esperar.

---

### Task 7: Sanitización anti NoSQL y XSS

**Files:**
- Create: `apps/api/src/middlewares/mongoSanitize.ts`, `apps/api/src/middlewares/sanitizeInput.ts`
- Test: `apps/api/tests/middlewares/mongoSanitize.test.ts`, `apps/api/tests/middlewares/sanitizeInput.test.ts`

> **Nota técnica (Express 5):** `req.query` es un getter que se vuelve a calcular en cada acceso, por lo que mutarlo "en sitio" puede perderse. Por eso `mongoSanitize` sanea el objeto y lo **redefine como propiedad propia** de `req`. El test con una request real lo comprueba.

- [ ] **Step 1: Escribir los tests que fallan**

`apps/api/tests/middlewares/mongoSanitize.test.ts`
```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { mongoSanitize } from '../../src/middlewares/mongoSanitize';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(mongoSanitize);
  app.post('/echo/:id', (req, res) => {
    res.json({ body: req.body, query: req.query, params: req.params });
  });
  return app;
};

describe('mongoSanitize', () => {
  it('removes operator keys from the body, including nested objects and arrays', async () => {
    const res = await request(buildTestApp())
      .post('/echo/1')
      .send({
        email: { $gt: '' },
        name: 'Ana',
        nested: { 'a.b': 1, keep: 2 },
        items: [{ $where: 'x', ok: true }],
      });
    expect(res.body.body).toEqual({ email: {}, name: 'Ana', nested: { keep: 2 }, items: [{ ok: true }] });
  });

  it('removes prototype pollution keys', async () => {
    const res = await request(buildTestApp())
      .post('/echo/1')
      .set('Content-Type', 'application/json')
      .send('{"__proto__":{"admin":true},"constructor":{"x":1},"safe":1}');
    expect(res.body.body).toEqual({ safe: 1 });
  });

  it('sanitizes the query string in a real Express 5 request', async () => {
    const res = await request(buildTestApp()).post('/echo/1?$where=1&a.b=2&ok=yes').send({});
    expect(res.body.query).toEqual({ ok: 'yes' });
  });
});
```

`apps/api/tests/middlewares/sanitizeInput.test.ts`
```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { sanitizeInput } from '../../src/middlewares/sanitizeInput';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(sanitizeInput);
  app.post('/echo', (req, res) => {
    res.json(req.body ?? null);
  });
  return app;
};

describe('sanitizeInput', () => {
  it('strips script tags from strings at any depth, including arrays', async () => {
    const res = await request(buildTestApp())
      .post('/echo')
      .send({
        name: 'Ana<script>alert(1)</script>',
        notes: [{ text: '<img src=x onerror=alert(1)>' }],
        count: 3,
        active: true,
      });
    expect(res.body.name).not.toContain('<script>');
    expect(res.body.notes[0].text).not.toContain('onerror');
    expect(res.body.count).toBe(3);
    expect(res.body.active).toBe(true);
  });

  it('leaves credential fields untouched', async () => {
    const password = 'p<a>ss&word"1';
    const res = await request(buildTestApp()).post('/echo').send({ password, token: '<x>' });
    expect(res.body.password).toBe(password);
    expect(res.body.token).toBe('<x>');
  });

  it('handles requests without a body', async () => {
    const res = await request(buildTestApp()).post('/echo');
    expect(res.status).toBe(200);
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/middlewares/mongoSanitize.test.ts tests/middlewares/sanitizeInput.test.ts`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`apps/api/src/middlewares/mongoSanitize.ts`
```ts
import type { Request, RequestHandler } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isForbiddenKey = (key: string): boolean =>
  key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key);

// Recursive, in place; covers nested objects and arrays.
const sanitizeInPlace = (value: unknown): void => {
  if (Array.isArray(value)) {
    value.forEach(sanitizeInPlace);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (isForbiddenKey(key)) {
      delete record[key];
      continue;
    }
    sanitizeInPlace(record[key]);
  }
};

// In Express 5 req.query is a getter recomputed on every access, so the sanitized
// object is redefined as an own property to make the cleanup stick.
const pinQuery = (req: Request): void => {
  const query = req.query;
  sanitizeInPlace(query);
  Object.defineProperty(req, 'query', { value: query, configurable: true, enumerable: true, writable: true });
};

const mongoSanitize: RequestHandler = (req, _res, next) => {
  sanitizeInPlace(req.body);
  sanitizeInPlace(req.params);
  pinQuery(req);
  next();
};

export { mongoSanitize, sanitizeInPlace };
```

`apps/api/src/middlewares/sanitizeInput.ts`
```ts
import type { RequestHandler } from 'express';
import { filterXSS } from 'xss';

// Credentials must reach the service byte-for-byte, so they are never escaped.
const CREDENTIAL_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'token',
  'refreshToken',
  'code',
]);

const sanitizeValue = (value: unknown): unknown => {
  if (typeof value === 'string') return filterXSS(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value !== null && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      sanitized[key] = CREDENTIAL_KEYS.has(key) ? nested : sanitizeValue(nested);
    }
    return sanitized;
  }
  return value;
};

const sanitizeInput: RequestHandler = (req, _res, next) => {
  if (req.body !== undefined) req.body = sanitizeValue(req.body);
  next();
};

export { sanitizeInput };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/middlewares/mongoSanitize.test.ts tests/middlewares/sanitizeInput.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (6 tests), typecheck limpio. Si el test de query falla, **no ajustar el test**: revisar `pinQuery` y verificar el comportamiento real de Express.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/middlewares apps/api/tests/middlewares && git commit -m "feat(api): add NoSQL and XSS sanitization middlewares"`. Mostrar `git status --short` y esperar.

---

### Task 8: `verifyOrigin`, rate limit, `validate` y `notFound`

**Files:**
- Create: `apps/api/src/middlewares/verifyOrigin.ts`, `rateLimit.ts`, `validate.ts`, `notFound.ts`
- Test: `apps/api/tests/middlewares/verifyOrigin.test.ts`, `rateLimit.test.ts`, `validate.test.ts`

> Estos tests usan `errorHandler` para ver el status real. Como `errorHandler` se crea en la Task 9, aquí los tests montan un manejador mínimo local (`(err, _req, res, _next) => res.status(err.statusCode ?? 500).json({ message: err.message })`).

- [ ] **Step 1: Escribir los tests que fallan**

`apps/api/tests/middlewares/verifyOrigin.test.ts`
```ts
import type { ErrorRequestHandler } from 'express';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createVerifyOrigin } from '../../src/middlewares/verifyOrigin';

const miniErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  res.status(err.statusCode ?? 500).json({ message: err.message });
};

const buildTestApp = () => {
  const app = express();
  app.use(createVerifyOrigin(['https://app.example.com']));
  app.all('/resource', (_req, res) => {
    res.json({ ok: true });
  });
  app.use(miniErrorHandler);
  return app;
};

describe('verifyOrigin', () => {
  it('rejects mutating requests from an origin outside the whitelist', async () => {
    const res = await request(buildTestApp()).post('/resource').set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
  });

  it('allows mutating requests from a whitelisted origin', async () => {
    const res = await request(buildTestApp()).post('/resource').set('Origin', 'https://app.example.com');
    expect(res.status).toBe(200);
  });

  it('falls back to the Referer when there is no Origin', async () => {
    const allowed = await request(buildTestApp()).delete('/resource').set('Referer', 'https://app.example.com/page');
    expect(allowed.status).toBe(200);
    const denied = await request(buildTestApp()).delete('/resource').set('Referer', 'https://evil.example.com/page');
    expect(denied.status).toBe(403);
    const garbage = await request(buildTestApp()).delete('/resource').set('Referer', 'not a url');
    expect(garbage.status).toBe(403);
  });

  it('allows requests with neither Origin nor Referer (server to server)', async () => {
    const res = await request(buildTestApp()).post('/resource');
    expect(res.status).toBe(200);
  });

  it('ignores safe methods', async () => {
    const res = await request(buildTestApp()).get('/resource').set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(200);
  });
});
```

`apps/api/tests/middlewares/rateLimit.test.ts`
```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../../src/middlewares/rateLimit';

const buildTestApp = (enabled: boolean) => {
  const app = express();
  app.use(createRateLimiter({ windowMs: 60_000, limit: 2, enabled }));
  app.get('/ping', (_req, res) => {
    res.json({ ok: true });
  });
  return app;
};

describe('createRateLimiter', () => {
  it('blocks requests over the limit with a friendly message', async () => {
    const app = buildTestApp(true);
    await request(app).get('/ping').expect(200);
    await request(app).get('/ping').expect(200);
    const res = await request(app).get('/ping');
    expect(res.status).toBe(429);
    expect(res.body.status).toBe('error');
    expect(res.body.message).toMatch(/Demasiados intentos/);
  });

  it('is a no-op when disabled', async () => {
    const app = buildTestApp(false);
    for (let i = 0; i < 5; i += 1) {
      await request(app).get('/ping').expect(200);
    }
  });

  it('uses an independent store per limiter', async () => {
    const first = buildTestApp(true);
    const second = buildTestApp(true);
    await request(first).get('/ping').expect(200);
    await request(first).get('/ping').expect(200);
    await request(first).get('/ping').expect(429);
    await request(second).get('/ping').expect(200);
  });
});
```

`apps/api/tests/middlewares/validate.test.ts`
```ts
import type { ErrorRequestHandler } from 'express';
import express from 'express';
import Joi from 'joi';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { validate } from '../../src/middlewares/validate';

const miniErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  res.status(err.statusCode ?? 500).json({ message: err.message });
};

const bodySchema = Joi.object({
  name: Joi.string().min(2).required().messages({
    'string.min': 'El nombre debe tener al menos 2 caracteres.',
    'any.required': 'El nombre es obligatorio.',
  }),
  age: Joi.number().integer().min(0),
});

const querySchema = Joi.object({ page: Joi.number().integer().min(1).default(1) });

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.post('/people', validate(bodySchema), (req, res) => {
    res.json(req.body);
  });
  app.get('/people', validate(querySchema, 'query'), (req, res) => {
    res.json(req.query);
  });
  app.use(miniErrorHandler);
  return app;
};

describe('validate', () => {
  it('passes valid data and strips unknown fields (anti mass-assignment)', async () => {
    const res = await request(buildTestApp()).post('/people').send({ name: 'Ana', age: '30', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'Ana', age: 30 });
  });

  it('answers 400 with concrete Spanish messages', async () => {
    const res = await request(buildTestApp()).post('/people').send({ name: 'A' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('El nombre debe tener al menos 2 caracteres.');
  });

  it('answers 400 (not 500) when the body is missing', async () => {
    const res = await request(buildTestApp()).post('/people');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('El nombre es obligatorio.');
  });

  it('validates and converts the query string', async () => {
    const res = await request(buildTestApp()).get('/people?page=3&hack=1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ page: 3 });
    const defaulted = await request(buildTestApp()).get('/people');
    expect(defaulted.body).toEqual({ page: 1 });
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/middlewares/verifyOrigin.test.ts tests/middlewares/rateLimit.test.ts tests/middlewares/validate.test.ts`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`apps/api/src/middlewares/verifyOrigin.ts`
```ts
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const originFromReferer = (referer: string | undefined): string | undefined => {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return referer; // unparseable: it will not match the whitelist
  }
};

// CSRF defense in depth. Requests with neither Origin nor Referer are not browser CSRF
// (server to server, health checks); authentication still applies to them.
const createVerifyOrigin =
  (allowedOrigins: readonly string[]): RequestHandler =>
  (req, _res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();
    const origin = req.get('origin') ?? originFromReferer(req.get('referer'));
    if (origin === undefined || allowedOrigins.includes(origin)) return next();
    return next(new AppError('No pudimos verificar el origen de la solicitud.', 403));
  };

export { createVerifyOrigin };
```

`apps/api/src/middlewares/rateLimit.ts`
```ts
import type { RequestHandler } from 'express';
import { MemoryStore, rateLimit } from 'express-rate-limit';

type RateLimiterOptions = {
  windowMs: number;
  limit: number;
  enabled: boolean;
  message?: string;
};

const DEFAULT_MESSAGE = 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';

// One limiter per sensitive action, each with its own MemoryStore (single instance only).
const createRateLimiter = ({ windowMs, limit, enabled, message = DEFAULT_MESSAGE }: RateLimiterOptions): RequestHandler => {
  if (!enabled) return (_req, _res, next) => next();
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: new MemoryStore(),
    message: { status: 'error', message },
  });
};

export { createRateLimiter };
```

`apps/api/src/middlewares/validate.ts`
```ts
import type { Request, RequestHandler } from 'express';
import type { ObjectSchema } from 'joi';
import { AppError } from '../utils/AppError';

type ValidationSource = 'body' | 'query' | 'params';

// req.query is a getter in Express 5, so validated values are pinned as an own property.
const assignValidated = (req: Request, source: ValidationSource, value: unknown): void => {
  if (source === 'body') {
    req.body = value;
    return;
  }
  Object.defineProperty(req, source, { value, configurable: true, enumerable: true, writable: true });
};

const validate =
  (schema: ObjectSchema, source: ValidationSource = 'body'): RequestHandler =>
  (req, _res, next) => {
    const { value, error } = schema.validate(req[source] ?? {}, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      return next(new AppError(error.details.map((detail) => detail.message).join(' '), 400));
    }
    assignValidated(req, source, value);
    return next();
  };

export { validate };
export type { ValidationSource };
```

`apps/api/src/middlewares/notFound.ts`
```ts
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError('No encontramos lo que buscas.', 404));
};

export { notFound };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/middlewares && pnpm --filter @app/api typecheck`
Expected: PASS (todos los tests de `tests/middlewares`) y typecheck limpio. Si TypeScript se queja del tipo de `Joi.ObjectSchema` en `import type { ObjectSchema } from 'joi'`, usar `import type Joi from 'joi'` y `Joi.ObjectSchema`.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/middlewares apps/api/tests/middlewares && git commit -m "feat(api): add verifyOrigin, rate limiter, validate and notFound middlewares"`. Mostrar `git status --short` y esperar.

---

### Task 9: `errorHandler` global

**Files:**
- Create: `apps/api/src/middlewares/errorHandler.ts`
- Test: `apps/api/tests/middlewares/errorHandler.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/middlewares/errorHandler.test.ts`
```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createErrorHandler } from '../../src/middlewares/errorHandler';
import { AppError } from '../../src/utils/AppError';

const buildTestApp = (nodeEnv: 'development' | 'production', error: unknown) => {
  const logger = { error: vi.fn() };
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.post('/fail', (_req, _res, next) => next(error));
  app.use(createErrorHandler({ env: { nodeEnv }, logger }));
  return { app, logger };
};

describe('errorHandler', () => {
  it('returns operational errors with their own status and message', async () => {
    const { app, logger } = buildTestApp('production', new AppError('No encontramos eso.', 404));
    const res = await request(app).post('/fail');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ status: 'error', message: 'No encontramos eso.' });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('hides internals of unexpected errors in production and never leaks the stack', async () => {
    const { app, logger } = buildTestApp('production', new Error('db password is hunter2'));
    const res = await request(app).post('/fail');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ status: 'error', message: 'Algo salió mal. Intenta de nuevo.' });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('hunter2');
  });

  it('includes the stack only in development', async () => {
    const { app } = buildTestApp('development', new Error('boom'));
    const res = await request(app).post('/fail');
    expect(res.body.stack).toContain('boom');
  });

  it('maps malformed JSON to 400 and oversized bodies to 413', async () => {
    const { app } = buildTestApp('production', new Error('unused'));
    const malformed = await request(app).post('/fail').set('Content-Type', 'application/json').send('{"a":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toMatch(/JSON/);
    const big = await request(app).post('/fail').send({ text: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
  });

  it.each([
    ['CastError', 400],
    ['ValidationError', 400],
    ['JsonWebTokenError', 401],
    ['TokenExpiredError', 401],
    ['MulterError', 400],
  ])('maps %s to status %i', async (name, status) => {
    const error = Object.assign(new Error('internal detail'), { name });
    const { app } = buildTestApp('production', error);
    const res = await request(app).post('/fail');
    expect(res.status).toBe(status);
    expect(res.body.message).not.toContain('internal detail');
  });

  it('maps a duplicate key error to 409 without echoing the duplicated value', async () => {
    const error = Object.assign(new Error('E11000 duplicate key { phone: "+5255" }'), { code: 11000 });
    const { app } = buildTestApp('production', error);
    const res = await request(app).post('/fail');
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).not.toContain('+5255');
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/middlewares/errorHandler.test.ts`
Expected: FAIL, "Cannot find module '../../src/middlewares/errorHandler'".

- [ ] **Step 3: Implementar**

`apps/api/src/middlewares/errorHandler.ts`
```ts
import type { ErrorRequestHandler } from 'express';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';

type ErrorHandlerDeps = {
  env: Pick<Env, 'nodeEnv'>;
  logger: Pick<Logger, 'error'>;
};

type KnownErrorShape = { name?: string; code?: number | string; type?: string };

// Normalizes known library errors into operational AppErrors with friendly Spanish messages.
const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error;
  const shape = (error ?? {}) as KnownErrorShape;
  if (shape.type === 'entity.parse.failed') {
    return new AppError('No pudimos leer los datos enviados: el JSON no es válido.', 400);
  }
  if (shape.type === 'entity.too.large') {
    return new AppError('Los datos enviados son demasiado grandes.', 413);
  }
  if (shape.name === 'CastError') {
    return new AppError('Alguno de los valores enviados no es válido.', 400);
  }
  if (shape.name === 'ValidationError') {
    return new AppError('Algunos datos no son válidos. Revísalos e intenta de nuevo.', 400);
  }
  if (shape.code === 11000) {
    return new AppError('Ese registro ya existe.', 409);
  }
  if (shape.name === 'JsonWebTokenError' || shape.name === 'TokenExpiredError') {
    return new AppError('Tu sesión ya no es válida. Inicia sesión de nuevo.', 401);
  }
  if (shape.name === 'MulterError') {
    return new AppError('No pudimos procesar el archivo. Revisa su tamaño y formato.', 400);
  }
  return new AppError('Algo salió mal. Intenta de nuevo.', 500, false);
};

const createErrorHandler =
  ({ env, logger }: ErrorHandlerDeps): ErrorRequestHandler =>
  (error, req, res, next) => {
    if (res.headersSent) return next(error);

    const appError = toAppError(error);
    if (!appError.isOperational) {
      // Only the error name is logged: messages can carry personal data.
      const name = error instanceof Error ? error.name : 'UnknownError';
      logger.error({ errorName: name, method: req.method, path: req.path }, 'Unhandled error');
    }

    const body: { status: 'error'; message: string; stack?: string } = {
      status: 'error',
      message: appError.message,
    };
    if (env.nodeEnv === 'development' && error instanceof Error && error.stack) {
      body.stack = error.stack;
    }
    return res.status(appError.statusCode).json(body);
  };

export { createErrorHandler };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/middlewares/errorHandler.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS, typecheck limpio.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/middlewares/errorHandler.ts apps/api/tests/middlewares/errorHandler.test.ts && git commit -m "feat(api): add global error handler"`. Mostrar `git status --short` y esperar.

---

### Task 10: Conexión a la base con reintentos

**Files:**
- Create: `apps/api/src/config/db.ts`
- Test: `apps/api/tests/config/db.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/config/db.test.ts`
```ts
import { describe, expect, it, vi } from 'vitest';
import { connectWithRetry } from '../../src/config/db';

const noSleep = () => Promise.resolve();

describe('connectWithRetry', () => {
  it('resolves on the first success without retrying', async () => {
    const connect = vi.fn().mockResolvedValue(undefined);
    await connectWithRetry(connect, { retries: 3, baseDelayMs: 10, sleep: noSleep });
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('retries with exponential backoff until it succeeds', async () => {
    const connect = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue(undefined);
    const delays: number[] = [];
    await connectWithRetry(connect, {
      retries: 5,
      baseDelayMs: 100,
      sleep: noSleep,
      onRetry: (_attempt, delayMs) => delays.push(delayMs),
    });
    expect(connect).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([100, 200]);
  });

  it('throws the last error after exhausting the retries', async () => {
    const connect = vi.fn().mockRejectedValue(new Error('still down'));
    await expect(connectWithRetry(connect, { retries: 2, baseDelayMs: 1, sleep: noSleep })).rejects.toThrow('still down');
    expect(connect).toHaveBeenCalledTimes(3);
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/config/db.test.ts`
Expected: FAIL, "Cannot find module '../../src/config/db'".

- [ ] **Step 3: Implementar**

`apps/api/src/config/db.ts`
```ts
import mongoose from 'mongoose';
import type { Env } from './env';
import type { Logger } from './logger';

type RetryOptions = {
  retries: number;
  baseDelayMs: number;
  onRetry?: (attempt: number, delayMs: number) => void;
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const connectWithRetry = async (connect: () => Promise<unknown>, options: RetryOptions): Promise<void> => {
  const { retries, baseDelayMs, onRetry, sleep = defaultSleep } = options;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await connect();
      return;
    } catch (error) {
      if (attempt >= retries) throw error;
      const delayMs = baseDelayMs * 2 ** attempt;
      onRetry?.(attempt + 1, delayMs);
      await sleep(delayMs);
    }
  }
};

// autoIndex is off in production: indexes are synced as a deploy step instead.
// Connection errors are not logged verbatim because they can include the URI.
const connectDb = async (env: Pick<Env, 'mongodbUri' | 'nodeEnv'>, logger: Pick<Logger, 'warn' | 'info'>): Promise<void> => {
  mongoose.set('strictQuery', true);
  await connectWithRetry(
    () =>
      mongoose.connect(env.mongodbUri, {
        autoIndex: env.nodeEnv !== 'production',
        serverSelectionTimeoutMS: 5000,
      }),
    {
      retries: 5,
      baseDelayMs: 1000,
      onRetry: (attempt, delayMs) => logger.warn({ attempt, delayMs }, 'MongoDB connection failed, retrying'),
    },
  );
  logger.info('MongoDB connected');
};

const disconnectDb = (): Promise<void> => mongoose.disconnect();

export { connectDb, connectWithRetry, disconnectDb };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/config/db.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (3 tests), typecheck limpio.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/config/db.ts apps/api/tests/config/db.test.ts && git commit -m "feat(api): add MongoDB connection with retry and backoff"`. Mostrar `git status --short` y esperar.

---

### Task 11: AuditLog (modelo append-only y servicio best-effort)

**Files:**
- Create: `apps/api/src/models/AuditLog.ts`, `apps/api/src/services/auditService.ts`
- Test: `apps/api/tests/services/auditService.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/services/auditService.test.ts`
```ts
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { createAuditService, redactSnapshot } from '../../src/services/auditService';

let mongod: MongoMemoryServer;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('audit_test'));
  await AuditLog.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await AuditLog.deleteMany({});
});

describe('redactSnapshot', () => {
  it('drops secrets, personal data and clinical fields at any depth', () => {
    const snapshot = {
      status: 'active',
      password: 'x',
      patient: { firstName: 'Ana', allergies: 'penicilina', heightCm: 170, tags: [{ notes: 'n', name: 'vip' }] },
    };
    expect(redactSnapshot(snapshot)).toEqual({
      status: 'active',
      patient: { heightCm: 170, tags: [{ name: 'vip' }] },
    });
  });

  it('passes primitives and undefined through', () => {
    expect(redactSnapshot(undefined)).toBeUndefined();
    expect(redactSnapshot('ok')).toBe('ok');
  });
});

describe('auditService.record', () => {
  const logger = { error: vi.fn() };

  it('persists an entry with a timestamp and redacted snapshots', async () => {
    const service = createAuditService({ write: (doc) => AuditLog.create(doc), logger });
    await service.record({
      actorId: new mongoose.Types.ObjectId().toString(),
      actorType: 'user',
      action: 'patient.update',
      module: 'patients',
      targetId: 'abc123',
      before: { status: 'active', allergies: 'secreto' },
      after: { status: 'inactive' },
      ip: '127.0.0.1',
    });
    const saved = await AuditLog.findOne({ action: 'patient.update' }).lean();
    expect(saved?.module).toBe('patients');
    expect(saved?.createdAt).toBeInstanceOf(Date);
    expect(saved?.before).toEqual({ status: 'active' });
  });

  it('never throws when the write fails, it only logs without personal data', async () => {
    const failing = createAuditService({ write: () => Promise.reject(new Error('db down: ana@example.com')), logger });
    await expect(failing.record({ actorType: 'system', action: 'x.y', module: 'm' })).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('ana@example.com');
  });
});

describe('AuditLog model', () => {
  it('is append-only: updates and deletes are rejected', async () => {
    const entry = await AuditLog.create({ actorType: 'system', action: 'a.b', module: 'm' });
    await expect(AuditLog.updateOne({ _id: entry._id }, { action: 'changed' })).rejects.toThrow(/append-only/);
    await expect(AuditLog.findOneAndUpdate({ _id: entry._id }, { action: 'changed' })).rejects.toThrow(/append-only/);
    await expect(AuditLog.deleteOne({ _id: entry._id })).rejects.toThrow(/append-only/);
    await expect(AuditLog.deleteMany({})).rejects.toThrow(/append-only/);
    expect(await AuditLog.countDocuments()).toBe(1);
  });

  it('declares the indexes used by the audit panel', async () => {
    const indexes = await AuditLog.collection.indexes();
    const keys = indexes.map((index) => JSON.stringify(index.key));
    expect(keys).toContain(JSON.stringify({ actorId: 1, createdAt: -1 }));
    expect(keys).toContain(JSON.stringify({ module: 1, createdAt: -1 }));
  });
});
```

> La primera ejecución de `mongodb-memory-server` descarga un binario de `mongod` (requiere red y puede tardar). Los `beforeAll` tienen 120 s de margen.

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/services/auditService.test.ts`
Expected: FAIL, "Cannot find module '../../src/models/AuditLog'".

- [ ] **Step 3: Implementar el modelo**

`apps/api/src/models/AuditLog.ts`
```ts
import { Schema, model } from 'mongoose';
import type { MongooseQueryMiddleware } from 'mongoose';

const APPEND_ONLY_OPERATIONS: MongooseQueryMiddleware[] = [
  'updateOne',
  'updateMany',
  'replaceOne',
  'findOneAndUpdate',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
];

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId },
    actorType: { type: String, enum: ['user', 'system'], required: true },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    module: { type: String, required: true, trim: true, maxlength: 50 },
    targetId: { type: String, trim: true, maxlength: 100 },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    ip: { type: String, maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ module: 1, createdAt: -1 });

// The app may only create entries; it can never rewrite or remove history.
auditLogSchema.pre(APPEND_ONLY_OPERATIONS, () => {
  throw new Error('AuditLog is append-only');
});

const AuditLog = model('AuditLog', auditLogSchema);

export { AuditLog };
```

- [ ] **Step 4: Implementar el servicio**

`apps/api/src/services/auditService.ts`
```ts
import type { Logger } from '../config/logger';

type AuditEntry = {
  actorId?: string;
  actorType: 'user' | 'system';
  action: string;
  module: string;
  targetId?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
};

type AuditServiceDeps = {
  write: (entry: AuditEntry) => Promise<unknown>;
  logger: Pick<Logger, 'error'>;
};

// Safety net: snapshots must never carry secrets, personal data or clinical fields.
// Callers should still pass minimal snapshots (ids and status changes).
const REDACTED_KEYS = new Set([
  'password',
  'token',
  'refreshToken',
  'secret',
  'twoFactorSecret',
  'email',
  'phone',
  'firstName',
  'lastName',
  'birthDate',
  'telegram',
  'injuries',
  'allergies',
  'conditions',
  'notes',
]);

const redactSnapshot = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(redactSnapshot);
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      if (!REDACTED_KEYS.has(key)) result[key] = redactSnapshot(nested);
    }
    return result;
  }
  return value;
};

const createAuditService = ({ write, logger }: AuditServiceDeps) => {
  // Best-effort: a failed audit write is logged but never blocks the audited operation.
  const record = async (entry: AuditEntry): Promise<void> => {
    try {
      await write({ ...entry, before: redactSnapshot(entry.before), after: redactSnapshot(entry.after) });
    } catch {
      logger.error({ action: entry.action, module: entry.module }, 'Audit log write failed');
    }
  };
  return { record };
};

export { createAuditService, redactSnapshot };
export type { AuditEntry };
```

- [ ] **Step 5: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/services/auditService.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (6 tests), typecheck limpio. Si `schema.pre(APPEND_ONLY_OPERATIONS, ...)` falla de tipos, usar `as const` en la lista o `schema.pre<Query<unknown, unknown>>(...)`; si un hook no bloquea (por ejemplo `deleteMany`), el test lo delata: corregir el hook, no el test.

- [ ] **Step 6: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/models apps/api/src/services apps/api/tests/services && git commit -m "feat(api): add append-only AuditLog model and best-effort audit service"`. Mostrar `git status --short` y esperar.

---

### Task 12: `buildApp`, health y cadena de middleware completa

**Files:**
- Create: `apps/api/src/controllers/healthController.ts`, `apps/api/src/routes/healthRoutes.ts`, `apps/api/src/routes/index.ts`, `apps/api/src/app.ts`
- Test: `apps/api/tests/app.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/app.test.ts`
```ts
import { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { createLogger } from '../src/config/logger';
import { createTestEnv } from './helpers/testEnv';

const env = createTestEnv();
const logger = createLogger(env);

const buildTestApp = (options: { dbReady?: boolean; withRoutes?: boolean; rateLimit?: boolean } = {}) => {
  const { dbReady = true, withRoutes = false, rateLimit = false } = options;
  const apiRouter = Router();
  if (withRoutes) {
    apiRouter.post('/echo', (req, res) => {
      res.json({ body: req.body, query: req.query });
    });
  }
  return buildApp({
    env: rateLimit ? createTestEnv({ RATE_LIMIT_ENABLED: 'true' }) : env,
    logger,
    isDbReady: () => dbReady,
    apiRouter,
  });
};

describe('health', () => {
  it('answers liveness without touching the database', async () => {
    const res = await request(buildTestApp({ dbReady: false })).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
  });

  it('answers readiness 200 when the database is connected and 503 otherwise', async () => {
    const ready = await request(buildTestApp({ dbReady: true })).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    const notReady = await request(buildTestApp({ dbReady: false })).get('/api/v1/health/ready');
    expect(notReady.status).toBe(503);
    expect(notReady.body.status).toBe('error');
  });
});

describe('security chain', () => {
  it('sets helmet headers and hides x-powered-by', async () => {
    const res = await request(buildTestApp()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('answers unknown routes with the standard 404 envelope', async () => {
    const res = await request(buildTestApp()).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ status: 'error', message: 'No encontramos lo que buscas.' });
  });

  it('rejects mutating requests from an origin outside the whitelist', async () => {
    const res = await request(buildTestApp({ withRoutes: true }))
      .post('/api/v1/echo')
      .set('Origin', 'https://evil.example.com')
      .send({});
    expect(res.status).toBe(403);
  });

  it('allows credentialed CORS only for whitelisted origins', async () => {
    const allowed = await request(buildTestApp()).get('/api/v1/health').set('Origin', 'http://localhost:3000');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    const denied = await request(buildTestApp()).get('/api/v1/health').set('Origin', 'https://evil.example.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers 400 (not 500) for malformed JSON and 413 for oversized bodies', async () => {
    const app = buildTestApp({ withRoutes: true });
    const malformed = await request(app).post('/api/v1/echo').set('Content-Type', 'application/json').send('{"a":');
    expect(malformed.status).toBe(400);
    const big = await request(app).post('/api/v1/echo').send({ text: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
  });

  it('sanitizes NoSQL operators, XSS and query strings end to end', async () => {
    const res = await request(buildTestApp({ withRoutes: true }))
      .post('/api/v1/echo?$where=1&ok=yes')
      .send({ email: { $gt: '' }, name: 'Ana<script>x</script>' });
    expect(res.status).toBe(200);
    expect(res.body.body.email).toEqual({});
    expect(res.body.body.name).not.toContain('<script>');
    expect(res.body.query).toEqual({ ok: 'yes' });
  });

  it('applies the global rate limit but never to health checks', async () => {
    const app = buildTestApp({ withRoutes: true, rateLimit: true });
    for (let i = 0; i < 650; i += 1) {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
    }
    let limited = 0;
    for (let i = 0; i < 650 && limited === 0; i += 1) {
      const res = await request(app).post('/api/v1/echo').send({});
      if (res.status === 429) limited += 1;
    }
    expect(limited).toBe(1);
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/app.test.ts`
Expected: FAIL, "Cannot find module '../src/app'".

- [ ] **Step 3: Implementar controlador y rutas de health**

`apps/api/src/controllers/healthController.ts`
```ts
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

type HealthControllerDeps = {
  isDbReady: () => boolean;
};

const createHealthController = ({ isDbReady }: HealthControllerDeps) => {
  // Liveness: the process is up. Never touches the database.
  const live = asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Servicio activo.' });
  });

  // Readiness: the database is connected.
  const ready = asyncHandler(async (_req, res) => {
    if (!isDbReady()) throw new AppError('El servicio todavía no está listo.', 503);
    sendResponse(res, { message: 'Servicio listo.' });
  });

  return { live, ready };
};

export { createHealthController };
```

`apps/api/src/routes/healthRoutes.ts`
```ts
import { Router } from 'express';
import { createHealthController } from '../controllers/healthController';

type HealthRoutesDeps = {
  isDbReady: () => boolean;
};

const createHealthRouter = ({ isDbReady }: HealthRoutesDeps): Router => {
  const router = Router();
  const controller = createHealthController({ isDbReady });
  router.get('/', controller.live);
  router.get('/ready', controller.ready);
  return router;
};

export { createHealthRouter };
```

`apps/api/src/routes/index.ts`
```ts
import { Router } from 'express';

// Mount point for the business routers. Each milestone (B1 auth, B2 patients, ...)
// registers its router here; everything mounted here sits behind the full security chain.
const createApiRouter = (): Router => {
  const router = Router();
  return router;
};

export { createApiRouter };
```

- [ ] **Step 4: Implementar `buildApp`**

`apps/api/src/app.ts`
```ts
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import type { Express, Router } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import type { Env } from './config/env';
import type { Logger } from './config/logger';
import { getAllowedOrigins } from './config/origins';
import { createErrorHandler } from './middlewares/errorHandler';
import { mongoSanitize } from './middlewares/mongoSanitize';
import { notFound } from './middlewares/notFound';
import { createRateLimiter } from './middlewares/rateLimit';
import { sanitizeInput } from './middlewares/sanitizeInput';
import { createVerifyOrigin } from './middlewares/verifyOrigin';
import { createApiRouter } from './routes';
import { createHealthRouter } from './routes/healthRoutes';

type AppDeps = {
  env: Env;
  logger: Logger;
  isDbReady?: () => boolean;
  apiRouter?: Router;
};

const GLOBAL_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 600 };

// Builds the app without opening a port or connecting to the database (testable with supertest).
const buildApp = ({
  env,
  logger,
  isDbReady = () => mongoose.connection.readyState === 1,
  apiRouter = createApiRouter(),
}: AppDeps): Express => {
  const app = express();
  const allowedOrigins = getAllowedOrigins(env);

  app.set('trust proxy', env.trustProxyHops);

  app.use(helmet());
  app.use(cors({ origin: allowedOrigins, credentials: true }));

  // Health checks sit before body parsing and rate limiting so uptime monitors never get throttled.
  app.use('/api/v1/health', createHealthRouter({ isDbReady }));

  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize);
  app.use(sanitizeInput);
  app.use(createVerifyOrigin(allowedOrigins));
  app.use(createRateLimiter({ ...GLOBAL_RATE_LIMIT, enabled: env.rateLimitEnabled }));

  app.use('/api/v1', apiRouter);

  app.use(notFound);
  app.use(createErrorHandler({ env, logger }));

  return app;
};

export { buildApp };
export type { AppDeps };
```

- [ ] **Step 5: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/app.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (9 tests), typecheck limpio. El test del rate limit hace ~1300 requests locales: debe terminar en pocos segundos. Si el test del `Origin` falla porque CORS corta antes, revisar que `cors` no responda 403 por su cuenta (`cors` no rechaza, solo omite cabeceras).

- [ ] **Step 6: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/app.ts apps/api/src/controllers apps/api/src/routes apps/api/tests/app.test.ts && git commit -m "feat(api): add buildApp with security middleware chain and health endpoints"`. Mostrar `git status --short` y esperar.

---

### Task 13: Utilidades de listado (`parseListQuery`, `buildMeta`, `escapeRegex`)

**Files:**
- Create: `apps/api/src/utils/listQuery.ts`
- Test: `apps/api/tests/utils/listQuery.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`apps/api/tests/utils/listQuery.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { buildMeta, escapeRegex, parseListQuery } from '../../src/utils/listQuery';

const options = {
  allowedSort: ['createdAt', 'lastName'],
  allowedFilters: ['status', 'tag'],
  defaultSort: '-createdAt',
};

describe('parseListQuery', () => {
  it('applies defaults when the query is empty', () => {
    expect(parseListQuery({}, options)).toEqual({
      page: 1,
      limit: 20,
      skip: 0,
      sort: { createdAt: -1 },
      filters: {},
    });
  });

  it('parses page, limit and computes skip', () => {
    const parsed = parseListQuery({ page: '3', limit: '10' }, options);
    expect(parsed).toMatchObject({ page: 3, limit: 10, skip: 20 });
  });

  it('clamps the limit and ignores invalid numbers', () => {
    expect(parseListQuery({ limit: '1000' }, options).limit).toBe(100);
    expect(parseListQuery({ limit: '-5', page: 'abc' }, options)).toMatchObject({ limit: 20, page: 1 });
    expect(parseListQuery({ page: '0' }, options).page).toBe(1);
  });

  it('accepts only allowlisted sort fields, with an optional minus for descending', () => {
    expect(parseListQuery({ sort: 'lastName' }, options).sort).toEqual({ lastName: 1 });
    expect(parseListQuery({ sort: '-lastName' }, options).sort).toEqual({ lastName: -1 });
    expect(parseListQuery({ sort: 'password' }, options).sort).toEqual({ createdAt: -1 });
  });

  it('keeps only allowlisted, plain-string filters (no operators)', () => {
    const parsed = parseListQuery(
      { status: 'active', tag: { $ne: 'x' }, other: 'y', 'status ': 'z' } as Record<string, unknown>,
      options,
    );
    expect(parsed.filters).toEqual({ status: 'active' });
  });

  it('trims and caps the search text and drops it when empty', () => {
    expect(parseListQuery({ search: '  ana  ' }, options).search).toBe('ana');
    expect(parseListQuery({ search: '   ' }, options).search).toBeUndefined();
    expect(parseListQuery({ search: 'x'.repeat(500) }, options).search).toHaveLength(100);
    expect(parseListQuery({ search: ['a', 'b'] } as Record<string, unknown>, options).search).toBeUndefined();
  });
});

describe('escapeRegex', () => {
  it('escapes regex metacharacters so user text cannot form a pattern', () => {
    expect(escapeRegex('a.b*c(d)[e]')).toBe('a\\.b\\*c\\(d\\)\\[e\\]');
    expect(new RegExp(escapeRegex('.*')).test('abc')).toBe(false);
  });
});

describe('buildMeta', () => {
  it('computes the page count', () => {
    expect(buildMeta(45, 2, 20)).toEqual({ total: 45, page: 2, limit: 20, pages: 3 });
    expect(buildMeta(0, 1, 20)).toEqual({ total: 0, page: 1, limit: 20, pages: 0 });
  });
});
```

- [ ] **Step 2: Ver el fallo**

Run: `pnpm --filter @app/api test -- tests/utils/listQuery.test.ts`
Expected: FAIL, "Cannot find module '../../src/utils/listQuery'".

- [ ] **Step 3: Implementar**

`apps/api/src/utils/listQuery.ts`
```ts
import type { PaginationMeta } from '@app/shared';

type ListQueryOptions = {
  allowedSort: readonly string[];
  allowedFilters: readonly string[];
  defaultSort: string;
  defaultLimit?: number;
  maxLimit?: number;
};

type ParsedListQuery = {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
  search?: string;
  filters: Record<string, string>;
};

const MAX_SEARCH_LENGTH = 100;

const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

const parsePositiveInt = (raw: unknown, fallback: number): number => {
  const text = asString(raw);
  if (text === undefined || !/^\d+$/.test(text)) return fallback;
  const value = Number(text);
  return value >= 1 ? value : fallback;
};

const parseSort = (raw: unknown, allowed: readonly string[], fallback: string): Record<string, 1 | -1> => {
  const candidate = asString(raw) ?? fallback;
  const field = candidate.replace(/^-/, '');
  const resolved = allowed.includes(field) ? candidate : fallback;
  const direction: 1 | -1 = resolved.startsWith('-') ? -1 : 1;
  return { [resolved.replace(/^-/, '')]: direction };
};

// Escapes regex metacharacters so user text can never become a pattern (anti NoSQL/ReDoS).
const escapeRegex = (input: string): string => input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One parser for every admin listing: pagination, allowlisted sort and filters, and search.
const parseListQuery = (query: Record<string, unknown>, options: ListQueryOptions): ParsedListQuery => {
  const { allowedSort, allowedFilters, defaultSort, defaultLimit = 20, maxLimit = 100 } = options;
  const page = parsePositiveInt(query.page, 1);
  const limit = Math.min(parsePositiveInt(query.limit, defaultLimit), maxLimit);

  const filters: Record<string, string> = {};
  for (const key of allowedFilters) {
    const value = asString(query[key])?.trim();
    if (value) filters[key] = value;
  }

  const parsed: ParsedListQuery = {
    page,
    limit,
    skip: (page - 1) * limit,
    sort: parseSort(query.sort, allowedSort, defaultSort),
    filters,
  };
  const search = asString(query.search)?.trim().slice(0, MAX_SEARCH_LENGTH);
  if (search) parsed.search = search;
  return parsed;
};

const buildMeta = (total: number, page: number, limit: number): PaginationMeta => ({
  total,
  page,
  limit,
  pages: Math.ceil(total / limit),
});

export { buildMeta, escapeRegex, parseListQuery };
export type { ListQueryOptions, ParsedListQuery };
```

- [ ] **Step 4: Ver que pasa**

Run: `pnpm --filter @app/api test -- tests/utils/listQuery.test.ts && pnpm --filter @app/api typecheck`
Expected: PASS (9 tests), typecheck limpio.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/utils/listQuery.ts apps/api/tests/utils/listQuery.test.ts && git commit -m "feat(api): add list query parsing, pagination meta and regex escaping"`. Mostrar `git status --short` y esperar.

---

### Task 14: `server.ts` (arranque, apagado ordenado, safety nets)

**Files:**
- Create: `apps/api/src/server.ts`

No lleva test unitario: es el único archivo con efectos y se verifica con un arranque real en la Task 16.

- [ ] **Step 1: Implementar**

`apps/api/src/server.ts`
```ts
import { buildApp } from './app';
import { connectDb, disconnectDb } from './config/db';
import { loadEnv } from './config/env';
import type { Env } from './config/env';
import { loadEnvFile } from './config/loadEnvFile';
import { createLogger } from './config/logger';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const start = async (): Promise<void> => {
  let env: Env;
  try {
    loadEnvFile();
    env = loadEnv();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Invalid environment'}\n`);
    process.exit(1);
  }

  const logger = createLogger(env);
  await connectDb(env, logger);

  const app = buildApp({ env, logger });
  const server = app.listen(env.port, () => {
    logger.info({ port: env.port, nodeEnv: env.nodeEnv }, 'API listening');
  });

  let shuttingDown = false;
  const shutdown = (reason: string, exitCode: number): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ reason }, 'Shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    server.close(() => {
      disconnectDb()
        .catch(() => undefined)
        .finally(() => process.exit(exitCode));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('unhandledRejection', (reason) => {
    logger.error({ errorName: reason instanceof Error ? reason.name : 'UnknownRejection' }, 'Unhandled rejection');
    shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (error) => {
    logger.error({ errorName: error.name }, 'Uncaught exception');
    shutdown('uncaughtException', 1);
  });
};

start().catch((error: unknown) => {
  process.stderr.write(`Failed to start: ${error instanceof Error ? error.name : 'unknown error'}\n`);
  process.exit(1);
});
```

- [ ] **Step 2: Typecheck y build**

Run: `pnpm --filter @app/api typecheck && pnpm --filter @app/api build && ls apps/api/dist`
Expected: sin errores; `apps/api/dist` contiene `server.js`, `app.js`, `config/`, `middlewares/`, etc.

- [ ] **Step 3: Checkpoint (sin commit)**

Sugerir: `git add apps/api/src/server.ts && git commit -m "feat(api): add server bootstrap with graceful shutdown"`. Mostrar `git status --short` y esperar.

---

### Task 15: `.env` de ejemplo, Dockerfile y `.dockerignore`

**Files:**
- Create: `apps/api/.env.development.example`, `apps/api/.env.production.example`, `apps/api/Dockerfile`, `.dockerignore`

- [ ] **Step 1: Crear los `.env` de ejemplo**

Los placeholders son `CHANGE_ME` a propósito: son más cortos de 32 caracteres, así que copiar el archivo sin editarlo hace fallar `loadEnv()` en vez de arrancar con un secreto débil.

`apps/api/.env.development.example`
```
NODE_ENV=development
PORT=4000
APP_NAME=Mi Consultorio
MONGODB_URI=mongodb://127.0.0.1:27017/app_dev
JWT_SECRET=CHANGE_ME
ENCRYPTION_KEY=CHANGE_ME
CLIENT_URL=http://localhost:3000
COOKIE_SECURE=false
RATE_LIMIT_ENABLED=false
TRUST_PROXY_HOPS=0
```

`apps/api/.env.production.example`
```
NODE_ENV=production
PORT=4000
APP_NAME=CHANGE_ME
# Include the database name before the "?" and URL-encode the password
MONGODB_URI=CHANGE_ME
# Generate each one with: openssl rand -base64 48   (different per environment)
JWT_SECRET=CHANGE_ME
ENCRYPTION_KEY=CHANGE_ME
CLIENT_URL=https://app.example.com
COOKIE_SECURE=true
RATE_LIMIT_ENABLED=true
# Confirm by inspecting x-forwarded-for in real logs after the first deploy
TRUST_PROXY_HOPS=1
```

- [ ] **Step 2: Crear `.dockerignore` (raíz) y el Dockerfile**

`.dockerignore`
```
.git
**/node_modules
**/dist
**/coverage
**/.env
**/.env.*
!**/.env.*.example
docs
*.md
```

`apps/api/Dockerfile` (el contexto de build es la **raíz del repo**)
```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @app/shared build && pnpm --filter @app/api build

FROM node:22-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --prod
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
USER node
WORKDIR /app/apps/api
CMD ["node", "dist/server.js"]
```

- [ ] **Step 3: Verificar que los `.env` reales siguen ignorados y los de ejemplo no**

Run:
```bash
git check-ignore -v apps/api/.env.development.local apps/api/.env.production.local apps/api/.env.development.example apps/api/.env.production.example; echo "exit=$?"
```
Expected: se listan **solo** los dos `.local` como ignorados (con la regla `.env.*`); los dos `.example` no aparecen. (`git check-ignore` sale con código 0 porque hay al menos una coincidencia.)

- [ ] **Step 4: Construir la imagen**

Run: `docker build -f apps/api/Dockerfile -t app-api:b0 .`
Expected: build exitoso. Si `pnpm install --frozen-lockfile` falla por scripts de build bloqueados de pnpm 11, aplicar `pnpm approve-builds` o la clave `allowBuilds` en `pnpm-workspace.yaml` **solo para el paquete que lo pida**, y avisar a Manuel de qué paquete fue.

- [ ] **Step 5: Checkpoint (sin commit)**

Sugerir: `git add apps/api/.env.development.example apps/api/.env.production.example apps/api/Dockerfile .dockerignore && git commit -m "chore(api): add env examples, Dockerfile and dockerignore"`. Mostrar `git status --short` y esperar.

---

### Task 16: README (runbook) y verificación final

**Files:**
- Modify (reemplazar): `README.md`

- [ ] **Step 1: Escribir el README**

`README.md`
````markdown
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
| `JWT_SECRET` | sí | Mínimo 32 caracteres (recomendado 48), distinto por entorno |
| `ENCRYPTION_KEY` | sí | Mínimo 32 caracteres; cifra campos clínicos. **Si se pierde, esos datos no se recuperan** |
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
````

- [ ] **Step 2: Verificación completa con evidencia**

Run, en orden, y registrar la salida real de cada uno:
```bash
pnpm typecheck
pnpm test
pnpm build
pnpm audit --prod
```
Expected: `typecheck` sin errores; `test` con **todos** los archivos en verde (anotar el conteo real de tests y archivos); `build` exitoso; `audit` sin vulnerabilidades `high` ni `critical`. Si `audit` reporta alguna, no ocultarla: listarla a Manuel con el paquete afectado y proponer la actualización.

- [ ] **Step 3: Arranque real contra Mongo local, pruebas con curl, fail-fast y apagado ordenado**

Todo en **un solo comando de shell** (los procesos en segundo plano no sobreviven entre llamadas). Los datos temporales van al directorio scratchpad de la sesión, no a `/tmp`.

Run:
```bash
SCRATCH=/private/tmp/claude-501/s/803078509190/scratchpad
mkdir -p "$SCRATCH/b0-db"
mongod --dbpath "$SCRATCH/b0-db" --port 27099 --bind_ip 127.0.0.1 --fork --logpath "$SCRATCH/b0-db/mongod.log"
cd apps/api
NODE_ENV=development PORT=4010 APP_NAME="Smoke" MONGODB_URI="mongodb://127.0.0.1:27099/app_smoke" \
  JWT_SECRET="$(openssl rand -base64 48)" ENCRYPTION_KEY="$(openssl rand -base64 48)" \
  CLIENT_URL="http://localhost:3000" node dist/server.js > "$SCRATCH/b0-api.log" 2>&1 &
SERVER_PID=$!
sleep 3
echo "--- ready"; curl -s -i http://127.0.0.1:4010/api/v1/health/ready | head -n 12
echo "--- origin"; curl -s -X POST http://127.0.0.1:4010/api/v1/anything -H "Origin: https://evil.example.com" -H "Content-Type: application/json" -d '{}'
echo "--- bad json"; curl -s -X POST http://127.0.0.1:4010/api/v1/anything -H "Content-Type: application/json" -d '{"a":'
echo "--- 404"; curl -s http://127.0.0.1:4010/api/v1/nope
echo "--- fail-fast"; NODE_ENV=production node dist/server.js; echo "exit=$?"
echo "--- graceful shutdown"; kill -TERM "$SERVER_PID"; sleep 2
if kill -0 "$SERVER_PID" 2>/dev/null; then echo "STILL RUNNING"; else echo "server stopped"; fi
tail -n 5 "$SCRATCH/b0-api.log"
```
Expected: `/health/ready` → `200` con `success` y cabeceras de helmet (`x-content-type-options: nosniff`); origen ajeno → `403` con mensaje en español; JSON roto → `400`; ruta inexistente → `404` con el sobre estándar; `fail-fast` imprime la lista de variables faltantes y `exit=1`; tras `SIGTERM` imprime `server stopped` y el log muestra `Shutting down`.

- [ ] **Step 4: Limpiar todo lo levantado**

Run:
```bash
SCRATCH=/private/tmp/claude-501/s/803078509190/scratchpad
pkill -f "node dist/server.js" ; mongod --dbpath "$SCRATCH/b0-db" --shutdown ; rm -rf "$SCRATCH/b0-db" "$SCRATCH/b0-api.log"
pgrep -fl "mongod|dist/server.js" || echo "nada corriendo"
```
Expected: `nada corriendo`. (Cumple la regla de no dejar servidores de desarrollo vivos.)

- [ ] **Step 5: La imagen Docker arranca sin pnpm**

Run:
```bash
docker run --rm -e NODE_ENV=production app-api:b0; echo "exit=$?"
```
Expected: la imagen ejecuta `node dist/server.js`, `loadEnv()` rechaza la configuración incompleta y sale con `exit=1`. Eso confirma que el contenedor arranca sin `pnpm`.

- [ ] **Step 6: Checkpoint final (sin commit)**

Run: `git status --short && git diff --stat`
Sugerir: `git add README.md && git commit -m "docs: add runbook and B0 verification notes"`. Reportar a Manuel el resultado real de la Step 2 (conteos de tests, audit), los curls de la Step 3 y el estado de Docker (Step 5). Esperar su revisión antes de B1.

---

## Autoevaluación contra la spec

**Cobertura de B0 (spec, Fase A):**
- Monorepo pnpm con scope `@app/*`: Tasks 1-2.
- `shared`: Task 1.
- `loadEnv` con marca por env (`APP_NAME`) y `.env` de ejemplo: Tasks 4 y 15.
- Conexión a la DB con retry y nombre de base explícito: Tasks 4 (validación del nombre) y 10.
- Cadena de middleware (helmet, cors, sanitizers, verifyOrigin, rate limit): Tasks 7, 8 y 12.
- `AppError`, `errorHandler`, `sendResponse`, `asyncHandler`: Tasks 3 y 9.
- Logger sin PII: Task 5.
- Health: Task 12.
- Cifrado AES-256-GCM: Task 6.
- AuditLog: Task 11.
- `parseListQuery`: Task 13.
- Dockerfile y runbook: Tasks 15-16.
- `server.ts` con handlers y apagado ordenado: Task 14.

**Fuera de B0 a propósito (van a su hito):** usuarios, auth, 2FA y refresh (B1); `bootstrap-client`, `sync-indexes` y variables de Telegram/Cloudinary (hitos y P1 donde se usan); `joi` ya está instalado y `validate` listo, pero no hay validators de negocio todavía.

**Consistencia de nombres:** `createTestEnv`, `createLogger`, `createFieldCipher`, `createRateLimiter`, `createVerifyOrigin`, `createErrorHandler`, `createAuditService`, `createHealthRouter`/`createHealthController`, `buildApp`, `connectWithRetry`/`connectDb`/`disconnectDb`, `parseListQuery`/`buildMeta`/`escapeRegex` se usan con la misma firma en todas las tareas.

## Notas y riesgos para Manuel

1. **Escape XSS al guardar:** `sanitizeInput` convierte `<` en `&lt;` antes de guardar, como piden los estándares. React mostrará ese texto literalmente (por ejemplo, una nota "peso < 70" se vería como `peso &lt; 70`). No afecta B0; conviene decidir en B2 si se escapa al guardar o solo se sanea lo peligroso.
2. **Logs de errores inesperados:** en producción solo se registra el nombre del error, ruta y método (los mensajes pueden traer datos personales). Para depurar con más detalle haría falta Sentry sin PII, que queda como decisión de P1.
3. **Primera corrida de tests de auditoría:** descarga un binario de `mongod` (requiere red).
4. **pnpm 11 y scripts de instalación:** puede bloquear scripts de build de algún paquete; el plan indica cómo aprobarlos de forma puntual si pasa.
5. **Sin pruebas de rendimiento ni de carga:** fuera de alcance de B0.
