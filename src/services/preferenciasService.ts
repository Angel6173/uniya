import { useAppStore } from '../store/useAppStore';
import type { Preferencias } from '../types';

// Preferencias de este dispositivo: idioma, tamaño de letra y alto contraste.
// No se comparten con otros usuarios: se guardan solo en este navegador (también en modo Firebase).

export const preferenciasService = {
  get(): Preferencias {
    return useAppStore.getState().preferencias;
  },

  /**
   * Avisa cuando cambian las preferencias (no llama de inmediato; pensado para `useSyncExternalStore`).
   * A diferencia de otros servicios, no espera a Firestore: el idioma y la letra se aplican desde el inicio.
   */
  escuchar(callback: () => void) {
    let previas = useAppStore.getState().preferencias;
    return useAppStore.subscribe((s) => {
      if (s.preferencias !== previas) {
        previas = s.preferencias;
        callback();
      }
    });
  },

  cambiar(cambios: Partial<Preferencias>) {
    useAppStore.setState((s) => ({ preferencias: { ...s.preferencias, ...cambios } }));
  },
};
