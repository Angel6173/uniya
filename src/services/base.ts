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

// ── Límites para que los puntos no se puedan "farmear" ──────────
// La acción siempre se realiza (el reporte o la pregunta se publican igual);
// lo que se limita son los PUNTOS que da. Los límites se cuentan con el historial de aportes.

const MIN = 60_000;

/** Máximo de veces por día que cada tipo de aporte da puntos. */
export const LIMITE_DIARIO: Record<TipoAporte, number> = {
  reporte: 10,
  pregunta: 3,
  respuesta: 10,
  respuesta_util: 10,
  grupo_creado: 2,
  grupo_unido: 5,
  proyecto: 2,
  ayuda_vehicular: 3,
};

/**
 * Tiempo mínimo entre dos aportes con la misma `clave` que den puntos
 * (ej.: reportar el MISMO lugar). `Infinity` = solo da puntos una vez.
 */
const ESPERA_MISMA_CLAVE: Partial<Record<TipoAporte, number>> = {
  reporte: 30 * MIN, // el mismo lugar: una vez cada 30 min
  respuesta: Infinity, // la misma pregunta: solo la primera respuesta da puntos
  ayuda_vehicular: 24 * 60 * MIN, // ayudar a la misma persona: una vez al día
};

export type MotivoSinPuntos = 'espera' | 'limite_diario' | 'propio';

/** Por qué el último aporte (tipo + refId) no dio puntos, para explicarlo en el aviso. Solo de este dispositivo. */
const sinPuntos = new Map<string, MotivoSinPuntos>();
const claveMotivo = (tipo: TipoAporte, refId: string) => `${tipo}:${refId}`;

function inicioDeHoy() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Revisa los límites. Devuelve el motivo si NO corresponde dar puntos, o null si sí. */
function revisarLimites(usuarioId: string, tipo: TipoAporte, clave?: string): MotivoSinPuntos | null {
  const ahora = Date.now();
  const mios = useAppStore.getState().aportes.filter((a) => a.usuarioId === usuarioId && a.tipo === tipo);
  if (clave) {
    const espera = ESPERA_MISMA_CLAVE[tipo] ?? 0;
    if (mios.some((a) => a.clave === clave && ahora - a.fecha < espera)) return 'espera';
  }
  const hoy = inicioDeHoy();
  if (mios.filter((a) => a.fecha >= hoy).length >= LIMITE_DIARIO[tipo]) return 'limite_diario';
  return null;
}

/**
 * Suma puntos por un aporte, respetando los límites. Devuelve los puntos sumados (0 si se llegó a un límite).
 * @param refId id del reporte, respuesta, grupo… (sirve para deshacer)
 * @param clave lo que no se debe repetir (ej.: `lugarId` en reportes, `preguntaId` en respuestas)
 */
export function sumarAporte(usuarioId: string, tipo: TipoAporte, descripcion: string, refId: string, clave?: string): number {
  const motivo = revisarLimites(usuarioId, tipo, clave);
  if (motivo) {
    sinPuntos.set(claveMotivo(tipo, refId), motivo);
    return 0;
  }
  const aporte: Aporte = {
    id: generarId('a'),
    usuarioId,
    tipo,
    descripcion,
    puntos: PUNTOS[tipo],
    fecha: Date.now(),
    refId,
    ...(clave ? { clave } : {}),
  };
  useAppStore.setState((s) => ({
    aportes: [aporte, ...s.aportes],
    usuarios: s.usuarios.map((u) => (u.id === usuarioId ? { ...u, puntos: u.puntos + aporte.puntos } : u)),
  }));
  return aporte.puntos;
}

/** Marca que un aporte no da puntos por ser sobre algo propio (ej.: responder tu propia pregunta). */
export function sinPuntosPorPropio(tipo: TipoAporte, refId: string) {
  sinPuntos.set(claveMotivo(tipo, refId), 'propio');
}

/**
 * Resultado en puntos de una acción, para el aviso: los puntos ganados o por qué no hubo.
 * Heurística 1: el usuario siempre sabe si sumó puntos y, si no, por qué.
 * @param usuarioId quién debía ganar los puntos (por defecto, el usuario con sesión)
 */
export function puntosDeAccion(
  tipo: TipoAporte,
  refId: string,
  usuarioId = useAppStore.getState().sesionId,
): { puntos: number; motivo?: MotivoSinPuntos } {
  const aporte = useAppStore.getState().aportes.find((a) => a.tipo === tipo && a.refId === refId && a.usuarioId === usuarioId);
  if (aporte) return { puntos: aporte.puntos };
  return { puntos: 0, motivo: sinPuntos.get(claveMotivo(tipo, refId)) };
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
