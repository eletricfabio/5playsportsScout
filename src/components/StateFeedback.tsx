import type { ReactNode } from 'react';
import { AlertTriangle, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { ApiError } from '../lib/apiClient';

export function LoadingCardGrid({ cards = 6 }: { cards?: number }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-md border border-border-subtle bg-card-surface p-4"
          >
            <div className="h-3 w-20 rounded bg-surface-subtle" />
            <div className="mt-3 h-7 w-16 rounded bg-surface-subtle" />
            <div className="mt-2 h-2.5 w-24 rounded bg-surface-subtle" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-64 rounded-md border border-border-subtle bg-card-surface p-4">
          <div className="h-4 w-48 rounded bg-surface-subtle" />
          <div className="mt-4 h-44 rounded bg-surface-subtle" />
        </div>
        <div className="h-64 rounded-md border border-border-subtle bg-card-surface p-4">
          <div className="h-4 w-48 rounded bg-surface-subtle" />
          <div className="mt-4 h-44 rounded bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border-strong bg-card-surface px-6 py-10 text-center">
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-surface-subtle text-text-muted">
          {icon}
        </div>
      )}
      <h3 className="font-display text-base font-bold text-on-card-surface">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-text-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorAlertCard({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const isApiErr = error instanceof ApiError;
  const code = isApiErr ? error.code : 'CLIENT_ERROR';
  const message =
    error instanceof Error
      ? error.message
      : 'Não foi possível carregar os dados solicitados.';

  const isLgpdBlock = code === 'LGPD_CONSENT_REQUIRED';
  const isRoleBlock = code === 'INSUFFICIENT_ROLE' || code === 'GUARDIAN_SCOPE_DENIED';

  return (
    <div
      className={`rounded-md border p-4 ${
        isLgpdBlock || isRoleBlock
          ? 'border-warning/40 bg-warning-bg text-on-warning-bg'
          : 'border-danger/30 bg-danger-bg text-on-card-surface'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0">
            {isLgpdBlock ? (
              <ShieldAlert className="h-5 w-5 text-warning" />
            ) : isRoleBlock ? (
              <Lock className="h-5 w-5 text-warning" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-danger" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide">
              <span>
                {isLgpdBlock
                  ? 'Bloqueio de Governança LGPD'
                  : isRoleBlock
                    ? 'Acesso Restrito por Perfil (RBAC)'
                    : 'Falha na Consulta'}
              </span>
              <span className="font-mono font-medium opacity-75">· {code}</span>
            </div>
            <p className="mt-1 text-sm">{message}</p>
            {isApiErr && error.requestId && (
              <p className="mt-1 font-mono text-xs opacity-70">
                Referência da requisição: {error.requestId}
              </p>
            )}
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
}
