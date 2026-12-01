# 5Play Sports Scout — Etapa 2: API Backend REST & Workers BullMQ (Redis)

Documentação técnica da camada de servidor Node.js / Express / TypeScript construída sobre o schema PostgreSQL (`database/migrations/001_initial_schema.sql`) e infraestrutura Docker (`docker-compose.yml`).

## 1. Arquitetura em Camadas (`server/`)

```text
server.ts                           # Entrypoint HTTP (porta 3000), Helmet, CORS estrito, Vite/SPA e graceful shutdown
server/
  config/env.ts                     # Validação de variáveis de ambiente com Zod
  types/domain.ts                   # Tipos e constantes de domínio alinhados aos ENUMs do PostgreSQL
  db/pool.ts                        # Pool PostgreSQL (pg), helper transacional withTransaction e healthcheck
  cache/redis.ts                    # Cliente ioredis (cache analítico por epoch, rate limit, revogação, config BullMQ)
  utils/
    errors.ts                       # Hierarquia AppError e formato JSON padrão { error: { code, message, details?, requestId } }
    crypto.ts                       # Criptografia AES-256-GCM e HMAC-SHA256 para CPF de responsáveis + SHA-256 de arquivos
    pagination.ts                   # Paginação padronizada (page, limit, offset, total, totalPages)
  middlewares/
    requestContext.ts               # X-Request-Id (UUID), IP real e User-Agent
    rateLimiter.ts                  # Rate limit distribuído no Redis por usuário autenticado / IP
    auth.ts                         # Firebase verifyIdToken(token, true), lookup PostgreSQL, RBAC e gates LGPD
    validate.ts                     # Validação Zod v4 de params, query e body
    errorHandler.ts                 # Mapeamento seguro de erros AppError, Zod, Multer e códigos PostgreSQL
  validators/schemas.ts             # Schemas Zod espelhando constraints CHECK e ENUMs do PostgreSQL
  repositories/                     # Acesso SQL 100% parametrizado ($1, $2...) sem dados mockados
  services/                         # Regras de negócio, invalidação de cache Redis por epoch e dispatch BullMQ
  controllers/                      # Orquestração HTTP e gravação de trilha imutável em audit_logs
  routes/apiRouter.ts               # Definição completa das rotas /api/v1/*
  queues/bullmq.ts                  # Filas spreadsheet-import e kpi-recalculation
  workers/
    spreadsheetParser.ts            # Parser CSV (csv-parse) e XLSX (exceljs) com preservação de nulos/pendentes
    importWorker.ts                 # Worker BullMQ de ingestão em lote, erros linha a linha e auditoria IMPORT
    kpiWorker.ts                    # Worker BullMQ de recálculo e aquecimento de métricas no Redis
    index.ts                        # Entrypoint standalone (npm run worker)
```

## 2. Fluxo de Segurança, RBAC e LGPD

1. **Autenticação (`authenticateFirebaseUser`)**: extrai `Authorization: Bearer <ID_TOKEN>` e valida via `firebase-admin` com `verifyIdToken(token, FIREBASE_CHECK_REVOKED_TOKENS=true)` + verificação adicional de revogação no Redis (`auth:revoked_after:{uid}`).
2. **Resolução Multi-Tenant (`requireClubScope`)**: resolve `public.users` via `firebase_uid` e vínculos ativos em `public.user_club_memberships` para o cabeçalho `X-Club-Id` e opcional `X-Category-Id`.
3. **Escopo de Atleta & Guardião (`requireAthleteAccess`)**:
   - Usuários exclusivamente com perfil `responsavel_legal` só acessam atletas vinculados em `public.athlete_guardians`.
   - Usuários com vínculo restrito a categorias só acessam atletas daquelas categorias.
   - Atletas menores de 18 anos (`birth_date`) ou acessos clínicos exigem consentimento ativo (`status = 'ativo'`) em `public.athlete_lgpd_consents` para o escopo específico (`scope_sport_analytics`, `scope_biometrics_growth`, `scope_medical_anamnesis`).
4. **Segregação Clínica (Art. 11 LGPD)**:
   - Rotas de **Bioimpedância Segmentar**, **Anamnese** e **Lesões** são restritas a `medico_fisiologia` (leitura/escrita) e `responsavel_legal` (apenas leitura do próprio atleta), registrando `sensitive_health_access = TRUE` em `public.audit_logs`.
   - Comissão técnica consulta apenas a projeção não-clínica `GET /api/v1/athletes/:athleteId/readiness` (`aptitude_status`, liberação cardiológica booleana e contagem de lesões ativas).

## 3. Endpoints REST (`/api/v1`)

- **Infra & Sessão**: `GET /health`, `GET /me`, `PATCH /me`, `GET /clubs`, `GET /clubs/:clubId/categories`, `GET/POST /clubs/:clubId/memberships`, `DELETE /clubs/:clubId/memberships/:membershipId`
- **Atletas, Responsáveis, LGPD & Documentos**: `GET/POST /athletes`, `GET/PATCH /athletes/:athleteId`, `GET/POST /athletes/:athleteId/guardians`, `GET/POST /athletes/:athleteId/lgpd-consents`, `PATCH /athletes/:athleteId/lgpd-consents/:consentId/revoke`, `GET/POST /athletes/:athleteId/documents`, `PATCH /athletes/:athleteId/documents/:documentId/verify`
- **Carreira & Troféus**: `GET/POST /athletes/:athleteId/career`, `PATCH/DELETE /athletes/:athleteId/career/:spellId`, `GET/POST /athletes/:athleteId/trophies`, `DELETE /athletes/:athleteId/trophies/:trophyId`
- **Partidas, Scout & Finalizações**: `GET/POST /athletes/:athleteId/matches`, `GET /athletes/:athleteId/scout-metrics`, `GET/DELETE /matches/:matchId`, `POST /matches/:matchId/finishing-events`, `DELETE /matches/:matchId/finishing-events/:eventId`
- **Crescimento, Escanometria MMII & Idade Óssea**: `GET/POST /athletes/:athleteId/growth`, `PATCH /athletes/:athleteId/growth/:assessmentId`
- **Clínico & Saúde (LGPD)**: `GET /athletes/:athleteId/readiness`, `GET/POST /athletes/:athleteId/bioimpedance`, `DELETE /athletes/:athleteId/bioimpedance/:bioId`, `GET/POST /athletes/:athleteId/anamnesis`, `GET/POST /athletes/:athleteId/injuries`, `PATCH /athletes/:athleteId/injuries/:injuryId`
- **Importações BullMQ, KPIs & Auditoria**: `POST/GET /imports`, `GET /imports/:batchId`, `GET /imports/:batchId/errors`, `POST /analytics/recalculate`, `GET /audit-logs`

## 4. Execução em Produção

- **API + Frontend**: `npm run build && npm run start` (ou `npm run dev` em desenvolvimento).
- **Worker BullMQ dedicado**: `npm run worker` (ou defina `ENABLE_EMBEDDED_WORKERS=true` em instância única).
