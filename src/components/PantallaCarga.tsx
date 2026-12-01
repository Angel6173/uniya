import { Loader2, WifiOff } from 'lucide-react';
import { useErrorConexion } from '../hooks/useUsuarioActual';
import { authService } from '../services/authService';
import { Button } from './ui';
import { t } from '../i18n';

/**
 * Pantalla mientras llegan los datos de la nube.
 * Heurística 1: se ve que la app está trabajando. Heurística 9: si falla, dice qué pasó y qué hacer.
 */
export function PantallaCarga({ mensaje }: { mensaje?: string }) {
  const error = useErrorConexion();

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-[360px] text-center" role={error ? 'alert' : 'status'} aria-live="polite">
        <img src="/favicon.svg" alt="" className="mx-auto mb-4 h-16 w-16" />
        {error ? (
          <>
            <WifiOff className="mx-auto mb-2 h-8 w-8 text-red-700" aria-hidden />
            <h1 className="text-lg font-bold text-slate-900">No pudimos cargar los datos</h1>
            <p className="mt-1 text-sm text-slate-700">{error}</p>
            <div className="mt-5 flex flex-col gap-2">
              <Button onClick={() => window.location.reload()}>{t('Reintentar')}</Button>
              <Button variante="secundario" onClick={() => void authService.logout()}>
                {t('Cerrar sesión')}
              </Button>
            </div>
          </>
        ) : (
          <p className="flex items-center justify-center gap-2 font-semibold text-slate-700">
            <Loader2 className="h-5 w-5 animate-spin text-primary-600" aria-hidden /> {mensaje ?? t('Cargando el campus…')}
          </p>
        )}
      </div>
    </div>
  );
}
