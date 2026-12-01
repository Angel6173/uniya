import { useAppStore } from '../store/useAppStore';
import type { Evento } from '../types';
import { crearSuscripcion } from './base';
import { hora } from '../lib/formato';
import { placesService } from './placesService';

// Recordatorios de eventos (Módulo 4, P2).
// Si marcaste "Me interesa", UniYa te avisa MINUTOS_ANTES de que empiece:
// - siempre con un aviso dentro de la app;
// - y con una notificación del navegador si diste permiso y la app está en segundo plano.
// Limitación honesta: funciona mientras la app esté abierta (en una pestaña o minimizada).
// Avisar con la app cerrada necesita notificaciones push (service worker), previsto para la Fase 3 (PWA).

export const MINUTOS_ANTES = 30;

export type PermisoNotificaciones = NotificationPermission | 'no-soportado';

/** Si el evento cambia de hora, se vuelve a avisar. */
const clave = (e: Evento) => `${e.id}@${e.inicio}`;

function notificarEnNavegador(evento: Evento) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  const lugar = placesService.getById(evento.lugarId);
  try {
    new Notification(`Empieza pronto: ${evento.titulo}`, {
      body: `${hora(evento.inicio)}${lugar ? ` · ${lugar.nombre}` : ''}`,
      icon: '/favicon.svg',
      tag: evento.id,
    });
  } catch {
    // Algunos navegadores de celular solo permiten notificaciones desde un service worker: queda el aviso en la app.
  }
}

export const remindersService = {
  subscribeActivos(callback: (activos: boolean) => void) {
    return crearSuscripcion((s) => [s.recordatorios], (s) => s.recordatorios.activos, callback);
  },

  async activar(activos: boolean) {
    useAppStore.setState((s) => ({ recordatorios: { ...s.recordatorios, activos } }));
  },

  permisoNavegador(): PermisoNotificaciones {
    return 'Notification' in window ? Notification.permission : 'no-soportado';
  },

  async pedirPermiso(): Promise<PermisoNotificaciones> {
    if (!('Notification' in window)) return 'no-soportado';
    return Notification.requestPermission();
  },

  /**
   * Devuelve los eventos que hay que recordar ahora y los marca como avisados
   * (cada evento se avisa una sola vez). Se llama cada 30 s desde el layout.
   */
  revisar(ahora = Date.now()): Evento[] {
    const { recordatorios, sesionId, sincronizado, eventos } = useAppStore.getState();
    if (!recordatorios.activos || !sesionId || !sincronizado) return [];
    const porAvisar = eventos.filter(
      (e) =>
        e.interesados.includes(sesionId) &&
        e.inicio > ahora &&
        e.inicio - ahora <= MINUTOS_ANTES * 60_000 &&
        !recordatorios.avisados.includes(clave(e)),
    );
    if (porAvisar.length === 0) return [];
    useAppStore.setState((s) => ({
      // Se guardan solo los últimos 50 para que la lista no crezca sin fin.
      recordatorios: { ...s.recordatorios, avisados: [...s.recordatorios.avisados, ...porAvisar.map(clave)].slice(-50) },
    }));
    porAvisar.forEach(notificarEnNavegador);
    return porAvisar;
  },
};
