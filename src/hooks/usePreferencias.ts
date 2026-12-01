import { useSyncExternalStore } from 'react';
import { preferenciasService } from '../services/preferenciasService';
import type { Preferencias } from '../types';

/** Preferencias de accesibilidad e idioma de este dispositivo (se actualiza al cambiarlas). */
export function usePreferencias(): Preferencias {
  return useSyncExternalStore(preferenciasService.escuchar, preferenciasService.get);
}
