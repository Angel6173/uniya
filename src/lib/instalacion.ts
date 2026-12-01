import { useSyncExternalStore } from 'react';

// Instalar UniYa como app (PWA).
// Chrome y Android avisan con el evento `beforeinstallprompt` cuando la app se puede instalar;
// lo guardamos para mostrar nuestro propio botón "Instalar" en el perfil.
// En iPhone no existe ese evento: se instala desde Compartir → "Agregar a inicio".

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pendiente: EventoInstalacion | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((cb) => cb());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pendiente = e as EventoInstalacion;
    avisar();
  });
  window.addEventListener('appinstalled', () => {
    pendiente = null;
    avisar();
  });
}

/** true si el navegador permite instalar la app ahora. */
export function useSePuedeInstalar() {
  return useSyncExternalStore(
    (cb) => {
      oyentes.add(cb);
      return () => void oyentes.delete(cb);
    },
    () => pendiente !== null,
  );
}

/** Abre el diálogo del navegador para instalar. Devuelve true si el usuario aceptó. */
export async function instalarApp(): Promise<boolean> {
  if (!pendiente) return false;
  const evento = pendiente;
  await evento.prompt();
  const { outcome } = await evento.userChoice;
  pendiente = null;
  avisar();
  return outcome === 'accepted';
}
