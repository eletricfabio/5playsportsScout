import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { logoutFirebase } from '../lib/firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    error: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Erro de renderização capturado pelo ErrorBoundary:', error, info);
  }

  private handleReset = (): void => {
    this.setState({ error: null });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleSignOutAndReload = (): void => {
    void logoutFirebase()
      .catch(() => undefined)
      .finally(() => {
        window.location.reload();
      });
  };

  public render(): ReactNode {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-canvas-bg text-on-canvas-bg">
        <header className="border-b-4 border-gold-accent bg-header-dark text-on-header-dark">
          <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3.5 sm:px-6">
            <img
              src="/assets/aistudio/logo_insta_perfil_br_308c75.png_acbb1053.png"
              alt="5Play Sports"
              className="h-8 w-8 rounded object-cover"
            />
            <div>
              <h1 className="font-display text-sm font-bold leading-tight">5Play Sports Scout</h1>
              <p className="text-[11px] text-gray-300">
                Recuperação de falha inesperada na interface
              </p>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
          <section
            role="alert"
            className="space-y-4 rounded-md border border-danger/40 bg-card-surface p-6"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-danger-bg text-danger">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-on-card-surface">
                  Ocorreu um erro ao exibir esta tela
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  A interface encontrou uma inconsistência inesperada nos dados carregados e foi
                  protegida para evitar tela em branco.
                </p>
              </div>
            </div>

            <div className="rounded border border-border-subtle bg-surface-subtle p-3 font-mono text-xs text-danger break-words">
              {error.message || 'Erro desconhecido de renderização.'}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-2 text-xs font-bold text-on-header-dark hover:bg-gray-800"
              >
                <RefreshCw className="h-3.5 w-3.5 text-gold-accent" />
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3.5 py-2 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
              >
                Recarregar página
              </button>
              <button
                type="button"
                onClick={this.handleSignOutAndReload}
                className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3.5 py-2 text-xs font-bold text-danger hover:bg-danger-bg"
              >
                <LogOut className="h-3.5 w-3.5" />
                Encerrar sessão Firebase
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }
}
