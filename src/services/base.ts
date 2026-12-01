import { useAppStore, type AppState } from '../store/useAppStore';
import type { Aporte, TipoAporte, Usuario } from '../types';

// Utilidades compartidas por todos los servicios.

export type Desuscribir = () => void;

/**
 * Crea una suscripción parecida a `onSnapshot` de Firestore:
 * llama al callback con los datos actuales y otra vez cada vez que cambian.
 * Mientras Firestore no responde (`sincronizado` = false) no llama al callback,
 * así la pantalla sigue en "cargando" en vez de mostrar una lista vacía.
 * @param fuentes  partes del estado de las que dependen los datos (si no cambian, no se avisa)
 * @param calcular arma los datos que recibe la pantalla
 */
export function crearSuscripcion<T>(
  fuentes: (s: AppState) => unknown[],
  calcular: (s: AppState) => T,
  callback: (datos: T) => void,
): Desuscribir {
  const leer = (s: AppState) => [s.sincronizado, ...fuentes(s)];
  const inicial = useAppStore.getState();
  let previas = leer(inicial);
  if (inicial.sincronizado) callback(calcular(inicial));
  return useAppStore.subscribe((estado) => {
    const nuevas = leer(estado);
    const cambio = nuevas.some((valor, i) => valor !== previas[i]);
    previas = nuevas;
    if (cambio && estado.sincronizado) callback(calcular(estado));
  });
}

export function generarId(prefijo: string) {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Simula la demora de la red para que se vean los estados de carga. */
export function esperar(ms: number) {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

/** Id del usuario con sesión. Lanza un error si nadie inició sesión. */
export function idUsuarioActual(): string {
  const id = useAppStore.getState().sesionId;
  if (!id) throw new Error('Inicia sesión para continuar.');
  return id;
}

/** Usuario con sesión (con su rol). Lanza un error si nadie inició sesión. */
export function usuarioActual(): Usuario {
  const { sesionId, usuarios } = useAppStore.getState();
  const yo = usuarios.find((u) => u.id === sesionId);
  if (!yo) throw new Error('Inicia sesión para continuar.');
  return yo;
}

/** Recorta un texto largo para usarlo en el historial de aportes. */
export function recortar(texto: string, max = 40) {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

// ── Puntos por aportar ──────────────────────────────────────────

/** Puntos que gana cada tipo de aporte (se muestran en la pantalla de ayuda y en el perfil). */
export const PUNTOS: Record<TipoAporte, number> = {
  reporte: 2,
  pregunta: 3,
  respuesta: 5,
  respuesta_util: 10,
  grupo_creado: 5,
  grupo_unido: 1,
  proyecto: 3,
  ayuda_vehicular: 15,
};

export function sumarAporte(usuarioId: string, tipo: TipoAporte, descripcion: string, refId: string) {
  const aporte: Aporte = {
    id: generarId('a'),
    usuarioId,
    tipo,
    descripcion,
    puntos: PUNTOS[tipo],
    fecha: Date.now(),
    refId,
  };
  useAppStore.setState((s) => ({
    aportes: [aporte, ...s.aportes],
    usuarios: s.usuarios.map((u) => (u.id === usuarioId ? { ...u, puntos: u.puntos + aporte.puntos } : u)),
  }));
}

/** Quita los aportes ligados a `refId` (y sus puntos). Se usa al deshacer o eliminar. */
export function quitarAportes(refId: string, tipo?: TipoAporte) {
  useAppStore.setState((s) => {
    const quitar = s.aportes.filter((a) => a.refId === refId && (!tipo || a.tipo === tipo));
    if (quitar.length === 0) return s;
    return {
      aportes: s.aportes.filter((a) => !quitar.includes(a)),
      usuarios: s.usuarios.map((u) => {
        const resta = quitar.filter((a) => a.usuarioId === u.id).reduce((t, a) => t + a.puntos, 0);
        return resta ? { ...u, puntos: Math.max(0, u.puntos - resta) } : u;
      }),
    };
  });
}
