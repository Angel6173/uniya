import { restablecerDatos } from '../store/useAppStore';

// Utilidades para la demo (antes de una presentación o prueba con usuarios).
export const demoService = {
  /** Vuelve a los datos de ejemplo (útil antes de una presentación o prueba con usuarios). */
  async restablecer() {
    restablecerDatos();
  },
};
