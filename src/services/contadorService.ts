import { LUGARES } from '../data/campus';
import type { Lugar } from '../types';

// Contador de autos en la entrada de cada estacionamiento.
//
// En la universidad, cada puerta registra los autos que entran y salen. Para el prototipo ese
// contador está SIMULADO: la cantidad de autos sigue la curva típica de un día de clases
// (se llena en la mañana, baja al mediodía, vuelve a subir en la tarde) con una pequeña variación.
// Es una función de la hora, así que todos los celulares ven el mismo número sin guardar nada.
// En una versión real, el sensor de cada puerta escribiría la cantidad en Firestore y este
// servicio la leería con onSnapshot, sin cambiar las pantallas.

export interface LecturaContador {
  lugar: Lugar;
  /** false fuera del horario del estacionamiento. */
  abierto: boolean;
  capacidad: number;
  /** Autos dentro ahora. */
  dentro: number;
  libres: number;
  /** Ocupación de 0 a 100. */
  porcentaje: number;
  entradasUltimaHora: number;
  salidasUltimaHora: number;
  tendencia: 'subiendo' | 'bajando' | 'estable';
  /** Momento de la última lectura del contador. */
  actualizado: number;
}

/** El contador envía una lectura cada 30 segundos. */
export const SEGUNDOS_ENTRE_LECTURAS = 30;

const MIN = 60_000;

/** Horario de cada estacionamiento (días: 0 = domingo … 6 = sábado). Coincide con el horario de `campus.ts`. */
const HORARIOS: Record<string, { dias: number[]; abre: number; cierra: number; factor: number; desfase: number }> = {
  'est-independencia': { dias: [1, 2, 3, 4, 5, 6], abre: 6.5, cierra: 22, factor: 1, desfase: 0 },
  'est-paucarpata': { dias: [1, 2, 3, 4, 5], abre: 6.5, cierra: 21, factor: 0.93, desfase: 0.2 },
  'est-venezuela': { dias: [1, 2, 3, 4, 5], abre: 6.5, cierra: 21, factor: 0.82, desfase: -0.15 },
};

/** Ocupación típica de un día de clases según la hora (0 = vacío, 1 = lleno). */
const CURVA: [hora: number, ocupacion: number][] = [
  [6.5, 0.03], [7, 0.2], [7.5, 0.45], [8, 0.7], [9, 0.86], [10, 0.95], [11, 0.98], [12, 0.9],
  [13, 0.72], [14, 0.78], [15, 0.86], [16, 0.9], [17, 0.82], [18, 0.64], [19, 0.46], [20, 0.3], [21, 0.14], [22, 0.03],
];

function curva(hora: number) {
  if (hora <= CURVA[0][0] || hora >= CURVA[CURVA.length - 1][0]) return 0;
  const i = CURVA.findIndex(([h]) => h > hora);
  const [h0, o0] = CURVA[i - 1];
  const [h1, o1] = CURVA[i];
  return o0 + ((o1 - o0) * (hora - h0)) / (h1 - h0);
}

/** Número "aleatorio" entre -1 y 1, pero siempre el mismo para el mismo lugar y momento. */
function variacion(id: string, bloque: number) {
  let h = bloque * 2654435761;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 2246822519);
  h ^= h >>> 15;
  return ((h >>> 0) % 2001) / 1000 - 1;
}

function autosDentro(lugar: Lugar, momento: number): number {
  const conf = HORARIOS[lugar.id];
  const capacidad = lugar.capacidad ?? 0;
  if (!conf || !capacidad) return 0;
  const fecha = new Date(momento);
  if (!conf.dias.includes(fecha.getDay())) return 0;
  const hora = fecha.getHours() + fecha.getMinutes() / 60 + conf.desfase;
  if (hora < conf.abre || hora >= conf.cierra) return 0;
  const sabado = fecha.getDay() === 6 ? 0.45 : 1;
  // Variación suave: cambia de a poco cada 5 minutos.
  const t = momento / (5 * MIN);
  const k = Math.floor(t);
  const ruido = variacion(lugar.id, k) + (variacion(lugar.id, k + 1) - variacion(lugar.id, k)) * (t - k);
  const ocupacion = Math.min(1, Math.max(0, curva(hora) * conf.factor * sabado + ruido * 0.05));
  return Math.round(capacidad * ocupacion);
}

function estaAbierto(lugar: Lugar, momento: number) {
  const conf = HORARIOS[lugar.id];
  if (!conf) return false;
  const fecha = new Date(momento);
  const hora = fecha.getHours() + fecha.getMinutes() / 60;
  return conf.dias.includes(fecha.getDay()) && hora >= conf.abre && hora < conf.cierra;
}

function leer(lugar: Lugar, ahora: number): LecturaContador {
  const actualizado = Math.floor(ahora / (SEGUNDOS_ENTRE_LECTURAS * 1000)) * SEGUNDOS_ENTRE_LECTURAS * 1000;
  const capacidad = lugar.capacidad ?? 0;
  const dentro = autosDentro(lugar, actualizado);

  // Entradas y salidas de la última hora, en tramos de 5 minutos.
  // Además del cambio neto, siempre hay autos que salen y otros que entran (rotación).
  let entradas = 0;
  let salidas = 0;
  for (let i = 12; i > 0; i--) {
    const antes = autosDentro(lugar, actualizado - i * 5 * MIN);
    const despues = autosDentro(lugar, actualizado - (i - 1) * 5 * MIN);
    const rotacion = Math.round(despues * 0.03);
    entradas += rotacion + Math.max(0, despues - antes);
    salidas += rotacion + Math.max(0, antes - despues);
  }

  const cambio = dentro - autosDentro(lugar, actualizado - 15 * MIN);
  const umbral = Math.max(2, capacidad * 0.03);

  return {
    lugar,
    abierto: estaAbierto(lugar, actualizado),
    capacidad,
    dentro,
    libres: capacidad - dentro,
    porcentaje: capacidad ? Math.round((dentro / capacidad) * 100) : 0,
    entradasUltimaHora: entradas,
    salidasUltimaHora: salidas,
    tendencia: cambio > umbral ? 'subiendo' : cambio < -umbral ? 'bajando' : 'estable',
    actualizado,
  };
}

const ESTACIONAMIENTOS = LUGARES.filter((l) => l.categoria === 'estacionamiento' && l.capacidad);

export const contadorService = {
  getAll(ahora = Date.now()): LecturaContador[] {
    return ESTACIONAMIENTOS.map((l) => leer(l, ahora));
  },

  /** Se llama de inmediato y con cada nueva lectura del contador. */
  subscribe(callback: (lecturas: LecturaContador[]) => void) {
    let ultima = 0;
    const revisar = () => {
      const lecturas = contadorService.getAll();
      if (lecturas[0]?.actualizado !== ultima) {
        ultima = lecturas[0]?.actualizado ?? 0;
        callback(lecturas);
      }
    };
    revisar();
    const id = setInterval(revisar, 5_000);
    return () => clearInterval(id);
  },
};
