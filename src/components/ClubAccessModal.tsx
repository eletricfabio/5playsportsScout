import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/apiClient';
import { formatDatePtBr, ROLE_LABELS } from '../lib/formatters';
import type {
  CategorySummary,
  ClubInvitationRecord,
  ClubMembershipRecord,
  EmailDeliveryResult,
  RbacRole,
} from '../types/api';
import { Modal } from './Modal';
import { ErrorAlertCard } from './StateFeedback';

type AccessTab = 'invitations' | 'members' | 'roles';

interface DeliveryNotice {
  email: string;
  role: RbacRole;
  result: EmailDeliveryResult;
}

const RBAC_ROLE_DETAILS: Array<{
  role: RbacRole;
  scopeSummary: string;
  permissions: string[];
  clinicalAccess: string;
}> = [
  {
    role: 'diretor',
    scopeSummary: 'Gestão executiva do clube, convites, vínculos RBAC e operação esportiva',
    permissions: [
      'Cadastrar e editar atletas, carreira, troféus e partidas de scout',
      'Gerenciar responsáveis legais, termos LGPD, documentos e importações',
      'Autorizar e-mails, gerenciar membros ativos e visualizar logs de auditoria',
    ],
    clinicalAccess:
      'Vê projeção de prontidão esportiva. Dados clínicos detalhados (bioimpedância e anamnese) exigem também o perfil Médico / Fisiologia (LGPD Art. 11).',
  },
  {
    role: 'coordenador_tecnico',
    scopeSummary: 'Coordenação técnica por categoria ou clube completo',
    permissions: [
      'Cadastrar e editar atletas, scout de partidas, crescimento e documentos',
      'Conceder convites e validar documentos federativos',
      'Acompanhar prontidão esportiva dos atletas da(s) sua(s) categoria(s)',
    ],
    clinicalAccess:
      'Vê projeção de prontidão esportiva (sem prontuário médico completo).',
  },
  {
    role: 'scout_analista',
    scopeSummary: 'Análise de desempenho, partidas, finalizações e crescimento físico',
    permissions: [
      'Lançar e editar partidas, mapas de finalização, carreira e troféus',
      'Registrar medições de crescimento e importar planilhas de scout',
      'Visualizar status LGPD e documentação básica sem acessar CPF ou prontuário',
    ],
    clinicalAccess:
      'Vê projeção de prontidão esportiva (sem dados sensíveis de saúde ou CPF).',
  },
  {
    role: 'medico_fisiologia',
    scopeSummary: 'Departamento Médico, Fisiologia e Saúde do Atleta',
    permissions: [
      'Registrar e excluir avaliações de bioimpedância segmentar',
      'Registrar anamnese clínica, ECG/cardiologia e controlar lesões/altas',
      'Consultar crescimento, responsáveis legais, termos LGPD e auditoria',
    ],
    clinicalAccess: 'Acesso completo de leitura e escrita ao prontuário clínico (LGPD Art. 11).',
  },
  {
    role: 'responsavel_legal',
    scopeSummary: 'Pai, mãe ou tutor vinculado ao(s) atleta(s) menor(es)',
    permissions: [
      'Acesso restrito exclusivamente aos atletas vinculados ao seu usuário/e-mail',
      'Assinar ou revogar termos de consentimento LGPD e enviar documentos',
      'Acompanhar desenvolvimento esportivo, crescimento e prontuário clínico',
    ],
    clinicalAccess:
      'Leitura autorizada de bioimpedância, anamnese e lesões apenas dos atletas sob sua responsabilidade.',
  },
];

export function ClubAccessModal({
  open,
  onClose,
  clubId,
  clubName,
  categories,
  currentUserId,
  onCurrentUserRolesChanged,
}: {
  open: boolean;
  onClose: () => void;
  clubId: string;
  clubName: string;
  categories: CategorySummary[];
  currentUserId: string | undefined;
  onCurrentUserRolesChanged: () => Promise<void> | void;
}) {
  const [activeTab, setActiveTab] = useState<AccessTab>('invitations');

  // Invitations state
  const [invitations, setInvitations] = useState<ClubInvitationRecord[]>([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [invitationsError, setInvitationsError] = useState<unknown>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<RbacRole>('scout_analista');
  const [inviteCategoryId, setInviteCategoryId] = useState('');
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<DeliveryNotice | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<'link' | 'text' | null>(null);

  // Memberships state
  const [memberships, setMemberships] = useState<ClubMembershipRecord[]>([]);
  const [membershipsLoading, setMembershipsLoading] = useState(false);
  const [membershipsError, setMembershipsError] = useState<unknown>(null);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantRole, setGrantRole] = useState<RbacRole>('medico_fisiologia');
  const [grantCategoryId, setGrantCategoryId] = useState('');
  const [submittingGrant, setSubmittingGrant] = useState(false);
  const [memberActionMessage, setMemberActionMessage] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    if (!clubId) return;
    setInvitationsLoading(true);
    setInvitationsError(null);
    try {
      const res = await apiRequest<{ data: ClubInvitationRecord[] }>(
        `/clubs/${clubId}/invitations`,
        { context: { clubId } },
      );
      setInvitations(res.data);
    } catch (err) {
      setInvitationsError(err);
    } finally {
      setInvitationsLoading(false);
    }
  }, [clubId]);

  const loadMemberships = useCallback(async () => {
    if (!clubId) return;
    setMembershipsLoading(true);
    setMembershipsError(null);
    try {
      const res = await apiRequest<{ data: ClubMembershipRecord[] }>(
        `/clubs/${clubId}/memberships`,
        { context: { clubId } },
      );
      setMemberships(res.data);
    } catch (err) {
      setMembershipsError(err);
    } finally {
      setMembershipsLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    if (!open || !clubId) return;
    setDeliveryNotice(null);
    setMemberActionMessage(null);
    void Promise.all([loadInvitations(), loadMemberships()]);
  }, [open, clubId, loadInvitations, loadMemberships]);

  const distinctMembers = useMemo(() => {
    const map = new Map<string, { userId: string; fullName: string; email: string }>();
    for (const m of memberships) {
      if (!map.has(m.userId)) {
        map.set(m.userId, {
          userId: m.userId,
          fullName: m.userFullName,
          email: m.userEmail,
        });
      }
    }
    return Array.from(map.values());
  }, [memberships]);

  useEffect(() => {
    if (distinctMembers.length > 0 && !grantUserId) {
      const preferred =
        distinctMembers.find((u) => u.userId === currentUserId)?.userId ?? distinctMembers[0].userId;
      setGrantUserId(preferred);
    }
  }, [distinctMembers, grantUserId, currentUserId]);

  async function handleCopy(kind: 'link' | 'text', notice: DeliveryNotice) {
    const content =
      kind === 'link'
        ? notice.result.inviteUrl
        : `Olá! Você recebeu acesso ao clube ${clubName} no 5Play Sports Scout com o perfil ${ROLE_LABELS[notice.role]}.\n\nAcesse com o e-mail ${notice.email} em: ${notice.result.inviteUrl}`;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFlag(kind);
      window.setTimeout(() => setCopiedFlag(null), 2500);
    } catch {
      setInvitationsError(
        new Error('Não foi possível copiar automaticamente. Copie o link exibido abaixo.'),
      );
    }
  }

  async function handleCreateInvitation(e: FormEvent) {
    e.preventDefault();
    const emailNormalized = inviteEmail.trim().toLowerCase();
    if (!clubId || !emailNormalized) return;

    setSubmittingInvite(true);
    setInvitationsError(null);
    try {
      const res = await apiRequest<{
        data: { id: string; emailDelivery: EmailDeliveryResult };
      }>(`/clubs/${clubId}/invitations`, {
        method: 'POST',
        context: { clubId },
        body: {
          email: emailNormalized,
          role: inviteRole,
          categoryId: inviteCategoryId || null,
        },
      });
      setDeliveryNotice({
        email: emailNormalized,
        role: inviteRole,
        result: res.data.emailDelivery,
      });
      setInviteEmail('');
      await loadInvitations();
    } catch (err) {
      setInvitationsError(err);
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleReauthorizeInvitation(inv: ClubInvitationRecord) {
    if (!clubId) return;
    setResendingId(inv.id);
    setInvitationsError(null);
    try {
      const res = await apiRequest<{
        data: { id: string; emailDelivery: EmailDeliveryResult };
      }>(`/clubs/${clubId}/invitations`, {
        method: 'POST',
        context: { clubId },
        body: {
          email: inv.email,
          role: inv.role,
          categoryId: inv.categoryId,
        },
      });
      setDeliveryNotice({
        email: inv.email,
        role: inv.role,
        result: res.data.emailDelivery,
      });
      await loadInvitations();
    } catch (err) {
      setInvitationsError(err);
    } finally {
      setResendingId(null);
    }
  }

  async function handleResendInvitation(inv: ClubInvitationRecord) {
    if (!clubId) return;
    setResendingId(inv.id);
    setInvitationsError(null);
    try {
      const res = await apiRequest<{
        data: { id: string; emailDelivery: EmailDeliveryResult };
      }>(`/clubs/${clubId}/invitations/${inv.id}/resend`, {
        method: 'POST',
        context: { clubId },
      });
      setDeliveryNotice({
        email: inv.email,
        role: inv.role,
        result: res.data.emailDelivery,
      });
    } catch (err) {
      setInvitationsError(err);
    } finally {
      setResendingId(null);
    }
  }

  async function handleRevokeInvitation(invitationId: string) {
    if (!clubId) return;
    setInvitationsError(null);
    try {
      await apiRequest(`/clubs/${clubId}/invitations/${invitationId}`, {
        method: 'DELETE',
        context: { clubId },
      });
      await loadInvitations();
    } catch (err) {
      setInvitationsError(err);
    }
  }

  async function handleGrantMembership(e: FormEvent) {
    e.preventDefault();
    if (!clubId || !grantUserId) return;
    setSubmittingGrant(true);
    setMembershipsError(null);
    setMemberActionMessage(null);
    try {
      await apiRequest(`/clubs/${clubId}/memberships`, {
        method: 'POST',
        context: { clubId },
        body: {
          userId: grantUserId,
          role: grantRole,
          categoryId: grantCategoryId || null,
        },
      });
      await loadMemberships();
      if (grantUserId === currentUserId) {
        await onCurrentUserRolesChanged();
      }
      setMemberActionMessage(
        `Perfil ${ROLE_LABELS[grantRole]} atribuído com sucesso.`,
      );
    } catch (err) {
      setMembershipsError(err);
    } finally {
      setSubmittingGrant(false);
    }
  }

  async function handleRevokeMembership(membership: ClubMembershipRecord) {
    if (!clubId) return;
    setMembershipsError(null);
    setMemberActionMessage(null);
    try {
      await apiRequest(`/clubs/${clubId}/memberships/${membership.id}`, {
        method: 'DELETE',
        context: { clubId },
      });
      await loadMemberships();
      if (membership.userId === currentUserId) {
        await onCurrentUserRolesChanged();
      }
      setMemberActionMessage(
        `Perfil ${ROLE_LABELS[membership.role]} de ${membership.userFullName} revogado.`,
      );
    } catch (err) {
      setMembershipsError(err);
    }
  }

  const safeMailtoUrl =
    deliveryNotice && deliveryNotice.result.mailtoUrl.startsWith('mailto:')
      ? deliveryNotice.result.mailtoUrl
      : undefined;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Gestão de Acessos, Convites & Perfis RBAC"
      subtitle={`${clubName} · Controle de e-mails autorizados, membros ativos e permissões do clube.`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Abas internas */}
        <div className="flex flex-wrap gap-1 border-b border-border-subtle pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('invitations')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'invitations'
                ? 'bg-header-dark text-white'
                : 'text-text-secondary hover:bg-surface-subtle'
            }`}
          >
            <Mail className="h-3.5 w-3.5 text-gold-accent" />
            Convites &amp; Envio de E-mail ({invitations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'members'
                ? 'bg-header-dark text-white'
                : 'text-text-secondary hover:bg-surface-subtle'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-gold-accent" />
            Membros Ativos ({memberships.filter((m) => m.isActive).length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'roles'
                ? 'bg-header-dark text-white'
                : 'text-text-secondary hover:bg-surface-subtle'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-gold-accent" />
            Perfis RBAC (Análise)
          </button>
        </div>

        {/* ABA 1: Convites & Envio */}
        {activeTab === 'invitations' && (
          <div className="space-y-4">
            {Boolean(invitationsError) && (
              <ErrorAlertCard error={invitationsError} onRetry={() => void loadInvitations()} />
            )}

            <form
              onSubmit={handleCreateInvitation}
              className="space-y-3 rounded-md border border-border-subtle bg-surface-subtle p-4"
            >
              <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                Autorizar Novo E-mail no Clube
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-text-secondary">
                    E-mail Google, Hotmail ou Corporativo *
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="profissional@clube.com"
                    className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-text-secondary">
                    Perfil RBAC *
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as RbacRole)}
                    className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                  >
                    {(Object.keys(ROLE_LABELS) as RbacRole[]).map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-secondary">Categoria</label>
                  <select
                    value={inviteCategoryId}
                    onChange={(e) => setInviteCategoryId(e.target.value)}
                    className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                  >
                    <option value="">Todas (Geral)</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-text-muted">
                  Ao entrar com Google ou e-mail verificado, o convite pendente é convertido
                  automaticamente em vínculo ativo.
                </p>
                <button
                  type="submit"
                  disabled={submittingInvite}
                  className="inline-flex items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-60"
                >
                  <UserPlus className="h-3.5 w-3.5 text-gold-accent" />
                  {submittingInvite ? 'Autorizando...' : 'Autorizar & Enviar Convite'}
                </button>
              </div>
            </form>

            {deliveryNotice && (
              <div
                className={`rounded-md border p-3.5 text-xs ${
                  deliveryNotice.result.sent
                    ? 'border-success/40 bg-success-bg text-on-card-surface'
                    : 'border-warning/40 bg-warning-bg text-on-warning-bg'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {deliveryNotice.result.sent
                        ? `E-mail disparado automaticamente para ${deliveryNotice.email}`
                        : `Convite liberado no banco para ${deliveryNotice.email}`}
                    </p>
                    {!deliveryNotice.result.sent && deliveryNotice.result.reason && (
                      <p className="mt-1 opacity-90">{deliveryNotice.result.reason}</p>
                    )}
                    <p className="mt-1 font-mono text-[11px] opacity-80">
                      Link de acesso: {deliveryNotice.result.inviteUrl}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {safeMailtoUrl && (
                    <a
                      href={safeMailtoUrl}
                      className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
                    >
                      <Mail className="h-3.5 w-3.5 text-gold-accent" />
                      Abrir no Meu E-mail
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopy('text', deliveryNotice)}
                    className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                  >
                    {copiedFlag === 'text' ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedFlag === 'text' ? 'Mensagem Copiada!' : 'Copiar Convite Completo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy('link', deliveryNotice)}
                    className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                  >
                    {copiedFlag === 'link' ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedFlag === 'link' ? 'Link Copiado!' : 'Copiar Link'}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                Histórico de Convites &amp; Liberações
              </h4>
              {invitationsLoading ? (
                <div className="h-16 rounded bg-surface-subtle" />
              ) : invitations.length === 0 ? (
                <p className="rounded border border-dashed border-border-subtle p-4 text-center text-xs text-text-muted">
                  Nenhum e-mail autorizado cadastrado para este clube.
                </p>
              ) : (
                <div className="max-h-64 divide-y divide-border-subtle overflow-y-auto rounded border border-border-subtle">
                  {invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-on-card-surface">{inv.email}</p>
                        <p className="text-text-muted">
                          {ROLE_LABELS[inv.role]}
                          {inv.categoryName ? ` · ${inv.categoryName}` : ' · Todas as categorias'}
                          {' · '}
                          {formatDatePtBr(inv.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 font-bold uppercase ${
                            inv.status === 'aceito'
                              ? 'bg-success-bg text-success'
                              : inv.status === 'pendente'
                                ? 'bg-gold-soft text-on-card-surface'
                                : 'bg-surface-subtle text-text-muted'
                          }`}
                        >
                          {inv.status}
                        </span>

                        {inv.status === 'pendente' && (
                          <>
                            <button
                              type="button"
                              disabled={resendingId === inv.id}
                              onClick={() => void handleResendInvitation(inv)}
                              className="inline-flex items-center gap-1 rounded border border-border-strong px-2 py-1 font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-50"
                            >
                              <Send className="h-3 w-3 text-bi-blue" />
                              {resendingId === inv.id ? 'Preparando...' : 'Enviar / Copiar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRevokeInvitation(inv.id)}
                              title="Revogar convite"
                              className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}

                        {(inv.status === 'revogado' || inv.status === 'expirado') && (
                          <button
                            type="button"
                            disabled={resendingId === inv.id}
                            onClick={() => void handleReauthorizeInvitation(inv)}
                            className="inline-flex items-center gap-1 rounded border border-border-strong px-2 py-1 font-bold text-bi-blue hover:bg-surface-subtle disabled:opacity-50"
                          >
                            <RefreshCw className="h-3 w-3" />
                            {resendingId === inv.id ? 'Reautorizando...' : 'Reautorizar'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 2: Membros Ativos */}
        {activeTab === 'members' && (
          <div className="space-y-4">
            {Boolean(membershipsError) && (
              <ErrorAlertCard error={membershipsError} onRetry={() => void loadMemberships()} />
            )}

            {memberActionMessage && (
              <div className="rounded border border-success/40 bg-success-bg px-3 py-2 text-xs font-bold text-success">
                {memberActionMessage}
              </div>
            )}

            {distinctMembers.length > 0 && (
              <form
                onSubmit={handleGrantMembership}
                className="space-y-3 rounded-md border border-border-subtle bg-surface-subtle p-4"
              >
                <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                  Atribuir Perfil Adicional a Membro Ativo
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Usuário *</label>
                    <select
                      value={grantUserId}
                      onChange={(e) => setGrantUserId(e.target.value)}
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2.5 py-2 text-xs"
                    >
                      {distinctMembers.map((u) => (
                        <option key={u.userId} value={u.userId}>
                          {u.fullName} ({u.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">Perfil *</label>
                    <select
                      value={grantRole}
                      onChange={(e) => setGrantRole(e.target.value as RbacRole)}
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2.5 py-2 text-xs"
                    >
                      {(Object.keys(ROLE_LABELS) as RbacRole[]).map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary">
                      Categoria
                    </label>
                    <select
                      value={grantCategoryId}
                      onChange={(e) => setGrantCategoryId(e.target.value)}
                      className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2.5 py-2 text-xs"
                    >
                      <option value="">Todas (Geral)</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-text-muted">
                    Um mesmo usuário pode acumular perfis (ex.: Diretor + Médico/Fisiologia para
                    acessar prontuários clínicos).
                  </p>
                  <button
                    type="submit"
                    disabled={submittingGrant}
                    className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-1.5 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-60"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-gold-accent" />
                    {submittingGrant ? 'Concedendo...' : 'Conceder Perfil'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                Vínculos Registrados no Clube
              </h4>
              {membershipsLoading ? (
                <div className="h-16 rounded bg-surface-subtle" />
              ) : memberships.length === 0 ? (
                <p className="rounded border border-dashed border-border-subtle p-4 text-center text-xs text-text-muted">
                  Nenhum vínculo encontrado para este clube.
                </p>
              ) : (
                <div className="max-h-64 divide-y divide-border-subtle overflow-y-auto rounded border border-border-subtle">
                  {memberships.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-on-card-surface">
                          {m.userFullName}
                          {m.userId === currentUserId && (
                            <span className="ml-1.5 font-mono text-[10px] text-bi-blue">(Você)</span>
                          )}
                        </p>
                        <p className="text-text-muted">
                          {m.userEmail} · {ROLE_LABELS[m.role]}
                          {m.categoryName ? ` · ${m.categoryName}` : ' · Todas as categorias'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 font-bold uppercase ${
                            m.isActive
                              ? 'bg-success-bg text-success'
                              : 'bg-surface-subtle text-text-muted'
                          }`}
                        >
                          {m.isActive ? 'Ativo' : 'Revogado'}
                        </span>
                        {m.isActive && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeMembership(m)}
                            title="Revogar vínculo"
                            className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 3: Análise dos Perfis RBAC */}
        {activeTab === 'roles' && (
          <div className="space-y-3">
            <div className="rounded border border-border-subtle bg-surface-subtle p-3 text-xs text-text-secondary">
              Os perfis do 5Play Sports Scout separam governança administrativa/esportiva do sigilo
              clínico (LGPD Art. 11) e protegem dados de menores por vínculo de responsável legal.
            </div>

            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {RBAC_ROLE_DETAILS.map((item) => (
                <div
                  key={item.role}
                  className="rounded-md border border-border-subtle bg-card-surface p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <span className="font-display text-sm font-bold text-on-card-surface">
                      {ROLE_LABELS[item.role]}
                    </span>
                    <span className="font-mono text-[11px] text-text-muted">{item.role}</span>
                  </div>
                  <p className="mt-2 font-medium text-on-card-surface">{item.scopeSummary}</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-text-secondary">
                    {item.permissions.map((perm) => (
                      <li key={perm}>{perm}</li>
                    ))}
                  </ul>
                  <p className="mt-2 rounded bg-surface-subtle px-2.5 py-1.5 text-[11px] text-text-secondary">
                    <strong>Escopo Clínico:</strong> {item.clinicalAccess}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
