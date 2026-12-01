import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Award, Briefcase, Plus, Trash2, Trophy } from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import { CAREER_TIER_LABELS, formatDatePtBr } from '../lib/formatters';
import type { AthleteRecord, CareerSpellRecord, CareerTier, TrophyRecord } from '../types/api';
import { Modal } from './Modal';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

const TIER_ORDER: CareerTier[] = ['profissional', 'selecao_principal', 'selecao_base', 'base'];

export function CareerTrophiesView({
  athlete,
  context,
  canEdit,
}: {
  athlete: AthleteRecord;
  context: ApiContextHeaders;
  canEdit: boolean;
}) {
  const [spells, setSpells] = useState<CareerSpellRecord[]>([]);
  const [trophies, setTrophies] = useState<TrophyRecord[]>([]);
  const [summary, setSummary] = useState<{
    totalSpells: number;
    totalMatches: number;
    totalGoals: number;
    totalTitles: number;
  }>({ totalSpells: 0, totalMatches: 0, totalGoals: 0, totalTitles: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [spellModalOpen, setSpellModalOpen] = useState(false);
  const [trophyModalOpen, setTrophyModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Career spell form
  const [careerTier, setCareerTier] = useState<CareerTier>('base');
  const [teamName, setTeamName] = useState('');
  const [teamShortCode, setTeamShortCode] = useState('');
  const [country, setCountry] = useState('Brasil');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [matchesPlayed, setMatchesPlayed] = useState('0');
  const [goalsScored, setGoalsScored] = useState('0');
  const [spellNotes, setSpellNotes] = useState('');

  // Trophy form
  const [entityName, setEntityName] = useState('');
  const [entityShortCode, setEntityShortCode] = useState('');
  const [entityCountry, setEntityCountry] = useState('Brasil');
  const [entityKind, setEntityKind] = useState('Clube');
  const [competitionName, setCompetitionName] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [yearsText, setYearsText] = useState(String(new Date().getFullYear()));
  const [trophyNotes, setTrophyNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [careerRes, trophyRes] = await Promise.all([
        apiRequest<{
          data: CareerSpellRecord[];
          summary: { totalSpells: number; totalMatches: number; totalGoals: number };
        }>(`/athletes/${athlete.id}/career`, { context }),
        apiRequest<{
          data: TrophyRecord[];
          summary: { totalCompetitions: number; totalTitles: number };
        }>(`/athletes/${athlete.id}/trophies`, { context }),
      ]);
      setSpells(careerRes.data);
      setTrophies(trophyRes.data);
      setSummary({
        totalSpells: careerRes.summary.totalSpells,
        totalMatches: careerRes.summary.totalMatches,
        totalGoals: careerRes.summary.totalGoals,
        totalTitles: trophyRes.summary.totalTitles,
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [athlete.id, context]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateSpell(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/career`, {
        method: 'POST',
        context,
        body: {
          careerTier,
          teamName: teamName.trim(),
          teamShortCode: teamShortCode.trim() || null,
          country: country.trim() || 'Brasil',
          startDate,
          endDate: isCurrent ? null : endDate || null,
          isCurrent,
          matchesPlayed: Number(matchesPlayed) || 0,
          goalsScored: Number(goalsScored) || 0,
          notes: spellNotes.trim() || null,
        },
      });
      setSpellModalOpen(false);
      setTeamName('');
      setTeamShortCode('');
      setStartDate('');
      setEndDate('');
      setIsCurrent(false);
      setMatchesPlayed('0');
      setGoalsScored('0');
      setSpellNotes('');
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSpell(spellId: string) {
    try {
      await apiRequest(`/athletes/${athlete.id}/career/${spellId}`, {
        method: 'DELETE',
        context,
      });
      await loadData();
    } catch (err) {
      setError(err);
    }
  }

  async function handleCreateTrophy(e: FormEvent) {
    e.preventDefault();
    const yearsWon = yearsText
      .split(/[,;\s]+/)
      .map((y) => Number(y.trim()))
      .filter((y) => Number.isInteger(y) && y >= 1950 && y <= 2100);
    if (yearsWon.length === 0) {
      setError(new Error('Informe pelo menos um ano válido (ex.: 2024, 2025).'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/trophies`, {
        method: 'POST',
        context,
        body: {
          entityName: entityName.trim(),
          entityShortCode: entityShortCode.trim() || null,
          entityCountry: entityCountry.trim() || 'Brasil',
          entityKind: entityKind.trim() || 'Clube',
          competitionName: competitionName.trim(),
          categoryLabel: categoryLabel.trim() || null,
          yearsWon,
          notes: trophyNotes.trim() || null,
        },
      });
      setTrophyModalOpen(false);
      setEntityName('');
      setEntityShortCode('');
      setCompetitionName('');
      setCategoryLabel('');
      setTrophyNotes('');
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTrophy(trophyId: string) {
    try {
      await apiRequest(`/athletes/${athlete.id}/trophies/${trophyId}`, {
        method: 'DELETE',
        context,
      });
      await loadData();
    } catch (err) {
      setError(err);
    }
  }

  if (loading) return <LoadingCardGrid cards={4} />;

  return (
    <div className="space-y-4">
      {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadData()} />}

      {/* Faixa de KPIs de Carreira */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-md border border-border-subtle border-t-2 border-t-header-dark bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Passagens Registradas
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-on-card-surface">
            {summary.totalSpells}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Clubes e seleções</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-bi-blue bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Jogos na Carreira
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-bi-blue">
            {summary.totalMatches}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Soma histórica cadastrada</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-success bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Gols na Carreira
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
            {summary.totalGoals}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Soma histórica cadastrada</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-gold-accent bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Títulos Conquistados
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-on-card-surface">
            {summary.totalTitles}
          </p>
          <p className="mt-1 text-xs text-text-secondary">
            {trophies.length} competições distintas
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Coluna Esquerda: Histórico por Clube e Seleção */}
        <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-bi-blue" />
              <h2 className="font-display text-base font-bold text-on-card-surface">
                Histórico de Carreira por Clube &amp; Seleção
              </h2>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setSpellModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-on-header-dark hover:bg-gray-800"
              >
                <Plus className="h-3.5 w-3.5 text-gold-accent" />
                Adicionar Passagem
              </button>
            )}
          </div>

          {spells.length === 0 ? (
            <div className="mt-4">
              <EmptyStateCard
                title="Sem passagens de carreira cadastradas"
                description="Registre clubes de base, profissional e convocações de seleção para compor a trajetória do atleta."
                icon={<Briefcase className="h-5 w-5" />}
                action={
                  canEdit && (
                    <button
                      type="button"
                      onClick={() => setSpellModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5 text-gold-accent" />
                      Registrar Primeira Passagem
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {TIER_ORDER.map((tier) => {
                const group = spells.filter((s) => s.careerTier === tier);
                if (group.length === 0) return null;
                return (
                  <div key={tier}>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      {CAREER_TIER_LABELS[tier]}
                    </h3>
                    <div className="divide-y divide-border-subtle rounded border border-border-subtle">
                      {group.map((spell) => (
                        <div
                          key={spell.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-surface-subtle font-display text-xs font-bold text-on-card-surface">
                              {spell.teamShortCode || spell.teamName.slice(0, 3).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-bold text-on-card-surface">
                                {spell.teamName}
                                {spell.isCurrent && (
                                  <span className="ml-2 text-xs font-bold text-success">
                                    · Vínculo Atual
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-text-secondary tabular-nums">
                                {spell.country} · {formatDatePtBr(spell.startDate)} até{' '}
                                {spell.isCurrent
                                  ? 'Presente'
                                  : spell.endDate
                                    ? formatDatePtBr(spell.endDate)
                                    : '—'}
                              </p>
                              {spell.notes && (
                                <p className="mt-0.5 text-xs text-text-muted">{spell.notes}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="text-right tabular-nums">
                              <span className="block text-sm font-bold text-on-card-surface">
                                {spell.matchesPlayed} J · {spell.goalsScored} G
                              </span>
                              <span className="text-xs text-text-muted">Jogos / Gols</span>
                            </div>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteSpell(spell.id)}
                                aria-label={`Remover passagem ${spell.teamName}`}
                                className="rounded p-1.5 text-text-muted hover:bg-danger-bg hover:text-danger"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Coluna Direita: Sala de Troféus & Conquistas */}
        <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-warning" />
              <h2 className="font-display text-base font-bold text-on-card-surface">
                Troféus &amp; Conquistas
              </h2>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setTrophyModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-on-header-dark hover:bg-gray-800"
              >
                <Plus className="h-3.5 w-3.5 text-gold-accent" />
                Adicionar Título
              </button>
            )}
          </div>

          {trophies.length === 0 ? (
            <div className="mt-4">
              <EmptyStateCard
                title="Sem conquistas registradas"
                description="Adicione títulos oficiais, festivais e premiações individuais ou coletivas."
                icon={<Award className="h-5 w-5" />}
              />
            </div>
          ) : (
            <div className="mt-4 divide-y divide-border-subtle rounded border border-border-subtle">
              {trophies.map((trophy) => (
                <div
                  key={trophy.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-bold text-on-card-surface">
                      {trophy.competitionName}
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {trophy.entityName} ({trophy.entityKind})
                      {trophy.categoryLabel ? ` · ${trophy.categoryLabel}` : ''}
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold text-warning tabular-nums">
                      Anos: {trophy.yearsWon.join(', ')}
                    </p>
                    {trophy.notes && (
                      <p className="mt-0.5 text-xs text-text-muted">{trophy.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="rounded bg-gold-soft px-2.5 py-1 text-center">
                      <span className="block font-display text-sm font-bold tabular-nums text-on-gold-soft">
                        {trophy.titleCount}x
                      </span>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteTrophy(trophy.id)}
                        aria-label={`Remover título ${trophy.competitionName}`}
                        className="rounded p-1.5 text-text-muted hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal: Nova Passagem de Carreira */}
      <Modal
        open={spellModalOpen}
        onClose={() => setSpellModalOpen(false)}
        title="Nova Passagem de Carreira"
        subtitle={`Atleta: ${athlete.fullName}`}
      >
        <form onSubmit={handleCreateSpell} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Nível / Tier</label>
              <select
                value={careerTier}
                onChange={(e) => setCareerTier(e.target.value as CareerTier)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                {TIER_ORDER.map((t) => (
                  <option key={t} value={t}>
                    {CAREER_TIER_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Clube / Seleção</label>
              <input
                type="text"
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Ex.: SC Internacional Sub-15"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Sigla</label>
              <input
                type="text"
                maxLength={12}
                value={teamShortCode}
                onChange={(e) => setTeamShortCode(e.target.value)}
                placeholder="Ex.: INT"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">País</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data Início</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data Fim</label>
              <input
                type="date"
                disabled={isCurrent}
                value={isCurrent ? '' : endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm disabled:bg-surface-subtle"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Jogos</label>
              <input
                type="number"
                min={0}
                value={matchesPlayed}
                onChange={(e) => setMatchesPlayed(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Gols</label>
              <input
                type="number"
                min={0}
                value={goalsScored}
                onChange={(e) => setGoalsScored(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-on-card-surface">
            <input
              type="checkbox"
              checked={isCurrent}
              onChange={(e) => setIsCurrent(e.target.checked)}
            />
            Vínculo atual vigente
          </label>

          <div>
            <label className="block text-xs font-bold text-text-secondary">Observações</label>
            <textarea
              rows={2}
              value={spellNotes}
              onChange={(e) => setSpellNotes(e.target.value)}
              className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSpellModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? 'Salvando...' : 'Salvar Passagem'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Novo Troféu */}
      <Modal
        open={trophyModalOpen}
        onClose={() => setTrophyModalOpen(false)}
        title="Registrar Troféu / Conquista"
        subtitle={`Atleta: ${athlete.fullName}`}
      >
        <form onSubmit={handleCreateTrophy} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Competição</label>
              <input
                type="text"
                required
                value={competitionName}
                onChange={(e) => setCompetitionName(e.target.value)}
                placeholder="Ex.: Campeonato Gaúcho Sub-15"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Clube / Seleção Representada
              </label>
              <input
                type="text"
                required
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Tipo Entidade</label>
              <select
                value={entityKind}
                onChange={(e) => setEntityKind(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="Clube">Clube</option>
                <option value="Seleção">Seleção</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Categoria</label>
              <input
                type="text"
                value={categoryLabel}
                onChange={(e) => setCategoryLabel(e.target.value)}
                placeholder="Ex.: Sub-15"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Anos Conquistados (separados por vírgula)
              </label>
              <input
                type="text"
                required
                value={yearsText}
                onChange={(e) => setYearsText(e.target.value)}
                placeholder="Ex.: 2024, 2025"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">País</label>
              <input
                type="text"
                value={entityCountry}
                onChange={(e) => setEntityCountry(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary">Observações</label>
            <textarea
              rows={2}
              value={trophyNotes}
              onChange={(e) => setTrophyNotes(e.target.value)}
              className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTrophyModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? 'Salvando...' : 'Salvar Título'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
