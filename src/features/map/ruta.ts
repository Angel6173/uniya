import { CENTRO_CAMPUS, PUERTA_PRINCIPAL } from '../../data/campus';
import { distanciaMetros } from '../../lib/formato';
import type { EstadoUbicacion } from '../../services/ubicacionService';
import type { Lugar } from '../../types';

// "Cómo llegar": arma la ruta a pie hasta un lugar.
// - Si conocemos tu ubicación y estás dentro del campus: línea desde donde estás.
// - Si estás cerca pero fuera del campus: pasa primero por la puerta principal.
// - Si no hay ubicación o estás lejos: empieza en la puerta principal.
// Los tramos son rectos (no siguen los caminos); por eso el tiempo se calcula con un 30 % extra.

/** Radio aproximado del campus alrededor de su centro. */
const RADIO_CAMPUS_M = 280;
/** Más lejos que esto, la ubicación no sirve como punto de partida a pie. */
const MAXIMO_A_PIE_M = 3000;

export type Punto = { lat: number; lng: number };

export interface Ruta {
  puntos: Punto[];
  /** Desde dónde empieza la ruta. */
  origen: 'ubicacion' | 'puerta';
  /** true si la ruta entra por la puerta principal. */
  pasaPorPuerta: boolean;
  /** Distancia sumando los tramos (en línea recta). */
  metros: number;
  /** Había ubicación, pero demasiado lejos para caminar. */
  lejos: boolean;
}

export function calcularRuta(destino: Lugar, ubicacion: EstadoUbicacion): Ruta {
  let puntos: Punto[] = [PUERTA_PRINCIPAL, destino];
  let origen: Ruta['origen'] = 'puerta';
  let lejos = false;

  if (ubicacion.estado === 'activa') {
    const yo = { lat: ubicacion.lat, lng: ubicacion.lng };
    const alCentro = distanciaMetros(yo, CENTRO_CAMPUS);
    if (alCentro > MAXIMO_A_PIE_M) lejos = true;
    else {
      origen = 'ubicacion';
      puntos = alCentro > RADIO_CAMPUS_M ? [yo, PUERTA_PRINCIPAL, destino] : [yo, destino];
    }
  }

  const metros = puntos.slice(1).reduce((total, p, i) => total + distanciaMetros(puntos[i]!, p), 0);
  return { puntos, origen, pasaPorPuerta: puntos.includes(PUERTA_PRINCIPAL), metros, lejos };
}
