-- =============================================================================
-- 5Play Sports Scout — Migração 004: Agenda de Eventos, Jogos Oficiais e Treinos
-- =============================================================================
-- Tabela estritamente aditiva e isolada para programação semanal por clube e
-- categoria, sem alterar tabelas, views ou constraints existentes.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.club_schedule_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  event_type VARCHAR(20) NOT NULL,
  subtype_label VARCHAR(60),
  title VARCHAR(180) NOT NULL,
  event_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL,
  end_time VARCHAR(5),
  location VARCHAR(180) NOT NULL,
  responsible_name VARCHAR(120),
  competition_or_context VARCHAR(120),
  opponent_name VARCHAR(120),
  expected_athletes INTEGER,
  confirmed_athletes INTEGER,
  status VARCHAR(30) NOT NULL DEFAULT 'agendado',
  notes TEXT,
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_schedule_event_type CHECK (event_type IN ('treino', 'jogo', 'avaliacao')),
  CONSTRAINT chk_schedule_event_status CHECK (status IN ('agendado', 'confirmado', 'concluido', 'cancelado')),
  CONSTRAINT chk_schedule_event_title_not_blank CHECK (length(btrim(title)) >= 2),
  CONSTRAINT chk_schedule_event_location_not_blank CHECK (length(btrim(location)) >= 2),
  CONSTRAINT chk_schedule_event_time_fmt CHECK (start_time ~ '^\d{2}:\d{2}$' AND (end_time IS NULL OR end_time ~ '^\d{2}:\d{2}$')),
  CONSTRAINT chk_schedule_event_attendance_nonneg CHECK (
    (expected_athletes IS NULL OR expected_athletes >= 0) AND
    (confirmed_athletes IS NULL OR confirmed_athletes >= 0) AND
    (expected_athletes IS NULL OR confirmed_athletes IS NULL OR confirmed_athletes <= expected_athletes)
  )
);

CREATE INDEX IF NOT EXISTS idx_club_schedule_events_club_date
  ON public.club_schedule_events (club_id, event_date ASC, start_time ASC);

CREATE INDEX IF NOT EXISTS idx_club_schedule_events_club_cat_date
  ON public.club_schedule_events (club_id, category_id, event_date ASC);

DROP TRIGGER IF EXISTS trg_club_schedule_events_updated_at ON public.club_schedule_events;
CREATE TRIGGER trg_club_schedule_events_updated_at
  BEFORE UPDATE ON public.club_schedule_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
