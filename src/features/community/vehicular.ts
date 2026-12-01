import { BatteryLow, CircleDot, Fuel, KeyRound, Wrench, type LucideIcon } from 'lucide-react';
import type { EstadoPedido, TipoPedido } from '../../types';

// Textos e íconos de la asistencia vehicular.
// Heurística 2: problemas con las palabras que usa el estudiante.
// Los colores de estado NO usan verde/ámbar/rojo para no confundirse con el semáforo de espacios.

export const TIPOS_PEDIDO: Record<TipoPedido, { etiqueta: string; icono: LucideIcon }> = {
  bateria: { etiqueta: 'Batería baja', icono: BatteryLow },
  llanta: { etiqueta: 'Llanta baja o pinchada', icono: CircleDot },
  combustible: { etiqueta: 'Sin combustible', icono: Fuel },
  llaves: { etiqueta: 'Llaves perdidas o adentro', icono: KeyRound },
  otro: { etiqueta: 'Otro problema', icono: Wrench },
};

export const ESTADOS_PEDIDO: Record<EstadoPedido, { etiqueta: string; paso: string; clase: string }> = {
  abierto: { etiqueta: 'Esperando ayuda', paso: 'Abierto', clase: 'bg-primary-100 text-primary-800' },
  en_camino: { etiqueta: 'Alguien va en camino', paso: 'En camino', clase: 'bg-sky-100 text-sky-900' },
  resuelto: { etiqueta: 'Resuelto', paso: 'Resuelto', clase: 'bg-slate-100 text-slate-700' },
};

export const ORDEN_ESTADOS: EstadoPedido[] = ['abierto', 'en_camino', 'resuelto'];
