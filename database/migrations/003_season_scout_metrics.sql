-- =============================================================================
-- 5Play Sports Scout — Migração 003: Métricas Avançadas de Desempenho na Temporada
-- =============================================================================
-- Extensão aditiva e idempotente de public.matches_scout sem impactar registros
-- ou views existentes (v_athlete_scout_summary / v_athlete_growth_governance).
-- =============================================================================

ALTER TABLE public.matches_scout
  ALTER COLUMN xg TYPE NUMERIC(7,3),
  ALTER COLUMN xgot TYPE NUMERIC(7,3),
  ALTER COLUMN xa TYPE NUMERIC(7,3);

ALTER TABLE public.matches_scout
  ADD COLUMN IF NOT EXISTS penalty_goals SMALLINT,
  ADD COLUMN IF NOT EXISTS npxg NUMERIC(7,3),
  ADD COLUMN IF NOT EXISTS headed_shots SMALLINT,
  ADD COLUMN IF NOT EXISTS passes_completed INTEGER,
  ADD COLUMN IF NOT EXISTS passes_attempted INTEGER,
  ADD COLUMN IF NOT EXISTS long_passes_completed INTEGER,
  ADD COLUMN IF NOT EXISTS long_passes_attempted INTEGER,
  ADD COLUMN IF NOT EXISTS line_breaking_passes INTEGER,
  ADD COLUMN IF NOT EXISTS big_chances_created SMALLINT,
  ADD COLUMN IF NOT EXISTS crosses_completed SMALLINT,
  ADD COLUMN IF NOT EXISTS crosses_attempted SMALLINT,
  ADD COLUMN IF NOT EXISTS duels_won SMALLINT,
  ADD COLUMN IF NOT EXISTS duels_attempted SMALLINT,
  ADD COLUMN IF NOT EXISTS aerial_duels_attempted SMALLINT,
  ADD COLUMN IF NOT EXISTS touches_in_opp_box SMALLINT,
  ADD COLUMN IF NOT EXISTS dispossessed SMALLINT,
  ADD COLUMN IF NOT EXISTS fouls_won SMALLINT,
  ADD COLUMN IF NOT EXISTS penalties_won SMALLINT,
  ADD COLUMN IF NOT EXISTS tackles SMALLINT,
  ADD COLUMN IF NOT EXISTS interceptions SMALLINT,
  ADD COLUMN IF NOT EXISTS shots_blocked SMALLINT,
  ADD COLUMN IF NOT EXISTS fouls_committed SMALLINT,
  ADD COLUMN IF NOT EXISTS ball_recoveries SMALLINT,
  ADD COLUMN IF NOT EXISTS recoveries_final_third SMALLINT,
  ADD COLUMN IF NOT EXISTS dribbled_past SMALLINT,
  ADD COLUMN IF NOT EXISTS clearances SMALLINT,
  ADD COLUMN IF NOT EXISTS clean_sheets SMALLINT,
  ADD COLUMN IF NOT EXISTS goals_conceded SMALLINT,
  ADD COLUMN IF NOT EXISTS xg_conceded NUMERIC(7,3),
  ADD COLUMN IF NOT EXISTS yellow_cards SMALLINT,
  ADD COLUMN IF NOT EXISTS red_cards SMALLINT;

-- Permite minutagem ampliada exclusivamente para blocos agregados (ex.: temporada completa)
ALTER TABLE public.matches_scout DROP CONSTRAINT IF EXISTS chk_match_minutes;
ALTER TABLE public.matches_scout
  ADD CONSTRAINT chk_match_minutes CHECK (
    minutes_played >= 0 AND (
      (is_aggregated = FALSE AND minutes_played <= 600) OR
      (is_aggregated = TRUE AND minutes_played <= 30000)
    )
  );

ALTER TABLE public.matches_scout DROP CONSTRAINT IF EXISTS chk_match_season_detail_nonneg;
ALTER TABLE public.matches_scout
  ADD CONSTRAINT chk_match_season_detail_nonneg CHECK (
    (penalty_goals IS NULL OR penalty_goals >= 0) AND
    (npxg IS NULL OR npxg >= 0) AND
    (headed_shots IS NULL OR headed_shots >= 0) AND
    (passes_completed IS NULL OR passes_completed >= 0) AND
    (passes_attempted IS NULL OR passes_attempted >= 0) AND
    (passes_completed IS NULL OR passes_attempted IS NULL OR passes_completed <= passes_attempted) AND
    (long_passes_completed IS NULL OR long_passes_completed >= 0) AND
    (long_passes_attempted IS NULL OR long_passes_attempted >= 0) AND
    (long_passes_completed IS NULL OR long_passes_attempted IS NULL OR long_passes_completed <= long_passes_attempted) AND
    (line_breaking_passes IS NULL OR line_breaking_passes >= 0) AND
    (big_chances_created IS NULL OR big_chances_created >= 0) AND
    (crosses_completed IS NULL OR crosses_completed >= 0) AND
    (crosses_attempted IS NULL OR crosses_attempted >= 0) AND
    (crosses_completed IS NULL OR crosses_attempted IS NULL OR crosses_completed <= crosses_attempted) AND
    (duels_won IS NULL OR duels_won >= 0) AND
    (duels_attempted IS NULL OR duels_attempted >= 0) AND
    (duels_won IS NULL OR duels_attempted IS NULL OR duels_won <= duels_attempted) AND
    (aerial_duels_attempted IS NULL OR aerial_duels_attempted >= 0) AND
    (aerial_duels_won IS NULL OR aerial_duels_attempted IS NULL OR aerial_duels_won <= aerial_duels_attempted) AND
    (touches_in_opp_box IS NULL OR touches_in_opp_box >= 0) AND
    (dispossessed IS NULL OR dispossessed >= 0) AND
    (fouls_won IS NULL OR fouls_won >= 0) AND
    (penalties_won IS NULL OR penalties_won >= 0) AND
    (tackles IS NULL OR tackles >= 0) AND
    (interceptions IS NULL OR interceptions >= 0) AND
    (shots_blocked IS NULL OR shots_blocked >= 0) AND
    (fouls_committed IS NULL OR fouls_committed >= 0) AND
    (ball_recoveries IS NULL OR ball_recoveries >= 0) AND
    (recoveries_final_third IS NULL OR recoveries_final_third >= 0) AND
    (dribbled_past IS NULL OR dribbled_past >= 0) AND
    (clearances IS NULL OR clearances >= 0) AND
    (clean_sheets IS NULL OR clean_sheets >= 0) AND
    (goals_conceded IS NULL OR goals_conceded >= 0) AND
    (xg_conceded IS NULL OR xg_conceded >= 0) AND
    (yellow_cards IS NULL OR yellow_cards >= 0) AND
    (red_cards IS NULL OR red_cards >= 0)
  );
