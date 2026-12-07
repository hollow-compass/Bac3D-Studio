import { Component, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { persistSettingsNow } from '../lib/settingsBridge';
import { INITIAL_CONFIG } from '../lib/types';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Filet de sécurité global : une exception de rendu affiche un écran de secours plutôt qu'une
 * page blanche. Aucune remontée réseau, seulement la console.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[Bac3D Studio] Erreur de rendu non interceptée :', error);
  }

  /** Réapplique les réglages d'usine, puis recharge quoi qu'il arrive. */
  private handleResetSettings = () => {
    try {
      persistSettingsNow(INITIAL_CONFIG);
    } catch (error) {
      console.error('[Bac3D Studio] Réinitialisation des réglages impossible :', error);
    }
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-cad-bg px-4 py-10 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-cad-border bg-cad-panel p-6 shadow-2xl text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30">
            <AlertTriangle className="h-6 w-6 text-rose-300" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-semibold text-white">L’application a rencontré une erreur</h1>
            <p className="text-xs text-slate-400">
              Une erreur inattendue a interrompu l’affichage. Vos réglages enregistrés ne sont pas perdus.
            </p>
          </div>
          {error.message && (
            <p className="break-words rounded-lg border border-cad-border bg-slate-900 px-3 py-2 text-[0.75rem] font-mono text-rose-200">
              {error.message}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-prusa-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-prusa-600 cursor-pointer"
            >
              Recharger l’application
            </button>
            <button
              type="button"
              onClick={this.handleResetSettings}
              className="rounded-lg border border-cad-border bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
            >
              Réinitialiser les réglages
            </button>
          </div>
        </div>
      </div>
    );
  }
}
