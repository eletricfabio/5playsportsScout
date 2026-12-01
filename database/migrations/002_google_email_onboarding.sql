-- =============================================================================
-- 5PLAY SPORTS SCOUT — MIGRATION 002: LIBERAÇÃO POR E-MAIL (GOOGLE / CONVITE)
-- Permite que a diretoria técnica autorize profissionais/responsáveis por
-- e-mail antes mesmo do primeiro login com Google (sem conhecer firebase_uid).
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invitation_status') THEN
    CREATE TYPE public.invitation_status AS ENUM (
      'pendente',
      'aceito',
      'revogado',
      'expirado'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.club_email_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  email CITEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  role public.rbac_role NOT NULL,
  status public.invitation_status NOT NULL DEFAULT 'pendente',
  invited_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  accepted_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_invitation_email_not_blank CHECK (length(btrim(email::TEXT)) >= 5)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_club_email_invitation_pending
  ON public.club_email_invitations (
    club_id,
    email,
    COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
    role
  )
  WHERE status = 'pendente';

CREATE INDEX IF NOT EXISTS idx_club_email_invitations_lookup
  ON public.club_email_invitations (email, status, expires_at);

DROP TRIGGER IF EXISTS trg_club_email_invitations_updated_at ON public.club_email_invitations;
CREATE TRIGGER trg_club_email_invitations_updated_at
  BEFORE UPDATE ON public.club_email_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMIT;
