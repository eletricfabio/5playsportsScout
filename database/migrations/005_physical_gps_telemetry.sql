-- =============================================================================
-- 5Play Sports Scout — Migração 005: Telemetria Física GPS (1Hz / 10Hz+)
--                                      e Matriz de Referência por Posição
-- =============================================================================
-- Tabelas estritamente aditivas e isoladas para carga externa e referências
-- físicas por clube e categoria, sem alterar tabelas ou constraints existentes.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.physical_reference_matrices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  category_key VARCHAR(60) NOT NULL,
  sprint_threshold_kmh NUMERIC(5,2) NOT NULL DEFAULT 25.2,
  matrix_json JSONB NOT NULL,
  updated_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_physical_ref_club_cat UNIQUE (club_id, category_key),
  CONSTRAINT chk_physical_ref_cat_not_blank CHECK (length(btrim(category_key)) >= 2),
  CONSTRAINT chk_physical_ref_sprint_range CHECK (sprint_threshold_kmh >= 12 AND sprint_threshold_kmh <= 42)
);

CREATE INDEX IF NOT EXISTS idx_physical_ref_club_cat
  ON public.physical_reference_matrices (club_id, category_key);

DROP TRIGGER IF EXISTS trg_physical_reference_matrices_updated_at ON public.physical_reference_matrices;
CREATE TRIGGER trg_physical_reference_matrices_updated_at
  BEFORE UPDATE ON public.physical_reference_matrices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.physical_telemetry_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  schedule_event_id UUID REFERENCES public.club_schedule_events(id) ON DELETE SET NULL,
  session_date DATE NOT NULL,
  session_label VARCHAR(180) NOT NULL,
  session_type VARCHAR(40) NOT NULL,
  position_group VARCHAR(30) NOT NULL,
  sensor_mode VARCHAR(10) NOT NULL,
  hardware_label VARCHAR(80),
  source_format VARCHAR(15) NOT NULL,
  original_filename VARCHAR(255),
  duration_minutes NUMERIC(6,2),
  total_distance_m NUMERIC(10,2),
  meters_per_min NUMERIC(6,2) NOT NULL,
  max_speed_kmh NUMERIC(5,2) NOT NULL,
  hsr_p90_m NUMERIC(8,2) NOT NULL,
  sprints_p90 NUMERIC(6,2) NOT NULL,
  high_intensity_pct NUMERIC(5,2),
  accelerations_p90 NUMERIC(6,2),
  decelerations_p90 NUMERIC(6,2),
  player_load NUMERIC(8,2),
  notes TEXT,
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_physical_session_type CHECK (
    session_type IN ('Jogo Oficial', 'Amistoso', 'Treino', 'Treino Tático', 'Coletivo')
  ),
  CONSTRAINT chk_physical_position_group CHECK (
    position_group IN ('Zagueiro', 'Lateral', 'Volante', 'Meia', 'Ponta', 'Centroavante')
  ),
  CONSTRAINT chk_physical_sensor_mode CHECK (sensor_mode IN ('1hz', '10hz')),
  CONSTRAINT chk_physical_source_format CHECK (source_format IN ('fit', 'csv', 'xlsx', 'manual')),
  CONSTRAINT chk_physical_label_not_blank CHECK (length(btrim(session_label)) >= 2),
  CONSTRAINT chk_physical_metrics_nonneg CHECK (
    (duration_minutes IS NULL OR duration_minutes >= 0) AND
    (total_distance_m IS NULL OR total_distance_m >= 0) AND
    meters_per_min >= 0 AND
    max_speed_kmh >= 0 AND
    hsr_p90_m >= 0 AND
    sprints_p90 >= 0 AND
    (high_intensity_pct IS NULL OR (high_intensity_pct >= 0 AND high_intensity_pct <= 100)) AND
    (accelerations_p90 IS NULL OR accelerations_p90 >= 0) AND
    (decelerations_p90 IS NULL OR decelerations_p90 >= 0) AND
    (player_load IS NULL OR player_load >= 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_physical_sessions_club_athlete_date
  ON public.physical_telemetry_sessions (club_id, athlete_id, session_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_physical_sessions_club_cat_date
  ON public.physical_telemetry_sessions (club_id, category_id, session_date DESC);

DROP TRIGGER IF EXISTS trg_physical_telemetry_sessions_updated_at ON public.physical_telemetry_sessions;
CREATE TRIGGER trg_physical_telemetry_sessions_updated_at
  BEFORE UPDATE ON public.physical_telemetry_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
