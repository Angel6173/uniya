import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { crearDatosIniciales, USUARIOS_MOCK } from '../data/mock';
import { MODO } from '../services/backend/config';
import type { Aporte, Evento, GrupoEstudio, PedidoAyudaVehicular, Preferencias, Pregunta, Proyecto, ReporteEspacio, Usuario } from '../types';

// Estado global de la app.
// IMPORTANTE: los componentes NO usan este store directamente. Solo lo usan los archivos de `src/services/`.
// - Modo local: el store ES la base de datos (guardada en localStorage).
// - Modo Firebase: el store es una copia de Firestore que se mantiene al día con onSnapshot
//   (ver `services/backend/firebase.ts`). Lo que los servicios cambian aquí se sube solo a Firestore.

/** Colecciones compartidas entre todos los estudiantes (en Firebase, una colección de Firestore cada una). */
export const COLECCIONES = ['usuarios', 'reportes', 'preguntas', 'grupos', 'eventos', 'pedidos', 'proyectos', 'aportes'] as const;
export type Coleccion = (typeof COLECCIONES)[number];

/**
 * Versión de los datos de ejemplo. Si cambian los lugares o los datos de ejemplo, se sube este número
 * y los navegadores que tenían datos viejos los regeneran (modo local).
 */
const VERSION_DATOS = 2;

export const PREFERENCIAS_INICIALES: Preferencias = { idioma: 'es', letra: 'normal', altoContraste: false };

export interface AppState {
  /** Momento en que se generaron los datos de ejemplo. */
  seedAt: number;
  versionDatos: number;
  /** Id del usuario con sesión iniciada (null = sin sesión). En Firebase es el uid de la cuenta de Google. */
  sesionId: string | null;
  usuarios: Usuario[];
  reportes: ReporteEspacio[];
  preguntas: Pregunta[];
  grupos: GrupoEstudio[];
  eventos: Evento[];
  pedidos: PedidoAyudaVehicular[];
  proyectos: Proyecto[];
  aportes: Aporte[];

  // ── Solo de este dispositivo (no se comparten) ──
  /** Ids de lugares buscados recientemente (el más reciente primero). */
  busquedasRecientes: string[];
  /** Recordatorios de eventos: si están activos y cuáles ya se avisaron. */
  recordatorios: { activos: boolean; avisados: string[] };
  /** Idioma, tamaño de letra y alto contraste. */
  preferencias: Preferencias;

  // ── No se guardan ──
  /** false mientras llegan los datos de Firestore (las pantallas muestran "cargando"). */
  sincronizado: boolean;
  /** Cuenta de Google con sesión (solo Firebase); sirve para completar el perfil la primera vez. */
  cuenta: { correo: string; nombre: string } | null;
  /** Mensaje si no se pudo conectar con Firestore (se muestra en la pantalla de carga). */
  errorConexion: string | null;
}

type DatosCompartidos = Pick<AppState, Coleccion>;

function vacio(): DatosCompartidos {
  return { usuarios: [], reportes: [], preguntas: [], grupos: [], eventos: [], pedidos: [], proyectos: [], aportes: [] };
}

function estadoInicial(): AppState {
  return {
    seedAt: Date.now(),
    versionDatos: VERSION_DATOS,
    sesionId: null,
    busquedasRecientes: [],
    recordatorios: { activos: true, avisados: [] },
    preferencias: PREFERENCIAS_INICIALES,
    cuenta: null,
    errorConexion: null,
    // En Firebase se empieza vacío y "cargando" hasta que responde Firestore.
    ...(MODO === 'local' ? { ...vacio(), ...crearDatosIniciales(), sincronizado: true } : { ...vacio(), sincronizado: false }),
  };
}

/**
 * Modo local: si los datos de ejemplo tienen más de 12 horas, se regeneran para que los
 * reportes y eventos se vean actuales en la demo. Se conserva al usuario con sesión y su historial.
 */
const VIGENCIA_DATOS = 12 * 60 * 60 * 1000;

const persistenciaLocal = {
  name: 'uniya-datos',
  version: 1,
  partialize: ({ sincronizado: _s, cuenta: _c, errorConexion: _e, ...resto }: AppState) => resto,
  merge: (persistido: unknown, actual: AppState): AppState => {
    const guardado = persistido as Partial<AppState> | undefined;
    if (!guardado?.usuarios) return actual;
    const vigente = Date.now() - (guardado.seedAt ?? 0) < VIGENCIA_DATOS && guardado.versionDatos === VERSION_DATOS;
    if (vigente) return { ...actual, ...guardado };

    const nuevo = estadoInicial();
    const yo = guardado.usuarios.find((u) => u.id === guardado.sesionId);
    const local = {
      busquedasRecientes: [],
      recordatorios: guardado.recordatorios ?? nuevo.recordatorios,
      preferencias: { ...PREFERENCIAS_INICIALES, ...guardado.preferencias },
    };
    if (!yo) return { ...nuevo, ...local };
    return {
      ...nuevo,
      ...local,
      sesionId: yo.id,
      usuarios: [...nuevo.usuarios, yo],
      aportes: (guardado.aportes ?? []).filter((a) => a.usuarioId === yo.id),
    };
  },
};

// En Firebase solo se guarda en el navegador lo que es de este dispositivo.
const persistenciaFirebase = {
  name: 'uniya-preferencias',
  version: 1,
  partialize: (s: AppState) => ({ busquedasRecientes: s.busquedasRecientes, recordatorios: s.recordatorios, preferencias: s.preferencias }),
};

export const useAppStore = create<AppState>()(
  persist(() => estadoInicial(), MODO === 'local' ? persistenciaLocal : persistenciaFirebase),
);

// Modo local: "tiempo real" entre pestañas del mismo navegador.
// Si se abre la app en dos pestañas, lo que se reporta en una aparece al instante en la otra.
// En Firebase esto lo hace Firestore con onSnapshot entre celulares distintos.
if (typeof window !== 'undefined' && MODO === 'local') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'uniya-datos') void useAppStore.persist.rehydrate();
  });
}

/**
 * Vuelve a los datos de ejemplo. Los estudiantes reales (no los de ejemplo) se conservan,
 * con sus puntos e historial en cero. En Firebase el cambio se sube a Firestore y lo ven todos.
 */
export function restablecerDatos() {
  const { usuarios } = useAppStore.getState();
  const idsEjemplo = new Set(USUARIOS_MOCK.map((u) => u.id));
  const reales = usuarios.filter((u) => !idsEjemplo.has(u.id)).map((u) => ({ ...u, puntos: 0 }));
  const nuevo = crearDatosIniciales();
  useAppStore.setState({ ...nuevo, seedAt: Date.now(), usuarios: [...nuevo.usuarios, ...reales], aportes: [] });
}
