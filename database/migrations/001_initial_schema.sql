-- =============================================================================
-- 5PLAY SPORTS SCOUT — SCHEMA INICIAL DE PRODUÇÃO (POSTGRESQL 16+)
-- Etapa 1: Usuários/RBAC, Atletas/Responsáveis/LGPD, Carreira/Troféus,
-- Partidas/Scout/Finalizações, Crescimento/Escanometria/Idade Óssea,
-- Bioimpedância Geral e Segmentar, Anamnese/Aptidão/Lesões, Auditoria/Importações.
--
-- REGRA ESTRITA: Zero INSERTs de dados fictícios ou mockados.
-- Apenas estruturas DDL reais, tipos de domínio, constraints, índices e triggers.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- -----------------------------------------------------------------------------
-- 1. FUNÇÕES UTILITÁRIAS DE TRIGGER (updated_at e imutabilidade de auditoria)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Registros em audit_logs são imutáveis (LGPD compliance): operação % bloqueada.', TG_OP;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. TIPOS DE DOMÍNIO (ENUMS)
-- -----------------------------------------------------------------------------

CREATE TYPE public.rbac_role AS ENUM (
  'coordenador_tecnico',
  'diretor',
  'scout_analista',
  'medico_fisiologia',
  'responsavel_legal'
);

CREATE TYPE public.dominant_foot AS ENUM (
  'direito',
  'esquerdo',
  'ambidestro'
);

CREATE TYPE public.tactical_position AS ENUM (
  'GK',
  'ZAG',
  'LD',
  'LE',
  'ALA',
  'VOL',
  'MC',
  'MEI',
  'MD',
  'ME',
  'PD',
  'PE',
  'SA',
  'CA'
);

CREATE TYPE public.document_type AS ENUM (
  'rg',
  'cpf',
  'certidao_nascimento',
  'atestado_medico',
  'termo_lgpd',
  'exame_cardiologico',
  'laudo_idade_ossea',
  'laudo_escanometria',
  'outro'
);

CREATE TYPE public.verification_status AS ENUM (
  'pendente',
  'em_analise',
  'verificado',
  'rejeitado',
  'vencido'
);

CREATE TYPE public.lgpd_consent_status AS ENUM (
  'pendente',
  'ativo',
  'revogado',
  'expirado'
);

CREATE TYPE public.career_tier AS ENUM (
  'profissional',
  'base',
  'selecao_principal',
  'selecao_base'
);

CREATE TYPE public.match_context AS ENUM (
  'competicao',
  'interno',
  'amistoso',
  'selecao'
);

CREATE TYPE public.match_phase AS ENUM (
  'fase_grupos',
  'oitavas',
  'quartas',
  'semifinais',
  'finais',
  'jogo_unico',
  'amistoso',
  'outro'
);

CREATE TYPE public.match_outcome AS ENUM (
  'V',
  'E',
  'D',
  'WO'
);

CREATE TYPE public.finishing_type AS ENUM (
  'bola_rolando',
  'contra_ataque',
  'cabeceio_escanteio',
  'cabeceio_cruzamento',
  'falta_direta',
  'penalti',
  'rebote',
  'media_distancia',
  'outro'
);

CREATE TYPE public.pitch_zone AS ENUM (
  'pequena_area',
  'grande_area_centro',
  'grande_area_esquerda',
  'grande_area_direita',
  'meia_lua_central',
  'fora_area_esquerda',
  'fora_area_direita',
  'outro'
);

CREATE TYPE public.shooting_leg AS ENUM (
  'direito',
  'esquerdo',
  'cabeca',
  'outro'
);

CREATE TYPE public.shot_outcome AS ENUM (
  'gol',
  'no_gol',
  'para_fora',
  'bloqueado',
  'trave'
);

CREATE TYPE public.growth_record_type AS ENUM (
  'antropometria',
  'escanometria_mmii',
  'idade_ossea',
  'maturacao_tanner',
  'consolidado'
);

CREATE TYPE public.aptitude_status AS ENUM (
  'apto',
  'restricao_parcial',
  'reabilitacao'
);

CREATE TYPE public.injury_discharge_status AS ENUM (
  'em_tratamento',
  'transicao',
  'alta'
);

CREATE TYPE public.import_type AS ENUM (
  'scout_partidas',
  'crescimento_biometria',
  'bioimpedancia',
  'cadastro_atletas'
);

CREATE TYPE public.import_status AS ENUM (
  'enfileirado',
  'processando',
  'concluido',
  'concluido_com_erros',
  'falhou'
);

CREATE TYPE public.audit_action AS ENUM (
  'READ',
  'CREATE',
  'UPDATE',
  'DELETE',
  'EXPORT',
  'IMPORT',
  'LOGIN',
  'CONSENT_CHANGE',
  'SIGNED_URL'
);

-- -----------------------------------------------------------------------------
-- 3. IDENTIDADE, MULTI-TENANCY (CLUBES/CATEGORIAS) E RBAC (FIREBASE AUTH)
-- -----------------------------------------------------------------------------

CREATE TABLE public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  short_code VARCHAR(12) NOT NULL,
  country VARCHAR(80) NOT NULL DEFAULT 'Brasil',
  city VARCHAR(100),
  state_uf VARCHAR(10),
  logo_storage_key TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_clubs_short_code UNIQUE (short_code),
  CONSTRAINT chk_clubs_name_not_blank CHECK (length(btrim(name)) >= 2)
);

CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  name VARCHAR(60) NOT NULL,
  birth_year SMALLINT,
  season_label VARCHAR(30) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_categories_club_name_season UNIQUE (club_id, name, season_label),
  CONSTRAINT chk_categories_birth_year CHECK (birth_year IS NULL OR (birth_year BETWEEN 1980 AND 2035))
);

CREATE TABLE public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL,
  email CITEXT NOT NULL,
  full_name TEXT NOT NULL,
  professional_register VARCHAR(60),
  phone VARCHAR(32),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_firebase_uid UNIQUE (firebase_uid),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT chk_users_firebase_uid_not_blank CHECK (length(btrim(firebase_uid)) > 0),
  CONSTRAINT chk_users_full_name_not_blank CHECK (length(btrim(full_name)) >= 2)
);

CREATE TABLE public.user_club_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  role public.rbac_role NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  granted_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_membership_revocation CHECK (
    (is_active = TRUE AND revoked_at IS NULL) OR (is_active = FALSE)
  )
);

CREATE UNIQUE INDEX uq_user_club_category_role
  ON public.user_club_memberships (user_id, club_id, COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID), role)
  WHERE is_active = TRUE;

-- -----------------------------------------------------------------------------
-- 4. ATLETAS, RESPONSÁVEIS LEGAIS, DOCUMENTOS E CONSENTIMENTO LGPD
-- -----------------------------------------------------------------------------

CREATE TABLE public.athletes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE RESTRICT,
  primary_category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  external_code VARCHAR(32) NOT NULL,
  full_name TEXT NOT NULL,
  shirt_name VARCHAR(60),
  jersey_number SMALLINT,
  birth_date DATE NOT NULL,
  nationality VARCHAR(80) NOT NULL DEFAULT 'Brasil',
  dominant_foot public.dominant_foot NOT NULL DEFAULT 'direito',
  primary_position public.tactical_position NOT NULL,
  secondary_position public.tactical_position,
  bond_type VARCHAR(80) DEFAULT 'Formação Base',
  contract_end_date DATE,
  photo_storage_key TEXT,
  is_followed BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_athletes_club_external_code UNIQUE (club_id, external_code),
  CONSTRAINT chk_athletes_jersey CHECK (jersey_number IS NULL OR (jersey_number BETWEEN 1 AND 99)),
  CONSTRAINT chk_athletes_birth_date CHECK (birth_date >= DATE '1970-01-01' AND birth_date <= CURRENT_DATE),
  CONSTRAINT chk_athletes_positions_distinct CHECK (
    secondary_position IS NULL OR secondary_position <> primary_position
  )
);

CREATE TABLE public.athlete_guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  relationship VARCHAR(40) NOT NULL,
  cpf_encrypted BYTEA,
  cpf_hmac_hash CHAR(64),
  email CITEXT,
  phone VARCHAR(32),
  is_primary_legal_guardian BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_guardians_name CHECK (length(btrim(full_name)) >= 2)
);

CREATE TABLE public.athlete_lgpd_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  guardian_id UUID NOT NULL REFERENCES public.athlete_guardians(id) ON DELETE RESTRICT,
  status public.lgpd_consent_status NOT NULL DEFAULT 'pendente',
  consent_version VARCHAR(30) NOT NULL,
  scope_sport_analytics BOOLEAN NOT NULL DEFAULT TRUE,
  scope_biometrics_growth BOOLEAN NOT NULL DEFAULT TRUE,
  scope_medical_anamnesis BOOLEAN NOT NULL DEFAULT FALSE,
  scope_media_photo BOOLEAN NOT NULL DEFAULT FALSE,
  signed_at TIMESTAMPTZ,
  valid_until DATE,
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT,
  signed_ip INET,
  term_storage_key TEXT,
  recorded_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_lgpd_signed_dates CHECK (
    (status = 'ativo' AND signed_at IS NOT NULL AND revoked_at IS NULL) OR
    (status = 'revogado' AND revoked_at IS NOT NULL) OR
    (status IN ('pendente', 'expirado'))
  ),
  CONSTRAINT chk_lgpd_validity CHECK (
    valid_until IS NULL OR signed_at IS NULL OR valid_until >= signed_at::DATE
  )
);

CREATE TABLE public.athlete_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  document_type public.document_type NOT NULL,
  title VARCHAR(140) NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  checksum_sha256 CHAR(64) NOT NULL,
  status public.verification_status NOT NULL DEFAULT 'pendente',
  issued_at DATE,
  expires_at DATE,
  verified_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_doc_size CHECK (file_size_bytes > 0),
  CONSTRAINT chk_doc_dates CHECK (expires_at IS NULL OR issued_at IS NULL OR expires_at >= issued_at)
);

-- -----------------------------------------------------------------------------
-- 5. CARREIRA (CLUBES/SELEÇÕES) E TROFÉUS
-- -----------------------------------------------------------------------------

CREATE TABLE public.athlete_career_spells (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  career_tier public.career_tier NOT NULL,
  team_name TEXT NOT NULL,
  team_short_code VARCHAR(12),
  country VARCHAR(80) NOT NULL DEFAULT 'Brasil',
  start_date DATE NOT NULL,
  end_date DATE,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  matches_played INTEGER NOT NULL DEFAULT 0,
  goals_scored INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_career_dates CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT chk_career_current CHECK (NOT (is_current = TRUE AND end_date IS NOT NULL)),
  CONSTRAINT chk_career_stats CHECK (matches_played >= 0 AND goals_scored >= 0)
);

CREATE TABLE public.athlete_trophies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  entity_name TEXT NOT NULL,
  entity_short_code VARCHAR(12),
  entity_country VARCHAR(80) NOT NULL DEFAULT 'Brasil',
  entity_kind VARCHAR(60) NOT NULL DEFAULT 'Clube',
  competition_name TEXT NOT NULL,
  category_label VARCHAR(60),
  years_won SMALLINT[] NOT NULL,
  title_count SMALLINT GENERATED ALWAYS AS (COALESCE(array_length(years_won, 1), 0)) STORED,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_trophies_years_nonempty CHECK (COALESCE(array_length(years_won, 1), 0) >= 1)
);

-- -----------------------------------------------------------------------------
-- 6. IMPORTAÇÕES (CONTROLE DE LOTES REDIS / BULLMQ)
-- -----------------------------------------------------------------------------

CREATE TABLE public.import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  uploaded_by_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  import_type public.import_type NOT NULL,
  status public.import_status NOT NULL DEFAULT 'enfileirado',
  bullmq_job_id TEXT,
  original_filename TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  file_sha256 CHAR(64) NOT NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  processed_rows INTEGER NOT NULL DEFAULT 0,
  inserted_rows INTEGER NOT NULL DEFAULT 0,
  updated_rows INTEGER NOT NULL DEFAULT 0,
  error_rows INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  summary_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_import_counts CHECK (
    total_rows >= 0 AND
    processed_rows >= 0 AND
    inserted_rows >= 0 AND
    updated_rows >= 0 AND
    error_rows >= 0 AND
    processed_rows <= GREATEST(total_rows, processed_rows)
  )
);

CREATE TABLE public.import_row_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.import_batches(id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  raw_payload JSONB NOT NULL,
  error_code VARCHAR(60) NOT NULL,
  error_message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_import_row_number CHECK (row_number >= 1)
);

-- -----------------------------------------------------------------------------
-- 7. PARTIDAS, SCOUT E EVENTOS DE FINALIZAÇÃO / CHUTES
-- -----------------------------------------------------------------------------

CREATE TABLE public.matches_scout (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  team_played_name TEXT NOT NULL,
  match_date DATE NOT NULL,
  season_year SMALLINT NOT NULL,
  competition_name TEXT NOT NULL,
  match_context public.match_context NOT NULL DEFAULT 'competicao',
  match_phase public.match_phase NOT NULL DEFAULT 'fase_grupos',
  is_knockout BOOLEAN NOT NULL DEFAULT FALSE,
  opponent_name TEXT NOT NULL,
  goals_for SMALLINT,
  goals_against SMALLINT,
  match_result public.match_outcome,
  is_aggregated BOOLEAN NOT NULL DEFAULT FALSE,
  aggregated_match_count SMALLINT NOT NULL DEFAULT 1,
  is_wo BOOLEAN NOT NULL DEFAULT FALSE,
  wo_reason TEXT,
  minutes_played SMALLINT NOT NULL DEFAULT 0,
  is_starter BOOLEAN NOT NULL DEFAULT TRUE,
  position_played public.tactical_position,
  scout_rating NUMERIC(4,2),
  goals SMALLINT NOT NULL DEFAULT 0,
  assists SMALLINT NOT NULL DEFAULT 0,
  xg NUMERIC(5,3),
  xgot NUMERIC(5,3),
  xa NUMERIC(5,3),
  shots_total SMALLINT NOT NULL DEFAULT 0,
  shots_on_target SMALLINT NOT NULL DEFAULT 0,
  touches SMALLINT,
  chances_created SMALLINT,
  aerial_duels_won SMALLINT,
  defensive_actions SMALLINT,
  dribbles_attempted SMALLINT,
  dribbles_completed SMALLINT,
  notes TEXT,
  source_import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL,
  recorded_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_match_season_year CHECK (season_year BETWEEN 2000 AND 2100),
  CONSTRAINT chk_match_aggregated_count CHECK (
    (is_aggregated = FALSE AND aggregated_match_count = 1) OR
    (is_aggregated = TRUE AND aggregated_match_count >= 2)
  ),
  CONSTRAINT chk_match_wo_consistency CHECK (
    (is_wo = FALSE) OR
    (is_wo = TRUE AND match_result = 'WO' AND minutes_played = 0)
  ),
  CONSTRAINT chk_match_score_non_negative CHECK (
    (goals_for IS NULL OR goals_for >= 0) AND
    (goals_against IS NULL OR goals_against >= 0)
  ),
  CONSTRAINT chk_match_minutes CHECK (minutes_played >= 0 AND minutes_played <= 600),
  CONSTRAINT chk_match_rating CHECK (scout_rating IS NULL OR (scout_rating >= 0 AND scout_rating <= 10)),
  CONSTRAINT chk_match_shooting_counts CHECK (
    goals >= 0 AND
    assists >= 0 AND
    shots_total >= 0 AND
    shots_on_target >= 0 AND
    shots_on_target <= shots_total
  ),
  CONSTRAINT chk_match_expected_metrics CHECK (
    (xg IS NULL OR xg >= 0) AND
    (xgot IS NULL OR xgot >= 0) AND
    (xa IS NULL OR xa >= 0)
  ),
  CONSTRAINT chk_match_dribbles CHECK (
    dribbles_attempted IS NULL OR
    dribbles_completed IS NULL OR
    (dribbles_attempted >= 0 AND dribbles_completed >= 0 AND dribbles_completed <= dribbles_attempted)
  )
);

CREATE TABLE public.match_finishing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_scout_id UUID NOT NULL REFERENCES public.matches_scout(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  minute_of_match SMALLINT,
  extra_minute SMALLINT NOT NULL DEFAULT 0,
  finishing_type public.finishing_type NOT NULL DEFAULT 'bola_rolando',
  pitch_zone public.pitch_zone NOT NULL DEFAULT 'grande_area_centro',
  shooting_leg public.shooting_leg NOT NULL DEFAULT 'direito',
  outcome public.shot_outcome NOT NULL,
  pitch_x NUMERIC(5,2),
  pitch_y NUMERIC(5,2),
  goal_target_x NUMERIC(5,2),
  goal_target_y NUMERIC(5,2),
  xg NUMERIC(5,3),
  xgot NUMERIC(5,3),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_finishing_minute CHECK (minute_of_match IS NULL OR (minute_of_match BETWEEN 0 AND 130)),
  CONSTRAINT chk_finishing_extra_minute CHECK (extra_minute BETWEEN 0 AND 30),
  CONSTRAINT chk_finishing_pitch_coords CHECK (
    (pitch_x IS NULL OR (pitch_x >= 0 AND pitch_x <= 100)) AND
    (pitch_y IS NULL OR (pitch_y >= 0 AND pitch_y <= 100))
  ),
  CONSTRAINT chk_finishing_goal_coords CHECK (
    (goal_target_x IS NULL OR (goal_target_x >= 0 AND goal_target_x <= 100)) AND
    (goal_target_y IS NULL OR (goal_target_y >= 0 AND goal_target_y <= 100))
  ),
  CONSTRAINT chk_finishing_xg CHECK (
    (xg IS NULL OR (xg >= 0 AND xg <= 1)) AND
    (xgot IS NULL OR (xgot >= 0 AND xgot <= 1))
  ),
  CONSTRAINT chk_finishing_goal_consistency CHECK (
    NOT (outcome = 'gol' AND finishing_type = 'outro' AND shooting_leg IS NULL)
  )
);

-- -----------------------------------------------------------------------------
-- 8. CRESCIMENTO, ANTROPOMETRIA, ESCANOMETRIA MMII E IDADE ÓSSEA
-- Permite campos ainda pendentes/não preenchidos: assessed_at, weight_kg,
-- tanner_stage, responsible_professional e medições parciais por tipo de exame.
-- -----------------------------------------------------------------------------

CREATE TABLE public.growth_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  record_type public.growth_record_type NOT NULL,
  assessed_at DATE,
  is_date_pending BOOLEAN GENERATED ALWAYS AS (assessed_at IS NULL) STORED,
  age_chronological_years NUMERIC(5,2),
  height_cm NUMERIC(5,2),
  weight_kg NUMERIC(5,2),
  tanner_stage SMALLINT,
  responsible_professional TEXT,
  escanometria_mid_cm NUMERIC(5,2),
  escanometria_mie_cm NUMERIC(5,2),
  escanometria_diff_cm NUMERIC(5,2) GENERATED ALWAYS AS (
    CASE
      WHEN escanometria_mid_cm IS NOT NULL AND escanometria_mie_cm IS NOT NULL
      THEN ABS(escanometria_mid_cm - escanometria_mie_cm)
      ELSE NULL
    END
  ) STORED,
  bone_age_method VARCHAR(80),
  bone_age_min_years NUMERIC(4,2),
  bone_age_max_years NUMERIC(4,2),
  bone_age_avg_years NUMERIC(4,2) GENERATED ALWAYS AS (
    CASE
      WHEN bone_age_min_years IS NOT NULL AND bone_age_max_years IS NOT NULL
      THEN ROUND(((bone_age_min_years + bone_age_max_years) / 2.0)::NUMERIC, 2)
      ELSE COALESCE(bone_age_min_years, bone_age_max_years)
    END
  ) STORED,
  report_document_id UUID REFERENCES public.athlete_documents(id) ON DELETE SET NULL,
  notes TEXT,
  source_import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL,
  recorded_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_growth_height CHECK (height_cm IS NULL OR (height_cm BETWEEN 80.0 AND 240.0)),
  CONSTRAINT chk_growth_weight CHECK (weight_kg IS NULL OR (weight_kg BETWEEN 15.0 AND 180.0)),
  CONSTRAINT chk_growth_tanner CHECK (tanner_stage IS NULL OR (tanner_stage BETWEEN 1 AND 5)),
  CONSTRAINT chk_growth_escanometria CHECK (
    (escanometria_mid_cm IS NULL AND escanometria_mie_cm IS NULL) OR
    (escanometria_mid_cm BETWEEN 30.0 AND 140.0 AND escanometria_mie_cm BETWEEN 30.0 AND 140.0)
  ),
  CONSTRAINT chk_growth_bone_age CHECK (
    (bone_age_min_years IS NULL OR (bone_age_min_years BETWEEN 2.0 AND 25.0)) AND
    (bone_age_max_years IS NULL OR (bone_age_max_years BETWEEN 2.0 AND 25.0)) AND
    (bone_age_min_years IS NULL OR bone_age_max_years IS NULL OR bone_age_max_years >= bone_age_min_years)
  ),
  CONSTRAINT chk_growth_has_any_metric CHECK (
    height_cm IS NOT NULL OR
    weight_kg IS NOT NULL OR
    tanner_stage IS NOT NULL OR
    escanometria_mid_cm IS NOT NULL OR
    bone_age_min_years IS NOT NULL OR
    bone_age_max_years IS NOT NULL
  )
);

-- -----------------------------------------------------------------------------
-- 9. BIOIMPEDÂNCIA GERAL E SEGMENTAR
-- -----------------------------------------------------------------------------

CREATE TABLE public.bioimpedance_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  assessed_at TIMESTAMPTZ NOT NULL,
  equipment_name VARCHAR(80) NOT NULL,
  fasting_hours SMALLINT,
  hydration_protocol VARCHAR(120),
  weight_kg NUMERIC(5,2) NOT NULL,
  body_fat_pct NUMERIC(5,2) NOT NULL,
  skeletal_muscle_mass_kg NUMERIC(5,2) NOT NULL,
  fat_free_mass_kg NUMERIC(5,2),
  total_body_water_liters NUMERIC(5,2),
  total_body_water_pct NUMERIC(5,2),
  segmental_symmetry_pct NUMERIC(5,2),
  basal_metabolic_rate_kcal INTEGER,
  notes TEXT,
  source_import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL,
  recorded_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_bio_fasting CHECK (fasting_hours IS NULL OR (fasting_hours BETWEEN 0 AND 24)),
  CONSTRAINT chk_bio_weight CHECK (weight_kg BETWEEN 15.0 AND 180.0),
  CONSTRAINT chk_bio_fat_pct CHECK (body_fat_pct BETWEEN 2.0 AND 65.0),
  CONSTRAINT chk_bio_mme CHECK (skeletal_muscle_mass_kg > 0 AND skeletal_muscle_mass_kg <= weight_kg),
  CONSTRAINT chk_bio_ffm CHECK (fat_free_mass_kg IS NULL OR (fat_free_mass_kg > 0 AND fat_free_mass_kg <= weight_kg)),
  CONSTRAINT chk_bio_water_pct CHECK (total_body_water_pct IS NULL OR (total_body_water_pct BETWEEN 25.0 AND 85.0)),
  CONSTRAINT chk_bio_symmetry_pct CHECK (segmental_symmetry_pct IS NULL OR (segmental_symmetry_pct BETWEEN 0.0 AND 100.0))
);

CREATE TABLE public.bioimpedance_segmental (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bioimpedance_id UUID NOT NULL REFERENCES public.bioimpedance_assessments(id) ON DELETE CASCADE,
  mid_lean_kg NUMERIC(5,2) NOT NULL,
  mie_lean_kg NUMERIC(5,2) NOT NULL,
  msd_lean_kg NUMERIC(5,2) NOT NULL,
  mse_lean_kg NUMERIC(5,2) NOT NULL,
  tronco_lean_kg NUMERIC(5,2) NOT NULL,
  mid_fat_pct NUMERIC(5,2),
  mie_fat_pct NUMERIC(5,2),
  msd_fat_pct NUMERIC(5,2),
  mse_fat_pct NUMERIC(5,2),
  tronco_fat_pct NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_bio_segmental_assessment UNIQUE (bioimpedance_id),
  CONSTRAINT chk_seg_lean_positive CHECK (
    mid_lean_kg > 0 AND mie_lean_kg > 0 AND msd_lean_kg > 0 AND mse_lean_kg > 0 AND tronco_lean_kg > 0
  ),
  CONSTRAINT chk_seg_fat_pct CHECK (
    (mid_fat_pct IS NULL OR (mid_fat_pct BETWEEN 0 AND 100)) AND
    (mie_fat_pct IS NULL OR (mie_fat_pct BETWEEN 0 AND 100)) AND
    (msd_fat_pct IS NULL OR (msd_fat_pct BETWEEN 0 AND 100)) AND
    (mse_fat_pct IS NULL OR (mse_fat_pct BETWEEN 0 AND 100)) AND
    (tronco_fat_pct IS NULL OR (tronco_fat_pct BETWEEN 0 AND 100))
  )
);

-- -----------------------------------------------------------------------------
-- 10. ANAMNESE CLÍNICA, APTIDÃO E HISTÓRICO DE LESÕES
-- -----------------------------------------------------------------------------

CREATE TABLE public.athlete_anamnesis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  evaluated_at DATE NOT NULL,
  aptitude_status public.aptitude_status NOT NULL DEFAULT 'apto',
  aptitude_notes TEXT,
  cardiac_ergometric_cleared BOOLEAN NOT NULL DEFAULT FALSE,
  ecg_echo_date DATE,
  ecg_echo_summary TEXT,
  family_history TEXT,
  prior_surgeries TEXT,
  allergies TEXT,
  current_complaints TEXT,
  prevention_physio_plan TEXT,
  avg_sleep_hours NUMERIC(4,2),
  sleep_quality_pct SMALLINT,
  school_training_routine TEXT,
  daily_hydration_liters NUMERIC(4,2),
  recovery_protocol TEXT,
  evaluated_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_anamnesis_sleep_hours CHECK (avg_sleep_hours IS NULL OR (avg_sleep_hours BETWEEN 0 AND 24)),
  CONSTRAINT chk_anamnesis_sleep_quality CHECK (sleep_quality_pct IS NULL OR (sleep_quality_pct BETWEEN 0 AND 100)),
  CONSTRAINT chk_anamnesis_hydration CHECK (daily_hydration_liters IS NULL OR (daily_hydration_liters BETWEEN 0 AND 15))
);

CREATE TABLE public.athlete_injuries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  anamnesis_id UUID REFERENCES public.athlete_anamnesis(id) ON DELETE SET NULL,
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  injury_description TEXT NOT NULL,
  anatomical_region VARCHAR(100),
  injury_date DATE NOT NULL,
  days_out SMALLINT NOT NULL DEFAULT 0,
  discharge_status public.injury_discharge_status NOT NULL DEFAULT 'em_tratamento',
  discharge_date DATE,
  clinical_notes TEXT,
  recorded_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_injury_days_out CHECK (days_out >= 0),
  CONSTRAINT chk_injury_discharge_dates CHECK (discharge_date IS NULL OR discharge_date >= injury_date)
);

-- -----------------------------------------------------------------------------
-- 11. AUDITORIA LGPD IMUTÁVEL
-- -----------------------------------------------------------------------------

CREATE TABLE public.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_firebase_uid TEXT,
  actor_role public.rbac_role,
  action public.audit_action NOT NULL,
  resource_table VARCHAR(80) NOT NULL,
  resource_id TEXT,
  athlete_id UUID REFERENCES public.athletes(id) ON DELETE SET NULL,
  sensitive_health_access BOOLEAN NOT NULL DEFAULT FALSE,
  request_ip INET,
  user_agent TEXT,
  request_id UUID,
  changes_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 12. ÍNDICES DE PERFORMANCE E GOVERNANÇA
-- -----------------------------------------------------------------------------

CREATE INDEX idx_categories_club_active ON public.categories (club_id, is_active);
CREATE INDEX idx_memberships_user_club ON public.user_club_memberships (user_id, club_id) WHERE is_active = TRUE;
CREATE INDEX idx_athletes_club_category ON public.athletes (club_id, primary_category_id) WHERE is_active = TRUE;
CREATE INDEX idx_athletes_full_name ON public.athletes (club_id, full_name);

CREATE INDEX idx_guardians_athlete ON public.athlete_guardians (athlete_id);
CREATE INDEX idx_lgpd_consents_athlete_status ON public.athlete_lgpd_consents (athlete_id, status, created_at DESC);
CREATE INDEX idx_documents_athlete_type ON public.athlete_documents (athlete_id, document_type, status);

CREATE INDEX idx_career_spells_athlete_tier ON public.athlete_career_spells (athlete_id, career_tier, start_date DESC);
CREATE INDEX idx_trophies_athlete ON public.athlete_trophies (athlete_id);

CREATE INDEX idx_matches_scout_athlete_date ON public.matches_scout (athlete_id, match_date DESC);
CREATE INDEX idx_matches_scout_club_season ON public.matches_scout (club_id, season_year, match_context);
CREATE INDEX idx_matches_scout_knockout ON public.matches_scout (athlete_id, is_knockout, match_phase);
CREATE INDEX idx_finishing_events_match ON public.match_finishing_events (match_scout_id);
CREATE INDEX idx_finishing_events_athlete_zone ON public.match_finishing_events (athlete_id, finishing_type, pitch_zone, outcome);

CREATE INDEX idx_growth_athlete_date ON public.growth_assessments (athlete_id, assessed_at DESC NULLS FIRST);
CREATE INDEX idx_growth_pending_fields ON public.growth_assessments (athlete_id)
  WHERE assessed_at IS NULL OR weight_kg IS NULL OR tanner_stage IS NULL OR responsible_professional IS NULL;

CREATE INDEX idx_bio_athlete_date ON public.bioimpedance_assessments (athlete_id, assessed_at DESC);
CREATE INDEX idx_anamnesis_athlete_date ON public.athlete_anamnesis (athlete_id, evaluated_at DESC);
CREATE INDEX idx_injuries_athlete_date ON public.athlete_injuries (athlete_id, injury_date DESC);

CREATE INDEX idx_import_batches_club_status ON public.import_batches (club_id, status, created_at DESC);
CREATE INDEX idx_import_row_errors_batch ON public.import_row_errors (batch_id, row_number);
CREATE INDEX idx_audit_logs_athlete_created ON public.audit_logs (athlete_id, created_at DESC);
CREATE INDEX idx_audit_logs_sensitive_created ON public.audit_logs (club_id, sensitive_health_access, created_at DESC);

-- -----------------------------------------------------------------------------
-- 13. TRIGGERS DE updated_at E IMUTABILIDADE
-- -----------------------------------------------------------------------------

CREATE TRIGGER trg_clubs_updated_at BEFORE UPDATE ON public.clubs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_user_club_memberships_updated_at BEFORE UPDATE ON public.user_club_memberships FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athletes_updated_at BEFORE UPDATE ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_guardians_updated_at BEFORE UPDATE ON public.athlete_guardians FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_lgpd_consents_updated_at BEFORE UPDATE ON public.athlete_lgpd_consents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_documents_updated_at BEFORE UPDATE ON public.athlete_documents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_career_spells_updated_at BEFORE UPDATE ON public.athlete_career_spells FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_trophies_updated_at BEFORE UPDATE ON public.athlete_trophies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_import_batches_updated_at BEFORE UPDATE ON public.import_batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_matches_scout_updated_at BEFORE UPDATE ON public.matches_scout FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_match_finishing_events_updated_at BEFORE UPDATE ON public.match_finishing_events FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_growth_assessments_updated_at BEFORE UPDATE ON public.growth_assessments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_bioimpedance_assessments_updated_at BEFORE UPDATE ON public.bioimpedance_assessments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_bioimpedance_segmental_updated_at BEFORE UPDATE ON public.bioimpedance_segmental FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_anamnesis_updated_at BEFORE UPDATE ON public.athlete_anamnesis FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_athlete_injuries_updated_at BEFORE UPDATE ON public.athlete_injuries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- -----------------------------------------------------------------------------
-- 14. VIEWS ANALÍTICAS DE PRODUÇÃO (ZERO DADOS FICTÍCIOS)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.v_athlete_growth_governance AS
SELECT
  ga.athlete_id,
  a.club_id,
  COUNT(*) AS total_growth_records,
  COUNT(*) FILTER (WHERE ga.assessed_at IS NULL) AS pending_date_records,
  COUNT(*) FILTER (WHERE ga.weight_kg IS NULL) AS pending_weight_records,
  COUNT(*) FILTER (WHERE ga.tanner_stage IS NULL) AS pending_tanner_records,
  COUNT(*) FILTER (WHERE ga.responsible_professional IS NULL) AS pending_professional_records,
  MAX(ga.height_cm) FILTER (WHERE ga.height_cm IS NOT NULL) AS max_recorded_height_cm,
  MIN(ga.height_cm) FILTER (WHERE ga.height_cm IS NOT NULL) AS initial_recorded_height_cm
FROM public.growth_assessments ga
JOIN public.athletes a ON a.id = ga.athlete_id
GROUP BY ga.athlete_id, a.club_id;

CREATE OR REPLACE VIEW public.v_athlete_scout_summary AS
SELECT
  ms.athlete_id,
  ms.club_id,
  ms.season_year,
  COUNT(*) AS scout_entries_count,
  COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0) AS effective_matches_played,
  COUNT(*) FILTER (WHERE ms.is_wo = TRUE) AS wo_entries_count,
  COALESCE(SUM(ms.goals), 0) AS total_goals,
  COALESCE(SUM(ms.assists), 0) AS total_assists,
  COALESCE(SUM(ms.goals + ms.assists), 0) AS total_goal_contributions,
  COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE) AS wins_with_score,
  COUNT(*) FILTER (WHERE ms.match_result = 'E' AND ms.is_wo = FALSE) AS draws_with_score,
  COUNT(*) FILTER (WHERE ms.match_result = 'D' AND ms.is_wo = FALSE) AS losses_with_score,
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
    )
    ELSE NULL
  END AS points_efficiency_pct
FROM public.matches_scout ms
GROUP BY ms.athlete_id, ms.club_id, ms.season_year;

COMMIT;
