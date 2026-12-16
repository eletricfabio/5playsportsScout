import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/apiClient';
import { prepareCompressedImageUpload } from '../lib/imageUpload';
import type { ClubSummary } from '../types/api';
import { ClubLogoBadge } from './ScoutVisualPrimitives';
import { ErrorAlertCard } from './StateFeedback';

type PanelMode = 'create' | 'edit' | 'delete';

interface ClubsManagementSubPageProps {
  clubs: ClubSummary[];
  initialClubId?: string | null;
  initialMode?: PanelMode;
  canCreateClub: boolean;
  canManageClubId: (clubId: string) => boolean;
  backLabel?: string;
  onBack: () => void;
  onSelectClub?: (clubId: string) => void;
  onCreated: (createdClub: ClubSummary) => Promise<void> | void;
  onUpdated: (updatedClub: ClubSummary) => Promise<void> | void;
  onDeleted: (deletedClubId: string) => Promise<void> | void;
}

interface ClubFormState {
  name: string;
  shortCode: string;
  country: string;
  city: string;
  stateUf: string;
  logoStorageKey: string | null;
  legalName: string;
  cnpj: string;
  isSaf: boolean;
  clubSize: string;
  competitionSeries: string;
  competitionDivision: string;
  accessTier: string;
  responsibleName: string;
  responsibleRole: string;
  responsiblePhone: string;
  responsibleEmail: string;
  postalCode: string;
  streetAddress: string;
  addressNumber: string;
  addressComplement: string;
  neighborhood: string;
  trainingCenterName: string;
  trainingCenterAddress: string;
}

const EMPTY_FORM: ClubFormState = {
  name: '',
  shortCode: '',
  country: 'Brasil',
  city: '',
  stateUf: '',
  logoStorageKey: null,
  legalName: '',
  cnpj: '',
  isSaf: false,
  clubSize: '',
  competitionSeries: '',
  competitionDivision: '',
  accessTier: '',
  responsibleName: '',
  responsibleRole: '',
  responsiblePhone: '',
  responsibleEmail: '',
  postalCode: '',
  streetAddress: '',
  addressNumber: '',
  addressComplement: '',
  neighborhood: '',
  trainingCenterName: '',
  trainingCenterAddress: '',
};

function mapClubToForm(club: ClubSummary): ClubFormState {
  return {
    name: club.name || '',
    shortCode: club.shortCode || '',
    country: club.country || 'Brasil',
    city: club.city ?? '',
    stateUf: club.stateUf ?? '',
    logoStorageKey: club.logoStorageKey ?? null,
    legalName: club.legalName ?? '',
    cnpj: club.cnpj ?? '',
    isSaf: Boolean(club.isSaf),
    clubSize: club.clubSize ?? '',
    competitionSeries: club.competitionSeries ?? '',
    competitionDivision: club.competitionDivision ?? '',
    accessTier: club.accessTier ?? '',
    responsibleName: club.responsibleName ?? '',
    responsibleRole: club.responsibleRole ?? '',
    responsiblePhone: club.responsiblePhone ?? '',
    responsibleEmail: club.responsibleEmail ?? '',
    postalCode: club.postalCode ?? '',
    streetAddress: club.streetAddress ?? '',
    addressNumber: club.addressNumber ?? '',
    addressComplement: club.addressComplement ?? '',
    neighborhood: club.neighborhood ?? '',
    trainingCenterName: club.trainingCenterName ?? '',
    trainingCenterAddress: club.trainingCenterAddress ?? '',
  };
}

function formatCnpjInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function formatCepInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function ClubsManagementSubPage({
  clubs,
  initialClubId = null,
  initialMode = 'edit',
  canCreateClub,
  canManageClubId,
  backLabel = 'Voltar',
  onBack,
  onSelectClub,
  onCreated,
  onUpdated,
  onDeleted,
}: ClubsManagementSubPageProps) {
  const firstManageableClub = useMemo(() => {
    if (initialClubId && clubs.some((c) => c.id === initialClubId)) {
      return clubs.find((c) => c.id === initialClubId) ?? null;
    }
    return clubs.find((c) => canManageClubId(c.id)) ?? clubs[0] ?? null;
  }, [clubs, initialClubId, canManageClubId]);

  const [mode, setMode] = useState<PanelMode>(
    initialMode === 'create' && canCreateClub
      ? 'create'
      : firstManageableClub
        ? 'edit'
        : canCreateClub
          ? 'create'
          : 'edit',
  );
  const [targetClubId, setTargetClubId] = useState<string | null>(
    mode === 'create' ? null : (firstManageableClub?.id ?? null),
  );
  const [form, setForm] = useState<ClubFormState>(
    mode === 'create'
      ? EMPTY_FORM
      : firstManageableClub
        ? mapClubToForm(firstManageableClub)
        : EMPTY_FORM,
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [safFilter, setSafFilter] = useState<'todos' | 'saf' | 'tradicional'>('todos');
  const [confirmDeleteChecked, setConfirmDeleteChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const targetClub = useMemo(
    () => clubs.find((c) => c.id === targetClubId) ?? null,
    [clubs, targetClubId],
  );

  useEffect(() => {
    if (mode !== 'create' && targetClubId && !clubs.some((c) => c.id === targetClubId)) {
      const fallback = clubs.find((c) => canManageClubId(c.id)) ?? clubs[0] ?? null;
      if (fallback) {
        setTargetClubId(fallback.id);
        setForm(mapClubToForm(fallback));
        setMode('edit');
      } else if (canCreateClub) {
        setTargetClubId(null);
        setForm(EMPTY_FORM);
        setMode('create');
      }
    }
  }, [clubs, targetClubId, mode, canManageClubId, canCreateClub]);

  const filteredClubs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return clubs.filter((club) => {
      if (safFilter === 'saf' && !club.isSaf) return false;
      if (safFilter === 'tradicional' && club.isSaf) return false;
      if (!q) return true;
      const haystack = [
        club.name,
        club.shortCode,
        club.legalName,
        club.cnpj,
        club.city,
        club.stateUf,
        club.competitionSeries,
        club.competitionDivision,
        club.clubSize,
        club.responsibleName,
        club.trainingCenterName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clubs, searchTerm, safFilter]);

  function openCreateMode() {
    setMode('create');
    setTargetClubId(null);
    setForm(EMPTY_FORM);
    setConfirmDeleteChecked(false);
    setError(null);
    setSuccessNotice(null);
  }

  function openEditMode(club: ClubSummary) {
    setMode('edit');
    setTargetClubId(club.id);
    setForm(mapClubToForm(club));
    setConfirmDeleteChecked(false);
    setError(null);
    setSuccessNotice(null);
  }

  function openDeleteMode(club: ClubSummary) {
    setMode('delete');
    setTargetClubId(club.id);
    setConfirmDeleteChecked(false);
    setError(null);
    setSuccessNotice(null);
  }

  async function handleSelectLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file, { maxDimension: 320 });
      setForm((prev) => ({ ...prev, logoStorageKey: prepared.dataUrl }));
    } catch (err) {
      setError(err);
    }
  }

  function updateField<K extends keyof ClubFormState>(key: K, value: ClubFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSuccessNotice(null);

    const payload = {
      name: form.name.trim(),
      shortCode: form.shortCode.trim().toUpperCase(),
      country: form.country.trim() || 'Brasil',
      city: form.city.trim() || null,
      stateUf: form.stateUf.trim().toUpperCase() || null,
      logoStorageKey: form.logoStorageKey ?? null,
      legalName: form.legalName.trim() || null,
      cnpj: form.cnpj.trim() || null,
      isSaf: form.isSaf,
      clubSize: form.clubSize.trim() || null,
      competitionSeries: form.competitionSeries.trim() || null,
      competitionDivision: form.competitionDivision.trim() || null,
      accessTier: form.accessTier.trim() || null,
      responsibleName: form.responsibleName.trim() || null,
      responsibleRole: form.responsibleRole.trim() || null,
      responsiblePhone: form.responsiblePhone.trim() || null,
      responsibleEmail: form.responsibleEmail.trim() || null,
      postalCode: form.postalCode.trim() || null,
      streetAddress: form.streetAddress.trim() || null,
      addressNumber: form.addressNumber.trim() || null,
      addressComplement: form.addressComplement.trim() || null,
      neighborhood: form.neighborhood.trim() || null,
      trainingCenterName: form.trainingCenterName.trim() || null,
      trainingCenterAddress: form.trainingCenterAddress.trim() || null,
    };

    try {
      if (mode === 'create') {
        const res = await apiRequest<{ data: ClubSummary }>('/clubs', {
          method: 'POST',
          body: payload,
        });
        await onCreated(res.data);
        setTargetClubId(res.data.id);
        setForm(mapClubToForm(res.data));
        setMode('edit');
        setSuccessNotice(`Clube "${res.data.name}" cadastrado com sucesso.`);
      } else if (mode === 'edit' && targetClub) {
        const res = await apiRequest<{ data: ClubSummary }>(`/clubs/${targetClub.id}`, {
          method: 'PATCH',
          context: { clubId: targetClub.id },
          body: payload,
        });
        await onUpdated(res.data);
        setForm(mapClubToForm(res.data));
        setSuccessNotice(`Dados do clube "${res.data.name}" atualizados com sucesso.`);
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!targetClub || saving || !confirmDeleteChecked) return;
    setSaving(true);
    setError(null);
    setSuccessNotice(null);

    const deletedId = targetClub.id;
    const deletedName = targetClub.name;

    try {
      await apiRequest(`/clubs/${deletedId}`, {
        method: 'DELETE',
        context: { clubId: deletedId },
      });
      await onDeleted(deletedId);
      setConfirmDeleteChecked(false);
      setMode(canCreateClub ? 'create' : 'edit');
      setTargetClubId(null);
      setForm(EMPTY_FORM);
      setSuccessNotice(`Clube "${deletedName}" excluído e sigla liberada.`);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  const canEditSelected =
    mode === 'create' ? canCreateClub : Boolean(targetClub && canManageClubId(targetClub.id));

  return (
    <div className="space-y-5">
      {/* Cabeçalho da Sub-Página */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-5 py-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-surface-subtle px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-card-surface"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-on-card-surface">
                Gestão Institucional de Clubes
              </h2>
              <span className="rounded bg-surface-subtle px-2 py-0.5 text-[11px] font-bold text-text-secondary">
                {clubs.length} {clubs.length === 1 ? 'clube vinculado' : 'clubes vinculados'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-text-secondary">
              Centralize cadastro básico, CNPJ, razão social, regime SAF, divisão, responsável,
              endereço da sede e localização do CT.
            </p>
          </div>
        </div>

        {canCreateClub && (
          <button
            type="button"
            onClick={openCreateMode}
            className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5 text-gold-accent" />
            Novo Clube
          </button>
        )}
      </section>

      {successNotice && (
        <div className="flex items-center gap-2 rounded-md border border-success/40 bg-success-bg px-4 py-2.5 text-xs font-bold text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      {Boolean(error) && <ErrorAlertCard error={error} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Coluna Esquerda: Diretório Organizado de Clubes */}
        <aside className="lg:col-span-5">
          <div className="rounded-md border border-border-subtle bg-card-surface p-4">
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <h3 className="font-display text-sm font-bold text-on-card-surface">
                Clubes Cadastrados ({filteredClubs.length})
              </h3>
              <select
                aria-label="Filtrar por regime societário"
                value={safFilter}
                onChange={(e) =>
                  setSafFilter(e.target.value as 'todos' | 'saf' | 'tradicional')
                }
                className="rounded border border-border-strong bg-card-surface px-2.5 py-1 text-xs font-bold text-on-card-surface focus:border-header-dark focus:outline-none"
              >
                <option value="todos">Todos os regimes</option>
                <option value="saf">Somente SAF</option>
                <option value="tradicional">Não SAF / Associação</option>
              </select>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome, sigla, CNPJ, cidade, série..."
                className="w-full rounded border border-border-strong bg-card-surface py-1.5 pl-8 pr-3 text-xs text-on-card-surface focus:border-header-dark focus:outline-none"
              />
            </div>

            <div className="mt-3 max-h-[680px] space-y-2.5 overflow-y-auto pr-1">
              {filteredClubs.length === 0 ? (
                <div className="rounded border border-border-subtle bg-surface-subtle p-4 text-center text-xs text-text-secondary">
                  Nenhum clube encontrado com os filtros atuais.
                </div>
              ) : (
                filteredClubs.map((club) => {
                  const isActiveTarget = mode !== 'create' && club.id === targetClubId;
                  const canManageThis = canManageClubId(club.id);
                  const locationText = [club.city, club.stateUf, club.country]
                    .filter(Boolean)
                    .join(' · ');
                  const competitionText = [
                    club.competitionSeries,
                    club.competitionDivision,
                    club.clubSize,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={club.id}
                      className={`rounded-md border p-3 transition ${
                        isActiveTarget
                          ? 'border-header-dark bg-gold-soft/35'
                          : 'border-border-subtle bg-card-surface hover:bg-surface-subtle'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => openEditMode(club)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        >
                          <ClubLogoBadge
                            logoStorageKey={club.logoStorageKey}
                            shortCode={club.shortCode}
                            name={club.name}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-bold text-on-card-surface">
                                {club.name}
                              </p>
                              <span className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-bold text-text-secondary">
                                {club.shortCode}
                              </span>
                              {club.isSaf && (
                                <span className="rounded bg-pitch-turf px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  SAF
                                </span>
                              )}
                            </div>

                            {club.legalName && (
                              <p className="mt-0.5 truncate text-[11px] text-text-secondary">
                                {club.legalName}
                                {club.cnpj ? ` · ${club.cnpj}` : ''}
                              </p>
                            )}
                            {!club.legalName && club.cnpj && (
                              <p className="mt-0.5 truncate font-mono text-[11px] text-text-secondary">
                                CNPJ: {club.cnpj}
                              </p>
                            )}
                            {competitionText && (
                              <p className="mt-0.5 truncate text-[11px] font-medium text-on-card-surface">
                                {competitionText}
                              </p>
                            )}
                            <p className="mt-0.5 truncate text-[11px] text-text-muted">
                              {locationText || 'Localização não informada'}
                              {club.trainingCenterName ? ` · CT: ${club.trainingCenterName}` : ''}
                            </p>
                          </div>
                        </button>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-border-subtle pt-2">
                        {onSelectClub && (
                          <button
                            type="button"
                            onClick={() => onSelectClub(club.id)}
                            className="mr-auto rounded border border-border-strong bg-card-surface px-2.5 py-1 text-[11px] font-bold text-on-card-surface hover:bg-surface-subtle"
                          >
                            Usar Clube
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditMode(club)}
                          className="inline-flex items-center gap-1 rounded border border-border-strong bg-card-surface px-2.5 py-1 text-[11px] font-bold text-on-card-surface hover:bg-surface-subtle"
                        >
                          <Pencil className="h-3 w-3" />
                          {canManageThis ? 'Editar' : 'Visualizar'}
                        </button>
                        {canManageThis && (
                          <button
                            type="button"
                            onClick={() => openDeleteMode(club)}
                            className="inline-flex items-center gap-1 rounded border border-danger/30 bg-card-surface px-2.5 py-1 text-[11px] font-bold text-danger hover:bg-danger-bg"
                          >
                            <Trash2 className="h-3 w-3" />
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Coluna Direita: Ficha Completa do Clube (Criar / Editar / Excluir) */}
        <section className="lg:col-span-7">
          {mode === 'delete' && targetClub ? (
            <div className="space-y-4 rounded-md border border-border-subtle bg-card-surface p-5">
              <div className="flex items-start gap-3 rounded-md border border-danger/30 bg-danger-bg p-4">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
                <div className="space-y-1.5">
                  <h3 className="font-display text-base font-bold text-danger">
                    Confirmar exclusão do clube {targetClub.name} ({targetClub.shortCode})
                  </h3>
                  <p className="text-xs text-text-secondary">
                    O clube será desativado com segurança, removendo-o da lista de acesso dos
                    membros e liberando a sigla <strong>{targetClub.shortCode}</strong> para novos
                    cadastros. A integridade dos registros históricos e de auditoria é preservada.
                  </p>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded border border-border-subtle bg-surface-subtle p-3 text-xs font-bold text-on-card-surface">
                <input
                  type="checkbox"
                  checked={confirmDeleteChecked}
                  onChange={(e) => setConfirmDeleteChecked(e.target.checked)}
                  className="h-4 w-4 rounded border-border-strong"
                />
                <span>
                  Confirmo que desejo excluir o clube {targetClub.name} ({targetClub.shortCode})
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => openEditMode(targetClub)}
                  className="rounded border border-border-strong px-4 py-2 text-xs font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-50"
                >
                  Voltar à Edição
                </button>
                <button
                  type="button"
                  disabled={saving || !confirmDeleteChecked}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-1.5 rounded bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {saving ? 'Excluindo...' : 'Excluir Clube'}
                </button>
              </div>
            </div>
          ) : mode !== 'create' && !targetClub ? (
            <div className="rounded-md border border-border-subtle bg-card-surface p-8 text-center">
              <Building2 className="mx-auto h-8 w-8 text-text-muted" />
              <h3 className="mt-2 font-display text-base font-bold text-on-card-surface">
                Selecione um clube no diretório
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                Escolha um clube à esquerda para editar suas informações institucionais ou clique em{' '}
                <strong>Novo Clube</strong>.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Cabeçalho do Formulário */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <ClubLogoBadge
                    logoStorageKey={form.logoStorageKey}
                    shortCode={form.shortCode || 'CLUBE'}
                    name={form.name || 'Clube'}
                    size="md"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold text-on-card-surface">
                      {mode === 'create'
                        ? 'Novo Cadastro de Clube'
                        : `${targetClub?.name} (${targetClub?.shortCode})`}
                    </h3>
                    <p className="text-xs text-text-secondary">
                      {mode === 'create'
                        ? 'Preencha os blocos cadastrais do novo clube vinculado à sua gestão'
                        : canEditSelected
                          ? 'Edite os dados institucionais, esportivos e de localização do clube'
                          : 'Visualização somente leitura (apenas Diretor ou Coordenador Técnico do clube podem editar)'}
                    </p>
                  </div>
                </div>
                {mode === 'edit' && targetClub && canEditSelected && (
                  <button
                    type="button"
                    onClick={() => openDeleteMode(targetClub)}
                    className="inline-flex items-center gap-1 rounded border border-danger/30 bg-card-surface px-3 py-1.5 text-xs font-bold text-danger hover:bg-danger-bg"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir Clube
                  </button>
                )}
              </div>

              {/* Card 1: Cadastro Básico & Escudo */}
              <div className="rounded-md border border-border-subtle bg-card-surface p-5">
                <div className="mb-3 flex items-center gap-2 border-b border-border-subtle pb-2">
                  <Building2 className="h-4 w-4 text-header-dark" />
                  <h4 className="font-display text-xs font-bold uppercase tracking-wide text-on-card-surface">
                    1. Cadastro Básico &amp; Identidade Visual
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-text-secondary">
                      Nome do Clube *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!canEditSelected}
                      minLength={2}
                      maxLength={160}
                      value={form.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      placeholder="Ex.: 5Play Sports FC"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Sigla *</label>
                    <input
                      type="text"
                      required
                      disabled={!canEditSelected}
                      minLength={2}
                      maxLength={12}
                      pattern="[A-Za-z0-9_-]+"
                      title="Use apenas letras, números, hífen ou underscore."
                      value={form.shortCode}
                      onChange={(e) => updateField('shortCode', e.target.value.toUpperCase())}
                      placeholder="5PLAY"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm uppercase text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <div className="flex flex-wrap items-center gap-3 rounded border border-border-subtle bg-surface-subtle p-3">
                      <ClubLogoBadge
                        logoStorageKey={form.logoStorageKey}
                        shortCode={form.shortCode || 'CLUBE'}
                        name={form.name || 'Clube'}
                        size="md"
                      />
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-on-card-surface">
                          Escudo / Logotipo do Clube (opcional)
                        </span>
                        {canEditSelected && (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1 text-xs font-bold text-on-card-surface hover:bg-surface-subtle">
                              <Camera className="h-3.5 w-3.5 text-header-dark" />
                              Enviar Imagem
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleSelectLogo}
                                className="hidden"
                              />
                            </label>
                            {form.logoStorageKey && (
                              <button
                                type="button"
                                onClick={() => updateField('logoStorageKey', null)}
                                className="inline-flex items-center gap-1 rounded border border-border-strong bg-card-surface px-2.5 py-1 text-xs font-bold text-danger hover:bg-surface-subtle"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remover Escudo
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Dados Jurídicos, Porte & Responsável */}
              <div className="rounded-md border border-border-subtle bg-card-surface p-5">
                <div className="mb-3 flex items-center gap-2 border-b border-border-subtle pb-2">
                  <ShieldCheck className="h-4 w-4 text-header-dark" />
                  <h4 className="font-display text-xs font-bold uppercase tracking-wide text-on-card-surface">
                    2. Dados Jurídicos, Porte &amp; Responsável
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-text-secondary">
                      Razão Social
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={200}
                      value={form.legalName}
                      onChange={(e) => updateField('legalName', e.target.value)}
                      placeholder="Ex.: 5Play Sports Futebol S.A.F."
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">CNPJ</label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={18}
                      value={form.cnpj}
                      onChange={(e) => updateField('cnpj', formatCnpjInput(e.target.value))}
                      placeholder="00.000.000/0001-00"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-text-secondary">
                      Natureza / É SAF?
                    </label>
                    <div className="mt-1 grid grid-cols-2 gap-1.5 rounded border border-border-strong bg-surface-subtle p-1">
                      <button
                        type="button"
                        disabled={!canEditSelected}
                        onClick={() => updateField('isSaf', true)}
                        className={`rounded py-1.5 text-xs font-bold transition ${
                          form.isSaf
                            ? 'bg-pitch-turf text-white'
                            : 'text-text-secondary hover:text-on-card-surface'
                        }`}
                      >
                        Sim (SAF)
                      </button>
                      <button
                        type="button"
                        disabled={!canEditSelected}
                        onClick={() => updateField('isSaf', false)}
                        className={`rounded py-1.5 text-xs font-bold transition ${
                          !form.isSaf
                            ? 'bg-header-dark text-white'
                            : 'text-text-secondary hover:text-on-card-surface'
                        }`}
                      >
                        Não (Associação)
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-text-secondary">
                      Porte do Clube
                    </label>
                    <input
                      type="text"
                      list="club-size-suggestions"
                      disabled={!canEditSelected}
                      maxLength={60}
                      value={form.clubSize}
                      onChange={(e) => updateField('clubSize', e.target.value)}
                      placeholder="Ex.: Grande Porte, Médio Porte, Clube Formador"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                    <datalist id="club-size-suggestions">
                      <option value="Grande Porte" />
                      <option value="Médio Porte" />
                      <option value="Pequeno Porte" />
                      <option value="Clube Formador / Base" />
                      <option value="Projeto Social / Escolinha" />
                    </datalist>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-text-secondary">
                      Responsável pelo Clube
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={160}
                      value={form.responsibleName}
                      onChange={(e) => updateField('responsibleName', e.target.value)}
                      placeholder="Nome completo do diretor / presidente"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">
                      Cargo do Responsável
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={80}
                      value={form.responsibleRole}
                      onChange={(e) => updateField('responsibleRole', e.target.value)}
                      placeholder="Ex.: Presidente, CEO, Diretor"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-text-secondary">
                      Telefone do Responsável
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={32}
                      value={form.responsiblePhone}
                      onChange={(e) => updateField('responsiblePhone', e.target.value)}
                      placeholder="(11) 99999-9999"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-text-secondary">
                      E-mail do Responsável / Institucional
                    </label>
                    <input
                      type="email"
                      disabled={!canEditSelected}
                      maxLength={180}
                      value={form.responsibleEmail}
                      onChange={(e) => updateField('responsibleEmail', e.target.value)}
                      placeholder="diretoria@clube.com.br"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                </div>
              </div>

              {/* Card 3: Competição & Acesso */}
              <div className="rounded-md border border-border-subtle bg-card-surface p-5">
                <div className="mb-3 flex items-center gap-2 border-b border-border-subtle pb-2">
                  <Trophy className="h-4 w-4 text-header-dark" />
                  <h4 className="font-display text-xs font-bold uppercase tracking-wide text-on-card-surface">
                    3. Série, Divisão &amp; Acesso
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Série</label>
                    <input
                      type="text"
                      list="club-series-suggestions"
                      disabled={!canEditSelected}
                      maxLength={60}
                      value={form.competitionSeries}
                      onChange={(e) => updateField('competitionSeries', e.target.value)}
                      placeholder="Ex.: Série A, Série B, Base"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                    <datalist id="club-series-suggestions">
                      <option value="Série A" />
                      <option value="Série B" />
                      <option value="Série C" />
                      <option value="Série D" />
                      <option value="Estadual" />
                      <option value="Base / Formação" />
                      <option value="Sem Série" />
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Divisão</label>
                    <input
                      type="text"
                      list="club-division-suggestions"
                      disabled={!canEditSelected}
                      maxLength={60}
                      value={form.competitionDivision}
                      onChange={(e) => updateField('competitionDivision', e.target.value)}
                      placeholder="Ex.: 1ª Divisão, Divisão de Base"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                    <datalist id="club-division-suggestions">
                      <option value="1ª Divisão" />
                      <option value="2ª Divisão" />
                      <option value="3ª Divisão" />
                      <option value="Divisão de Base" />
                      <option value="Regional" />
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Acesso</label>
                    <input
                      type="text"
                      list="club-access-suggestions"
                      disabled={!canEditSelected}
                      maxLength={80}
                      value={form.accessTier}
                      onChange={(e) => updateField('accessTier', e.target.value)}
                      placeholder="Ex.: Elite Nacional, Acesso Estadual"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                    <datalist id="club-access-suggestions">
                      <option value="Elite Nacional" />
                      <option value="Acesso Nacional" />
                      <option value="Estadual Principal" />
                      <option value="Acesso Estadual" />
                      <option value="Formação / Categorias de Base" />
                      <option value="Amador / Projeto" />
                    </datalist>
                  </div>
                </div>
              </div>

              {/* Card 4: Endereço da Sede & Localização do CT */}
              <div className="rounded-md border border-border-subtle bg-card-surface p-5">
                <div className="mb-3 flex items-center gap-2 border-b border-border-subtle pb-2">
                  <MapPin className="h-4 w-4 text-header-dark" />
                  <h4 className="font-display text-xs font-bold uppercase tracking-wide text-on-card-surface">
                    4. Endereço da Sede &amp; Localização do CT
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-text-secondary">CEP</label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={10}
                      value={form.postalCode}
                      onChange={(e) => updateField('postalCode', formatCepInput(e.target.value))}
                      placeholder="00000-000"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-text-secondary">
                      Endereço / Logradouro
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={200}
                      value={form.streetAddress}
                      onChange={(e) => updateField('streetAddress', e.target.value)}
                      placeholder="Rua, Avenida ou Rodovia"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Número</label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={20}
                      value={form.addressNumber}
                      onChange={(e) => updateField('addressNumber', e.target.value)}
                      placeholder="S/N"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-text-secondary">
                      Complemento
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={100}
                      value={form.addressComplement}
                      onChange={(e) => updateField('addressComplement', e.target.value)}
                      placeholder="Bloco, Sala, Complexo"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-text-secondary">Bairro</label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={100}
                      value={form.neighborhood}
                      onChange={(e) => updateField('neighborhood', e.target.value)}
                      placeholder="Bairro / Distrito"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-text-secondary">Cidade</label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={100}
                      value={form.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder="São Paulo"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">UF</label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={4}
                      value={form.stateUf}
                      onChange={(e) => updateField('stateUf', e.target.value.toUpperCase())}
                      placeholder="SP"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm uppercase text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-text-secondary">País *</label>
                    <input
                      type="text"
                      required
                      disabled={!canEditSelected}
                      minLength={2}
                      maxLength={80}
                      value={form.country}
                      onChange={(e) => updateField('country', e.target.value)}
                      placeholder="Brasil"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>

                  <div className="sm:col-span-3 border-t border-border-subtle pt-3">
                    <label className="block text-xs font-bold text-text-secondary">
                      Nome do CT (Centro de Treinamento)
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={160}
                      value={form.trainingCenterName}
                      onChange={(e) => updateField('trainingCenterName', e.target.value)}
                      placeholder="Ex.: CT 5Play Barra Funda"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                  <div className="sm:col-span-3 border-t border-border-subtle pt-3">
                    <label className="block text-xs font-bold text-text-secondary">
                      Localização / Endereço do CT
                    </label>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      maxLength={300}
                      value={form.trainingCenterAddress}
                      onChange={(e) => updateField('trainingCenterAddress', e.target.value)}
                      placeholder="Endereço completo, km ou coordenadas do CT"
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none disabled:bg-surface-subtle"
                    />
                  </div>
                </div>
              </div>

              {/* Barra de Ação */}
              {canEditSelected && (
                <div className="flex flex-wrap items-center justify-end gap-2 rounded-md border border-border-subtle bg-card-surface px-5 py-3.5">
                  <button
                    type="button"
                    onClick={onBack}
                    disabled={saving}
                    className="rounded border border-border-strong px-4 py-2 text-xs font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-50"
                  >
                    {backLabel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded bg-header-dark px-5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-gold-accent" />
                    {saving
                      ? 'Salvando...'
                      : mode === 'create'
                        ? 'Cadastrar Clube'
                        : 'Salvar Dados do Clube'}
                  </button>
                </div>
              )}
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
