var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/config/env.ts
import "dotenv/config";
import { z } from "zod";
function getBootstrapAdminEmails() {
  return new Set(
    env.BOOTSTRAP_ADMIN_EMAILS.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean)
  );
}
function getAllowedCorsOrigins() {
  const origins = /* @__PURE__ */ new Set();
  for (const item of env.API_CORS_ORIGINS.split(",")) {
    const trimmed = item.trim();
    if (trimmed) {
      origins.add(trimmed);
    }
  }
  if (env.APP_URL && !env.APP_URL.includes("MY_APP_URL")) {
    try {
      origins.add(new URL(env.APP_URL).origin);
    } catch {
    }
  }
  if (env.NODE_ENV !== "production") {
    origins.add(`http://localhost:${env.PORT}`);
    origins.add(`http://127.0.0.1:${env.PORT}`);
  }
  return Array.from(origins);
}
var emptyToUndefined, optionalString, optionalInt, booleanFromEnv, envSchema, parsed, env;
var init_env = __esm({
  "server/config/env.ts"() {
    emptyToUndefined = (val) => {
      if (typeof val === "string" && val.trim() === "") {
        return void 0;
      }
      return val;
    };
    optionalString = (fallback = "") => z.preprocess(emptyToUndefined, z.string().optional().default(fallback).catch(fallback));
    optionalInt = (min, max, fallback) => z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(min).max(max).default(fallback).catch(fallback)
    );
    booleanFromEnv = z.preprocess(emptyToUndefined, z.string().optional()).transform((val) => val === "true" || val === "1").catch(false);
    envSchema = z.object({
      NODE_ENV: z.preprocess(
        emptyToUndefined,
        z.enum(["development", "test", "production"]).catch("production").default("development")
      ),
      PORT: optionalInt(1, 65535, 3e3),
      APP_URL: optionalString(""),
      API_CORS_ORIGINS: optionalString(""),
      TRUST_PROXY: booleanFromEnv,
      // PostgreSQL
      DATABASE_URL: z.preprocess(emptyToUndefined, z.string().optional().catch(void 0)),
      POSTGRES_HOST: optionalString("localhost"),
      POSTGRES_PORT: optionalInt(1, 65535, 5432),
      POSTGRES_DB: optionalString("fiveplay_scout"),
      POSTGRES_USER: optionalString("fiveplay_app"),
      POSTGRES_PASSWORD: optionalString(""),
      POSTGRES_SSL_MODE: z.preprocess(
        emptyToUndefined,
        z.enum(["disable", "require", "verify-full"]).catch("require").default("disable")
      ),
      DB_POOL_MIN: optionalInt(0, 50, 2),
      DB_POOL_MAX: optionalInt(1, 100, 20),
      // Redis (Local / Upstash TLS)
      REDIS_URL: z.preprocess(emptyToUndefined, z.string().optional().catch(void 0)),
      UPSTASH_REDIS_URL: z.preprocess(emptyToUndefined, z.string().optional().catch(void 0)),
      REDIS_HOST: optionalString("localhost"),
      REDIS_PORT: optionalInt(1, 65535, 6379),
      REDIS_PASSWORD: optionalString(""),
      REDIS_DB: optionalInt(0, 15, 0),
      REDIS_TLS_ENABLED: booleanFromEnv,
      // Firebase Admin
      FIREBASE_PROJECT_ID: optionalString(""),
      VITE_FIREBASE_PROJECT_ID: optionalString(""),
      ID_DO_PROJETO_VITE_FIREBASE: optionalString(""),
      VITE_FIREBASE_AUTH_DOMAIN: optionalString(""),
      FIREBASE_CLIENT_EMAIL: optionalString(""),
      FIREBASE_PRIVATE_KEY: optionalString(""),
      FIREBASE_CHECK_REVOKED_TOKENS: z.preprocess(emptyToUndefined, z.string().optional()).transform((val) => val === void 0 ? true : val !== "false" && val !== "0").catch(true),
      BOOTSTRAP_ADMIN_EMAILS: optionalString(""),
      // Storage & LGPD
      STORAGE_PROVIDER: z.preprocess(
        emptyToUndefined,
        z.enum(["gcs", "s3"]).catch("gcs").default("gcs")
      ),
      STORAGE_BUCKET_PRIVATE: optionalString("5play-scout-private-docs"),
      STORAGE_SIGNED_URL_TTL_SECONDS: optionalInt(30, 900, 120),
      LGPD_CPF_ENCRYPTION_KEY: optionalString(""),
      LGPD_CPF_HMAC_KEY: optionalString(""),
      // Workers & Rate Limit
      BULLMQ_IMPORT_CONCURRENCY: optionalInt(1, 20, 2),
      BULLMQ_KPI_CONCURRENCY: optionalInt(1, 32, 4),
      ENABLE_EMBEDDED_WORKERS: booleanFromEnv,
      RATE_LIMIT_WINDOW_MS: optionalInt(1e3, 36e5, 6e4),
      RATE_LIMIT_MAX_REQUESTS: optionalInt(10, 1e4, 120)
    });
    parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    }
    env = parsed.success ? parsed.data : envSchema.parse({});
  }
});

// server/utils/errors.ts
function formatErrorResponse(code, message, requestId, details) {
  return {
    error: {
      code,
      message,
      ...details !== void 0 ? { details } : {},
      ...requestId ? { requestId } : {}
    }
  };
}
var AppError, UnauthorizedError, ForbiddenError, LgpdConsentRequiredError, NotFoundError, ValidationError, ConflictError, TooManyRequestsError, ServiceUnavailableError;
var init_errors = __esm({
  "server/utils/errors.ts"() {
    AppError = class extends Error {
      constructor(statusCode, code, message, details, isOperational = true) {
        super(message);
        this.name = new.target.name;
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.isOperational = isOperational;
        Object.setPrototypeOf(this, new.target.prototype);
      }
    };
    UnauthorizedError = class extends AppError {
      constructor(message = "Autentica\xE7\xE3o necess\xE1ria.", code = "UNAUTHORIZED", details) {
        super(401, code, message, details);
      }
    };
    ForbiddenError = class extends AppError {
      constructor(message = "Acesso negado para este recurso ou perfil.", code = "FORBIDDEN", details) {
        super(403, code, message, details);
      }
    };
    LgpdConsentRequiredError = class extends AppError {
      constructor(message = "Consentimento LGPD ativo n\xE3o localizado para o escopo solicitado.", details) {
        super(403, "LGPD_CONSENT_REQUIRED", message, details);
      }
    };
    NotFoundError = class extends AppError {
      constructor(message = "Recurso n\xE3o encontrado.", code = "NOT_FOUND", details) {
        super(404, code, message, details);
      }
    };
    ValidationError = class extends AppError {
      constructor(message = "Dados de entrada inv\xE1lidos.", details) {
        super(400, "VALIDATION_ERROR", message, details);
      }
    };
    ConflictError = class extends AppError {
      constructor(message = "Conflito com registro existente.", code = "CONFLICT", details) {
        super(409, code, message, details);
      }
    };
    TooManyRequestsError = class extends AppError {
      constructor(message = "Limite de requisi\xE7\xF5es excedido. Tente novamente em instantes.") {
        super(429, "RATE_LIMIT_EXCEEDED", message);
      }
    };
    ServiceUnavailableError = class extends AppError {
      constructor(message = "Servi\xE7o temporariamente indispon\xEDvel.", code = "SERVICE_UNAVAILABLE") {
        super(503, code, message);
      }
    };
  }
});

// server/middlewares/errorHandler.ts
import multer from "multer";
import { ZodError } from "zod";
function isPgError(err) {
  return err instanceof Error && typeof err.code === "string" && /^[0-9A-Z]{5}$/.test(String(err.code));
}
function errorHandlerMiddleware(err, req, res, _next) {
  const requestId = req.ctx?.requestId;
  if (err instanceof AppError) {
    res.status(err.statusCode).json(formatErrorResponse(err.code, err.message, requestId, err.details));
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json(formatErrorResponse("VALIDATION_ERROR", "Falha na valida\xE7\xE3o de dados.", requestId, err.issues));
    return;
  }
  if (err instanceof multer.MulterError) {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    res.status(status).json(formatErrorResponse("UPLOAD_ERROR", `Erro no upload de arquivo: ${err.message}`, requestId));
    return;
  }
  if (isPgError(err)) {
    if (err.code === "23505") {
      res.status(409).json(
        formatErrorResponse(
          "DUPLICATE_RECORD",
          "Registro duplicado viola restri\xE7\xE3o de unicidade.",
          requestId,
          env.NODE_ENV !== "production" ? { constraint: err.constraint } : void 0
        )
      );
      return;
    }
    if (err.code === "23503") {
      res.status(400).json(
        formatErrorResponse(
          "FOREIGN_KEY_VIOLATION",
          "Refer\xEAncia relacionada inexistente para esta opera\xE7\xE3o.",
          requestId
        )
      );
      return;
    }
    if (err.code === "23514") {
      res.status(400).json(
        formatErrorResponse(
          "CONSTRAINT_VIOLATION",
          "Os valores enviados violam uma regra de integridade do dom\xEDnio.",
          requestId,
          env.NODE_ENV !== "production" ? { constraint: err.constraint } : void 0
        )
      );
      return;
    }
    if (err.code === "22P02" || err.code === "22001") {
      res.status(400).json(formatErrorResponse("INVALID_DATA_FORMAT", "Formato ou tamanho de dado inv\xE1lido.", requestId));
      return;
    }
  }
  console.error("[Unhandled API Error]", {
    requestId,
    path: req.originalUrl,
    message: err instanceof Error ? err.message : String(err)
  });
  res.status(500).json(
    formatErrorResponse(
      "INTERNAL_SERVER_ERROR",
      "Erro interno ao processar a solicita\xE7\xE3o.",
      requestId
    )
  );
}
var init_errorHandler = __esm({
  "server/middlewares/errorHandler.ts"() {
    init_env();
    init_errors();
  }
});

// server/middlewares/requestContext.ts
import crypto from "node:crypto";
import { isIP } from "node:net";
function normalizeClientIp(rawIp) {
  if (!rawIp) return null;
  let candidate = rawIp.trim();
  if (!candidate) return null;
  if (candidate.startsWith("::ffff:")) {
    candidate = candidate.slice("::ffff:".length);
  }
  if (candidate.includes(".") && candidate.includes(":")) {
    const lastColon = candidate.lastIndexOf(":");
    const maybeIp = candidate.slice(0, lastColon);
    if (isIP(maybeIp) === 4) {
      candidate = maybeIp;
    }
  }
  if (candidate.startsWith("[")) {
    const closeBracket = candidate.indexOf("]");
    if (closeBracket > 1) {
      candidate = candidate.slice(1, closeBracket);
    }
  }
  return isIP(candidate) !== 0 ? candidate : null;
}
function requestContextMiddleware(req, res, next) {
  const incomingId = req.header("x-request-id");
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const requestId = incomingId && uuidRegex.test(incomingId) ? incomingId : crypto.randomUUID();
  const forwarded = req.header("x-forwarded-for");
  const rawIp = forwarded ? forwarded.split(",")[0].trim() : req.ip ?? req.socket?.remoteAddress ?? null;
  const ip = normalizeClientIp(rawIp);
  const userAgent = req.header("user-agent") ?? null;
  req.ctx = {
    requestId,
    ip,
    userAgent
  };
  res.setHeader("X-Request-Id", requestId);
  next();
}
var init_requestContext = __esm({
  "server/middlewares/requestContext.ts"() {
  }
});

// server/db/pool.ts
import { Pool } from "pg";
function buildSslConfig(connectionString) {
  if (env.POSTGRES_SSL_MODE === "verify-full") {
    return { rejectUnauthorized: true };
  }
  if (env.POSTGRES_SSL_MODE === "require") {
    return { rejectUnauthorized: false };
  }
  if (connectionString) {
    try {
      const parsed2 = new URL(connectionString);
      const sslMode = parsed2.searchParams.get("sslmode");
      if (sslMode === "verify-full") {
        return { rejectUnauthorized: true };
      }
      if (sslMode === "require" || sslMode === "verify-ca" || sslMode === "prefer") {
        return { rejectUnauthorized: false };
      }
    } catch {
    }
  }
  return false;
}
function getPgPool() {
  if (!poolInstance) {
    const rawUrl = env.DATABASE_URL?.trim() ?? "";
    const cleanUrl = rawUrl.startsWith('"') && rawUrl.endsWith('"') || rawUrl.startsWith("'") && rawUrl.endsWith("'") ? rawUrl.slice(1, -1).trim() : rawUrl;
    const useConnectionString = Boolean(cleanUrl && !cleanUrl.includes("CHANGE_ME"));
    if (process.env.VERCEL && !useConnectionString && env.POSTGRES_HOST === "localhost") {
      throw new ServiceUnavailableError(
        "Vari\xE1vel DATABASE_URL n\xE3o configurada nas Environment Variables da Vercel.",
        "DATABASE_NOT_CONFIGURED"
      );
    }
    const isVercel = Boolean(process.env.VERCEL);
    const poolMin = isVercel ? 0 : env.DB_POOL_MIN;
    const poolMax = isVercel ? Math.min(env.DB_POOL_MAX, 5) : env.DB_POOL_MAX;
    const idleTimeoutMillis = isVercel ? 1e4 : 3e4;
    poolInstance = new Pool(
      useConnectionString ? {
        connectionString: cleanUrl,
        min: poolMin,
        max: poolMax,
        idleTimeoutMillis,
        connectionTimeoutMillis: 1e4,
        ssl: buildSslConfig(cleanUrl)
      } : {
        host: env.POSTGRES_HOST,
        port: env.POSTGRES_PORT,
        database: env.POSTGRES_DB,
        user: env.POSTGRES_USER,
        password: env.POSTGRES_PASSWORD,
        min: poolMin,
        max: poolMax,
        idleTimeoutMillis,
        connectionTimeoutMillis: 1e4,
        ssl: buildSslConfig()
      }
    );
    poolInstance.on("error", (err) => {
      console.error("[PostgreSQL Pool Error]", err.message);
    });
  }
  return poolInstance;
}
async function dbQuery(text, params = [], client) {
  const executor = client ?? getPgPool();
  return executor.query(text, params);
}
async function withTransaction(fn) {
  const client = await getPgPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => void 0);
    throw err;
  } finally {
    client.release();
  }
}
async function checkPostgresHealth() {
  try {
    await getPgPool().query("SELECT 1");
    return "up";
  } catch {
    return "down";
  }
}
var poolInstance;
var init_pool = __esm({
  "server/db/pool.ts"() {
    init_env();
    init_errors();
    poolInstance = null;
  }
});

// server/utils/pagination.ts
function parsePagination(pageInput, limitInput) {
  const page = Number.isFinite(pageInput) && (pageInput ?? 0) >= 1 ? Math.floor(pageInput) : 1;
  const rawLimit = Number.isFinite(limitInput) && (limitInput ?? 0) >= 1 ? Math.floor(limitInput) : 20;
  const limit = Math.min(rawLimit, 100);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}
function buildPaginatedResult(data, total, params) {
  const totalPages = total === 0 ? 0 : Math.ceil(total / params.limit);
  return {
    data,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages
    }
  };
}
var init_pagination = __esm({
  "server/utils/pagination.ts"() {
  }
});

// server/repositories/athletesRepository.ts
function formatDateOnly(d) {
  return d.toISOString().slice(0, 10);
}
function mapAthleteRow(row) {
  const age = Number(row.age_years);
  return {
    id: row.id,
    clubId: row.club_id,
    primaryCategoryId: row.primary_category_id,
    primaryCategoryName: row.primary_category_name,
    externalCode: row.external_code,
    fullName: row.full_name,
    shirtName: row.shirt_name,
    jerseyNumber: row.jersey_number,
    birthDate: formatDateOnly(row.birth_date),
    ageYears: age,
    isMinor: age < 18,
    nationality: row.nationality,
    dominantFoot: row.dominant_foot,
    primaryPosition: row.primary_position,
    secondaryPosition: row.secondary_position,
    bondType: row.bond_type,
    contractEndDate: row.contract_end_date ? formatDateOnly(row.contract_end_date) : null,
    photoStorageKey: row.photo_storage_key,
    isFollowed: row.is_followed,
    isActive: row.is_active,
    latestLgpdStatus: row.latest_lgpd_status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}
async function listAthletes(filter, pagination) {
  const conditions = ["a.club_id = $1"];
  const params = [filter.clubId];
  if (filter.activeOnly !== false) {
    conditions.push("a.is_active = TRUE");
  }
  if (filter.scopedCategoryIds && filter.scopedCategoryIds.length > 0) {
    params.push(filter.scopedCategoryIds);
    conditions.push(`a.primary_category_id = ANY($${params.length}::UUID[])`);
  }
  if (filter.guardianUserId) {
    params.push(filter.guardianUserId);
    conditions.push(
      `EXISTS (SELECT 1 FROM public.athlete_guardians g WHERE g.athlete_id = a.id AND g.user_id = $${params.length})`
    );
  }
  if (filter.categoryId) {
    params.push(filter.categoryId);
    conditions.push(`a.primary_category_id = $${params.length}`);
  }
  if (filter.position) {
    params.push(filter.position);
    conditions.push(
      `(a.primary_position = $${params.length}::public.tactical_position OR a.secondary_position = $${params.length}::public.tactical_position)`
    );
  }
  if (filter.isFollowed !== void 0) {
    params.push(filter.isFollowed);
    conditions.push(`a.is_followed = $${params.length}`);
  }
  if (filter.search) {
    params.push(`%${filter.search.trim()}%`);
    conditions.push(
      `(a.full_name ILIKE $${params.length} OR a.shirt_name ILIKE $${params.length} OR a.external_code ILIKE $${params.length})`
    );
  }
  const whereClause = conditions.join(" AND ");
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.athletes a WHERE ${whereClause}`,
    params
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery(
    `
    SELECT
      a.id, a.club_id, a.primary_category_id, cat.name AS primary_category_name,
      a.external_code, a.full_name, a.shirt_name, a.jersey_number, a.birth_date,
      DATE_PART('year', AGE(CURRENT_DATE, a.birth_date))::TEXT AS age_years,
      a.nationality, a.dominant_foot, a.primary_position, a.secondary_position,
      a.bond_type, a.contract_end_date, a.photo_storage_key, a.is_followed, a.is_active,
      (
        SELECT c.status
        FROM public.athlete_lgpd_consents c
        WHERE c.athlete_id = a.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) AS latest_lgpd_status,
      a.created_at, a.updated_at
    FROM public.athletes a
    LEFT JOIN public.categories cat ON cat.id = a.primary_category_id
    WHERE ${whereClause}
    ORDER BY a.is_followed DESC, a.full_name ASC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams
  );
  return buildPaginatedResult(rowsRes.rows.map(mapAthleteRow), total, pagination);
}
async function findAthleteById(athleteId, clubId) {
  const res = await dbQuery(
    `
    SELECT
      a.id, a.club_id, a.primary_category_id, cat.name AS primary_category_name,
      a.external_code, a.full_name, a.shirt_name, a.jersey_number, a.birth_date,
      DATE_PART('year', AGE(CURRENT_DATE, a.birth_date))::TEXT AS age_years,
      a.nationality, a.dominant_foot, a.primary_position, a.secondary_position,
      a.bond_type, a.contract_end_date, a.photo_storage_key, a.is_followed, a.is_active,
      (
        SELECT c.status
        FROM public.athlete_lgpd_consents c
        WHERE c.athlete_id = a.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) AS latest_lgpd_status,
      a.created_at, a.updated_at
    FROM public.athletes a
    LEFT JOIN public.categories cat ON cat.id = a.primary_category_id
    WHERE a.id = $1 AND a.club_id = $2
    LIMIT 1
    `,
    [athleteId, clubId]
  );
  return res.rows[0] ? mapAthleteRow(res.rows[0]) : null;
}
async function createAthlete(input, client) {
  const res = await dbQuery(
    `
    INSERT INTO public.athletes (
      club_id, primary_category_id, external_code, full_name, shirt_name, jersey_number,
      birth_date, nationality, dominant_foot, primary_position, secondary_position,
      bond_type, contract_end_date, photo_storage_key, is_followed, created_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5, $6,
      $7::DATE, $8, $9::public.dominant_foot, $10::public.tactical_position, $11::public.tactical_position,
      $12, $13::DATE, $14, $15, $16
    )
    RETURNING id
    `,
    [
      input.clubId,
      input.primaryCategoryId ?? null,
      input.externalCode,
      input.fullName,
      input.shirtName ?? null,
      input.jerseyNumber ?? null,
      input.birthDate,
      input.nationality ?? "Brasil",
      input.dominantFoot ?? "direito",
      input.primaryPosition,
      input.secondaryPosition ?? null,
      input.bondType ?? "Forma\xE7\xE3o Base",
      input.contractEndDate ?? null,
      input.photoStorageKey ?? null,
      input.isFollowed ?? false,
      input.createdByUserId
    ],
    client
  );
  const created = await findAthleteById(res.rows[0].id, input.clubId);
  if (!created) {
    throw new Error("Falha ao recuperar atleta rec\xE9m-criado.");
  }
  return created;
}
async function updateAthlete(athleteId, clubId, patch) {
  const fieldMap = [
    ["primaryCategoryId", "primary_category_id"],
    ["fullName", "full_name"],
    ["shirtName", "shirt_name"],
    ["jerseyNumber", "jersey_number"],
    ["birthDate", "birth_date", "::DATE"],
    ["nationality", "nationality"],
    ["dominantFoot", "dominant_foot", "::public.dominant_foot"],
    ["primaryPosition", "primary_position", "::public.tactical_position"],
    ["secondaryPosition", "secondary_position", "::public.tactical_position"],
    ["bondType", "bond_type"],
    ["contractEndDate", "contract_end_date", "::DATE"],
    ["photoStorageKey", "photo_storage_key"],
    ["isFollowed", "is_followed"],
    ["isActive", "is_active"]
  ];
  const sets = [];
  const params = [];
  for (const [key, col, cast] of fieldMap) {
    if (patch[key] !== void 0) {
      params.push(patch[key]);
      sets.push(`${col} = $${params.length}${cast ?? ""}`);
    }
  }
  if (sets.length === 0) {
    return findAthleteById(athleteId, clubId);
  }
  params.push(athleteId, clubId);
  const res = await dbQuery(
    `
    UPDATE public.athletes
    SET ${sets.join(", ")}
    WHERE id = $${params.length - 1} AND club_id = $${params.length}
    RETURNING id
    `,
    params
  );
  if (!res.rows[0]) return null;
  return findAthleteById(athleteId, clubId);
}
async function isUserGuardianOfAthlete(userId, athleteId) {
  const res = await dbQuery(
    `SELECT 1 AS found FROM public.athlete_guardians WHERE athlete_id = $1 AND user_id = $2 LIMIT 1`,
    [athleteId, userId]
  );
  return (res.rowCount ?? 0) > 0;
}
async function listGuardiansByAthlete(athleteId) {
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, user_id, full_name, relationship,
      (cpf_encrypted IS NOT NULL) AS has_cpf,
      email::TEXT, phone, is_primary_legal_guardian, created_at, updated_at
    FROM public.athlete_guardians
    WHERE athlete_id = $1
    ORDER BY is_primary_legal_guardian DESC, created_at ASC
    `,
    [athleteId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    userId: r.user_id,
    fullName: r.full_name,
    relationship: r.relationship,
    hasCpfRegistered: r.has_cpf,
    email: r.email,
    phone: r.phone,
    isPrimaryLegalGuardian: r.is_primary_legal_guardian,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString()
  }));
}
async function createGuardian(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_guardians (
      athlete_id, user_id, full_name, relationship, cpf_encrypted, cpf_hmac_hash,
      email, phone, is_primary_legal_guardian
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING
      id, athlete_id, user_id, full_name, relationship,
      (cpf_encrypted IS NOT NULL) AS has_cpf,
      email::TEXT, phone, is_primary_legal_guardian, created_at, updated_at
    `,
    [
      input.athleteId,
      input.userId ?? null,
      input.fullName,
      input.relationship,
      input.cpfEncrypted ?? null,
      input.cpfHmacHash ?? null,
      input.email ?? null,
      input.phone ?? null,
      input.isPrimaryLegalGuardian ?? true
    ]
  );
  const r = res.rows[0];
  return {
    id: r.id,
    athleteId: r.athlete_id,
    userId: r.user_id,
    fullName: r.full_name,
    relationship: r.relationship,
    hasCpfRegistered: r.has_cpf,
    email: r.email,
    phone: r.phone,
    isPrimaryLegalGuardian: r.is_primary_legal_guardian,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString()
  };
}
async function listLgpdConsentsByAthlete(athleteId) {
  const res = await dbQuery(
    `
    SELECT
      c.id, c.athlete_id, c.guardian_id, g.full_name AS guardian_name,
      c.status, c.consent_version, c.scope_sport_analytics, c.scope_biometrics_growth,
      c.scope_medical_anamnesis, c.scope_media_photo, c.signed_at, c.valid_until,
      c.revoked_at, c.revocation_reason, c.term_storage_key, c.created_at
    FROM public.athlete_lgpd_consents c
    JOIN public.athlete_guardians g ON g.id = c.guardian_id
    WHERE c.athlete_id = $1
    ORDER BY c.created_at DESC
    `,
    [athleteId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    guardianId: r.guardian_id,
    guardianName: r.guardian_name,
    status: r.status,
    consentVersion: r.consent_version,
    scopeSportAnalytics: r.scope_sport_analytics,
    scopeBiometricsGrowth: r.scope_biometrics_growth,
    scopeMedicalAnamnesis: r.scope_medical_anamnesis,
    scopeMediaPhoto: r.scope_media_photo,
    signedAt: r.signed_at ? r.signed_at.toISOString() : null,
    validUntil: r.valid_until ? formatDateOnly(r.valid_until) : null,
    revokedAt: r.revoked_at ? r.revoked_at.toISOString() : null,
    revocationReason: r.revocation_reason,
    termStorageKey: r.term_storage_key,
    createdAt: r.created_at.toISOString()
  }));
}
async function hasActiveLgpdConsentForScope(athleteId, scope) {
  const scopeColumnMap = {
    scope_sport_analytics: "scope_sport_analytics",
    scope_biometrics_growth: "scope_biometrics_growth",
    scope_medical_anamnesis: "scope_medical_anamnesis",
    scope_media_photo: "scope_media_photo"
  };
  const col = scopeColumnMap[scope];
  const res = await dbQuery(
    `
    SELECT 1 AS ok
    FROM public.athlete_lgpd_consents
    WHERE athlete_id = $1
      AND status = 'ativo'
      AND revoked_at IS NULL
      AND (valid_until IS NULL OR valid_until >= CURRENT_DATE)
      AND ${col} = TRUE
    ORDER BY signed_at DESC
    LIMIT 1
    `,
    [athleteId]
  );
  return (res.rowCount ?? 0) > 0;
}
async function createLgpdConsent(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_lgpd_consents (
      athlete_id, guardian_id, status, consent_version,
      scope_sport_analytics, scope_biometrics_growth, scope_medical_anamnesis, scope_media_photo,
      signed_at, valid_until, signed_ip, term_storage_key, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3::public.lgpd_consent_status, $4,
      $5, $6, $7, $8,
      $9::TIMESTAMPTZ, $10::DATE, $11::INET, $12, $13
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.guardianId,
      input.status,
      input.consentVersion,
      input.scopeSportAnalytics,
      input.scopeBiometricsGrowth,
      input.scopeMedicalAnamnesis,
      input.scopeMediaPhoto,
      input.signedAt ?? (input.status === "ativo" ? (/* @__PURE__ */ new Date()).toISOString() : null),
      input.validUntil ?? null,
      input.signedIp ?? null,
      input.termStorageKey ?? null,
      input.recordedByUserId
    ]
  );
  return { id: res.rows[0].id };
}
async function revokeLgpdConsent(consentId, athleteId, reason) {
  const res = await dbQuery(
    `
    UPDATE public.athlete_lgpd_consents
    SET status = 'revogado', revoked_at = NOW(), revocation_reason = $3
    WHERE id = $1 AND athlete_id = $2 AND status <> 'revogado'
    `,
    [consentId, athleteId, reason]
  );
  return (res.rowCount ?? 0) > 0;
}
async function listAthleteDocuments(athleteId) {
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, document_type, title, storage_key, mime_type,
      file_size_bytes::TEXT, checksum_sha256, status, issued_at, expires_at,
      verified_by_user_id, verified_at, rejection_reason, created_at
    FROM public.athlete_documents
    WHERE athlete_id = $1
    ORDER BY created_at DESC
    `,
    [athleteId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    documentType: r.document_type,
    title: r.title,
    storageKey: r.storage_key,
    mimeType: r.mime_type,
    fileSizeBytes: Number(r.file_size_bytes),
    checksumSha256: r.checksum_sha256,
    status: r.status,
    issuedAt: r.issued_at ? formatDateOnly(r.issued_at) : null,
    expiresAt: r.expires_at ? formatDateOnly(r.expires_at) : null,
    verifiedByUserId: r.verified_by_user_id,
    verifiedAt: r.verified_at ? r.verified_at.toISOString() : null,
    rejectionReason: r.rejection_reason,
    createdAt: r.created_at.toISOString()
  }));
}
async function createAthleteDocument(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_documents (
      athlete_id, document_type, title, storage_key, mime_type,
      file_size_bytes, checksum_sha256, issued_at, expires_at
    )
    VALUES ($1, $2::public.document_type, $3, $4, $5, $6, $7, $8::DATE, $9::DATE)
    RETURNING id
    `,
    [
      input.athleteId,
      input.documentType,
      input.title,
      input.storageKey,
      input.mimeType,
      input.fileSizeBytes,
      input.checksumSha256,
      input.issuedAt ?? null,
      input.expiresAt ?? null
    ]
  );
  return { id: res.rows[0].id };
}
async function verifyAthleteDocument(documentId, athleteId, input) {
  const res = await dbQuery(
    `
    UPDATE public.athlete_documents
    SET status = $3::public.verification_status,
        verified_by_user_id = $4,
        verified_at = NOW(),
        rejection_reason = $5
    WHERE id = $1 AND athlete_id = $2
    `,
    [
      documentId,
      athleteId,
      input.status,
      input.verifiedByUserId,
      input.rejectionReason ?? null
    ]
  );
  return (res.rowCount ?? 0) > 0;
}
var init_athletesRepository = __esm({
  "server/repositories/athletesRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/repositories/auditRepository.ts
async function insertAuditLog(input, client) {
  await dbQuery(
    `
    INSERT INTO public.audit_logs (
      club_id,
      actor_user_id,
      actor_firebase_uid,
      actor_role,
      action,
      resource_table,
      resource_id,
      athlete_id,
      sensitive_health_access,
      request_ip,
      user_agent,
      request_id,
      changes_json
    )
    VALUES ($1, $2, $3, $4::public.rbac_role, $5::public.audit_action, $6, $7, $8, $9, $10::INET, $11, $12::UUID, $13::JSONB)
    `,
    [
      input.clubId ?? null,
      input.actorUserId ?? null,
      input.actorFirebaseUid ?? null,
      input.actorRole ?? null,
      input.action,
      input.resourceTable,
      input.resourceId ?? null,
      input.athleteId ?? null,
      Boolean(input.sensitiveHealthAccess),
      input.requestIp ?? null,
      input.userAgent ?? null,
      input.requestId ?? null,
      JSON.stringify(input.changesJson ?? {})
    ],
    client
  );
}
async function listAuditLogs(filter, pagination) {
  const conditions = ["club_id = $1"];
  const params = [filter.clubId];
  if (filter.athleteId) {
    params.push(filter.athleteId);
    conditions.push(`athlete_id = $${params.length}`);
  }
  if (filter.sensitiveHealthOnly) {
    conditions.push("sensitive_health_access = TRUE");
  }
  if (filter.action) {
    params.push(filter.action);
    conditions.push(`action = $${params.length}::public.audit_action`);
  }
  if (filter.fromDate) {
    params.push(filter.fromDate);
    conditions.push(`created_at >= $${params.length}::TIMESTAMPTZ`);
  }
  if (filter.toDate) {
    params.push(filter.toDate);
    conditions.push(`created_at <= $${params.length}::TIMESTAMPTZ`);
  }
  const whereClause = conditions.join(" AND ");
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.audit_logs WHERE ${whereClause}`,
    params
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery(
    `
    SELECT
      id::TEXT,
      club_id,
      actor_user_id,
      actor_firebase_uid,
      actor_role,
      action,
      resource_table,
      resource_id,
      athlete_id,
      sensitive_health_access,
      HOST(request_ip) AS request_ip,
      user_agent,
      request_id::TEXT,
      changes_json,
      created_at
    FROM public.audit_logs
    WHERE ${whereClause}
    ORDER BY created_at DESC, id DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams
  );
  const data = rowsRes.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    actorUserId: r.actor_user_id,
    actorFirebaseUid: r.actor_firebase_uid,
    actorRole: r.actor_role,
    action: r.action,
    resourceTable: r.resource_table,
    resourceId: r.resource_id,
    athleteId: r.athlete_id,
    sensitiveHealthAccess: r.sensitive_health_access,
    requestIp: r.request_ip,
    userAgent: r.user_agent,
    requestId: r.request_id,
    changesJson: r.changes_json,
    createdAt: r.created_at.toISOString()
  }));
  return buildPaginatedResult(data, total, pagination);
}
var init_auditRepository = __esm({
  "server/repositories/auditRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/repositories/usersRepository.ts
function mapUserRow(row) {
  return {
    id: row.id,
    firebaseUid: row.firebase_uid,
    email: row.email,
    fullName: row.full_name,
    professionalRegister: row.professional_register,
    phone: row.phone,
    isActive: row.is_active,
    lastLoginAt: row.last_login_at ? row.last_login_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}
function resolveSafeFullName(rawName, email) {
  const trimmedName = rawName?.trim() ?? "";
  if (trimmedName.length >= 2) {
    return trimmedName.slice(0, 160);
  }
  const emailPrefix = email.split("@")[0]?.trim() ?? "";
  if (emailPrefix.length >= 2) {
    return emailPrefix.slice(0, 160);
  }
  return "Usu\xE1rio 5Play";
}
function isPlaceholderFullName(currentFullName, email) {
  const trimmed = currentFullName.trim();
  if (trimmed === "Usu\xE1rio 5Play") return true;
  const emailPrefix = email.split("@")[0]?.trim() ?? "";
  return Boolean(emailPrefix && trimmed.toLowerCase() === emailPrefix.toLowerCase());
}
function getPgErrorCode(err) {
  return typeof err === "object" && err !== null && "code" in err ? String(err.code) : "";
}
async function findUserByFirebaseUid(firebaseUid, client) {
  const res = await dbQuery(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE firebase_uid = $1
    LIMIT 1
    `,
    [firebaseUid],
    client
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
async function findUserByEmail(email, client) {
  const res = await dbQuery(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE email = $1
    LIMIT 1
    `,
    [email.trim().toLowerCase()],
    client
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
async function findUserById(userId, client) {
  const res = await dbQuery(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE id = $1
    LIMIT 1
    `,
    [userId],
    client
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
async function updateUserProfile(userId, input) {
  const sets = [];
  const params = [];
  if (input.fullName !== void 0) {
    params.push(input.fullName.trim());
    sets.push(`full_name = $${params.length}`);
  }
  if (input.professionalRegister !== void 0) {
    params.push(input.professionalRegister);
    sets.push(`professional_register = $${params.length}`);
  }
  if (input.phone !== void 0) {
    params.push(input.phone);
    sets.push(`phone = $${params.length}`);
  }
  if (sets.length === 0) {
    return findUserById(userId);
  }
  params.push(userId);
  const res = await dbQuery(
    `
    UPDATE public.users
    SET ${sets.join(", ")}
    WHERE id = $${params.length}
    RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
              is_active, last_login_at, created_at, updated_at
    `,
    params
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
async function listActiveMembershipsByUserId(userId, client) {
  const res = await dbQuery(
    `
    SELECT
      m.id,
      m.user_id,
      m.club_id,
      c.name AS club_name,
      c.short_code AS club_short_code,
      m.category_id,
      cat.name AS category_name,
      m.role,
      m.is_active
    FROM public.user_club_memberships m
    JOIN public.clubs c ON c.id = m.club_id AND c.is_active = TRUE
    LEFT JOIN public.categories cat ON cat.id = m.category_id AND cat.is_active = TRUE
    WHERE m.user_id = $1
      AND m.is_active = TRUE
      AND m.revoked_at IS NULL
    ORDER BY c.name ASC, m.role ASC
    `,
    [userId],
    client
  );
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    clubId: r.club_id,
    clubName: r.club_name,
    clubShortCode: r.club_short_code,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    isActive: r.is_active
  }));
}
async function listUserAccessibleClubs(userId, client) {
  const res = await dbQuery(
    `
    SELECT DISTINCT
      c.id, c.name, c.short_code, c.country, c.city, c.state_uf, c.logo_storage_key, c.is_active
    FROM public.clubs c
    JOIN public.user_club_memberships m ON m.club_id = c.id
    WHERE m.user_id = $1
      AND m.is_active = TRUE
      AND m.revoked_at IS NULL
      AND c.is_active = TRUE
    ORDER BY c.name ASC
    `,
    [userId],
    client
  );
  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    shortCode: r.short_code,
    country: r.country,
    city: r.city,
    stateUf: r.state_uf,
    logoStorageKey: r.logo_storage_key,
    isActive: r.is_active
  }));
}
async function upsertAndLinkUserInTx(client, identity) {
  const normalizedEmail = identity.email.trim().toLowerCase();
  const safeDisplayName = resolveSafeFullName(identity.fullName, normalizedEmail);
  const byUidRes = await client.query(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE firebase_uid = $1
    FOR UPDATE
    `,
    [identity.firebaseUid]
  );
  if (byUidRes.rows[0]) {
    const existing = mapUserRow(byUidRes.rows[0]);
    if (!existing.isActive) {
      throw new ForbiddenError(
        "Usu\xE1rio desativado no 5Play Sports Scout.",
        "USER_INACTIVE"
      );
    }
    const emailChanged = existing.email.toLowerCase() !== normalizedEmail;
    const shouldUpgradeName = Boolean(identity.fullName && identity.fullName.trim().length >= 2) && isPlaceholderFullName(existing.fullName, existing.email);
    let nextEmail = existing.email;
    if (emailChanged && identity.emailVerified) {
      const emailOwner = await findUserByEmail(normalizedEmail, client);
      if (emailOwner && emailOwner.id !== existing.id) {
        throw new ConflictError(
          "Este e-mail j\xE1 est\xE1 associado a outro cadastro no PostgreSQL.",
          "EMAIL_ALREADY_IN_USE"
        );
      }
      nextEmail = normalizedEmail;
    }
    const nextFullName = shouldUpgradeName ? safeDisplayName : existing.fullName;
    const updatedRes = await client.query(
      `
      UPDATE public.users
      SET email = $1,
          full_name = $2,
          last_login_at = NOW()
      WHERE id = $3
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [nextEmail, nextFullName, existing.id]
    );
    return mapUserRow(updatedRes.rows[0]);
  }
  const byEmailRes = await client.query(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE email = $1
    FOR UPDATE
    `,
    [normalizedEmail]
  );
  if (byEmailRes.rows[0]) {
    const existingByEmail = mapUserRow(byEmailRes.rows[0]);
    if (!existingByEmail.isActive) {
      throw new ForbiddenError(
        "Usu\xE1rio desativado no 5Play Sports Scout.",
        "USER_INACTIVE"
      );
    }
    if (!identity.emailVerified) {
      throw new ForbiddenError(
        "Este e-mail j\xE1 possui uma conta vinculada. Entre com Google ou confirme a propriedade do e-mail.",
        "EMAIL_ACCOUNT_CONFLICT"
      );
    }
    const shouldUpgradeName = Boolean(identity.fullName && identity.fullName.trim().length >= 2) && isPlaceholderFullName(existingByEmail.fullName, existingByEmail.email);
    const relinkedRes = await client.query(
      `
      UPDATE public.users
      SET firebase_uid = $1,
          full_name = $2,
          last_login_at = NOW()
      WHERE id = $3
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [
        identity.firebaseUid,
        shouldUpgradeName ? safeDisplayName : existingByEmail.fullName,
        existingByEmail.id
      ]
    );
    return mapUserRow(relinkedRes.rows[0]);
  }
  try {
    await client.query("SAVEPOINT insert_firebase_user");
    const insertedRes = await client.query(
      `
      INSERT INTO public.users (firebase_uid, email, full_name, is_active, last_login_at)
      VALUES ($1, $2, $3, TRUE, NOW())
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [identity.firebaseUid, normalizedEmail, safeDisplayName]
    );
    await client.query("RELEASE SAVEPOINT insert_firebase_user");
    return mapUserRow(insertedRes.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK TO SAVEPOINT insert_firebase_user").catch(() => void 0);
    if (getPgErrorCode(err) !== "23505") {
      throw err;
    }
    const racedByUid = await findUserByFirebaseUid(identity.firebaseUid, client);
    if (racedByUid) {
      if (!racedByUid.isActive) {
        throw new ForbiddenError("Usu\xE1rio desativado no 5Play Sports Scout.", "USER_INACTIVE");
      }
      return racedByUid;
    }
    const racedByEmail = await findUserByEmail(normalizedEmail, client);
    if (racedByEmail) {
      if (!racedByEmail.isActive) {
        throw new ForbiddenError("Usu\xE1rio desativado no 5Play Sports Scout.", "USER_INACTIVE");
      }
      if (!identity.emailVerified) {
        throw new ForbiddenError(
          "Este e-mail j\xE1 possui uma conta vinculada. Entre com Google ou confirme a propriedade do e-mail.",
          "EMAIL_ACCOUNT_CONFLICT"
        );
      }
      const linkedRes = await client.query(
        `
        UPDATE public.users
        SET firebase_uid = $1,
            last_login_at = NOW()
        WHERE id = $2
        RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                  is_active, last_login_at, created_at, updated_at
        `,
        [identity.firebaseUid, racedByEmail.id]
      );
      return mapUserRow(linkedRes.rows[0]);
    }
    throw err;
  }
}
async function claimPendingInvitationsInTx(client, input) {
  const pendingRes = await client.query(
    `
    SELECT id, club_id, category_id, role, invited_by_user_id
    FROM public.club_email_invitations
    WHERE email = $1
      AND status = 'pendente'
      AND expires_at > NOW()
    FOR UPDATE
    `,
    [input.email.trim().toLowerCase()]
  );
  if (pendingRes.rows.length === 0) {
    return { claimedCount: 0, awaitingVerificationCount: 0 };
  }
  if (!input.emailVerified) {
    return { claimedCount: 0, awaitingVerificationCount: pendingRes.rows.length };
  }
  for (const inv of pendingRes.rows) {
    await client.query(
      `
      INSERT INTO public.user_club_memberships (
        user_id, club_id, category_id, role, is_active, granted_by_user_id
      )
      VALUES ($1, $2, $3, $4::public.rbac_role, TRUE, $5)
      ON CONFLICT (
        user_id,
        club_id,
        COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
        role
      )
      WHERE is_active = TRUE
      DO UPDATE SET updated_at = NOW()
      `,
      [input.userId, inv.club_id, inv.category_id, inv.role, inv.invited_by_user_id]
    );
    await client.query(
      `
      UPDATE public.club_email_invitations
      SET status = 'aceito',
          accepted_by_user_id = $2,
          accepted_at = NOW()
      WHERE id = $1
      `,
      [inv.id, input.userId]
    );
  }
  return { claimedCount: pendingRes.rows.length, awaitingVerificationCount: 0 };
}
async function grantBootstrapAdminMembershipsInTx(client, input) {
  const bootstrapEmails = getBootstrapAdminEmails();
  const normalized = input.email.trim().toLowerCase();
  if (!bootstrapEmails.has(normalized)) {
    return;
  }
  if (!input.emailVerified && process.env.NODE_ENV === "production") {
    return;
  }
  const existingCount = await client.query(
    `
    SELECT COUNT(*)::int AS total
    FROM public.user_club_memberships
    WHERE user_id = $1 AND is_active = TRUE AND revoked_at IS NULL
    `,
    [input.userId]
  );
  if ((existingCount.rows[0]?.total ?? 0) > 0) {
    return;
  }
  const clubs = await client.query(
    `SELECT id FROM public.clubs WHERE is_active = TRUE ORDER BY created_at ASC`
  );
  if (clubs.rows.length === 0) {
    await client.query(
      `
      INSERT INTO public.clubs (name, short_code, country)
      VALUES ('5Play Sports FC', '5PLAY', 'Brasil')
      ON CONFLICT (short_code) DO NOTHING
      `
    );
    const seededClubs = await client.query(
      `SELECT id FROM public.clubs WHERE is_active = TRUE ORDER BY created_at ASC`
    );
    clubs.rows.push(...seededClubs.rows);
  }
  for (const club of clubs.rows) {
    await client.query(
      `
      INSERT INTO public.user_club_memberships (user_id, club_id, category_id, role, is_active)
      VALUES ($1, $2, NULL, 'diretor', TRUE)
      ON CONFLICT (
        user_id,
        club_id,
        COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
        role
      )
      WHERE is_active = TRUE
      DO NOTHING
      `,
      [input.userId, club.id]
    );
  }
}
async function syncFirebaseSessionUser(identity) {
  return withTransaction(async (client) => {
    const dbUser = await upsertAndLinkUserInTx(client, identity);
    const inviteOutcome = await claimPendingInvitationsInTx(client, {
      userId: dbUser.id,
      email: dbUser.email,
      emailVerified: identity.emailVerified
    });
    await grantBootstrapAdminMembershipsInTx(client, {
      userId: dbUser.id,
      email: dbUser.email,
      emailVerified: identity.emailVerified
    });
    const [memberships, clubs] = await Promise.all([
      listActiveMembershipsByUserId(dbUser.id, client),
      listUserAccessibleClubs(dbUser.id, client)
    ]);
    return {
      user: {
        id: dbUser.id,
        firebaseUid: dbUser.firebaseUid,
        email: dbUser.email,
        fullName: dbUser.fullName,
        professionalRegister: dbUser.professionalRegister,
        phone: dbUser.phone,
        isActive: dbUser.isActive,
        memberships
      },
      clubs,
      session: {
        emailVerified: identity.emailVerified,
        signInProvider: identity.signInProvider,
        newlyClaimedInvitations: inviteOutcome.claimedCount,
        pendingInvitationsAwaitingVerification: inviteOutcome.awaitingVerificationCount
      }
    };
  });
}
async function listClubCategories(clubId) {
  const res = await dbQuery(
    `
    SELECT id, club_id, name, birth_year, season_label, is_active
    FROM public.categories
    WHERE club_id = $1 AND is_active = TRUE
    ORDER BY birth_year DESC NULLS LAST, name ASC
    `,
    [clubId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    name: r.name,
    birthYear: r.birth_year,
    seasonLabel: r.season_label,
    isActive: r.is_active
  }));
}
async function listClubMemberships(clubId) {
  const res = await dbQuery(
    `
    SELECT
      m.id, m.user_id, u.email::TEXT AS user_email, u.full_name AS user_full_name,
      m.club_id, m.category_id, cat.name AS category_name, m.role, m.is_active,
      m.granted_by_user_id, m.revoked_at, m.created_at
    FROM public.user_club_memberships m
    JOIN public.users u ON u.id = m.user_id
    LEFT JOIN public.categories cat ON cat.id = m.category_id
    WHERE m.club_id = $1
    ORDER BY m.is_active DESC, u.full_name ASC
    `,
    [clubId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    userFullName: r.user_full_name,
    clubId: r.club_id,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    isActive: r.is_active,
    grantedByUserId: r.granted_by_user_id,
    revokedAt: r.revoked_at ? r.revoked_at.toISOString() : null,
    createdAt: r.created_at.toISOString()
  }));
}
async function grantClubMembership(input, client) {
  const res = await dbQuery(
    `
    INSERT INTO public.user_club_memberships (user_id, club_id, category_id, role, is_active, granted_by_user_id)
    VALUES ($1, $2, $3, $4::public.rbac_role, TRUE, $5)
    ON CONFLICT (user_id, club_id, COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID), role)
    WHERE is_active = TRUE
    DO UPDATE SET updated_at = NOW(), granted_by_user_id = EXCLUDED.granted_by_user_id
    RETURNING id
    `,
    [input.userId, input.clubId, input.categoryId, input.role, input.grantedByUserId],
    client
  );
  return { id: res.rows[0].id };
}
async function revokeClubMembership(membershipId, clubId) {
  const res = await dbQuery(
    `
    UPDATE public.user_club_memberships
    SET is_active = FALSE, revoked_at = NOW()
    WHERE id = $1 AND club_id = $2 AND is_active = TRUE
    `,
    [membershipId, clubId]
  );
  return (res.rowCount ?? 0) > 0;
}
async function createClubWithDirector(input) {
  try {
    return await withTransaction(async (client) => {
      const clubRes = await client.query(
        `
        INSERT INTO public.clubs (name, short_code, country, city, state_uf)
        VALUES ($1, UPPER($2), $3, $4, $5)
        RETURNING id, name, short_code, country, city, state_uf, logo_storage_key, is_active
        `,
        [input.name, input.shortCode, input.country, input.city, input.stateUf]
      );
      const club = clubRes.rows[0];
      await client.query(
        `
        INSERT INTO public.user_club_memberships (
          user_id, club_id, category_id, role, is_active, granted_by_user_id
        )
        VALUES ($1, $2, NULL, 'diretor', TRUE, $1)
        `,
        [input.directorUserId, club.id]
      );
      return {
        id: club.id,
        name: club.name,
        shortCode: club.short_code,
        country: club.country,
        city: club.city,
        stateUf: club.state_uf,
        logoStorageKey: club.logo_storage_key,
        isActive: club.is_active
      };
    });
  } catch (err) {
    if (getPgErrorCode(err) === "23505") {
      throw new ConflictError(
        `J\xE1 existe um clube cadastrado com a sigla '${input.shortCode.trim().toUpperCase()}'.`,
        "CLUB_CODE_EXISTS"
      );
    }
    throw err;
  }
}
async function listClubInvitations(clubId) {
  const res = await dbQuery(
    `
    SELECT
      i.id, i.club_id, i.email::TEXT, i.category_id, cat.name AS category_name,
      i.role, i.status, i.expires_at, i.accepted_at, i.created_at
    FROM public.club_email_invitations i
    LEFT JOIN public.categories cat ON cat.id = i.category_id
    WHERE i.club_id = $1
    ORDER BY i.created_at DESC
    `,
    [clubId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    email: r.email,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    status: r.status,
    expiresAt: r.expires_at.toISOString(),
    acceptedAt: r.accepted_at ? r.accepted_at.toISOString() : null,
    createdAt: r.created_at.toISOString()
  }));
}
async function createClubInvitation(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.club_email_invitations (
      club_id, email, category_id, role, status, invited_by_user_id
    )
    VALUES ($1, $2, $3, $4::public.rbac_role, 'pendente', $5)
    ON CONFLICT (
      club_id,
      email,
      COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
      role
    )
    WHERE status = 'pendente'
    DO UPDATE SET
      expires_at = NOW() + INTERVAL '30 days',
      invited_by_user_id = EXCLUDED.invited_by_user_id,
      updated_at = NOW()
    RETURNING id
    `,
    [
      input.clubId,
      input.email.trim().toLowerCase(),
      input.categoryId,
      input.role,
      input.invitedByUserId
    ]
  );
  return { id: res.rows[0].id };
}
async function revokeClubInvitation(invitationId, clubId) {
  const res = await dbQuery(
    `
    UPDATE public.club_email_invitations
    SET status = 'revogado'
    WHERE id = $1 AND club_id = $2 AND status = 'pendente'
    `,
    [invitationId, clubId]
  );
  return (res.rowCount ?? 0) > 0;
}
var init_usersRepository = __esm({
  "server/repositories/usersRepository.ts"() {
    init_env();
    init_pool();
    init_errors();
  }
});

// server/cache/redis.ts
import { Redis } from "ioredis";
function stripQuotes(raw) {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
function getEffectiveRedisUrl() {
  const candidate = stripQuotes(env.REDIS_URL) || stripQuotes(env.UPSTASH_REDIS_URL);
  if (!candidate || candidate.includes("CHANGE_ME") || candidate.includes("YOUR_UPSTASH")) {
    return null;
  }
  return candidate;
}
function getSanitizedRedisTarget() {
  const urlStr = getEffectiveRedisUrl();
  if (urlStr) {
    try {
      const parsed2 = new URL(urlStr);
      return `${parsed2.hostname}:${parsed2.port || "6379"}`;
    } catch {
      return "REDIS_URL (inv\xE1lida)";
    }
  }
  return `${env.REDIS_HOST}:${env.REDIS_PORT}`;
}
function buildUrlRedisOptions(urlStr, forBullMq) {
  const parsed2 = new URL(urlStr);
  const useTls = parsed2.protocol === "rediss:" || env.REDIS_TLS_ENABLED;
  const dbIndex = parsed2.pathname && parsed2.pathname.length > 1 ? Number(parsed2.pathname.slice(1)) : 0;
  const options = {
    host: parsed2.hostname,
    port: Number(parsed2.port || 6379),
    username: parsed2.username ? decodeURIComponent(parsed2.username) : void 0,
    password: parsed2.password ? decodeURIComponent(parsed2.password) : void 0,
    ...dbIndex > 0 ? { db: dbIndex } : {},
    connectTimeout: 8e3,
    enableReadyCheck: false,
    maxRetriesPerRequest: forBullMq ? null : 1,
    ...useTls ? {
      tls: {
        rejectUnauthorized: true,
        servername: parsed2.hostname
      }
    } : {}
  };
  if (!forBullMq) {
    options.lazyConnect = true;
    options.retryStrategy = (times) => {
      if (times >= 2) {
        redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
        return null;
      }
      return 200;
    };
  } else {
    options.retryStrategy = (times) => Math.min(times * 500, 1e4);
  }
  return options;
}
function buildBaseRedisOptions(forBullMq = false) {
  const options = {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    db: env.REDIS_DB,
    lazyConnect: true,
    enableReadyCheck: false,
    connectTimeout: 8e3,
    maxRetriesPerRequest: forBullMq ? null : 1,
    retryStrategy: (times) => {
      if (forBullMq) {
        return Math.min(times * 500, 1e4);
      }
      if (times >= 2) {
        redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
        return null;
      }
      return 200;
    }
  };
  if (env.REDIS_PASSWORD && !env.REDIS_PASSWORD.includes("CHANGE_ME")) {
    options.password = env.REDIS_PASSWORD;
  }
  if (env.REDIS_TLS_ENABLED) {
    options.tls = { rejectUnauthorized: true, servername: env.REDIS_HOST };
  }
  return options;
}
function getBullMqConnectionOptions() {
  const urlStr = getEffectiveRedisUrl();
  if (urlStr) {
    const opts = buildUrlRedisOptions(urlStr, true);
    return {
      host: opts.host,
      port: opts.port,
      username: opts.username,
      password: opts.password,
      ...opts.db ? { db: opts.db } : {},
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      ...opts.tls ? { tls: opts.tls } : {}
    };
  }
  const base = buildBaseRedisOptions(true);
  return {
    host: base.host,
    port: base.port,
    password: base.password,
    db: base.db,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...base.tls ? { tls: base.tls } : {}
  };
}
function getRedisClient() {
  if (redisClientInstance && redisClientInstance.status === "end") {
    redisClientInstance = null;
  }
  if (!redisClientInstance) {
    const urlStr = getEffectiveRedisUrl();
    if (urlStr) {
      redisClientInstance = new Redis(buildUrlRedisOptions(urlStr, false));
    } else {
      redisClientInstance = new Redis(buildBaseRedisOptions(false));
    }
    redisClientInstance.on("ready", () => {
      redisCooldownUntil = 0;
      hasLoggedOfflineWarning = false;
    });
    redisClientInstance.on("error", (err) => {
      const code = err.code;
      const isNetworkOrAuthFailure = code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "ETIMEDOUT" || code === "EAI_AGAIN" || code === "ECONNRESET" || err.message.includes("ECONNREFUSED") || err.message.includes("WRONGPASS") || err.message.includes("NOAUTH");
      if (isNetworkOrAuthFailure) {
        redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
        if (!hasLoggedOfflineWarning) {
          hasLoggedOfflineWarning = true;
          console.warn(
            `[Redis] Indispon\xEDvel em ${getSanitizedRedisTarget()} (${err.message}) \u2014 operando em modo degradado at\xE9 reconex\xE3o.`
          );
        }
        return;
      }
      console.warn("[Redis]", err.message);
    });
  }
  return redisClientInstance;
}
async function ensureRedisConnected() {
  if (Boolean(process.env.VERCEL) && !getEffectiveRedisUrl() && (env.REDIS_HOST === "localhost" || env.REDIS_HOST === "127.0.0.1")) {
    throw new Error("Redis externo n\xE3o configurado no ambiente serverless.");
  }
  if (Date.now() < redisCooldownUntil) {
    throw new Error("Redis em cooldown ap\xF3s falha de conex\xE3o.");
  }
  const client = getRedisClient();
  if (client.status === "wait") {
    await client.connect();
  }
  if (client.status !== "ready" && client.status !== "connecting" && client.status !== "connect") {
    throw new Error(`Redis indispon\xEDvel (status: ${client.status}).`);
  }
  return client;
}
async function checkRedisHealth() {
  try {
    const client = await ensureRedisConnected();
    const pong = await client.ping();
    return pong === "PONG" ? "up" : "down";
  } catch {
    return "down";
  }
}
async function getClubKpiEpoch(clubId) {
  try {
    const client = await ensureRedisConnected();
    const raw = await client.get(`kpi:club:${clubId}:epoch`);
    return raw ? Number(raw) : 1;
  } catch {
    return 1;
  }
}
async function bumpClubKpiEpoch(clubId) {
  try {
    const client = await ensureRedisConnected();
    return await client.incr(`kpi:club:${clubId}:epoch`);
  } catch {
    return 1;
  }
}
async function getCachedJson(key) {
  try {
    const client = await ensureRedisConnected();
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
async function setCachedJson(key, value, ttlSeconds = 300) {
  try {
    const client = await ensureRedisConnected();
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
  }
}
async function isTokenRevokedInCache(uid, tokenIatSeconds) {
  try {
    const client = await ensureRedisConnected();
    const revokedAfterStr = await client.get(`auth:revoked_after:${uid}`);
    if (!revokedAfterStr) return false;
    return tokenIatSeconds <= Number(revokedAfterStr);
  } catch {
    return false;
  }
}
async function markUserTokensRevokedInCache(uid, ttlSeconds = 3600) {
  try {
    const client = await ensureRedisConnected();
    const nowSec = Math.floor(Date.now() / 1e3);
    await client.set(`auth:revoked_after:${uid}`, String(nowSec), "EX", ttlSeconds);
  } catch {
  }
}
var redisClientInstance, redisCooldownUntil, hasLoggedOfflineWarning, REDIS_COOLDOWN_MS;
var init_redis = __esm({
  "server/cache/redis.ts"() {
    init_env();
    redisClientInstance = null;
    redisCooldownUntil = 0;
    hasLoggedOfflineWarning = false;
    REDIS_COOLDOWN_MS = 3e4;
  }
});

// server/services/firebaseAuthService.ts
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
function stripQuotes2(value) {
  if (!value) return "";
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
function resolveFirebaseProjectId() {
  const rawAuthDomain = stripQuotes2(env.VITE_FIREBASE_AUTH_DOMAIN);
  const inferredFromAuthDomain = rawAuthDomain.endsWith(".firebaseapp.com") ? rawAuthDomain.slice(0, -".firebaseapp.com".length) : "";
  return stripQuotes2(
    env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || env.ID_DO_PROJETO_VITE_FIREBASE || inferredFromAuthDomain
  );
}
function getFirebaseAdminApp() {
  if (firebaseApp) {
    return { app: firebaseApp, hasCert: firebaseHasCert };
  }
  const projectId = resolveFirebaseProjectId();
  const clientEmail = stripQuotes2(env.FIREBASE_CLIENT_EMAIL);
  const rawPrivateKey = stripQuotes2(env.FIREBASE_PRIVATE_KEY);
  const hasValidCert = Boolean(
    projectId && clientEmail && rawPrivateKey && !projectId.includes("my-firebase") && !rawPrivateKey.includes("REPLACE_WITH")
  );
  const existing = getApps();
  if (existing.length > 0) {
    firebaseApp = existing[0];
    firebaseHasCert = hasValidCert;
    return { app: firebaseApp, hasCert: firebaseHasCert };
  }
  if (!projectId || projectId.includes("my-firebase")) {
    throw new ServiceUnavailableError(
      "Firebase Admin SDK n\xE3o configurado. Defina FIREBASE_PROJECT_ID (ou VITE_FIREBASE_PROJECT_ID) no ambiente.",
      "FIREBASE_AUTH_NOT_CONFIGURED"
    );
  }
  if (hasValidCert) {
    const privateKey = rawPrivateKey.replace(/\\n/g, "\n");
    firebaseApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey
      })
    });
    firebaseHasCert = true;
  } else {
    firebaseApp = initializeApp({ projectId });
    firebaseHasCert = false;
  }
  return { app: firebaseApp, hasCert: firebaseHasCert };
}
async function verifyFirebaseBearerToken(idToken) {
  const { app, hasCert } = getFirebaseAdminApp();
  const shouldCheckRevoked = hasCert ? env.FIREBASE_CHECK_REVOKED_TOKENS : false;
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(idToken, shouldCheckRevoked);
  } catch (err) {
    const errCode = typeof err === "object" && err !== null && "code" in err ? String(err.code) : "";
    const message = err instanceof Error ? err.message : "Token Firebase inv\xE1lido.";
    if (errCode === "auth/id-token-revoked" || message.includes("revoked")) {
      throw new UnauthorizedError(
        "Sess\xE3o Firebase revogada. Fa\xE7a login novamente.",
        "TOKEN_REVOKED"
      );
    }
    if (errCode === "auth/id-token-expired" || message.includes("expired")) {
      throw new UnauthorizedError(
        "Token Firebase expirado. Atualizando sess\xE3o...",
        "TOKEN_EXPIRED"
      );
    }
    throw new UnauthorizedError("Token Firebase ID inv\xE1lido ou expirado.", "INVALID_ID_TOKEN");
  }
  if (await isTokenRevokedInCache(decoded.uid, decoded.iat)) {
    throw new UnauthorizedError("Sess\xE3o encerrada ou revogada.", "TOKEN_REVOKED");
  }
  const normalizedEmail = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new ForbiddenError(
      "Sua conta Firebase precisa possuir um endere\xE7o de e-mail v\xE1lido para acessar os clubes.",
      "EMAIL_REQUIRED"
    );
  }
  const signInProvider = typeof decoded.firebase?.sign_in_provider === "string" ? decoded.firebase.sign_in_provider : null;
  return {
    firebaseUid: decoded.uid,
    email: normalizedEmail,
    emailVerified: Boolean(decoded.email_verified),
    fullName: typeof decoded.name === "string" && decoded.name.trim() ? decoded.name.trim() : null,
    signInProvider,
    issuedAtSeconds: decoded.iat
  };
}
var firebaseApp, firebaseHasCert;
var init_firebaseAuthService = __esm({
  "server/services/firebaseAuthService.ts"() {
    init_redis();
    init_env();
    init_errors();
    firebaseApp = null;
    firebaseHasCert = false;
  }
});

// server/middlewares/auth.ts
function extractBearerToken(req) {
  const authHeader = req.header("authorization");
  if (!authHeader) {
    throw new UnauthorizedError("Cabe\xE7alho Authorization Bearer ausente.");
  }
  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new UnauthorizedError("Formato de Authorization inv\xE1lido. Esperado: Bearer <ID_TOKEN>.");
  }
  return token.trim();
}
async function authenticateFirebaseUser(req, _res, next) {
  try {
    const idToken = extractBearerToken(req);
    const identity = await verifyFirebaseBearerToken(idToken);
    req.firebaseIdentity = identity;
    const dbUser = await findUserByFirebaseUid(identity.firebaseUid);
    const needsFullSync = !dbUser || identity.emailVerified && dbUser.email.toLowerCase() !== identity.email || Boolean(identity.fullName) && isPlaceholderFullName(dbUser.fullName, dbUser.email);
    if (needsFullSync) {
      const synced = await syncFirebaseSessionUser(identity);
      req.authUser = synced.user;
      next();
      return;
    }
    if (!dbUser.isActive) {
      throw new ForbiddenError(
        "Usu\xE1rio desativado no 5Play Sports Scout.",
        "USER_INACTIVE"
      );
    }
    const memberships = await listActiveMembershipsByUserId(dbUser.id);
    req.authUser = {
      id: dbUser.id,
      firebaseUid: dbUser.firebaseUid,
      email: dbUser.email,
      fullName: dbUser.fullName,
      professionalRegister: dbUser.professionalRegister,
      phone: dbUser.phone,
      isActive: dbUser.isActive,
      memberships
    };
    next();
  } catch (err) {
    next(err);
  }
}
function requireClubScope(req, _res, next) {
  try {
    const user = req.authUser;
    if (!user) {
      throw new UnauthorizedError();
    }
    const clubIdHeader = req.header("x-club-id");
    const clubIdParam = typeof req.params.clubId === "string" ? req.params.clubId : void 0;
    const clubIdQuery = typeof req.query.clubId === "string" ? req.query.clubId : void 0;
    const requestedClubId = clubIdParam ?? clubIdHeader ?? clubIdQuery;
    if (!requestedClubId) {
      if (user.memberships.length === 1) {
        const only = user.memberships[0];
        req.clubContext = {
          clubId: only.clubId,
          categoryId: only.categoryId,
          roles: [only.role],
          primaryRole: only.role,
          scopedCategoryIds: only.categoryId ? [only.categoryId] : []
        };
        next();
        return;
      }
      throw new ForbiddenError(
        "Selecione o clube ativo via cabe\xE7alho X-Club-Id ou par\xE2metro clubId.",
        "CLUB_CONTEXT_REQUIRED"
      );
    }
    const matching = user.memberships.filter((m) => m.clubId === requestedClubId);
    if (matching.length === 0) {
      throw new ForbiddenError(
        "Usu\xE1rio n\xE3o possui v\xEDnculo ativo com o clube informado.",
        "CLUB_ACCESS_DENIED"
      );
    }
    const requestedCategoryId = req.header("x-category-id") ?? null;
    const hasGlobalCategoryAccess = matching.some((m) => m.categoryId === null);
    const scopedCategoryIds = hasGlobalCategoryAccess ? [] : Array.from(new Set(matching.map((m) => m.categoryId).filter((v) => Boolean(v))));
    if (requestedCategoryId && scopedCategoryIds.length > 0 && !scopedCategoryIds.includes(requestedCategoryId)) {
      throw new ForbiddenError(
        "V\xEDnculo do usu\xE1rio n\xE3o autoriza acesso \xE0 categoria solicitada.",
        "CATEGORY_ACCESS_DENIED"
      );
    }
    const roles = Array.from(new Set(matching.map((m) => m.role))).sort(
      (a, b) => ROLE_PRIORITY[a] - ROLE_PRIORITY[b]
    );
    req.clubContext = {
      clubId: requestedClubId,
      categoryId: requestedCategoryId,
      roles,
      primaryRole: roles[0],
      scopedCategoryIds
    };
    next();
  } catch (err) {
    next(err);
  }
}
function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    try {
      const ctx = req.clubContext;
      if (!ctx) {
        throw new ForbiddenError("Contexto de clube n\xE3o resolvido.", "CLUB_CONTEXT_REQUIRED");
      }
      const hasRole = ctx.roles.some((r) => allowedRoles.includes(r));
      if (!hasRole) {
        throw new ForbiddenError(
          `Perfil n\xE3o autorizado para esta opera\xE7\xE3o. Requerido: ${allowedRoles.join(", ")}.`,
          "INSUFFICIENT_ROLE"
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
function requireAthleteAccess(options) {
  return async (req, _res, next) => {
    try {
      const user = req.authUser;
      const clubCtx = req.clubContext;
      if (!user || !clubCtx) {
        throw new UnauthorizedError();
      }
      const athleteId = req.params.athleteId;
      if (!athleteId) {
        throw new NotFoundError("Atleta n\xE3o informado na rota.");
      }
      const athlete = await findAthleteById(athleteId, clubCtx.clubId);
      if (!athlete) {
        throw new NotFoundError("Atleta n\xE3o encontrado no clube selecionado.", "ATHLETE_NOT_FOUND");
      }
      const isOnlyGuardian = clubCtx.roles.length === 1 && clubCtx.roles[0] === "responsavel_legal";
      if (isOnlyGuardian) {
        const linked = await isUserGuardianOfAthlete(user.id, athlete.id);
        if (!linked) {
          throw new ForbiddenError(
            "Respons\xE1vel legal s\xF3 pode acessar dados do pr\xF3prio atleta vinculado.",
            "GUARDIAN_ATHLETE_FORBIDDEN"
          );
        }
      } else if (clubCtx.scopedCategoryIds.length > 0 && athlete.primaryCategoryId && !clubCtx.scopedCategoryIds.includes(athlete.primaryCategoryId)) {
        throw new ForbiddenError(
          "Atleta pertence a categoria fora do escopo autorizado para o usu\xE1rio.",
          "CATEGORY_SCOPE_FORBIDDEN"
        );
      }
      if (options?.lgpdScope && (athlete.isMinor || options.sensitiveHealth)) {
        const hasConsent = await hasActiveLgpdConsentForScope(athlete.id, options.lgpdScope);
        if (!hasConsent) {
          throw new LgpdConsentRequiredError(
            `Tratamento bloqueado pela LGPD: consentimento ativo obrigat\xF3rio para '${options.lgpdScope}'.`,
            { athleteId: athlete.id, requiredScope: options.lgpdScope, isMinor: athlete.isMinor }
          );
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
async function recordAuditTrail(req, params) {
  await insertAuditLog({
    clubId: req.clubContext?.clubId ?? null,
    actorUserId: req.authUser?.id ?? null,
    actorFirebaseUid: req.authUser?.firebaseUid ?? null,
    actorRole: req.clubContext?.primaryRole ?? null,
    action: params.action,
    resourceTable: params.resourceTable,
    resourceId: params.resourceId ?? null,
    athleteId: params.athleteId ?? null,
    sensitiveHealthAccess: params.sensitiveHealthAccess ?? false,
    requestIp: req.ctx?.ip ?? null,
    userAgent: req.ctx?.userAgent ?? null,
    requestId: req.ctx?.requestId ?? null,
    changesJson: params.changesJson ?? {}
  }).catch((err) => {
    console.error("[LGPD Audit Log Write Error]", err instanceof Error ? err.message : err);
  });
}
var ROLE_PRIORITY;
var init_auth = __esm({
  "server/middlewares/auth.ts"() {
    init_athletesRepository();
    init_auditRepository();
    init_usersRepository();
    init_firebaseAuthService();
    init_errors();
    ROLE_PRIORITY = {
      diretor: 1,
      coordenador_tecnico: 2,
      medico_fisiologia: 3,
      scout_analista: 4,
      responsavel_legal: 5
    };
  }
});

// server/repositories/careerRepository.ts
async function listCareerSpells(athleteId, careerTier) {
  const params = [athleteId];
  let tierClause = "";
  if (careerTier) {
    params.push(careerTier);
    tierClause = `AND career_tier = $2::public.career_tier`;
  }
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, career_tier, team_name, team_short_code, country,
      start_date, end_date, is_current, matches_played, goals_scored, notes, created_at
    FROM public.athlete_career_spells
    WHERE athlete_id = $1 ${tierClause}
    ORDER BY
      CASE career_tier
        WHEN 'profissional' THEN 1
        WHEN 'selecao_principal' THEN 2
        WHEN 'selecao_base' THEN 3
        WHEN 'base' THEN 4
      END ASC,
      is_current DESC,
      start_date DESC
    `,
    params
  );
  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    careerTier: r.career_tier,
    teamName: r.team_name,
    teamShortCode: r.team_short_code,
    country: r.country,
    startDate: r.start_date.toISOString().slice(0, 10),
    endDate: r.end_date ? r.end_date.toISOString().slice(0, 10) : null,
    isCurrent: r.is_current,
    matchesPlayed: r.matches_played,
    goalsScored: r.goals_scored,
    notes: r.notes,
    createdAt: r.created_at.toISOString()
  }));
}
async function createCareerSpell(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_career_spells (
      athlete_id, career_tier, team_name, team_short_code, country,
      start_date, end_date, is_current, matches_played, goals_scored, notes
    )
    VALUES (
      $1, $2::public.career_tier, $3, $4, $5,
      $6::DATE, $7::DATE, $8, $9, $10, $11
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.careerTier,
      input.teamName,
      input.teamShortCode ?? null,
      input.country ?? "Brasil",
      input.startDate,
      input.endDate ?? null,
      input.isCurrent ?? false,
      input.matchesPlayed ?? 0,
      input.goalsScored ?? 0,
      input.notes ?? null
    ]
  );
  return { id: res.rows[0].id };
}
async function updateCareerSpell(spellId, athleteId, patch) {
  const map = [
    ["careerTier", "career_tier", "::public.career_tier"],
    ["teamName", "team_name"],
    ["teamShortCode", "team_short_code"],
    ["country", "country"],
    ["startDate", "start_date", "::DATE"],
    ["endDate", "end_date", "::DATE"],
    ["isCurrent", "is_current"],
    ["matchesPlayed", "matches_played"],
    ["goalsScored", "goals_scored"],
    ["notes", "notes"]
  ];
  const sets = [];
  const params = [];
  for (const [k, col, cast] of map) {
    if (patch[k] !== void 0) {
      params.push(patch[k]);
      sets.push(`${col} = $${params.length}${cast ?? ""}`);
    }
  }
  if (sets.length === 0) return true;
  params.push(spellId, athleteId);
  const res = await dbQuery(
    `UPDATE public.athlete_career_spells SET ${sets.join(", ")} WHERE id = $${params.length - 1} AND athlete_id = $${params.length}`,
    params
  );
  return (res.rowCount ?? 0) > 0;
}
async function deleteCareerSpell(spellId, athleteId) {
  const res = await dbQuery(
    `DELETE FROM public.athlete_career_spells WHERE id = $1 AND athlete_id = $2`,
    [spellId, athleteId]
  );
  return (res.rowCount ?? 0) > 0;
}
async function listTrophies(athleteId) {
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, entity_name, entity_short_code, entity_country, entity_kind,
      competition_name, category_label, years_won, title_count, notes, created_at
    FROM public.athlete_trophies
    WHERE athlete_id = $1
    ORDER BY title_count DESC, competition_name ASC
    `,
    [athleteId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    entityName: r.entity_name,
    entityShortCode: r.entity_short_code,
    entityCountry: r.entity_country,
    entityKind: r.entity_kind,
    competitionName: r.competition_name,
    categoryLabel: r.category_label,
    yearsWon: r.years_won,
    titleCount: r.title_count,
    notes: r.notes,
    createdAt: r.created_at.toISOString()
  }));
}
async function createTrophy(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_trophies (
      athlete_id, entity_name, entity_short_code, entity_country, entity_kind,
      competition_name, category_label, years_won, notes
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8::SMALLINT[], $9)
    RETURNING id
    `,
    [
      input.athleteId,
      input.entityName,
      input.entityShortCode ?? null,
      input.entityCountry ?? "Brasil",
      input.entityKind ?? "Clube",
      input.competitionName,
      input.categoryLabel ?? null,
      input.yearsWon,
      input.notes ?? null
    ]
  );
  return { id: res.rows[0].id };
}
async function deleteTrophy(trophyId, athleteId) {
  const res = await dbQuery(
    `DELETE FROM public.athlete_trophies WHERE id = $1 AND athlete_id = $2`,
    [trophyId, athleteId]
  );
  return (res.rowCount ?? 0) > 0;
}
var init_careerRepository = __esm({
  "server/repositories/careerRepository.ts"() {
    init_pool();
  }
});

// server/utils/crypto.ts
import crypto2 from "node:crypto";
function parseHexKey(rawKey, label) {
  const cleaned = rawKey.trim();
  if (!cleaned || cleaned.includes("REPLACE_WITH")) {
    throw new ServiceUnavailableError(
      `Chave criptogr\xE1fica ${label} n\xE3o configurada no ambiente para prote\xE7\xE3o de PII (LGPD).`,
      "LGPD_CRYPTO_NOT_CONFIGURED"
    );
  }
  const buf = Buffer.from(cleaned, "hex");
  if (buf.length !== 32) {
    throw new ServiceUnavailableError(
      `Chave criptogr\xE1fica ${label} deve possuir 32 bytes (64 caracteres hexadecimais).`,
      "LGPD_CRYPTO_INVALID_KEY"
    );
  }
  return buf;
}
function normalizeCpf(rawCpf) {
  const digits = rawCpf.replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    throw new ValidationError("CPF inv\xE1lido para criptografia LGPD.");
  }
  return digits;
}
function encryptCpf(rawCpf) {
  const digits = normalizeCpf(rawCpf);
  const aesKey = parseHexKey(env.LGPD_CPF_ENCRYPTION_KEY, "LGPD_CPF_ENCRYPTION_KEY");
  const hmacKey = parseHexKey(env.LGPD_CPF_HMAC_KEY, "LGPD_CPF_HMAC_KEY");
  const iv = crypto2.randomBytes(12);
  const cipher = crypto2.createCipheriv("aes-256-gcm", aesKey, iv);
  const ciphertext = Buffer.concat([cipher.update(digits, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const encrypted = Buffer.concat([iv, authTag, ciphertext]);
  const hmacHash = crypto2.createHmac("sha256", hmacKey).update(digits).digest("hex");
  return { encrypted, hmacHash };
}
function sha256Hex(buffer) {
  return crypto2.createHash("sha256").update(buffer).digest("hex");
}
var init_crypto = __esm({
  "server/utils/crypto.ts"() {
    init_env();
    init_errors();
  }
});

// server/controllers/athletesController.ts
async function listAthletesHandler(req, res, next) {
  try {
    const clubCtx = req.clubContext;
    const user = req.authUser;
    const q = req.query;
    const isOnlyGuardian = clubCtx.roles.length === 1 && clubCtx.roles[0] === "responsavel_legal";
    const result = await listAthletes(
      {
        clubId: clubCtx.clubId,
        scopedCategoryIds: clubCtx.scopedCategoryIds,
        guardianUserId: isOnlyGuardian ? user.id : void 0,
        categoryId: q.categoryId,
        position: q.position,
        search: q.search,
        isFollowed: q.isFollowed,
        activeOnly: q.activeOnly
      },
      parsePagination(q.page, q.limit)
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
async function getAthleteHandler(req, res, next) {
  try {
    const athlete = await findAthleteById(req.params.athleteId, req.clubContext.clubId);
    if (!athlete) {
      throw new NotFoundError("Atleta n\xE3o encontrado.", "ATHLETE_NOT_FOUND");
    }
    await recordAuditTrail(req, {
      action: "READ",
      resourceTable: "athletes",
      resourceId: athlete.id,
      athleteId: athlete.id
    });
    res.status(200).json({ data: athlete });
  } catch (err) {
    next(err);
  }
}
async function createAthleteHandler(req, res, next) {
  try {
    const created = await createAthlete({
      ...req.body,
      clubId: req.clubContext.clubId,
      createdByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athletes",
      resourceId: created.id,
      athleteId: created.id,
      changesJson: { externalCode: created.externalCode, primaryPosition: created.primaryPosition }
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function updateAthleteHandler(req, res, next) {
  try {
    const updated = await updateAthlete(req.params.athleteId, req.clubContext.clubId, req.body);
    if (!updated) {
      throw new NotFoundError("Atleta n\xE3o encontrado.", "ATHLETE_NOT_FOUND");
    }
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "athletes",
      resourceId: updated.id,
      athleteId: updated.id,
      changesJson: { updatedFields: Object.keys(req.body) }
    });
    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}
async function listGuardiansHandler(req, res, next) {
  try {
    const guardians = await listGuardiansByAthlete(req.params.athleteId);
    await recordAuditTrail(req, {
      action: "READ",
      resourceTable: "athlete_guardians",
      athleteId: req.params.athleteId
    });
    res.status(200).json({ data: guardians });
  } catch (err) {
    next(err);
  }
}
async function createGuardianHandler(req, res, next) {
  try {
    const { cpf, ...rest } = req.body;
    const cpfCrypto = cpf ? encryptCpf(cpf) : null;
    const guardian = await createGuardian({
      athleteId: req.params.athleteId,
      userId: rest.userId ?? null,
      fullName: rest.fullName,
      relationship: rest.relationship,
      cpfEncrypted: cpfCrypto?.encrypted ?? null,
      cpfHmacHash: cpfCrypto?.hmacHash ?? null,
      email: rest.email ?? null,
      phone: rest.phone ?? null,
      isPrimaryLegalGuardian: rest.isPrimaryLegalGuardian ?? true
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athlete_guardians",
      resourceId: guardian.id,
      athleteId: req.params.athleteId,
      changesJson: { relationship: guardian.relationship, hasCpfRegistered: guardian.hasCpfRegistered }
    });
    res.status(201).json({ data: guardian });
  } catch (err) {
    next(err);
  }
}
async function listLgpdConsentsHandler(req, res, next) {
  try {
    const consents = await listLgpdConsentsByAthlete(req.params.athleteId);
    res.status(200).json({ data: consents });
  } catch (err) {
    next(err);
  }
}
async function createLgpdConsentHandler(req, res, next) {
  try {
    const created = await createLgpdConsent({
      ...req.body,
      athleteId: req.params.athleteId,
      signedIp: req.ctx?.ip ?? null,
      recordedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CONSENT_CHANGE",
      resourceTable: "athlete_lgpd_consents",
      resourceId: created.id,
      athleteId: req.params.athleteId,
      changesJson: { status: req.body.status, consentVersion: req.body.consentVersion }
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function revokeLgpdConsentHandler(req, res, next) {
  try {
    const revoked = await revokeLgpdConsent(
      req.params.consentId,
      req.params.athleteId,
      req.body.reason
    );
    if (!revoked) {
      throw new NotFoundError("Termo LGPD n\xE3o encontrado ou j\xE1 revogado.");
    }
    await recordAuditTrail(req, {
      action: "CONSENT_CHANGE",
      resourceTable: "athlete_lgpd_consents",
      resourceId: req.params.consentId,
      athleteId: req.params.athleteId,
      changesJson: { revoked: true, reason: req.body.reason }
    });
    res.status(200).json({ data: { id: req.params.consentId, status: "revogado" } });
  } catch (err) {
    next(err);
  }
}
async function listDocumentsHandler(req, res, next) {
  try {
    const docs = await listAthleteDocuments(req.params.athleteId);
    res.status(200).json({ data: docs });
  } catch (err) {
    next(err);
  }
}
async function createDocumentHandler(req, res, next) {
  try {
    const created = await createAthleteDocument({
      ...req.body,
      athleteId: req.params.athleteId
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athlete_documents",
      resourceId: created.id,
      athleteId: req.params.athleteId,
      changesJson: { documentType: req.body.documentType, title: req.body.title }
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function verifyDocumentHandler(req, res, next) {
  try {
    const ok = await verifyAthleteDocument(req.params.documentId, req.params.athleteId, {
      status: req.body.status,
      verifiedByUserId: req.authUser.id,
      rejectionReason: req.body.rejectionReason ?? null
    });
    if (!ok) {
      throw new NotFoundError("Documento n\xE3o encontrado para o atleta.");
    }
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "athlete_documents",
      resourceId: req.params.documentId,
      athleteId: req.params.athleteId,
      changesJson: { status: req.body.status }
    });
    res.status(200).json({ data: { id: req.params.documentId, status: req.body.status } });
  } catch (err) {
    next(err);
  }
}
async function listCareerHandler(req, res, next) {
  try {
    const q = req.query;
    const spells = await listCareerSpells(req.params.athleteId, q.careerTier);
    const totalMatches = spells.reduce((acc, s) => acc + s.matchesPlayed, 0);
    const totalGoals = spells.reduce((acc, s) => acc + s.goalsScored, 0);
    res.status(200).json({
      data: spells,
      summary: { totalSpells: spells.length, totalMatches, totalGoals }
    });
  } catch (err) {
    next(err);
  }
}
async function createCareerSpellHandler(req, res, next) {
  try {
    const created = await createCareerSpell({
      ...req.body,
      athleteId: req.params.athleteId
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athlete_career_spells",
      resourceId: created.id,
      athleteId: req.params.athleteId
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function updateCareerSpellHandler(req, res, next) {
  try {
    const ok = await updateCareerSpell(req.params.spellId, req.params.athleteId, req.body);
    if (!ok) {
      throw new NotFoundError("Registro de carreira n\xE3o encontrado.");
    }
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "athlete_career_spells",
      resourceId: req.params.spellId,
      athleteId: req.params.athleteId
    });
    res.status(200).json({ data: { id: req.params.spellId, updated: true } });
  } catch (err) {
    next(err);
  }
}
async function deleteCareerSpellHandler(req, res, next) {
  try {
    const ok = await deleteCareerSpell(req.params.spellId, req.params.athleteId);
    if (!ok) {
      throw new NotFoundError("Registro de carreira n\xE3o encontrado.");
    }
    await recordAuditTrail(req, {
      action: "DELETE",
      resourceTable: "athlete_career_spells",
      resourceId: req.params.spellId,
      athleteId: req.params.athleteId
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
async function listTrophiesHandler(req, res, next) {
  try {
    const trophies = await listTrophies(req.params.athleteId);
    const totalTitles = trophies.reduce((acc, t) => acc + t.titleCount, 0);
    res.status(200).json({
      data: trophies,
      summary: { totalCompetitions: trophies.length, totalTitles }
    });
  } catch (err) {
    next(err);
  }
}
async function createTrophyHandler(req, res, next) {
  try {
    const created = await createTrophy({
      ...req.body,
      athleteId: req.params.athleteId
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athlete_trophies",
      resourceId: created.id,
      athleteId: req.params.athleteId
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function deleteTrophyHandler(req, res, next) {
  try {
    const ok = await deleteTrophy(req.params.trophyId, req.params.athleteId);
    if (!ok) {
      throw new NotFoundError("Trof\xE9u n\xE3o encontrado.");
    }
    await recordAuditTrail(req, {
      action: "DELETE",
      resourceTable: "athlete_trophies",
      resourceId: req.params.trophyId,
      athleteId: req.params.athleteId
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
var init_athletesController = __esm({
  "server/controllers/athletesController.ts"() {
    init_auth();
    init_athletesRepository();
    init_careerRepository();
    init_crypto();
    init_errors();
    init_pagination();
  }
});

// server/repositories/anamnesisRepository.ts
async function listAnamnesis(athleteId, clubId, pagination) {
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.athlete_anamnesis WHERE athlete_id = $1 AND club_id = $2`,
    [athleteId, clubId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, club_id, evaluated_at, aptitude_status, aptitude_notes,
      cardiac_ergometric_cleared, ecg_echo_date, ecg_echo_summary, family_history,
      prior_surgeries, allergies, current_complaints, prevention_physio_plan,
      avg_sleep_hours::TEXT, sleep_quality_pct, school_training_routine,
      daily_hydration_liters::TEXT, recovery_protocol, evaluated_by_user_id,
      created_at, updated_at
    FROM public.athlete_anamnesis
    WHERE athlete_id = $1 AND club_id = $2
    ORDER BY evaluated_at DESC, created_at DESC
    LIMIT $3 OFFSET $4
    `,
    [athleteId, clubId, pagination.limit, pagination.offset]
  );
  const data = res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    evaluatedAt: r.evaluated_at.toISOString().slice(0, 10),
    aptitudeStatus: r.aptitude_status,
    aptitudeNotes: r.aptitude_notes,
    cardiacErgometricCleared: r.cardiac_ergometric_cleared,
    ecgEchoDate: r.ecg_echo_date ? r.ecg_echo_date.toISOString().slice(0, 10) : null,
    ecgEchoSummary: r.ecg_echo_summary,
    familyHistory: r.family_history,
    priorSurgeries: r.prior_surgeries,
    allergies: r.allergies,
    currentComplaints: r.current_complaints,
    preventionPhysioPlan: r.prevention_physio_plan,
    avgSleepHours: r.avg_sleep_hours !== null ? Number(r.avg_sleep_hours) : null,
    sleepQualityPct: r.sleep_quality_pct,
    schoolTrainingRoutine: r.school_training_routine,
    dailyHydrationLiters: r.daily_hydration_liters !== null ? Number(r.daily_hydration_liters) : null,
    recoveryProtocol: r.recovery_protocol,
    evaluatedByUserId: r.evaluated_by_user_id,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString()
  }));
  return buildPaginatedResult(data, total, pagination);
}
async function getNonClinicalReadiness(athleteId, clubId) {
  const [anamRes, injuryRes] = await Promise.all([
    dbQuery(
      `
      SELECT aptitude_status, evaluated_at, cardiac_ergometric_cleared
      FROM public.athlete_anamnesis
      WHERE athlete_id = $1 AND club_id = $2
      ORDER BY evaluated_at DESC, created_at DESC
      LIMIT 1
      `,
      [athleteId, clubId]
    ),
    dbQuery(
      `
      SELECT COUNT(*)::TEXT AS active_count
      FROM public.athlete_injuries
      WHERE athlete_id = $1 AND club_id = $2 AND discharge_status <> 'alta'
      `,
      [athleteId, clubId]
    )
  ]);
  const latest = anamRes.rows[0];
  return {
    athleteId,
    aptitudeStatus: latest?.aptitude_status ?? null,
    evaluatedAt: latest ? latest.evaluated_at.toISOString().slice(0, 10) : null,
    cardiacErgometricCleared: latest ? latest.cardiac_ergometric_cleared : null,
    activeInjuriesCount: Number(injuryRes.rows[0]?.active_count ?? 0)
  };
}
async function createAnamnesis(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_anamnesis (
      athlete_id, club_id, evaluated_at, aptitude_status, aptitude_notes,
      cardiac_ergometric_cleared, ecg_echo_date, ecg_echo_summary, family_history,
      prior_surgeries, allergies, current_complaints, prevention_physio_plan,
      avg_sleep_hours, sleep_quality_pct, school_training_routine,
      daily_hydration_liters, recovery_protocol, evaluated_by_user_id
    )
    VALUES (
      $1, $2, $3::DATE, $4::public.aptitude_status, $5,
      $6, $7::DATE, $8, $9,
      $10, $11, $12, $13,
      $14, $15, $16,
      $17, $18, $19
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.evaluatedAt,
      input.aptitudeStatus,
      input.aptitudeNotes ?? null,
      input.cardiacErgometricCleared ?? false,
      input.ecgEchoDate ?? null,
      input.ecgEchoSummary ?? null,
      input.familyHistory ?? null,
      input.priorSurgeries ?? null,
      input.allergies ?? null,
      input.currentComplaints ?? null,
      input.preventionPhysioPlan ?? null,
      input.avgSleepHours ?? null,
      input.sleepQualityPct ?? null,
      input.schoolTrainingRoutine ?? null,
      input.dailyHydrationLiters ?? null,
      input.recoveryProtocol ?? null,
      input.evaluatedByUserId
    ]
  );
  return { id: res.rows[0].id };
}
async function listInjuries(athleteId, clubId, pagination) {
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.athlete_injuries WHERE athlete_id = $1 AND club_id = $2`,
    [athleteId, clubId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, anamnesis_id, club_id, injury_description, anatomical_region,
      injury_date, days_out, discharge_status, discharge_date, clinical_notes,
      created_at, updated_at
    FROM public.athlete_injuries
    WHERE athlete_id = $1 AND club_id = $2
    ORDER BY injury_date DESC, created_at DESC
    LIMIT $3 OFFSET $4
    `,
    [athleteId, clubId, pagination.limit, pagination.offset]
  );
  const data = res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    anamnesisId: r.anamnesis_id,
    clubId: r.club_id,
    injuryDescription: r.injury_description,
    anatomicalRegion: r.anatomical_region,
    injuryDate: r.injury_date.toISOString().slice(0, 10),
    daysOut: r.days_out,
    dischargeStatus: r.discharge_status,
    dischargeDate: r.discharge_date ? r.discharge_date.toISOString().slice(0, 10) : null,
    clinicalNotes: r.clinical_notes,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString()
  }));
  return buildPaginatedResult(data, total, pagination);
}
async function createInjury(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.athlete_injuries (
      athlete_id, anamnesis_id, club_id, injury_description, anatomical_region,
      injury_date, days_out, discharge_status, discharge_date, clinical_notes, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5,
      $6::DATE, $7, $8::public.injury_discharge_status, $9::DATE, $10, $11
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.anamnesisId ?? null,
      input.clubId,
      input.injuryDescription,
      input.anatomicalRegion ?? null,
      input.injuryDate,
      input.daysOut ?? 0,
      input.dischargeStatus ?? "em_tratamento",
      input.dischargeDate ?? null,
      input.clinicalNotes ?? null,
      input.recordedByUserId
    ]
  );
  return { id: res.rows[0].id };
}
async function updateInjury(injuryId, athleteId, clubId, patch) {
  const sets = [];
  const params = [];
  if (patch.daysOut !== void 0) {
    params.push(patch.daysOut);
    sets.push(`days_out = $${params.length}`);
  }
  if (patch.dischargeStatus !== void 0) {
    params.push(patch.dischargeStatus);
    sets.push(`discharge_status = $${params.length}::public.injury_discharge_status`);
  }
  if (patch.dischargeDate !== void 0) {
    params.push(patch.dischargeDate);
    sets.push(`discharge_date = $${params.length}::DATE`);
  }
  if (patch.clinicalNotes !== void 0) {
    params.push(patch.clinicalNotes);
    sets.push(`clinical_notes = $${params.length}`);
  }
  if (sets.length === 0) return true;
  params.push(injuryId, athleteId, clubId);
  const res = await dbQuery(
    `
    UPDATE public.athlete_injuries
    SET ${sets.join(", ")}
    WHERE id = $${params.length - 2} AND athlete_id = $${params.length - 1} AND club_id = $${params.length}
    `,
    params
  );
  return (res.rowCount ?? 0) > 0;
}
var init_anamnesisRepository = __esm({
  "server/repositories/anamnesisRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/repositories/bioimpedanceRepository.ts
function mapBioRow(r) {
  const hasSegmental = r.mid_lean_kg !== null && r.mie_lean_kg !== null && r.msd_lean_kg !== null && r.mse_lean_kg !== null && r.tronco_lean_kg !== null;
  return {
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    assessedAt: r.assessed_at.toISOString(),
    equipmentName: r.equipment_name,
    fastingHours: r.fasting_hours,
    hydrationProtocol: r.hydration_protocol,
    weightKg: Number(r.weight_kg),
    bodyFatPct: Number(r.body_fat_pct),
    skeletalMuscleMassKg: Number(r.skeletal_muscle_mass_kg),
    fatFreeMassKg: r.fat_free_mass_kg !== null ? Number(r.fat_free_mass_kg) : null,
    totalBodyWaterLiters: r.total_body_water_liters !== null ? Number(r.total_body_water_liters) : null,
    totalBodyWaterPct: r.total_body_water_pct !== null ? Number(r.total_body_water_pct) : null,
    segmentalSymmetryPct: r.segmental_symmetry_pct !== null ? Number(r.segmental_symmetry_pct) : null,
    basalMetabolicRateKcal: r.basal_metabolic_rate_kcal,
    notes: r.notes,
    segmental: hasSegmental ? {
      midLeanKg: Number(r.mid_lean_kg),
      mieLeanKg: Number(r.mie_lean_kg),
      msdLeanKg: Number(r.msd_lean_kg),
      mseLeanKg: Number(r.mse_lean_kg),
      troncoLeanKg: Number(r.tronco_lean_kg),
      midFatPct: r.mid_fat_pct !== null ? Number(r.mid_fat_pct) : null,
      mieFatPct: r.mie_fat_pct !== null ? Number(r.mie_fat_pct) : null,
      msdFatPct: r.msd_fat_pct !== null ? Number(r.msd_fat_pct) : null,
      mseFatPct: r.mse_fat_pct !== null ? Number(r.mse_fat_pct) : null,
      troncoFatPct: r.tronco_fat_pct !== null ? Number(r.tronco_fat_pct) : null
    } : null,
    createdAt: r.created_at.toISOString()
  };
}
async function listBioimpedance(athleteId, clubId, pagination) {
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.bioimpedance_assessments WHERE athlete_id = $1 AND club_id = $2`,
    [athleteId, clubId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const rowsRes = await dbQuery(
    `
    SELECT
      b.id, b.athlete_id, b.club_id, b.assessed_at, b.equipment_name,
      b.fasting_hours, b.hydration_protocol,
      b.weight_kg::TEXT, b.body_fat_pct::TEXT, b.skeletal_muscle_mass_kg::TEXT,
      b.fat_free_mass_kg::TEXT, b.total_body_water_liters::TEXT,
      b.total_body_water_pct::TEXT, b.segmental_symmetry_pct::TEXT,
      b.basal_metabolic_rate_kcal, b.notes, b.created_at,
      s.mid_lean_kg::TEXT, s.mie_lean_kg::TEXT, s.msd_lean_kg::TEXT,
      s.mse_lean_kg::TEXT, s.tronco_lean_kg::TEXT,
      s.mid_fat_pct::TEXT, s.mie_fat_pct::TEXT, s.msd_fat_pct::TEXT,
      s.mse_fat_pct::TEXT, s.tronco_fat_pct::TEXT
    FROM public.bioimpedance_assessments b
    LEFT JOIN public.bioimpedance_segmental s ON s.bioimpedance_id = b.id
    WHERE b.athlete_id = $1 AND b.club_id = $2
    ORDER BY b.assessed_at DESC
    LIMIT $3 OFFSET $4
    `,
    [athleteId, clubId, pagination.limit, pagination.offset]
  );
  return buildPaginatedResult(rowsRes.rows.map(mapBioRow), total, pagination);
}
async function insertBioimpedanceWithClient(input, client) {
  const res = await dbQuery(
    `
    INSERT INTO public.bioimpedance_assessments (
      athlete_id, club_id, assessed_at, equipment_name, fasting_hours, hydration_protocol,
      weight_kg, body_fat_pct, skeletal_muscle_mass_kg, fat_free_mass_kg,
      total_body_water_liters, total_body_water_pct, segmental_symmetry_pct,
      basal_metabolic_rate_kcal, notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3::TIMESTAMPTZ, $4, $5, $6,
      $7, $8, $9, $10,
      $11, $12, $13,
      $14, $15, $16, $17
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.assessedAt,
      input.equipmentName,
      input.fastingHours ?? null,
      input.hydrationProtocol ?? null,
      input.weightKg,
      input.bodyFatPct,
      input.skeletalMuscleMassKg,
      input.fatFreeMassKg ?? null,
      input.totalBodyWaterLiters ?? null,
      input.totalBodyWaterPct ?? null,
      input.segmentalSymmetryPct ?? null,
      input.basalMetabolicRateKcal ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null
    ],
    client
  );
  const bioId = res.rows[0].id;
  await dbQuery(
    `
    INSERT INTO public.bioimpedance_segmental (
      bioimpedance_id, mid_lean_kg, mie_lean_kg, msd_lean_kg, mse_lean_kg, tronco_lean_kg,
      mid_fat_pct, mie_fat_pct, msd_fat_pct, mse_fat_pct, tronco_fat_pct
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `,
    [
      bioId,
      input.segmental.midLeanKg,
      input.segmental.mieLeanKg,
      input.segmental.msdLeanKg,
      input.segmental.mseLeanKg,
      input.segmental.troncoLeanKg,
      input.segmental.midFatPct ?? null,
      input.segmental.mieFatPct ?? null,
      input.segmental.msdFatPct ?? null,
      input.segmental.mseFatPct ?? null,
      input.segmental.troncoFatPct ?? null
    ],
    client
  );
  return { id: bioId };
}
async function createBioimpedanceWithSegmental(input) {
  return withTransaction((client) => insertBioimpedanceWithClient(input, client));
}
async function deleteBioimpedance(bioId, athleteId, clubId) {
  const res = await dbQuery(
    `DELETE FROM public.bioimpedance_assessments WHERE id = $1 AND athlete_id = $2 AND club_id = $3`,
    [bioId, athleteId, clubId]
  );
  return (res.rowCount ?? 0) > 0;
}
var init_bioimpedanceRepository = __esm({
  "server/repositories/bioimpedanceRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/controllers/clinicalController.ts
async function listBioimpedanceHandler(req, res, next) {
  try {
    const q = req.query;
    const result = await listBioimpedance(
      req.params.athleteId,
      req.clubContext.clubId,
      parsePagination(q.page, q.limit)
    );
    await recordAuditTrail(req, {
      action: "READ",
      resourceTable: "bioimpedance_assessments",
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
async function createBioimpedanceHandler(req, res, next) {
  try {
    const created = await createBioimpedanceWithSegmental({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext.clubId,
      recordedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "bioimpedance_assessments",
      resourceId: created.id,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function deleteBioimpedanceHandler(req, res, next) {
  try {
    const ok = await deleteBioimpedance(
      req.params.bioId,
      req.params.athleteId,
      req.clubContext.clubId
    );
    if (!ok) {
      throw new NotFoundError("Avalia\xE7\xE3o de bioimped\xE2ncia n\xE3o encontrada.");
    }
    await recordAuditTrail(req, {
      action: "DELETE",
      resourceTable: "bioimpedance_assessments",
      resourceId: req.params.bioId,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
async function getReadinessSummaryHandler(req, res, next) {
  try {
    const readiness = await getNonClinicalReadiness(
      req.params.athleteId,
      req.clubContext.clubId
    );
    res.status(200).json({ data: readiness });
  } catch (err) {
    next(err);
  }
}
async function listAnamnesisHandler(req, res, next) {
  try {
    const q = req.query;
    const result = await listAnamnesis(
      req.params.athleteId,
      req.clubContext.clubId,
      parsePagination(q.page, q.limit)
    );
    await recordAuditTrail(req, {
      action: "READ",
      resourceTable: "athlete_anamnesis",
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
async function createAnamnesisHandler(req, res, next) {
  try {
    const created = await createAnamnesis({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext.clubId,
      evaluatedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athlete_anamnesis",
      resourceId: created.id,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
      changesJson: { aptitudeStatus: req.body.aptitudeStatus }
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function listInjuriesHandler(req, res, next) {
  try {
    const q = req.query;
    const result = await listInjuries(
      req.params.athleteId,
      req.clubContext.clubId,
      parsePagination(q.page, q.limit)
    );
    await recordAuditTrail(req, {
      action: "READ",
      resourceTable: "athlete_injuries",
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
async function createInjuryHandler(req, res, next) {
  try {
    const created = await createInjury({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext.clubId,
      recordedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "athlete_injuries",
      resourceId: created.id,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function updateInjuryHandler(req, res, next) {
  try {
    const ok = await updateInjury(
      req.params.injuryId,
      req.params.athleteId,
      req.clubContext.clubId,
      req.body
    );
    if (!ok) {
      throw new NotFoundError("Registro de les\xE3o n\xE3o encontrado.");
    }
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "athlete_injuries",
      resourceId: req.params.injuryId,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
      changesJson: { updatedFields: Object.keys(req.body) }
    });
    res.status(200).json({ data: { id: req.params.injuryId, updated: true } });
  } catch (err) {
    next(err);
  }
}
var init_clinicalController = __esm({
  "server/controllers/clinicalController.ts"() {
    init_auth();
    init_anamnesisRepository();
    init_bioimpedanceRepository();
    init_errors();
    init_pagination();
  }
});

// server/queues/bullmq.ts
async function getSpreadsheetImportQueue() {
  if (!importQueue) {
    const { Queue: BullQueue } = await import("bullmq");
    const created = new BullQueue(SPREADSHEET_IMPORT_QUEUE, {
      connection: getBullMqConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2e3
        },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 500 }
      }
    });
    created.on("error", (err) => {
      console.warn("[BullMQ ImportQueue]", err.message);
    });
    importQueue = created;
  }
  return importQueue;
}
async function getKpiRecalculationQueue() {
  if (!kpiQueue) {
    const { Queue: BullQueue } = await import("bullmq");
    const created = new BullQueue(KPI_RECALCULATION_QUEUE, {
      connection: getBullMqConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 1e3
        },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 500 }
      }
    });
    created.on("error", (err) => {
      console.warn("[BullMQ KpiQueue]", err.message);
    });
    kpiQueue = created;
  }
  return kpiQueue;
}
async function enqueueSpreadsheetImportJob(data) {
  const queue = await getSpreadsheetImportQueue();
  const job = await queue.add(`import:${data.importType}:${data.batchId}`, data, {
    jobId: data.batchId
  });
  return job.id ?? data.batchId;
}
async function enqueueKpiRecalculationJob(data) {
  const queue = await getKpiRecalculationQueue();
  const job = await queue.add(`recalc:${data.clubId}`, data);
  return job.id ?? `${data.clubId}:${Date.now()}`;
}
var SPREADSHEET_IMPORT_QUEUE, KPI_RECALCULATION_QUEUE, importQueue, kpiQueue;
var init_bullmq = __esm({
  "server/queues/bullmq.ts"() {
    init_redis();
    SPREADSHEET_IMPORT_QUEUE = "spreadsheet-import";
    KPI_RECALCULATION_QUEUE = "kpi-recalculation";
    importQueue = null;
    kpiQueue = null;
  }
});

// server/repositories/importsRepository.ts
function mapBatchRow(r) {
  return {
    id: r.id,
    clubId: r.club_id,
    uploadedByUserId: r.uploaded_by_user_id,
    importType: r.import_type,
    status: r.status,
    bullmqJobId: r.bullmq_job_id,
    originalFilename: r.original_filename,
    storageKey: r.storage_key,
    fileSha256: r.file_sha256,
    totalRows: r.total_rows,
    processedRows: r.processed_rows,
    insertedRows: r.inserted_rows,
    updatedRows: r.updated_rows,
    errorRows: r.error_rows,
    startedAt: r.started_at ? r.started_at.toISOString() : null,
    finishedAt: r.finished_at ? r.finished_at.toISOString() : null,
    summaryJson: r.summary_json,
    createdAt: r.created_at.toISOString()
  };
}
async function createImportBatch(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.import_batches (
      club_id, uploaded_by_user_id, import_type, status,
      original_filename, storage_key, file_sha256
    )
    VALUES ($1, $2, $3::public.import_type, 'enfileirado', $4, $5, $6)
    RETURNING *
    `,
    [
      input.clubId,
      input.uploadedByUserId,
      input.importType,
      input.originalFilename,
      input.storageKey,
      input.fileSha256
    ]
  );
  return mapBatchRow(res.rows[0]);
}
async function attachBullMqJobId(batchId, jobId) {
  await dbQuery(`UPDATE public.import_batches SET bullmq_job_id = $2 WHERE id = $1`, [
    batchId,
    jobId
  ]);
}
async function findImportBatchById(batchId, clubId) {
  const res = await dbQuery(
    `SELECT * FROM public.import_batches WHERE id = $1 AND club_id = $2 LIMIT 1`,
    [batchId, clubId]
  );
  return res.rows[0] ? mapBatchRow(res.rows[0]) : null;
}
async function listImportBatchesByClub(clubId, pagination, importType) {
  const params = [clubId];
  let typeClause = "";
  if (importType) {
    params.push(importType);
    typeClause = `AND import_type = $2::public.import_type`;
  }
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.import_batches WHERE club_id = $1 ${typeClause}`,
    params
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery(
    `
    SELECT * FROM public.import_batches
    WHERE club_id = $1 ${typeClause}
    ORDER BY created_at DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams
  );
  return buildPaginatedResult(rowsRes.rows.map(mapBatchRow), total, pagination);
}
async function listImportBatchErrors(batchId, pagination) {
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.import_row_errors WHERE batch_id = $1`,
    [batchId]
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const rowsRes = await dbQuery(
    `
    SELECT id, batch_id, row_number, raw_payload, error_code, error_message, created_at
    FROM public.import_row_errors
    WHERE batch_id = $1
    ORDER BY row_number ASC
    LIMIT $2 OFFSET $3
    `,
    [batchId, pagination.limit, pagination.offset]
  );
  const data = rowsRes.rows.map((r) => ({
    id: r.id,
    batchId: r.batch_id,
    rowNumber: r.row_number,
    rawPayload: r.raw_payload,
    errorCode: r.error_code,
    errorMessage: r.error_message,
    createdAt: r.created_at.toISOString()
  }));
  return buildPaginatedResult(data, total, pagination);
}
var init_importsRepository = __esm({
  "server/repositories/importsRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/services/importService.ts
async function submitSpreadsheetImport(params) {
  const lower = params.originalFilename.toLowerCase();
  if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
    throw new ValidationError("Arquivo inv\xE1lido. Apenas planilhas .csv ou .xlsx s\xE3o aceitas.");
  }
  const fileSha256 = sha256Hex(params.fileBuffer);
  const safeName = params.originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `imports/${params.clubId}/${Date.now()}-${safeName}`;
  const batch = await createImportBatch({
    clubId: params.clubId,
    uploadedByUserId: params.uploadedByUserId,
    importType: params.importType,
    originalFilename: safeName,
    storageKey,
    fileSha256
  });
  const jobId = await enqueueSpreadsheetImportJob({
    batchId: batch.id,
    clubId: params.clubId,
    uploadedByUserId: params.uploadedByUserId,
    importType: params.importType,
    originalFilename: safeName,
    fileBase64: params.fileBuffer.toString("base64"),
    requestId: params.requestId ?? null
  });
  await attachBullMqJobId(batch.id, jobId);
  return {
    ...batch,
    bullmqJobId: jobId
  };
}
async function getImportBatch(batchId, clubId) {
  const batch = await findImportBatchById(batchId, clubId);
  if (!batch) {
    throw new NotFoundError("Lote de importa\xE7\xE3o n\xE3o encontrado.", "IMPORT_BATCH_NOT_FOUND");
  }
  return batch;
}
async function listClubImportBatches(clubId, pagination, importType) {
  return listImportBatchesByClub(clubId, pagination, importType);
}
async function getImportBatchRowErrors(batchId, clubId, pagination) {
  const batch = await findImportBatchById(batchId, clubId);
  if (!batch) {
    throw new NotFoundError("Lote de importa\xE7\xE3o n\xE3o encontrado.", "IMPORT_BATCH_NOT_FOUND");
  }
  return listImportBatchErrors(batch.id, pagination);
}
async function triggerClubKpiRecalculation(params) {
  const jobId = await enqueueKpiRecalculationJob({
    clubId: params.clubId,
    athleteIds: params.athleteId ? [params.athleteId] : void 0,
    reason: params.reason ?? "manual_api_trigger",
    triggeredByUserId: params.triggeredByUserId
  });
  return { jobId };
}
var init_importService = __esm({
  "server/services/importService.ts"() {
    init_bullmq();
    init_importsRepository();
    init_crypto();
    init_errors();
  }
});

// server/controllers/operationsController.ts
async function healthCheckHandler(_req, res, next) {
  try {
    const [postgres, redis] = await Promise.all([checkPostgresHealth(), checkRedisHealth()]);
    const isHealthy = postgres === "up" && redis === "up";
    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? "healthy" : "degraded",
      services: {
        postgres,
        redis
      },
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch (err) {
    next(err);
  }
}
async function statusCheckHandler(_req, res, next) {
  try {
    const [postgres, redis] = await Promise.all([checkPostgresHealth(), checkRedisHealth()]);
    const isHealthy = postgres === "up" && redis === "up";
    res.status(200).json({
      status: isHealthy ? "healthy" : "degraded",
      services: {
        postgres,
        redis
      },
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch (err) {
    next(err);
  }
}
async function uploadImportHandler(req, res, next) {
  try {
    if (!req.file) {
      throw new ValidationError("Arquivo de planilha (.csv ou .xlsx) \xE9 obrigat\xF3rio no campo file.");
    }
    const body = req.body;
    const batch = await submitSpreadsheetImport({
      clubId: req.clubContext.clubId,
      uploadedByUserId: req.authUser.id,
      importType: body.importType,
      originalFilename: req.file.originalname,
      fileBuffer: req.file.buffer,
      requestId: req.ctx?.requestId ?? null
    });
    await recordAuditTrail(req, {
      action: "IMPORT",
      resourceTable: "import_batches",
      resourceId: batch.id,
      changesJson: {
        importType: body.importType,
        originalFilename: batch.originalFilename,
        status: batch.status
      }
    });
    res.status(202).json({ data: batch });
  } catch (err) {
    next(err);
  }
}
async function listImportBatchesHandler(req, res, next) {
  try {
    const q = req.query;
    const result = await listClubImportBatches(
      req.clubContext.clubId,
      parsePagination(q.page, q.limit),
      q.importType
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
async function getImportBatchHandler(req, res, next) {
  try {
    const batch = await getImportBatch(req.params.batchId, req.clubContext.clubId);
    res.status(200).json({ data: batch });
  } catch (err) {
    next(err);
  }
}
async function getImportBatchErrorsHandler(req, res, next) {
  try {
    const q = req.query;
    const errors = await getImportBatchRowErrors(
      req.params.batchId,
      req.clubContext.clubId,
      parsePagination(q.page, q.limit)
    );
    res.status(200).json(errors);
  } catch (err) {
    next(err);
  }
}
async function recalculateAnalyticsHandler(req, res, next) {
  try {
    const body = req.body;
    const result = await triggerClubKpiRecalculation({
      clubId: req.clubContext.clubId,
      athleteId: body.athleteId,
      reason: body.reason,
      triggeredByUserId: req.authUser.id
    });
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
}
async function listAuditLogsHandler(req, res, next) {
  try {
    const q = req.query;
    const result = await listAuditLogs(
      {
        clubId: req.clubContext.clubId,
        athleteId: q.athleteId,
        sensitiveHealthOnly: q.sensitiveHealthOnly,
        action: q.action,
        fromDate: q.fromDate,
        toDate: q.toDate
      },
      parsePagination(q.page, q.limit)
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
var init_operationsController = __esm({
  "server/controllers/operationsController.ts"() {
    init_redis();
    init_pool();
    init_auth();
    init_auditRepository();
    init_importService();
    init_errors();
    init_pagination();
  }
});

// server/repositories/growthRepository.ts
function mapGrowthRow(r) {
  const pendingFields = [];
  if (!r.assessed_at) pendingFields.push("assessed_at");
  if (r.weight_kg === null) pendingFields.push("weight_kg");
  if (r.tanner_stage === null) pendingFields.push("tanner_stage");
  if (!r.responsible_professional) pendingFields.push("responsible_professional");
  return {
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    recordType: r.record_type,
    assessedAt: r.assessed_at ? r.assessed_at.toISOString().slice(0, 10) : null,
    isDatePending: r.is_date_pending,
    ageChronologicalYears: r.age_chronological_years !== null ? Number(r.age_chronological_years) : null,
    heightCm: r.height_cm !== null ? Number(r.height_cm) : null,
    weightKg: r.weight_kg !== null ? Number(r.weight_kg) : null,
    tannerStage: r.tanner_stage,
    responsibleProfessional: r.responsible_professional,
    escanometriaMidCm: r.escanometria_mid_cm !== null ? Number(r.escanometria_mid_cm) : null,
    escanometriaMieCm: r.escanometria_mie_cm !== null ? Number(r.escanometria_mie_cm) : null,
    escanometriaDiffCm: r.escanometria_diff_cm !== null ? Number(r.escanometria_diff_cm) : null,
    boneAgeMethod: r.bone_age_method,
    boneAgeMinYears: r.bone_age_min_years !== null ? Number(r.bone_age_min_years) : null,
    boneAgeMaxYears: r.bone_age_max_years !== null ? Number(r.bone_age_max_years) : null,
    boneAgeAvgYears: r.bone_age_avg_years !== null ? Number(r.bone_age_avg_years) : null,
    reportDocumentId: r.report_document_id,
    notes: r.notes,
    pendingFields,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString()
  };
}
async function listGrowthAssessments(filter, pagination) {
  const conditions = ["athlete_id = $1", "club_id = $2"];
  const params = [filter.athleteId, filter.clubId];
  if (filter.recordType) {
    params.push(filter.recordType);
    conditions.push(`record_type = $${params.length}::public.growth_record_type`);
  }
  if (filter.pendingOnly) {
    conditions.push(
      "(assessed_at IS NULL OR weight_kg IS NULL OR tanner_stage IS NULL OR responsible_professional IS NULL)"
    );
  }
  const whereClause = conditions.join(" AND ");
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.growth_assessments WHERE ${whereClause}`,
    params
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery(
    `
    SELECT
      id, athlete_id, club_id, record_type, assessed_at, is_date_pending,
      age_chronological_years::TEXT, height_cm::TEXT, weight_kg::TEXT, tanner_stage,
      responsible_professional, escanometria_mid_cm::TEXT, escanometria_mie_cm::TEXT,
      escanometria_diff_cm::TEXT, bone_age_method, bone_age_min_years::TEXT,
      bone_age_max_years::TEXT, bone_age_avg_years::TEXT, report_document_id,
      notes, created_at, updated_at
    FROM public.growth_assessments
    WHERE ${whereClause}
    ORDER BY assessed_at DESC NULLS FIRST, created_at DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams
  );
  return buildPaginatedResult(rowsRes.rows.map(mapGrowthRow), total, pagination);
}
async function getGrowthGovernanceSummary(athleteId, clubId) {
  const res = await dbQuery(
    `
    SELECT
      athlete_id,
      total_growth_records::TEXT,
      pending_date_records::TEXT,
      pending_weight_records::TEXT,
      pending_tanner_records::TEXT,
      pending_professional_records::TEXT,
      initial_recorded_height_cm::TEXT,
      max_recorded_height_cm::TEXT
    FROM public.v_athlete_growth_governance
    WHERE athlete_id = $1 AND club_id = $2
    LIMIT 1
    `,
    [athleteId, clubId]
  );
  const r = res.rows[0];
  if (!r) {
    return {
      athleteId,
      totalGrowthRecords: 0,
      pendingDateRecords: 0,
      pendingWeightRecords: 0,
      pendingTannerRecords: 0,
      pendingProfessionalRecords: 0,
      initialRecordedHeightCm: null,
      maxRecordedHeightCm: null,
      heightGainCm: null
    };
  }
  const initialHeight = r.initial_recorded_height_cm !== null ? Number(r.initial_recorded_height_cm) : null;
  const maxHeight = r.max_recorded_height_cm !== null ? Number(r.max_recorded_height_cm) : null;
  return {
    athleteId,
    totalGrowthRecords: Number(r.total_growth_records),
    pendingDateRecords: Number(r.pending_date_records),
    pendingWeightRecords: Number(r.pending_weight_records),
    pendingTannerRecords: Number(r.pending_tanner_records),
    pendingProfessionalRecords: Number(r.pending_professional_records),
    initialRecordedHeightCm: initialHeight,
    maxRecordedHeightCm: maxHeight,
    heightGainCm: initialHeight !== null && maxHeight !== null ? Number((maxHeight - initialHeight).toFixed(2)) : null
  };
}
async function createGrowthAssessment(input, client) {
  const res = await dbQuery(
    `
    INSERT INTO public.growth_assessments (
      athlete_id, club_id, record_type, assessed_at, age_chronological_years,
      height_cm, weight_kg, tanner_stage, responsible_professional,
      escanometria_mid_cm, escanometria_mie_cm,
      bone_age_method, bone_age_min_years, bone_age_max_years,
      report_document_id, notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3::public.growth_record_type, $4::DATE, $5,
      $6, $7, $8, $9,
      $10, $11,
      $12, $13, $14,
      $15, $16, $17, $18
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.recordType,
      input.assessedAt ?? null,
      input.ageChronologicalYears ?? null,
      input.heightCm ?? null,
      input.weightKg ?? null,
      input.tannerStage ?? null,
      input.responsibleProfessional ?? null,
      input.escanometriaMidCm ?? null,
      input.escanometriaMieCm ?? null,
      input.boneAgeMethod ?? null,
      input.boneAgeMinYears ?? null,
      input.boneAgeMaxYears ?? null,
      input.reportDocumentId ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null
    ],
    client
  );
  return { id: res.rows[0].id };
}
async function updateGrowthAssessment(assessmentId, athleteId, clubId, patch) {
  const fieldMap = [
    ["recordType", "record_type", "::public.growth_record_type"],
    ["assessedAt", "assessed_at", "::DATE"],
    ["ageChronologicalYears", "age_chronological_years"],
    ["heightCm", "height_cm"],
    ["weightKg", "weight_kg"],
    ["tannerStage", "tanner_stage"],
    ["responsibleProfessional", "responsible_professional"],
    ["escanometriaMidCm", "escanometria_mid_cm"],
    ["escanometriaMieCm", "escanometria_mie_cm"],
    ["boneAgeMethod", "bone_age_method"],
    ["boneAgeMinYears", "bone_age_min_years"],
    ["boneAgeMaxYears", "bone_age_max_years"],
    ["reportDocumentId", "report_document_id"],
    ["notes", "notes"]
  ];
  const sets = [];
  const params = [];
  for (const [k, col, cast] of fieldMap) {
    if (patch[k] !== void 0) {
      params.push(patch[k]);
      sets.push(`${col} = $${params.length}${cast ?? ""}`);
    }
  }
  if (sets.length === 0) return true;
  params.push(assessmentId, athleteId, clubId);
  const res = await dbQuery(
    `
    UPDATE public.growth_assessments
    SET ${sets.join(", ")}
    WHERE id = $${params.length - 2} AND athlete_id = $${params.length - 1} AND club_id = $${params.length}
    `,
    params
  );
  return (res.rowCount ?? 0) > 0;
}
var init_growthRepository = __esm({
  "server/repositories/growthRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/services/growthService.ts
async function listAthleteGrowthRecords(filter, pagination) {
  return listGrowthAssessments(filter, pagination);
}
async function getCachedGrowthGovernance(athleteId, clubId) {
  const epoch = await getClubKpiEpoch(clubId);
  const cacheKey = `kpi:club:${clubId}:e:${epoch}:athlete:${athleteId}:growth:gov`;
  const cached = await getCachedJson(cacheKey);
  if (cached) {
    return cached;
  }
  const summary = await getGrowthGovernanceSummary(athleteId, clubId);
  await setCachedJson(cacheKey, summary, 300);
  return summary;
}
async function registerGrowthAssessment(input) {
  const created = await createGrowthAssessment(input);
  await bumpClubKpiEpoch(input.clubId);
  await enqueueKpiRecalculationJob({
    clubId: input.clubId,
    athleteIds: [input.athleteId],
    reason: `growth_created:${created.id}`,
    triggeredByUserId: input.recordedByUserId ?? null
  }).catch(() => void 0);
  return created;
}
async function patchGrowthAssessment(assessmentId, athleteId, clubId, patch) {
  const updated = await updateGrowthAssessment(assessmentId, athleteId, clubId, patch);
  if (!updated) {
    throw new NotFoundError(
      "Registro de crescimento ou matura\xE7\xE3o n\xE3o encontrado.",
      "GROWTH_RECORD_NOT_FOUND"
    );
  }
  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [athleteId],
    reason: `growth_updated:${assessmentId}`
  }).catch(() => void 0);
}
var init_growthService = __esm({
  "server/services/growthService.ts"() {
    init_redis();
    init_bullmq();
    init_growthRepository();
    init_errors();
  }
});

// server/repositories/scoutRepository.ts
function mapMatchRow(r) {
  return {
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    categoryId: r.category_id,
    teamPlayedName: r.team_played_name,
    matchDate: r.match_date.toISOString().slice(0, 10),
    seasonYear: r.season_year,
    competitionName: r.competition_name,
    matchContext: r.match_context,
    matchPhase: r.match_phase,
    isKnockout: r.is_knockout,
    opponentName: r.opponent_name,
    goalsFor: r.goals_for,
    goalsAgainst: r.goals_against,
    matchResult: r.match_result,
    isAggregated: r.is_aggregated,
    aggregatedMatchCount: r.aggregated_match_count,
    isWo: r.is_wo,
    woReason: r.wo_reason,
    minutesPlayed: r.minutes_played,
    isStarter: r.is_starter,
    positionPlayed: r.position_played,
    scoutRating: r.scout_rating !== null ? Number(r.scout_rating) : null,
    goals: r.goals,
    assists: r.assists,
    goalContributions: r.goals + r.assists,
    xg: r.xg !== null ? Number(r.xg) : null,
    xgot: r.xgot !== null ? Number(r.xgot) : null,
    xa: r.xa !== null ? Number(r.xa) : null,
    shotsTotal: r.shots_total,
    shotsOnTarget: r.shots_on_target,
    touches: r.touches,
    chancesCreated: r.chances_created,
    aerialDuelsWon: r.aerial_duels_won,
    defensiveActions: r.defensive_actions,
    dribblesAttempted: r.dribbles_attempted,
    dribblesCompleted: r.dribbles_completed,
    notes: r.notes,
    sourceImportBatchId: r.source_import_batch_id,
    createdAt: r.created_at.toISOString()
  };
}
async function listMatchesScout(filter, pagination) {
  const conditions = ["athlete_id = $1", "club_id = $2"];
  const params = [filter.athleteId, filter.clubId];
  if (filter.seasonYear !== void 0) {
    params.push(filter.seasonYear);
    conditions.push(`season_year = $${params.length}`);
  }
  if (filter.categoryId) {
    params.push(filter.categoryId);
    conditions.push(`category_id = $${params.length}`);
  }
  if (filter.teamPlayedName) {
    params.push(filter.teamPlayedName);
    conditions.push(`team_played_name = $${params.length}`);
  }
  if (filter.competitionName) {
    params.push(filter.competitionName);
    conditions.push(`competition_name = $${params.length}`);
  }
  if (filter.matchContext) {
    params.push(filter.matchContext);
    conditions.push(`match_context = $${params.length}::public.match_context`);
  }
  if (filter.matchPhase) {
    params.push(filter.matchPhase);
    conditions.push(`match_phase = $${params.length}::public.match_phase`);
  }
  if (filter.isKnockout !== void 0) {
    params.push(filter.isKnockout);
    conditions.push(`is_knockout = $${params.length}`);
  }
  if (filter.isWo !== void 0) {
    params.push(filter.isWo);
    conditions.push(`is_wo = $${params.length}`);
  }
  if (filter.isAggregated !== void 0) {
    params.push(filter.isAggregated);
    conditions.push(`is_aggregated = $${params.length}`);
  }
  if (filter.fromDate) {
    params.push(filter.fromDate);
    conditions.push(`match_date >= $${params.length}::DATE`);
  }
  if (filter.toDate) {
    params.push(filter.toDate);
    conditions.push(`match_date <= $${params.length}::DATE`);
  }
  const whereClause = conditions.join(" AND ");
  const countRes = await dbQuery(
    `SELECT COUNT(*)::TEXT AS total FROM public.matches_scout WHERE ${whereClause}`,
    params
  );
  const total = Number(countRes.rows[0]?.total ?? 0);
  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery(
    `
    SELECT
      id, athlete_id, club_id, category_id, team_played_name, match_date, season_year,
      competition_name, match_context, match_phase, is_knockout, opponent_name,
      goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
      is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating::TEXT,
      goals, assists, xg::TEXT, xgot::TEXT, xa::TEXT, shots_total, shots_on_target,
      touches, chances_created, aerial_duels_won, defensive_actions,
      dribbles_attempted, dribbles_completed, notes, source_import_batch_id, created_at
    FROM public.matches_scout
    WHERE ${whereClause}
    ORDER BY match_date DESC, created_at DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams
  );
  return buildPaginatedResult(rowsRes.rows.map(mapMatchRow), total, pagination);
}
async function findMatchScoutById(matchId, clubId) {
  const res = await dbQuery(
    `
    SELECT
      id, athlete_id, club_id, category_id, team_played_name, match_date, season_year,
      competition_name, match_context, match_phase, is_knockout, opponent_name,
      goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
      is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating::TEXT,
      goals, assists, xg::TEXT, xgot::TEXT, xa::TEXT, shots_total, shots_on_target,
      touches, chances_created, aerial_duels_won, defensive_actions,
      dribbles_attempted, dribbles_completed, notes, source_import_batch_id, created_at
    FROM public.matches_scout
    WHERE id = $1 AND club_id = $2
    LIMIT 1
    `,
    [matchId, clubId]
  );
  return res.rows[0] ? mapMatchRow(res.rows[0]) : null;
}
async function createMatchScout(input, client) {
  const isWo = input.isWo ?? false;
  const isAggregated = input.isAggregated ?? false;
  const aggregatedCount = isAggregated ? input.aggregatedMatchCount ?? 2 : 1;
  const res = await dbQuery(
    `
    INSERT INTO public.matches_scout (
      athlete_id, club_id, category_id, team_played_name, match_date, season_year,
      competition_name, match_context, match_phase, is_knockout, opponent_name,
      goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
      is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating,
      goals, assists, xg, xgot, xa, shots_total, shots_on_target,
      touches, chances_created, aerial_duels_won, defensive_actions,
      dribbles_attempted, dribbles_completed, notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5::DATE, $6,
      $7, $8::public.match_context, $9::public.match_phase, $10, $11,
      $12, $13, $14::public.match_outcome, $15, $16,
      $17, $18, $19, $20, $21::public.tactical_position, $22,
      $23, $24, $25, $26, $27, $28, $29,
      $30, $31, $32, $33,
      $34, $35, $36, $37, $38
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.categoryId ?? null,
      input.teamPlayedName,
      input.matchDate,
      input.seasonYear,
      input.competitionName,
      input.matchContext,
      input.matchPhase,
      input.isKnockout,
      input.opponentName,
      input.goalsFor ?? null,
      input.goalsAgainst ?? null,
      isWo ? "WO" : input.matchResult ?? null,
      isAggregated,
      aggregatedCount,
      isWo,
      input.woReason ?? null,
      isWo ? 0 : input.minutesPlayed ?? 0,
      input.isStarter ?? true,
      input.positionPlayed ?? null,
      input.scoutRating ?? null,
      input.goals ?? 0,
      input.assists ?? 0,
      input.xg ?? null,
      input.xgot ?? null,
      input.xa ?? null,
      input.shotsTotal ?? 0,
      input.shotsOnTarget ?? 0,
      input.touches ?? null,
      input.chancesCreated ?? null,
      input.aerialDuelsWon ?? null,
      input.defensiveActions ?? null,
      input.dribblesAttempted ?? null,
      input.dribblesCompleted ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null
    ],
    client
  );
  return { id: res.rows[0].id };
}
async function deleteMatchScout(matchId, clubId) {
  const res = await dbQuery(
    `DELETE FROM public.matches_scout WHERE id = $1 AND club_id = $2`,
    [matchId, clubId]
  );
  return (res.rowCount ?? 0) > 0;
}
async function listFinishingEventsByMatch(matchScoutId) {
  const res = await dbQuery(
    `
    SELECT
      id, match_scout_id, athlete_id, minute_of_match, extra_minute,
      finishing_type, pitch_zone, shooting_leg, outcome,
      pitch_x::TEXT, pitch_y::TEXT, goal_target_x::TEXT, goal_target_y::TEXT,
      xg::TEXT, xgot::TEXT, notes, created_at
    FROM public.match_finishing_events
    WHERE match_scout_id = $1
    ORDER BY minute_of_match ASC NULLS LAST, extra_minute ASC, created_at ASC
    `,
    [matchScoutId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    matchScoutId: r.match_scout_id,
    athleteId: r.athlete_id,
    minuteOfMatch: r.minute_of_match,
    extraMinute: r.extra_minute,
    finishingType: r.finishing_type,
    pitchZone: r.pitch_zone,
    shootingLeg: r.shooting_leg,
    outcome: r.outcome,
    pitchX: r.pitch_x !== null ? Number(r.pitch_x) : null,
    pitchY: r.pitch_y !== null ? Number(r.pitch_y) : null,
    goalTargetX: r.goal_target_x !== null ? Number(r.goal_target_x) : null,
    goalTargetY: r.goal_target_y !== null ? Number(r.goal_target_y) : null,
    xg: r.xg !== null ? Number(r.xg) : null,
    xgot: r.xgot !== null ? Number(r.xgot) : null,
    notes: r.notes,
    createdAt: r.created_at.toISOString()
  }));
}
async function createFinishingEvent(input) {
  const res = await dbQuery(
    `
    INSERT INTO public.match_finishing_events (
      match_scout_id, athlete_id, minute_of_match, extra_minute,
      finishing_type, pitch_zone, shooting_leg, outcome,
      pitch_x, pitch_y, goal_target_x, goal_target_y, xg, xgot, notes
    )
    VALUES (
      $1, $2, $3, $4,
      $5::public.finishing_type, $6::public.pitch_zone, $7::public.shooting_leg, $8::public.shot_outcome,
      $9, $10, $11, $12, $13, $14, $15
    )
    RETURNING id
    `,
    [
      input.matchScoutId,
      input.athleteId,
      input.minuteOfMatch ?? null,
      input.extraMinute ?? 0,
      input.finishingType,
      input.pitchZone,
      input.shootingLeg,
      input.outcome,
      input.pitchX ?? null,
      input.pitchY ?? null,
      input.goalTargetX ?? null,
      input.goalTargetY ?? null,
      input.xg ?? null,
      input.xgot ?? null,
      input.notes ?? null
    ]
  );
  return { id: res.rows[0].id };
}
async function deleteFinishingEvent(eventId, matchScoutId) {
  const res = await dbQuery(
    `DELETE FROM public.match_finishing_events WHERE id = $1 AND match_scout_id = $2`,
    [eventId, matchScoutId]
  );
  return (res.rowCount ?? 0) > 0;
}
async function getAthleteScoutMetrics(athleteId, clubId, filters) {
  const conditions = ["ms.athlete_id = $1", "ms.club_id = $2"];
  const params = [athleteId, clubId];
  if (filters?.seasonYear !== void 0) {
    params.push(filters.seasonYear);
    conditions.push(`ms.season_year = $${params.length}`);
  }
  if (filters?.categoryId) {
    params.push(filters.categoryId);
    conditions.push(`ms.category_id = $${params.length}`);
  }
  if (filters?.teamPlayedName) {
    params.push(filters.teamPlayedName);
    conditions.push(`ms.team_played_name = $${params.length}`);
  }
  if (filters?.competitionName) {
    params.push(filters.competitionName);
    conditions.push(`ms.competition_name = $${params.length}`);
  }
  if (filters?.matchContext) {
    params.push(filters.matchContext);
    conditions.push(`ms.match_context = $${params.length}::public.match_context`);
  }
  if (filters?.isKnockout !== void 0) {
    params.push(filters.isKnockout);
    conditions.push(`ms.is_knockout = $${params.length}`);
  }
  if (filters?.fromDate) {
    params.push(filters.fromDate);
    conditions.push(`ms.match_date >= $${params.length}::DATE`);
  }
  if (filters?.toDate) {
    params.push(filters.toDate);
    conditions.push(`ms.match_date <= $${params.length}::DATE`);
  }
  const whereClause = conditions.join(" AND ");
  const summaryRes = await dbQuery(
    `
    SELECT
      COUNT(*)::TEXT AS scout_entries_count,
      COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS real_matches_played,
      COUNT(*) FILTER (WHERE ms.is_aggregated = TRUE)::TEXT AS aggregated_entries_count,
      COUNT(*) FILTER (WHERE ms.is_wo = TRUE)::TEXT AS wo_entries_count,
      COALESCE(SUM(ms.minutes_played), 0)::TEXT AS minutes_played,
      COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
      COALESCE(SUM(ms.assists), 0)::TEXT AS assists,
      COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE)::TEXT AS wins_with_score,
      COUNT(*) FILTER (WHERE ms.match_result = 'E' AND ms.is_wo = FALSE)::TEXT AS draws_with_score,
      COUNT(*) FILTER (WHERE ms.match_result = 'D' AND ms.is_wo = FALSE)::TEXT AS losses_with_score,
      CASE
        WHEN COUNT(*) FILTER (WHERE ms.match_result IN ('V', 'E', 'D') AND ms.is_wo = FALSE) > 0
        THEN ROUND(
          (
            (
              COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE) * 3.0 +
              COUNT(*) FILTER (WHERE ms.match_result = 'E' AND ms.is_wo = FALSE) * 1.0
            ) /
            (COUNT(*) FILTER (WHERE ms.match_result IN ('V', 'E', 'D') AND ms.is_wo = FALSE) * 3.0)
          ) * 100.0,
          1
        )::TEXT
        ELSE NULL
      END AS points_efficiency_pct,
      ROUND(AVG(ms.scout_rating) FILTER (WHERE ms.scout_rating IS NOT NULL), 2)::TEXT AS avg_scout_rating,
      COALESCE(SUM(ms.xg), 0)::TEXT AS total_xg,
      COALESCE(SUM(ms.xgot), 0)::TEXT AS total_xgot,
      COALESCE(SUM(ms.xa), 0)::TEXT AS total_xa,
      COALESCE(SUM(ms.shots_total), 0)::TEXT AS shots_total,
      COALESCE(SUM(ms.shots_on_target), 0)::TEXT AS shots_on_target
    FROM public.matches_scout ms
    WHERE ${whereClause}
    `,
    params
  );
  const s = summaryRes.rows[0];
  const shotsTotal = Number(s?.shots_total ?? 0);
  const shotsOnTarget = Number(s?.shots_on_target ?? 0);
  const goals = Number(s?.goals ?? 0);
  const assists = Number(s?.assists ?? 0);
  const [
    facetsRes,
    byTeamRes,
    byMonthRes,
    byKnockoutRes,
    byTypeRes,
    byZoneRes,
    byLegRes,
    byOutcomeRes,
    pointsRes
  ] = await Promise.all([
    dbQuery(
      `
      SELECT
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT team_played_name ORDER BY team_played_name), NULL) AS teams,
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT competition_name ORDER BY competition_name), NULL) AS competitions,
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT season_year ORDER BY season_year DESC), NULL) AS seasons
      FROM public.matches_scout
      WHERE athlete_id = $1 AND club_id = $2
      `,
      [athleteId, clubId]
    ),
    dbQuery(
      `
      SELECT
        ms.team_played_name,
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists
      FROM public.matches_scout ms
      WHERE ${whereClause}
      GROUP BY ms.team_played_name
      ORDER BY (COALESCE(SUM(ms.goals), 0) + COALESCE(SUM(ms.assists), 0)) DESC, ms.team_played_name ASC
      `,
      params
    ),
    dbQuery(
      `
      SELECT
        TO_CHAR(DATE_TRUNC('month', ms.match_date), 'YYYY-MM') AS month_key,
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists
      FROM public.matches_scout ms
      WHERE ${whereClause}
      GROUP BY DATE_TRUNC('month', ms.match_date)
      ORDER BY DATE_TRUNC('month', ms.match_date) ASC
      `,
      params
    ),
    dbQuery(
      `
      SELECT
        ms.match_phase,
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists,
        COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE)::TEXT AS wins
      FROM public.matches_scout ms
      WHERE ${whereClause} AND ms.is_knockout = TRUE
      GROUP BY ms.match_phase
      ORDER BY ms.match_phase ASC
      `,
      params
    ),
    dbQuery(
      `
      SELECT
        fe.finishing_type AS key,
        COUNT(*)::TEXT AS total,
        COUNT(*) FILTER (WHERE fe.outcome = 'gol')::TEXT AS goals,
        COUNT(*) FILTER (WHERE fe.outcome IN ('gol', 'no_gol'))::TEXT AS on_target
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.finishing_type
      ORDER BY COUNT(*) DESC
      `,
      params
    ),
    dbQuery(
      `
      SELECT
        fe.pitch_zone AS key,
        COUNT(*)::TEXT AS total,
        COUNT(*) FILTER (WHERE fe.outcome = 'gol')::TEXT AS goals
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.pitch_zone
      ORDER BY COUNT(*) DESC
      `,
      params
    ),
    dbQuery(
      `
      SELECT
        fe.shooting_leg AS key,
        COUNT(*)::TEXT AS total,
        COUNT(*) FILTER (WHERE fe.outcome = 'gol')::TEXT AS goals
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.shooting_leg
      ORDER BY COUNT(*) DESC
      `,
      params
    ),
    dbQuery(
      `
      SELECT fe.outcome AS key, COUNT(*)::TEXT AS total
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.outcome
      ORDER BY COUNT(*) DESC
      `,
      params
    ),
    dbQuery(
      `
      SELECT
        fe.id,
        fe.pitch_x::TEXT,
        fe.pitch_y::TEXT,
        fe.outcome,
        fe.finishing_type,
        fe.shooting_leg,
        fe.xg::TEXT
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause} AND fe.pitch_x IS NOT NULL AND fe.pitch_y IS NOT NULL
      ORDER BY fe.created_at DESC
      LIMIT 300
      `,
      params
    )
  ]);
  const facets = facetsRes.rows[0];
  return {
    athleteId,
    seasonYear: filters?.seasonYear ?? null,
    scoutEntriesCount: Number(s?.scout_entries_count ?? 0),
    realMatchesPlayed: Number(s?.real_matches_played ?? 0),
    aggregatedEntriesCount: Number(s?.aggregated_entries_count ?? 0),
    woEntriesCount: Number(s?.wo_entries_count ?? 0),
    minutesPlayed: Number(s?.minutes_played ?? 0),
    goals,
    assists,
    goalContributions: goals + assists,
    winsWithScore: Number(s?.wins_with_score ?? 0),
    drawsWithScore: Number(s?.draws_with_score ?? 0),
    lossesWithScore: Number(s?.losses_with_score ?? 0),
    pointsEfficiencyPct: s?.points_efficiency_pct !== null && s?.points_efficiency_pct !== void 0 ? Number(s.points_efficiency_pct) : null,
    avgScoutRating: s?.avg_scout_rating !== null && s?.avg_scout_rating !== void 0 ? Number(s.avg_scout_rating) : null,
    totalXg: Number(s?.total_xg ?? 0),
    totalXgot: Number(s?.total_xgot ?? 0),
    totalXa: Number(s?.total_xa ?? 0),
    shotsTotal,
    shotsOnTarget,
    shotAccuracyPct: shotsTotal > 0 ? Number((shotsOnTarget / shotsTotal * 100).toFixed(1)) : null,
    availableTeams: facets?.teams ?? [],
    availableCompetitions: facets?.competitions ?? [],
    availableSeasons: facets?.seasons ?? [],
    byTeam: byTeamRes.rows.map((r) => {
      const m = Number(r.matches_played);
      const g = Number(r.goals);
      const a = Number(r.assists);
      const ga = g + a;
      return {
        teamPlayedName: r.team_played_name,
        matchesPlayed: m,
        goals: g,
        assists: a,
        goalContributions: ga,
        avgPerMatch: m > 0 ? Number((ga / m).toFixed(2)) : 0
      };
    }),
    byMonth: byMonthRes.rows.map((r) => {
      const m = Number(r.matches_played);
      const g = Number(r.goals);
      const a = Number(r.assists);
      const ga = g + a;
      return {
        monthKey: r.month_key,
        matchesPlayed: m,
        goals: g,
        assists: a,
        goalContributions: ga,
        avgPerMatch: m > 0 ? Number((ga / m).toFixed(2)) : 0
      };
    }),
    byKnockoutPhase: byKnockoutRes.rows.map((r) => ({
      matchPhase: r.match_phase,
      matchesPlayed: Number(r.matches_played),
      goals: Number(r.goals),
      assists: Number(r.assists),
      goalContributions: Number(r.goals) + Number(r.assists),
      wins: Number(r.wins)
    })),
    finishingBreakdown: {
      byType: byTypeRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
        goals: Number(r.goals),
        onTarget: Number(r.on_target)
      })),
      byZone: byZoneRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
        goals: Number(r.goals)
      })),
      byLeg: byLegRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
        goals: Number(r.goals)
      })),
      byOutcome: byOutcomeRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total)
      })),
      points: pointsRes.rows.map((r) => ({
        id: r.id,
        pitchX: Number(r.pitch_x),
        pitchY: Number(r.pitch_y),
        outcome: r.outcome,
        finishingType: r.finishing_type,
        shootingLeg: r.shooting_leg,
        xg: r.xg !== null ? Number(r.xg) : null
      }))
    }
  };
}
var init_scoutRepository = __esm({
  "server/repositories/scoutRepository.ts"() {
    init_pool();
    init_pagination();
  }
});

// server/services/scoutService.ts
async function listAthleteMatches(filter, pagination) {
  return listMatchesScout(filter, pagination);
}
async function getAthleteMatchDetail(matchId, clubId) {
  const match = await findMatchScoutById(matchId, clubId);
  if (!match) {
    throw new NotFoundError("Partida de scout n\xE3o encontrada no clube.", "MATCH_NOT_FOUND");
  }
  const finishingEvents = await listFinishingEventsByMatch(match.id);
  return { match, finishingEvents };
}
async function registerMatchScout(input) {
  const created = await createMatchScout(input);
  await bumpClubKpiEpoch(input.clubId);
  await enqueueKpiRecalculationJob({
    clubId: input.clubId,
    athleteIds: [input.athleteId],
    reason: `match_created:${created.id}`,
    triggeredByUserId: input.recordedByUserId ?? null
  }).catch(() => void 0);
  return created;
}
async function removeMatchScout(matchId, clubId, athleteId) {
  const deleted = await deleteMatchScout(matchId, clubId);
  if (!deleted) {
    throw new NotFoundError("Partida de scout n\xE3o encontrada para exclus\xE3o.", "MATCH_NOT_FOUND");
  }
  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [athleteId],
    reason: `match_deleted:${matchId}`
  }).catch(() => void 0);
}
async function addFinishingEventToMatch(matchId, clubId, payload) {
  const match = await findMatchScoutById(matchId, clubId);
  if (!match) {
    throw new NotFoundError("Partida de scout n\xE3o encontrada.", "MATCH_NOT_FOUND");
  }
  const created = await createFinishingEvent({
    matchScoutId: match.id,
    athleteId: match.athleteId,
    ...payload
  });
  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [match.athleteId],
    reason: `finishing_event_added:${created.id}`
  }).catch(() => void 0);
  return { id: created.id, athleteId: match.athleteId };
}
async function removeFinishingEventFromMatch(matchId, eventId, clubId) {
  const match = await findMatchScoutById(matchId, clubId);
  if (!match) {
    throw new NotFoundError("Partida de scout n\xE3o encontrada.", "MATCH_NOT_FOUND");
  }
  const deleted = await deleteFinishingEvent(eventId, match.id);
  if (!deleted) {
    throw new NotFoundError("Evento de finaliza\xE7\xE3o n\xE3o encontrado.", "FINISHING_EVENT_NOT_FOUND");
  }
  await bumpClubKpiEpoch(clubId);
  return { athleteId: match.athleteId };
}
async function getCachedAthleteScoutMetrics(athleteId, clubId, filters) {
  const epoch = await getClubKpiEpoch(clubId);
  const filterKey = !filters?.seasonYear && !filters?.categoryId && !filters?.teamPlayedName && !filters?.competitionName && !filters?.matchContext && filters?.isKnockout === void 0 && !filters?.fromDate && !filters?.toDate ? "all" : [
    `s:${filters?.seasonYear ?? "*"}`,
    `cat:${filters?.categoryId ?? "*"}`,
    `team:${filters?.teamPlayedName ?? "*"}`,
    `comp:${filters?.competitionName ?? "*"}`,
    `ctx:${filters?.matchContext ?? "*"}`,
    `ko:${filters?.isKnockout ?? "*"}`,
    `from:${filters?.fromDate ?? "*"}`,
    `to:${filters?.toDate ?? "*"}`
  ].join(":");
  const cacheKey = `kpi:club:${clubId}:e:${epoch}:athlete:${athleteId}:scout:${filterKey}`;
  const cached = await getCachedJson(cacheKey);
  if (cached) {
    return cached;
  }
  const metrics = await getAthleteScoutMetrics(athleteId, clubId, filters);
  await setCachedJson(cacheKey, metrics, 300);
  return metrics;
}
var init_scoutService = __esm({
  "server/services/scoutService.ts"() {
    init_redis();
    init_bullmq();
    init_scoutRepository();
    init_errors();
  }
});

// server/controllers/performanceController.ts
async function listAthleteMatchesHandler(req, res, next) {
  try {
    const q = req.query;
    const result = await listAthleteMatches(
      {
        athleteId: req.params.athleteId,
        clubId: req.clubContext.clubId,
        seasonYear: q.seasonYear,
        categoryId: q.categoryId,
        teamPlayedName: q.teamPlayedName,
        competitionName: q.competitionName,
        matchContext: q.matchContext,
        matchPhase: q.matchPhase,
        isKnockout: q.isKnockout,
        isWo: q.isWo,
        isAggregated: q.isAggregated,
        fromDate: q.fromDate,
        toDate: q.toDate
      },
      parsePagination(q.page, q.limit)
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
async function getAthleteScoutMetricsHandler(req, res, next) {
  try {
    const q = req.query;
    const summary = await getCachedAthleteScoutMetrics(
      req.params.athleteId,
      req.clubContext.clubId,
      q
    );
    res.status(200).json({ data: summary });
  } catch (err) {
    next(err);
  }
}
async function createAthleteMatchHandler(req, res, next) {
  try {
    const created = await registerMatchScout({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext.clubId,
      recordedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "matches_scout",
      resourceId: created.id,
      athleteId: req.params.athleteId
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function getMatchDetailHandler(req, res, next) {
  try {
    const detail = await getAthleteMatchDetail(req.params.matchId, req.clubContext.clubId);
    res.status(200).json({ data: detail });
  } catch (err) {
    next(err);
  }
}
async function deleteMatchHandler(req, res, next) {
  try {
    const detail = await getAthleteMatchDetail(req.params.matchId, req.clubContext.clubId);
    await removeMatchScout(req.params.matchId, req.clubContext.clubId, detail.match.athleteId);
    await recordAuditTrail(req, {
      action: "DELETE",
      resourceTable: "matches_scout",
      resourceId: req.params.matchId,
      athleteId: detail.match.athleteId
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
async function createFinishingEventHandler(req, res, next) {
  try {
    const created = await addFinishingEventToMatch(
      req.params.matchId,
      req.clubContext.clubId,
      req.body
    );
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "match_finishing_events",
      resourceId: created.id,
      athleteId: created.athleteId
    });
    res.status(201).json({ data: { id: created.id } });
  } catch (err) {
    next(err);
  }
}
async function deleteFinishingEventHandler(req, res, next) {
  try {
    const removed = await removeFinishingEventFromMatch(
      req.params.matchId,
      req.params.eventId,
      req.clubContext.clubId
    );
    await recordAuditTrail(req, {
      action: "DELETE",
      resourceTable: "match_finishing_events",
      resourceId: req.params.eventId,
      athleteId: removed.athleteId
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
async function listGrowthHandler(req, res, next) {
  try {
    const q = req.query;
    const [records, governance] = await Promise.all([
      listAthleteGrowthRecords(
        {
          athleteId: req.params.athleteId,
          clubId: req.clubContext.clubId,
          recordType: q.recordType,
          pendingOnly: q.pendingOnly
        },
        parsePagination(q.page, q.limit)
      ),
      getCachedGrowthGovernance(req.params.athleteId, req.clubContext.clubId)
    ]);
    res.status(200).json({ ...records, governance });
  } catch (err) {
    next(err);
  }
}
async function createGrowthHandler(req, res, next) {
  try {
    const created = await registerGrowthAssessment({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext.clubId,
      recordedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "growth_assessments",
      resourceId: created.id,
      athleteId: req.params.athleteId
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function updateGrowthHandler(req, res, next) {
  try {
    await patchGrowthAssessment(
      req.params.assessmentId,
      req.params.athleteId,
      req.clubContext.clubId,
      req.body
    );
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "growth_assessments",
      resourceId: req.params.assessmentId,
      athleteId: req.params.athleteId,
      changesJson: { updatedFields: Object.keys(req.body) }
    });
    res.status(200).json({ data: { id: req.params.assessmentId, updated: true } });
  } catch (err) {
    next(err);
  }
}
var init_performanceController = __esm({
  "server/controllers/performanceController.ts"() {
    init_auth();
    init_growthService();
    init_scoutService();
    init_pagination();
  }
});

// server/controllers/usersController.ts
async function syncSessionHandler(req, res, next) {
  try {
    if (!req.firebaseIdentity) {
      throw new UnauthorizedError();
    }
    const synced = await syncFirebaseSessionUser(req.firebaseIdentity);
    req.authUser = synced.user;
    await recordAuditTrail(req, {
      action: "LOGIN",
      resourceTable: "users",
      resourceId: synced.user.id,
      changesJson: {
        provider: synced.session.signInProvider,
        emailVerified: synced.session.emailVerified,
        newlyClaimedInvitations: synced.session.newlyClaimedInvitations
      }
    });
    res.status(200).json({ data: synced });
  } catch (err) {
    next(err);
  }
}
async function logoutSessionHandler(req, res, next) {
  try {
    if (!req.firebaseIdentity) {
      throw new UnauthorizedError();
    }
    await markUserTokensRevokedInCache(req.firebaseIdentity.firebaseUid);
    res.status(200).json({ data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
}
async function getMeHandler(req, res, next) {
  try {
    if (!req.firebaseIdentity) {
      throw new UnauthorizedError();
    }
    const synced = await syncFirebaseSessionUser(req.firebaseIdentity);
    req.authUser = synced.user;
    res.status(200).json({ data: synced.user });
  } catch (err) {
    next(err);
  }
}
async function patchMeHandler(req, res, next) {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const updated = await updateUserProfile(req.authUser.id, req.body);
    if (!updated) {
      throw new NotFoundError("Usu\xE1rio n\xE3o encontrado.");
    }
    const memberships = await listActiveMembershipsByUserId(updated.id);
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "users",
      resourceId: updated.id,
      changesJson: { updatedFields: Object.keys(req.body) }
    });
    res.status(200).json({
      data: {
        id: updated.id,
        firebaseUid: updated.firebaseUid,
        email: updated.email,
        fullName: updated.fullName,
        professionalRegister: updated.professionalRegister,
        phone: updated.phone,
        isActive: updated.isActive,
        memberships
      }
    });
  } catch (err) {
    next(err);
  }
}
async function listMyClubsHandler(req, res, next) {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const clubs = await listUserAccessibleClubs(req.authUser.id);
    res.status(200).json({ data: clubs });
  } catch (err) {
    next(err);
  }
}
async function createOnboardingClubHandler(req, res, next) {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const body = req.body;
    const club = await createClubWithDirector({
      name: body.name,
      shortCode: body.shortCode,
      country: body.country || "Brasil",
      city: body.city ?? null,
      stateUf: body.stateUf ? body.stateUf.toUpperCase() : null,
      directorUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "clubs",
      resourceId: club.id,
      changesJson: {
        name: club.name,
        shortCode: club.shortCode,
        onboardingDirectorUserId: req.authUser.id
      }
    });
    res.status(201).json({ data: club });
  } catch (err) {
    next(err);
  }
}
async function listClubCategoriesHandler(req, res, next) {
  try {
    const categories = await listClubCategories(req.clubContext.clubId);
    res.status(200).json({ data: categories });
  } catch (err) {
    next(err);
  }
}
async function listMembershipsHandler(req, res, next) {
  try {
    const memberships = await listClubMemberships(req.clubContext.clubId);
    res.status(200).json({ data: memberships });
  } catch (err) {
    next(err);
  }
}
async function grantMembershipHandler(req, res, next) {
  try {
    const body = req.body;
    const created = await grantClubMembership({
      userId: body.userId,
      clubId: req.clubContext.clubId,
      categoryId: body.categoryId ?? null,
      role: body.role,
      grantedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "user_club_memberships",
      resourceId: created.id,
      changesJson: { targetUserId: body.userId, role: body.role, categoryId: body.categoryId }
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function revokeMembershipHandler(req, res, next) {
  try {
    const revoked = await revokeClubMembership(req.params.membershipId, req.clubContext.clubId);
    if (!revoked) {
      throw new NotFoundError("V\xEDnculo de usu\xE1rio n\xE3o encontrado ou j\xE1 revogado.");
    }
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "user_club_memberships",
      resourceId: req.params.membershipId,
      changesJson: { revoked: true }
    });
    res.status(200).json({ data: { id: req.params.membershipId, revoked: true } });
  } catch (err) {
    next(err);
  }
}
async function listClubInvitationsHandler(req, res, next) {
  try {
    const invitations = await listClubInvitations(req.clubContext.clubId);
    res.status(200).json({ data: invitations });
  } catch (err) {
    next(err);
  }
}
async function createClubInvitationHandler(req, res, next) {
  try {
    const body = req.body;
    const created = await createClubInvitation({
      clubId: req.clubContext.clubId,
      email: body.email,
      categoryId: body.categoryId ?? null,
      role: body.role,
      invitedByUserId: req.authUser.id
    });
    await recordAuditTrail(req, {
      action: "CREATE",
      resourceTable: "club_email_invitations",
      resourceId: created.id,
      changesJson: {
        email: body.email.toLowerCase(),
        role: body.role,
        categoryId: body.categoryId
      }
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}
async function revokeClubInvitationHandler(req, res, next) {
  try {
    const revoked = await revokeClubInvitation(req.params.invitationId, req.clubContext.clubId);
    if (!revoked) {
      throw new NotFoundError("Convite n\xE3o encontrado ou j\xE1 processado.");
    }
    await recordAuditTrail(req, {
      action: "UPDATE",
      resourceTable: "club_email_invitations",
      resourceId: req.params.invitationId,
      changesJson: { status: "revogado" }
    });
    res.status(200).json({ data: { id: req.params.invitationId, revoked: true } });
  } catch (err) {
    next(err);
  }
}
var init_usersController = __esm({
  "server/controllers/usersController.ts"() {
    init_redis();
    init_auth();
    init_usersRepository();
    init_errors();
  }
});

// server/middlewares/rateLimiter.ts
function redisRateLimiter(options) {
  const windowMs = options?.windowMs ?? env.RATE_LIMIT_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? env.RATE_LIMIT_MAX_REQUESTS;
  const keyPrefix = options?.keyPrefix ?? "rl:api";
  const ttlSec = Math.max(1, Math.ceil(windowMs / 1e3));
  return async (req, res, next) => {
    const actorKey = req.authUser?.id ?? req.ctx?.ip ?? "unknown";
    const bucketKey = `${keyPrefix}:${actorKey}`;
    try {
      const redis = await ensureRedisConnected();
      const count = await redis.incr(bucketKey);
      if (count === 1) {
        await redis.expire(bucketKey, ttlSec);
      }
      const ttl = await redis.ttl(bucketKey);
      const remaining = Math.max(0, maxRequests - count);
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(remaining));
      res.setHeader("X-RateLimit-Reset", String(Math.max(0, ttl)));
      if (count > maxRequests) {
        next(new TooManyRequestsError());
        return;
      }
      next();
    } catch {
      next();
    }
  };
}
var init_rateLimiter = __esm({
  "server/middlewares/rateLimiter.ts"() {
    init_redis();
    init_env();
    init_errors();
  }
});

// server/middlewares/validate.ts
function validateRequest(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) {
          throw new ValidationError("Par\xE2metros de rota inv\xE1lidos.", result.error.issues);
        }
        req.params = result.data;
      }
      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) {
          throw new ValidationError("Par\xE2metros de consulta inv\xE1lidos.", result.error.issues);
        }
        Object.defineProperty(req, "query", {
          value: result.data,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }
      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) {
          throw new ValidationError("Corpo da requisi\xE7\xE3o inv\xE1lido.", result.error.issues);
        }
        req.body = result.data;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
var init_validate = __esm({
  "server/middlewares/validate.ts"() {
    init_errors();
  }
});

// server/types/domain.ts
var RBAC_ROLES, DOMINANT_FEET, TACTICAL_POSITIONS, DOCUMENT_TYPES, VERIFICATION_STATUSES, LGPD_CONSENT_STATUSES, CAREER_TIERS, MATCH_CONTEXTS, MATCH_PHASES, MATCH_OUTCOMES, FINISHING_TYPES, PITCH_ZONES, SHOOTING_LEGS, SHOT_OUTCOMES, GROWTH_RECORD_TYPES, APTITUDE_STATUSES, INJURY_DISCHARGE_STATUSES, IMPORT_TYPES, AUDIT_ACTIONS;
var init_domain = __esm({
  "server/types/domain.ts"() {
    RBAC_ROLES = [
      "coordenador_tecnico",
      "diretor",
      "scout_analista",
      "medico_fisiologia",
      "responsavel_legal"
    ];
    DOMINANT_FEET = ["direito", "esquerdo", "ambidestro"];
    TACTICAL_POSITIONS = [
      "GK",
      "ZAG",
      "LD",
      "LE",
      "ALA",
      "VOL",
      "MC",
      "MEI",
      "MD",
      "ME",
      "PD",
      "PE",
      "SA",
      "CA"
    ];
    DOCUMENT_TYPES = [
      "rg",
      "cpf",
      "certidao_nascimento",
      "atestado_medico",
      "termo_lgpd",
      "exame_cardiologico",
      "laudo_idade_ossea",
      "laudo_escanometria",
      "outro"
    ];
    VERIFICATION_STATUSES = [
      "pendente",
      "em_analise",
      "verificado",
      "rejeitado",
      "vencido"
    ];
    LGPD_CONSENT_STATUSES = ["pendente", "ativo", "revogado", "expirado"];
    CAREER_TIERS = [
      "profissional",
      "base",
      "selecao_principal",
      "selecao_base"
    ];
    MATCH_CONTEXTS = ["competicao", "interno", "amistoso", "selecao"];
    MATCH_PHASES = [
      "fase_grupos",
      "oitavas",
      "quartas",
      "semifinais",
      "finais",
      "jogo_unico",
      "amistoso",
      "outro"
    ];
    MATCH_OUTCOMES = ["V", "E", "D", "WO"];
    FINISHING_TYPES = [
      "bola_rolando",
      "contra_ataque",
      "cabeceio_escanteio",
      "cabeceio_cruzamento",
      "falta_direta",
      "penalti",
      "rebote",
      "media_distancia",
      "outro"
    ];
    PITCH_ZONES = [
      "pequena_area",
      "grande_area_centro",
      "grande_area_esquerda",
      "grande_area_direita",
      "meia_lua_central",
      "fora_area_esquerda",
      "fora_area_direita",
      "outro"
    ];
    SHOOTING_LEGS = ["direito", "esquerdo", "cabeca", "outro"];
    SHOT_OUTCOMES = ["gol", "no_gol", "para_fora", "bloqueado", "trave"];
    GROWTH_RECORD_TYPES = [
      "antropometria",
      "escanometria_mmii",
      "idade_ossea",
      "maturacao_tanner",
      "consolidado"
    ];
    APTITUDE_STATUSES = ["apto", "restricao_parcial", "reabilitacao"];
    INJURY_DISCHARGE_STATUSES = ["em_tratamento", "transicao", "alta"];
    IMPORT_TYPES = [
      "scout_partidas",
      "crescimento_biometria",
      "bioimpedancia",
      "cadastro_atletas"
    ];
    AUDIT_ACTIONS = [
      "READ",
      "CREATE",
      "UPDATE",
      "DELETE",
      "EXPORT",
      "IMPORT",
      "LOGIN",
      "CONSENT_CHANGE",
      "SIGNED_URL"
    ];
  }
});

// server/validators/schemas.ts
import { z as z2 } from "zod";
var dateOnlySchema, isoDateTimeSchema, booleanQuerySchema, uuidParamSchema, athleteIdParamSchema, athleteChildIdParamSchema, matchEventParamSchema, paginationQuerySchema, updateProfileSchema, grantMembershipSchema, createOnboardingClubSchema, createInvitationSchema, listAthletesQuerySchema, createAthleteSchema, updateAthleteSchema, createGuardianSchema, createLgpdConsentSchema, revokeLgpdConsentSchema, createDocumentSchema, verifyDocumentSchema, listCareerQuerySchema, createCareerSpellSchema, updateCareerSpellSchema, createTrophySchema, listMatchesQuerySchema, scoutMetricsQuerySchema, createMatchScoutSchema, createFinishingEventSchema, listGrowthQuerySchema, createGrowthSchema, updateGrowthSchema, createBioimpedanceSchema, createAnamnesisSchema, createInjurySchema, updateInjurySchema, importUploadBodySchema, listImportsQuerySchema, recalculateAnalyticsBodySchema, listAuditLogsQuerySchema;
var init_schemas = __esm({
  "server/validators/schemas.ts"() {
    init_domain();
    dateOnlySchema = z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato YYYY-MM-DD.");
    isoDateTimeSchema = z2.string().datetime({ offset: true }).or(z2.string().datetime());
    booleanQuerySchema = z2.enum(["true", "false", "1", "0"]).transform((v) => v === "true" || v === "1");
    uuidParamSchema = (key) => z2.object({
      [key]: z2.string().uuid(`Identificador ${key} inv\xE1lido.`)
    });
    athleteIdParamSchema = z2.object({
      athleteId: z2.string().uuid("Identificador athleteId inv\xE1lido.")
    });
    athleteChildIdParamSchema = (childKey) => z2.object({
      athleteId: z2.string().uuid("Identificador athleteId inv\xE1lido."),
      [childKey]: z2.string().uuid(`Identificador ${childKey} inv\xE1lido.`)
    });
    matchEventParamSchema = z2.object({
      matchId: z2.string().uuid("Identificador matchId inv\xE1lido."),
      eventId: z2.string().uuid("Identificador eventId inv\xE1lido.")
    });
    paginationQuerySchema = z2.object({
      page: z2.coerce.number().int().min(1).optional(),
      limit: z2.coerce.number().int().min(1).max(100).optional()
    });
    updateProfileSchema = z2.object({
      fullName: z2.string().trim().min(2).max(160).optional(),
      professionalRegister: z2.string().trim().max(60).nullable().optional(),
      phone: z2.string().trim().max(32).nullable().optional()
    });
    grantMembershipSchema = z2.object({
      userId: z2.string().uuid(),
      categoryId: z2.string().uuid().nullable().optional().default(null),
      role: z2.enum(RBAC_ROLES)
    });
    createOnboardingClubSchema = z2.object({
      name: z2.string().trim().min(2).max(160),
      shortCode: z2.string().trim().min(2).max(12).regex(/^[A-Za-z0-9_-]+$/, "Sigla deve conter apenas letras, n\xFAmeros, h\xEDfen ou underscore."),
      country: z2.string().trim().min(2).max(80).default("Brasil"),
      city: z2.string().trim().max(100).nullable().optional().default(null),
      stateUf: z2.string().trim().max(4).nullable().optional().default(null)
    });
    createInvitationSchema = z2.object({
      email: z2.string().trim().email("Informe um e-mail v\xE1lido.").max(180),
      categoryId: z2.string().uuid().nullable().optional().default(null),
      role: z2.enum(RBAC_ROLES)
    });
    listAthletesQuerySchema = paginationQuerySchema.extend({
      categoryId: z2.string().uuid().optional(),
      position: z2.enum(TACTICAL_POSITIONS).optional(),
      search: z2.string().trim().max(100).optional(),
      isFollowed: booleanQuerySchema.optional(),
      activeOnly: booleanQuerySchema.optional()
    });
    createAthleteSchema = z2.object({
      primaryCategoryId: z2.string().uuid().nullable().optional(),
      externalCode: z2.string().trim().min(1).max(32),
      fullName: z2.string().trim().min(2).max(180),
      shirtName: z2.string().trim().max(60).nullable().optional(),
      jerseyNumber: z2.number().int().min(1).max(99).nullable().optional(),
      birthDate: dateOnlySchema,
      nationality: z2.string().trim().min(2).max(80).optional(),
      dominantFoot: z2.enum(DOMINANT_FEET).optional(),
      primaryPosition: z2.enum(TACTICAL_POSITIONS),
      secondaryPosition: z2.enum(TACTICAL_POSITIONS).nullable().optional(),
      bondType: z2.string().trim().max(80).nullable().optional(),
      contractEndDate: dateOnlySchema.nullable().optional(),
      photoStorageKey: z2.string().trim().max(500).nullable().optional(),
      isFollowed: z2.boolean().optional()
    }).refine(
      (data) => !data.secondaryPosition || data.secondaryPosition !== data.primaryPosition,
      {
        message: "A posi\xE7\xE3o secund\xE1ria deve ser diferente da posi\xE7\xE3o prim\xE1ria.",
        path: ["secondaryPosition"]
      }
    );
    updateAthleteSchema = z2.object({
      primaryCategoryId: z2.string().uuid().nullable().optional(),
      fullName: z2.string().trim().min(2).max(180).optional(),
      shirtName: z2.string().trim().max(60).nullable().optional(),
      jerseyNumber: z2.number().int().min(1).max(99).nullable().optional(),
      birthDate: dateOnlySchema.optional(),
      nationality: z2.string().trim().min(2).max(80).optional(),
      dominantFoot: z2.enum(DOMINANT_FEET).optional(),
      primaryPosition: z2.enum(TACTICAL_POSITIONS).optional(),
      secondaryPosition: z2.enum(TACTICAL_POSITIONS).nullable().optional(),
      bondType: z2.string().trim().max(80).nullable().optional(),
      contractEndDate: dateOnlySchema.nullable().optional(),
      photoStorageKey: z2.string().trim().max(500).nullable().optional(),
      isFollowed: z2.boolean().optional(),
      isActive: z2.boolean().optional()
    }).refine(
      (data) => !data.primaryPosition || !data.secondaryPosition || data.secondaryPosition !== data.primaryPosition,
      {
        message: "A posi\xE7\xE3o secund\xE1ria deve ser diferente da posi\xE7\xE3o prim\xE1ria.",
        path: ["secondaryPosition"]
      }
    );
    createGuardianSchema = z2.object({
      userId: z2.string().uuid().nullable().optional(),
      fullName: z2.string().trim().min(2).max(160),
      relationship: z2.string().trim().min(2).max(40),
      cpf: z2.string().trim().min(11).max(14).optional(),
      email: z2.string().email().max(160).nullable().optional(),
      phone: z2.string().trim().max(32).nullable().optional(),
      isPrimaryLegalGuardian: z2.boolean().optional().default(true)
    });
    createLgpdConsentSchema = z2.object({
      guardianId: z2.string().uuid(),
      status: z2.enum(LGPD_CONSENT_STATUSES).default("ativo"),
      consentVersion: z2.string().trim().min(1).max(30),
      scopeSportAnalytics: z2.boolean().default(true),
      scopeBiometricsGrowth: z2.boolean().default(true),
      scopeMedicalAnamnesis: z2.boolean().default(false),
      scopeMediaPhoto: z2.boolean().default(false),
      signedAt: isoDateTimeSchema.nullable().optional(),
      validUntil: dateOnlySchema.nullable().optional(),
      termStorageKey: z2.string().trim().max(500).nullable().optional()
    });
    revokeLgpdConsentSchema = z2.object({
      reason: z2.string().trim().min(5).max(500)
    });
    createDocumentSchema = z2.object({
      documentType: z2.enum(DOCUMENT_TYPES),
      title: z2.string().trim().min(2).max(140),
      storageKey: z2.string().trim().min(3).max(500),
      mimeType: z2.string().trim().min(3).max(100),
      fileSizeBytes: z2.number().int().positive(),
      checksumSha256: z2.string().regex(/^[a-f0-9]{64}$/i, "SHA-256 inv\xE1lido."),
      issuedAt: dateOnlySchema.nullable().optional(),
      expiresAt: dateOnlySchema.nullable().optional()
    });
    verifyDocumentSchema = z2.object({
      status: z2.enum(VERIFICATION_STATUSES),
      rejectionReason: z2.string().trim().max(500).nullable().optional()
    });
    listCareerQuerySchema = z2.object({
      careerTier: z2.enum(CAREER_TIERS).optional()
    });
    createCareerSpellSchema = z2.object({
      careerTier: z2.enum(CAREER_TIERS),
      teamName: z2.string().trim().min(2).max(160),
      teamShortCode: z2.string().trim().max(12).nullable().optional(),
      country: z2.string().trim().min(2).max(80).optional(),
      startDate: dateOnlySchema,
      endDate: dateOnlySchema.nullable().optional(),
      isCurrent: z2.boolean().optional().default(false),
      matchesPlayed: z2.number().int().min(0).optional().default(0),
      goalsScored: z2.number().int().min(0).optional().default(0),
      notes: z2.string().trim().max(1e3).nullable().optional()
    }).refine((d) => !(d.isCurrent && d.endDate), {
      message: "Passagem atual n\xE3o pode possuir data de encerramento.",
      path: ["endDate"]
    }).refine((d) => !d.endDate || d.endDate >= d.startDate, {
      message: "endDate deve ser maior ou igual a startDate.",
      path: ["endDate"]
    });
    updateCareerSpellSchema = z2.object({
      careerTier: z2.enum(CAREER_TIERS).optional(),
      teamName: z2.string().trim().min(2).max(160).optional(),
      teamShortCode: z2.string().trim().max(12).nullable().optional(),
      country: z2.string().trim().min(2).max(80).optional(),
      startDate: dateOnlySchema.optional(),
      endDate: dateOnlySchema.nullable().optional(),
      isCurrent: z2.boolean().optional(),
      matchesPlayed: z2.number().int().min(0).optional(),
      goalsScored: z2.number().int().min(0).optional(),
      notes: z2.string().trim().max(1e3).nullable().optional()
    });
    createTrophySchema = z2.object({
      entityName: z2.string().trim().min(2).max(160),
      entityShortCode: z2.string().trim().max(12).nullable().optional(),
      entityCountry: z2.string().trim().min(2).max(80).optional(),
      entityKind: z2.string().trim().min(2).max(60).optional(),
      competitionName: z2.string().trim().min(2).max(180),
      categoryLabel: z2.string().trim().max(60).nullable().optional(),
      yearsWon: z2.array(z2.number().int().min(1950).max(2100)).min(1),
      notes: z2.string().trim().max(1e3).nullable().optional()
    });
    listMatchesQuerySchema = paginationQuerySchema.extend({
      seasonYear: z2.coerce.number().int().min(2e3).max(2100).optional(),
      categoryId: z2.string().uuid().optional(),
      teamPlayedName: z2.string().trim().max(160).optional(),
      competitionName: z2.string().trim().max(180).optional(),
      matchContext: z2.enum(MATCH_CONTEXTS).optional(),
      matchPhase: z2.enum(MATCH_PHASES).optional(),
      isKnockout: booleanQuerySchema.optional(),
      isWo: booleanQuerySchema.optional(),
      isAggregated: booleanQuerySchema.optional(),
      fromDate: dateOnlySchema.optional(),
      toDate: dateOnlySchema.optional()
    });
    scoutMetricsQuerySchema = z2.object({
      seasonYear: z2.coerce.number().int().min(2e3).max(2100).optional(),
      categoryId: z2.string().uuid().optional(),
      teamPlayedName: z2.string().trim().max(160).optional(),
      competitionName: z2.string().trim().max(180).optional(),
      matchContext: z2.enum(MATCH_CONTEXTS).optional(),
      isKnockout: booleanQuerySchema.optional(),
      fromDate: dateOnlySchema.optional(),
      toDate: dateOnlySchema.optional()
    });
    createMatchScoutSchema = z2.object({
      categoryId: z2.string().uuid().nullable().optional(),
      teamPlayedName: z2.string().trim().min(2).max(160),
      matchDate: dateOnlySchema,
      seasonYear: z2.number().int().min(2e3).max(2100),
      competitionName: z2.string().trim().min(2).max(180),
      matchContext: z2.enum(MATCH_CONTEXTS).default("competicao"),
      matchPhase: z2.enum(MATCH_PHASES).default("fase_grupos"),
      isKnockout: z2.boolean().default(false),
      opponentName: z2.string().trim().min(2).max(160),
      goalsFor: z2.number().int().min(0).nullable().optional(),
      goalsAgainst: z2.number().int().min(0).nullable().optional(),
      matchResult: z2.enum(MATCH_OUTCOMES).nullable().optional(),
      isAggregated: z2.boolean().default(false),
      aggregatedMatchCount: z2.number().int().min(1).max(200).optional().default(1),
      isWo: z2.boolean().default(false),
      woReason: z2.string().trim().max(400).nullable().optional(),
      minutesPlayed: z2.number().int().min(0).max(600).default(0),
      isStarter: z2.boolean().default(true),
      positionPlayed: z2.enum(TACTICAL_POSITIONS).nullable().optional(),
      scoutRating: z2.number().min(0).max(10).nullable().optional(),
      goals: z2.number().int().min(0).default(0),
      assists: z2.number().int().min(0).default(0),
      xg: z2.number().min(0).nullable().optional(),
      xgot: z2.number().min(0).nullable().optional(),
      xa: z2.number().min(0).nullable().optional(),
      shotsTotal: z2.number().int().min(0).default(0),
      shotsOnTarget: z2.number().int().min(0).default(0),
      touches: z2.number().int().min(0).nullable().optional(),
      chancesCreated: z2.number().int().min(0).nullable().optional(),
      aerialDuelsWon: z2.number().int().min(0).nullable().optional(),
      defensiveActions: z2.number().int().min(0).nullable().optional(),
      dribblesAttempted: z2.number().int().min(0).nullable().optional(),
      dribblesCompleted: z2.number().int().min(0).nullable().optional(),
      notes: z2.string().trim().max(1e3).nullable().optional()
    }).refine(
      (d) => !d.isAggregated && d.aggregatedMatchCount === 1 || d.isAggregated && d.aggregatedMatchCount >= 2,
      {
        message: "Partidas agregadas exigem aggregatedMatchCount >= 2; partida unit\xE1ria exige 1.",
        path: ["aggregatedMatchCount"]
      }
    ).refine((d) => !d.isWo || (d.matchResult === "WO" || d.matchResult === void 0 || d.matchResult === null) && d.minutesPlayed === 0, {
      message: "Registros W.O. devem ter matchResult = WO e minutesPlayed = 0.",
      path: ["isWo"]
    }).refine((d) => d.shotsOnTarget <= d.shotsTotal, {
      message: "shotsOnTarget n\xE3o pode superar shotsTotal.",
      path: ["shotsOnTarget"]
    }).refine(
      (d) => d.dribblesAttempted === void 0 || d.dribblesAttempted === null || d.dribblesCompleted === void 0 || d.dribblesCompleted === null || d.dribblesCompleted <= d.dribblesAttempted,
      {
        message: "dribblesCompleted n\xE3o pode superar dribblesAttempted.",
        path: ["dribblesCompleted"]
      }
    );
    createFinishingEventSchema = z2.object({
      minuteOfMatch: z2.number().int().min(0).max(130).nullable().optional(),
      extraMinute: z2.number().int().min(0).max(30).default(0),
      finishingType: z2.enum(FINISHING_TYPES).default("bola_rolando"),
      pitchZone: z2.enum(PITCH_ZONES).default("grande_area_centro"),
      shootingLeg: z2.enum(SHOOTING_LEGS).default("direito"),
      outcome: z2.enum(SHOT_OUTCOMES),
      pitchX: z2.number().min(0).max(100).nullable().optional(),
      pitchY: z2.number().min(0).max(100).nullable().optional(),
      goalTargetX: z2.number().min(0).max(100).nullable().optional(),
      goalTargetY: z2.number().min(0).max(100).nullable().optional(),
      xg: z2.number().min(0).max(1).nullable().optional(),
      xgot: z2.number().min(0).max(1).nullable().optional(),
      notes: z2.string().trim().max(500).nullable().optional()
    });
    listGrowthQuerySchema = paginationQuerySchema.extend({
      recordType: z2.enum(GROWTH_RECORD_TYPES).optional(),
      pendingOnly: booleanQuerySchema.optional()
    });
    createGrowthSchema = z2.object({
      recordType: z2.enum(GROWTH_RECORD_TYPES),
      assessedAt: dateOnlySchema.nullable().optional(),
      ageChronologicalYears: z2.number().min(4).max(25).nullable().optional(),
      heightCm: z2.number().min(80).max(240).nullable().optional(),
      weightKg: z2.number().min(15).max(180).nullable().optional(),
      tannerStage: z2.number().int().min(1).max(5).nullable().optional(),
      responsibleProfessional: z2.string().trim().max(160).nullable().optional(),
      escanometriaMidCm: z2.number().min(30).max(140).nullable().optional(),
      escanometriaMieCm: z2.number().min(30).max(140).nullable().optional(),
      boneAgeMethod: z2.string().trim().max(80).nullable().optional(),
      boneAgeMinYears: z2.number().min(2).max(25).nullable().optional(),
      boneAgeMaxYears: z2.number().min(2).max(25).nullable().optional(),
      reportDocumentId: z2.string().uuid().nullable().optional(),
      notes: z2.string().trim().max(1e3).nullable().optional()
    }).refine(
      (d) => d.heightCm != null || d.weightKg != null || d.tannerStage != null || d.escanometriaMidCm != null || d.boneAgeMinYears != null || d.boneAgeMaxYears != null,
      {
        message: "Informe ao menos uma m\xE9trica de crescimento, matura\xE7\xE3o, escanometria ou idade \xF3ssea."
      }
    ).refine(
      (d) => d.escanometriaMidCm == null && d.escanometriaMieCm == null || d.escanometriaMidCm != null && d.escanometriaMieCm != null,
      {
        message: "Escanometria MMII exige escanometriaMidCm e escanometriaMieCm preenchidos juntos.",
        path: ["escanometriaMieCm"]
      }
    ).refine(
      (d) => d.boneAgeMinYears == null || d.boneAgeMaxYears == null || d.boneAgeMaxYears >= d.boneAgeMinYears,
      {
        message: "boneAgeMaxYears deve ser maior ou igual a boneAgeMinYears.",
        path: ["boneAgeMaxYears"]
      }
    );
    updateGrowthSchema = z2.object({
      recordType: z2.enum(GROWTH_RECORD_TYPES).optional(),
      assessedAt: dateOnlySchema.nullable().optional(),
      ageChronologicalYears: z2.number().min(4).max(25).nullable().optional(),
      heightCm: z2.number().min(80).max(240).nullable().optional(),
      weightKg: z2.number().min(15).max(180).nullable().optional(),
      tannerStage: z2.number().int().min(1).max(5).nullable().optional(),
      responsibleProfessional: z2.string().trim().max(160).nullable().optional(),
      escanometriaMidCm: z2.number().min(30).max(140).nullable().optional(),
      escanometriaMieCm: z2.number().min(30).max(140).nullable().optional(),
      boneAgeMethod: z2.string().trim().max(80).nullable().optional(),
      boneAgeMinYears: z2.number().min(2).max(25).nullable().optional(),
      boneAgeMaxYears: z2.number().min(2).max(25).nullable().optional(),
      reportDocumentId: z2.string().uuid().nullable().optional(),
      notes: z2.string().trim().max(1e3).nullable().optional()
    }).refine(
      (d) => d.boneAgeMinYears == null || d.boneAgeMaxYears == null || d.boneAgeMaxYears >= d.boneAgeMinYears,
      {
        message: "boneAgeMaxYears deve ser maior ou igual a boneAgeMinYears.",
        path: ["boneAgeMaxYears"]
      }
    );
    createBioimpedanceSchema = z2.object({
      assessedAt: isoDateTimeSchema,
      equipmentName: z2.string().trim().min(2).max(80),
      fastingHours: z2.number().int().min(0).max(24).nullable().optional(),
      hydrationProtocol: z2.string().trim().max(120).nullable().optional(),
      weightKg: z2.number().min(15).max(180),
      bodyFatPct: z2.number().min(2).max(65),
      skeletalMuscleMassKg: z2.number().positive(),
      fatFreeMassKg: z2.number().positive().nullable().optional(),
      totalBodyWaterLiters: z2.number().positive().nullable().optional(),
      totalBodyWaterPct: z2.number().min(25).max(85).nullable().optional(),
      segmentalSymmetryPct: z2.number().min(0).max(100).nullable().optional(),
      basalMetabolicRateKcal: z2.number().int().positive().nullable().optional(),
      notes: z2.string().trim().max(1e3).nullable().optional(),
      segmental: z2.object({
        midLeanKg: z2.number().positive(),
        mieLeanKg: z2.number().positive(),
        msdLeanKg: z2.number().positive(),
        mseLeanKg: z2.number().positive(),
        troncoLeanKg: z2.number().positive(),
        midFatPct: z2.number().min(0).max(100).nullable().optional(),
        mieFatPct: z2.number().min(0).max(100).nullable().optional(),
        msdFatPct: z2.number().min(0).max(100).nullable().optional(),
        mseFatPct: z2.number().min(0).max(100).nullable().optional(),
        troncoFatPct: z2.number().min(0).max(100).nullable().optional()
      })
    }).refine((d) => d.skeletalMuscleMassKg <= d.weightKg, {
      message: "Massa muscular esquel\xE9tica n\xE3o pode exceder o peso corporal.",
      path: ["skeletalMuscleMassKg"]
    }).refine((d) => d.fatFreeMassKg == null || d.fatFreeMassKg <= d.weightKg, {
      message: "Massa livre de gordura n\xE3o pode exceder o peso corporal.",
      path: ["fatFreeMassKg"]
    });
    createAnamnesisSchema = z2.object({
      evaluatedAt: dateOnlySchema,
      aptitudeStatus: z2.enum(APTITUDE_STATUSES).default("apto"),
      aptitudeNotes: z2.string().trim().max(1e3).nullable().optional(),
      cardiacErgometricCleared: z2.boolean().default(false),
      ecgEchoDate: dateOnlySchema.nullable().optional(),
      ecgEchoSummary: z2.string().trim().max(1e3).nullable().optional(),
      familyHistory: z2.string().trim().max(1e3).nullable().optional(),
      priorSurgeries: z2.string().trim().max(1e3).nullable().optional(),
      allergies: z2.string().trim().max(500).nullable().optional(),
      currentComplaints: z2.string().trim().max(1e3).nullable().optional(),
      preventionPhysioPlan: z2.string().trim().max(1500).nullable().optional(),
      avgSleepHours: z2.number().min(0).max(24).nullable().optional(),
      sleepQualityPct: z2.number().int().min(0).max(100).nullable().optional(),
      schoolTrainingRoutine: z2.string().trim().max(1e3).nullable().optional(),
      dailyHydrationLiters: z2.number().min(0).max(15).nullable().optional(),
      recoveryProtocol: z2.string().trim().max(1e3).nullable().optional()
    });
    createInjurySchema = z2.object({
      anamnesisId: z2.string().uuid().nullable().optional(),
      injuryDescription: z2.string().trim().min(3).max(500),
      anatomicalRegion: z2.string().trim().max(100).nullable().optional(),
      injuryDate: dateOnlySchema,
      daysOut: z2.number().int().min(0).default(0),
      dischargeStatus: z2.enum(INJURY_DISCHARGE_STATUSES).default("em_tratamento"),
      dischargeDate: dateOnlySchema.nullable().optional(),
      clinicalNotes: z2.string().trim().max(1e3).nullable().optional()
    }).refine((d) => !d.dischargeDate || d.dischargeDate >= d.injuryDate, {
      message: "dischargeDate deve ser maior ou igual a injuryDate.",
      path: ["dischargeDate"]
    });
    updateInjurySchema = z2.object({
      daysOut: z2.number().int().min(0).optional(),
      dischargeStatus: z2.enum(INJURY_DISCHARGE_STATUSES).optional(),
      dischargeDate: dateOnlySchema.nullable().optional(),
      clinicalNotes: z2.string().trim().max(1e3).nullable().optional()
    });
    importUploadBodySchema = z2.object({
      importType: z2.enum(IMPORT_TYPES)
    });
    listImportsQuerySchema = paginationQuerySchema.extend({
      importType: z2.enum(IMPORT_TYPES).optional()
    });
    recalculateAnalyticsBodySchema = z2.object({
      athleteId: z2.string().uuid().optional(),
      reason: z2.string().trim().max(200).optional()
    });
    listAuditLogsQuerySchema = paginationQuerySchema.extend({
      athleteId: z2.string().uuid().optional(),
      sensitiveHealthOnly: booleanQuerySchema.optional(),
      action: z2.enum(AUDIT_ACTIONS).optional(),
      fromDate: isoDateTimeSchema.optional(),
      toDate: isoDateTimeSchema.optional()
    });
  }
});

// server/routes/apiRouter.ts
import { Router } from "express";
import multer2 from "multer";
var ALLOWED_SPREADSHEET_MIMES, uploadSpreadsheet, apiRouter;
var init_apiRouter = __esm({
  "server/routes/apiRouter.ts"() {
    init_athletesController();
    init_clinicalController();
    init_operationsController();
    init_performanceController();
    init_usersController();
    init_auth();
    init_rateLimiter();
    init_validate();
    init_errors();
    init_schemas();
    ALLOWED_SPREADSHEET_MIMES = /* @__PURE__ */ new Set([
      "text/csv",
      "application/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/plain",
      "application/octet-stream"
    ]);
    uploadSpreadsheet = multer2({
      storage: multer2.memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024,
        // 10 MB
        files: 1
      },
      fileFilter: (_req, file, cb) => {
        const lower = file.originalname.toLowerCase();
        const validExt = lower.endsWith(".csv") || lower.endsWith(".xlsx");
        const validMime = ALLOWED_SPREADSHEET_MIMES.has(file.mimetype);
        if (!validExt || !validMime) {
          cb(new ValidationError("Envie apenas planilhas v\xE1lidas nos formatos .csv ou .xlsx."));
          return;
        }
        cb(null, true);
      }
    });
    apiRouter = Router();
    apiRouter.get("/health", healthCheckHandler);
    apiRouter.get("/status", statusCheckHandler);
    apiRouter.use(authenticateFirebaseUser);
    apiRouter.use(redisRateLimiter());
    apiRouter.post("/auth/session", syncSessionHandler);
    apiRouter.post("/auth/logout", logoutSessionHandler);
    apiRouter.get("/me", getMeHandler);
    apiRouter.patch("/me", validateRequest({ body: updateProfileSchema }), patchMeHandler);
    apiRouter.get("/clubs", listMyClubsHandler);
    apiRouter.post(
      "/onboarding/clubs",
      validateRequest({ body: createOnboardingClubSchema }),
      createOnboardingClubHandler
    );
    apiRouter.get(
      "/clubs/:clubId/categories",
      validateRequest({ params: uuidParamSchema("clubId") }),
      requireClubScope,
      listClubCategoriesHandler
    );
    apiRouter.get(
      "/clubs/:clubId/memberships",
      validateRequest({ params: uuidParamSchema("clubId") }),
      requireClubScope,
      requireRoles("coordenador_tecnico", "diretor"),
      listMembershipsHandler
    );
    apiRouter.post(
      "/clubs/:clubId/memberships",
      validateRequest({ params: uuidParamSchema("clubId"), body: grantMembershipSchema }),
      requireClubScope,
      requireRoles("coordenador_tecnico", "diretor"),
      grantMembershipHandler
    );
    apiRouter.delete(
      "/clubs/:clubId/memberships/:membershipId",
      validateRequest({
        params: uuidParamSchema("clubId").merge(uuidParamSchema("membershipId"))
      }),
      requireClubScope,
      requireRoles("coordenador_tecnico", "diretor"),
      revokeMembershipHandler
    );
    apiRouter.get(
      "/clubs/:clubId/invitations",
      validateRequest({ params: uuidParamSchema("clubId") }),
      requireClubScope,
      requireRoles("coordenador_tecnico", "diretor"),
      listClubInvitationsHandler
    );
    apiRouter.post(
      "/clubs/:clubId/invitations",
      validateRequest({ params: uuidParamSchema("clubId"), body: createInvitationSchema }),
      requireClubScope,
      requireRoles("coordenador_tecnico", "diretor"),
      createClubInvitationHandler
    );
    apiRouter.delete(
      "/clubs/:clubId/invitations/:invitationId",
      validateRequest({
        params: uuidParamSchema("clubId").merge(uuidParamSchema("invitationId"))
      }),
      requireClubScope,
      requireRoles("coordenador_tecnico", "diretor"),
      revokeClubInvitationHandler
    );
    apiRouter.use(requireClubScope);
    apiRouter.get(
      "/athletes",
      validateRequest({ query: listAthletesQuerySchema }),
      listAthletesHandler
    );
    apiRouter.post(
      "/athletes",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ body: createAthleteSchema }),
      createAthleteHandler
    );
    apiRouter.get(
      "/athletes/:athleteId",
      validateRequest({ params: athleteIdParamSchema }),
      requireAthleteAccess(),
      getAthleteHandler
    );
    apiRouter.patch(
      "/athletes/:athleteId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: athleteIdParamSchema, body: updateAthleteSchema }),
      requireAthleteAccess(),
      updateAthleteHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/guardians",
      requireRoles("coordenador_tecnico", "diretor", "medico_fisiologia", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema }),
      requireAthleteAccess(),
      listGuardiansHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/guardians",
      requireRoles("coordenador_tecnico", "diretor", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema, body: createGuardianSchema }),
      requireAthleteAccess(),
      createGuardianHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/lgpd-consents",
      requireRoles("coordenador_tecnico", "diretor", "medico_fisiologia", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema }),
      requireAthleteAccess(),
      listLgpdConsentsHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/lgpd-consents",
      requireRoles("coordenador_tecnico", "diretor", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema, body: createLgpdConsentSchema }),
      requireAthleteAccess(),
      createLgpdConsentHandler
    );
    apiRouter.patch(
      "/athletes/:athleteId/lgpd-consents/:consentId/revoke",
      requireRoles("coordenador_tecnico", "diretor", "responsavel_legal"),
      validateRequest({
        params: athleteChildIdParamSchema("consentId"),
        body: revokeLgpdConsentSchema
      }),
      requireAthleteAccess(),
      revokeLgpdConsentHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/documents",
      validateRequest({ params: athleteIdParamSchema }),
      requireAthleteAccess(),
      listDocumentsHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/documents",
      requireRoles("coordenador_tecnico", "diretor", "medico_fisiologia", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema, body: createDocumentSchema }),
      requireAthleteAccess(),
      createDocumentHandler
    );
    apiRouter.patch(
      "/athletes/:athleteId/documents/:documentId/verify",
      requireRoles("coordenador_tecnico", "diretor"),
      validateRequest({
        params: athleteChildIdParamSchema("documentId"),
        body: verifyDocumentSchema
      }),
      requireAthleteAccess(),
      verifyDocumentHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/career",
      validateRequest({ params: athleteIdParamSchema, query: listCareerQuerySchema }),
      requireAthleteAccess(),
      listCareerHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/career",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: athleteIdParamSchema, body: createCareerSpellSchema }),
      requireAthleteAccess(),
      createCareerSpellHandler
    );
    apiRouter.patch(
      "/athletes/:athleteId/career/:spellId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({
        params: athleteChildIdParamSchema("spellId"),
        body: updateCareerSpellSchema
      }),
      requireAthleteAccess(),
      updateCareerSpellHandler
    );
    apiRouter.delete(
      "/athletes/:athleteId/career/:spellId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: athleteChildIdParamSchema("spellId") }),
      requireAthleteAccess(),
      deleteCareerSpellHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/trophies",
      validateRequest({ params: athleteIdParamSchema }),
      requireAthleteAccess(),
      listTrophiesHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/trophies",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: athleteIdParamSchema, body: createTrophySchema }),
      requireAthleteAccess(),
      createTrophyHandler
    );
    apiRouter.delete(
      "/athletes/:athleteId/trophies/:trophyId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: athleteChildIdParamSchema("trophyId") }),
      requireAthleteAccess(),
      deleteTrophyHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/matches",
      validateRequest({ params: athleteIdParamSchema, query: listMatchesQuerySchema }),
      requireAthleteAccess({ lgpdScope: "scope_sport_analytics" }),
      listAthleteMatchesHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/scout-metrics",
      validateRequest({ params: athleteIdParamSchema, query: scoutMetricsQuerySchema }),
      requireAthleteAccess({ lgpdScope: "scope_sport_analytics" }),
      getAthleteScoutMetricsHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/matches",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: athleteIdParamSchema, body: createMatchScoutSchema }),
      requireAthleteAccess({ lgpdScope: "scope_sport_analytics" }),
      createAthleteMatchHandler
    );
    apiRouter.get(
      "/matches/:matchId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista", "medico_fisiologia"),
      validateRequest({ params: uuidParamSchema("matchId") }),
      getMatchDetailHandler
    );
    apiRouter.delete(
      "/matches/:matchId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: uuidParamSchema("matchId") }),
      deleteMatchHandler
    );
    apiRouter.post(
      "/matches/:matchId/finishing-events",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: uuidParamSchema("matchId"), body: createFinishingEventSchema }),
      createFinishingEventHandler
    );
    apiRouter.delete(
      "/matches/:matchId/finishing-events/:eventId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ params: matchEventParamSchema }),
      deleteFinishingEventHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/growth",
      validateRequest({ params: athleteIdParamSchema, query: listGrowthQuerySchema }),
      requireAthleteAccess({ lgpdScope: "scope_biometrics_growth" }),
      listGrowthHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/growth",
      requireRoles("coordenador_tecnico", "diretor", "medico_fisiologia", "scout_analista"),
      validateRequest({ params: athleteIdParamSchema, body: createGrowthSchema }),
      requireAthleteAccess({ lgpdScope: "scope_biometrics_growth" }),
      createGrowthHandler
    );
    apiRouter.patch(
      "/athletes/:athleteId/growth/:assessmentId",
      requireRoles("coordenador_tecnico", "diretor", "medico_fisiologia", "scout_analista"),
      validateRequest({
        params: athleteChildIdParamSchema("assessmentId"),
        body: updateGrowthSchema
      }),
      requireAthleteAccess({ lgpdScope: "scope_biometrics_growth" }),
      updateGrowthHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/readiness",
      validateRequest({ params: athleteIdParamSchema }),
      requireAthleteAccess(),
      getReadinessSummaryHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/bioimpedance",
      requireRoles("medico_fisiologia", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema, query: paginationQuerySchema }),
      requireAthleteAccess({ lgpdScope: "scope_biometrics_growth", sensitiveHealth: true }),
      listBioimpedanceHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/bioimpedance",
      requireRoles("medico_fisiologia"),
      validateRequest({ params: athleteIdParamSchema, body: createBioimpedanceSchema }),
      requireAthleteAccess({ lgpdScope: "scope_biometrics_growth", sensitiveHealth: true }),
      createBioimpedanceHandler
    );
    apiRouter.delete(
      "/athletes/:athleteId/bioimpedance/:bioId",
      requireRoles("medico_fisiologia"),
      validateRequest({ params: athleteChildIdParamSchema("bioId") }),
      requireAthleteAccess({ lgpdScope: "scope_biometrics_growth", sensitiveHealth: true }),
      deleteBioimpedanceHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/anamnesis",
      requireRoles("medico_fisiologia", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema, query: paginationQuerySchema }),
      requireAthleteAccess({ lgpdScope: "scope_medical_anamnesis", sensitiveHealth: true }),
      listAnamnesisHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/anamnesis",
      requireRoles("medico_fisiologia"),
      validateRequest({ params: athleteIdParamSchema, body: createAnamnesisSchema }),
      requireAthleteAccess({ lgpdScope: "scope_medical_anamnesis", sensitiveHealth: true }),
      createAnamnesisHandler
    );
    apiRouter.get(
      "/athletes/:athleteId/injuries",
      requireRoles("medico_fisiologia", "responsavel_legal"),
      validateRequest({ params: athleteIdParamSchema, query: paginationQuerySchema }),
      requireAthleteAccess({ lgpdScope: "scope_medical_anamnesis", sensitiveHealth: true }),
      listInjuriesHandler
    );
    apiRouter.post(
      "/athletes/:athleteId/injuries",
      requireRoles("medico_fisiologia"),
      validateRequest({ params: athleteIdParamSchema, body: createInjurySchema }),
      requireAthleteAccess({ lgpdScope: "scope_medical_anamnesis", sensitiveHealth: true }),
      createInjuryHandler
    );
    apiRouter.patch(
      "/athletes/:athleteId/injuries/:injuryId",
      requireRoles("medico_fisiologia"),
      validateRequest({
        params: athleteChildIdParamSchema("injuryId"),
        body: updateInjurySchema
      }),
      requireAthleteAccess({ lgpdScope: "scope_medical_anamnesis", sensitiveHealth: true }),
      updateInjuryHandler
    );
    apiRouter.post(
      "/imports",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista", "medico_fisiologia"),
      uploadSpreadsheet.single("file"),
      validateRequest({ body: importUploadBodySchema }),
      uploadImportHandler
    );
    apiRouter.get(
      "/imports",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista", "medico_fisiologia"),
      validateRequest({ query: listImportsQuerySchema }),
      listImportBatchesHandler
    );
    apiRouter.get(
      "/imports/:batchId",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista", "medico_fisiologia"),
      validateRequest({ params: uuidParamSchema("batchId") }),
      getImportBatchHandler
    );
    apiRouter.get(
      "/imports/:batchId/errors",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista", "medico_fisiologia"),
      validateRequest({ params: uuidParamSchema("batchId"), query: paginationQuerySchema }),
      getImportBatchErrorsHandler
    );
    apiRouter.post(
      "/analytics/recalculate",
      requireRoles("coordenador_tecnico", "diretor", "scout_analista"),
      validateRequest({ body: recalculateAnalyticsBodySchema }),
      recalculateAnalyticsHandler
    );
    apiRouter.get(
      "/audit-logs",
      requireRoles("diretor", "coordenador_tecnico", "medico_fisiologia"),
      validateRequest({ query: listAuditLogsQuerySchema }),
      listAuditLogsHandler
    );
  }
});

// server/app.ts
var app_exports = {};
__export(app_exports, {
  createApiApp: () => createApiApp
});
import cors from "cors";
import express from "express";
import helmet from "helmet";
function buildAllowedOrigins() {
  const origins = new Set(getAllowedCorsOrigins());
  const vercelHosts = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  ];
  for (const host of vercelHosts) {
    const trimmed = host?.trim();
    if (trimmed) {
      origins.add(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    }
  }
  return origins;
}
function createApiApp(options) {
  const app = express();
  if (env.TRUST_PROXY || Boolean(process.env.VERCEL)) {
    app.set("trust proxy", 1);
  }
  app.use(requestContextMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === "production" ? void 0 : false,
      crossOriginEmbedderPolicy: false
    })
  );
  const allowedOrigins = buildAllowedOrigins();
  const corsDelegate = (req, callback) => {
    const origin = req.header("origin");
    const corsConfig = {
      credentials: true,
      methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Authorization",
        "Content-Type",
        "X-Club-Id",
        "X-Category-Id",
        "X-Request-Id"
      ]
    };
    if (!origin) {
      callback(null, { ...corsConfig, origin: false });
      return;
    }
    if (allowedOrigins.has(origin)) {
      callback(null, { ...corsConfig, origin: true });
      return;
    }
    try {
      const originUrl = new URL(origin);
      const forwardedHost = (req.header("x-forwarded-host") || req.header("host") || "").split(",")[0].trim().toLowerCase();
      if (forwardedHost && originUrl.host.toLowerCase() === forwardedHost) {
        callback(null, { ...corsConfig, origin: true });
        return;
      }
    } catch {
    }
    callback(new Error("Origem CORS n\xE3o autorizada."));
  };
  app.use(cors(corsDelegate));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  app.use("/api/v1", apiRouter);
  app.use("/api", (req, res) => {
    res.status(404).json(
      formatErrorResponse(
        "ENDPOINT_NOT_FOUND",
        `Rota ${req.method} ${req.originalUrl} n\xE3o encontrada.`,
        req.ctx?.requestId
      )
    );
  });
  if (options?.attachErrorHandler ?? true) {
    app.use(errorHandlerMiddleware);
  }
  return app;
}
var init_app = __esm({
  "server/app.ts"() {
    init_env();
    init_errorHandler();
    init_requestContext();
    init_apiRouter();
    init_errors();
  }
});

// server/vercelEntry.ts
var cachedApp = null;
async function vercelApiHandler(req, res) {
  try {
    if (!cachedApp) {
      const { createApiApp: createApiApp2 } = await Promise.resolve().then(() => (init_app(), app_exports));
      cachedApp = createApiApp2({ attachErrorHandler: true });
    }
    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.off("finish", done);
        res.off("close", done);
        res.off("error", done);
        resolve();
      };
      res.once("finish", done);
      res.once("close", done);
      res.once("error", done);
      cachedApp(req, res);
    });
  } catch (err) {
    console.error("[Vercel API Boot Error]", err);
    if (!res.headersSent) {
      const message = err instanceof Error ? err.message : "Erro interno ao inicializar a API do 5Play Sports Scout.";
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: {
            code: "SERVER_BOOT_ERROR",
            message
          }
        })
      );
    }
  }
}
export {
  vercelApiHandler as default
};
