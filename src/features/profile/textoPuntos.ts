import { t } from '../../i18n';
import { puntosDeAccion } from '../../services/base';
import type { TipoAporte } from '../../types';

// Texto de puntos para los avisos después de aportar: "+2 pts" o por qué no sumó.
// Heurística 1 (visibilidad del estado) y 9 (explicar qué pasó): si no hubo puntos, se dice el motivo.

const MOTIVOS = {
  espera: 'Sin puntos esta vez: ya sumaste puntos por esto',
  limite_diario: 'Sin puntos: llegaste al límite de hoy para este aporte',
  propio: 'Sin puntos: responder tu propia pregunta no suma',
};

export function textoPuntos(tipo: TipoAporte, refId: string, usuarioId?: string) {
  const { puntos, motivo } = puntosDeAccion(tipo, refId, usuarioId);
  if (puntos > 0) return `+${puntos} pts`;
  return motivo ? `(${t(MOTIVOS[motivo])})` : '';
}
