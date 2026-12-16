-- =============================================================================
-- 5Play Sports Scout — Perfil Institucional Completo dos Clubes (Aditivo)
-- Sem impacto em tabelas, chaves estrangeiras ou dados existentes
-- =============================================================================

ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS legal_name TEXT,
  ADD COLUMN IF NOT EXISTS cnpj VARCHAR(18),
  ADD COLUMN IF NOT EXISTS is_saf BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS club_size VARCHAR(60),
  ADD COLUMN IF NOT EXISTS competition_series VARCHAR(60),
  ADD COLUMN IF NOT EXISTS competition_division VARCHAR(60),
  ADD COLUMN IF NOT EXISTS access_tier VARCHAR(80),
  ADD COLUMN IF NOT EXISTS responsible_name VARCHAR(160),
  ADD COLUMN IF NOT EXISTS responsible_role VARCHAR(80),
  ADD COLUMN IF NOT EXISTS responsible_phone VARCHAR(32),
  ADD COLUMN IF NOT EXISTS responsible_email VARCHAR(180),
  ADD COLUMN IF NOT EXISTS postal_code VARCHAR(12),
  ADD COLUMN IF NOT EXISTS street_address VARCHAR(200),
  ADD COLUMN IF NOT EXISTS address_number VARCHAR(20),
  ADD COLUMN IF NOT EXISTS address_complement VARCHAR(100),
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(100),
  ADD COLUMN IF NOT EXISTS training_center_name VARCHAR(160),
  ADD COLUMN IF NOT EXISTS training_center_address TEXT;
