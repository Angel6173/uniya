import { MODO } from './config';

// Punto de entrada del "backend". El código de Firebase se descarga aparte (import dinámico),
// así el modo local no carga ni un byte de Firebase.

export { MODO };

let modulo: Promise<typeof import('./firebase')> | undefined;

export function cargarFirebase() {
  modulo ??= import('./firebase');
  return modulo;
}

/** Se llama una vez al abrir la app. En modo local no hace nada. */
export function iniciarBackend() {
  if (MODO === 'firebase') void cargarFirebase().then((m) => m.iniciar());
}
