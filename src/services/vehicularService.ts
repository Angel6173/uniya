import { useAppStore } from '../store/useAppStore';
import type { EstadoPedido, PedidoAyudaVehicular, TipoPedido } from '../types';
import { crearSuscripcion, generarId, idUsuarioActual, quitarAportes, sumarAporte } from './base';

// Servicio de asistencia vehicular (Módulo 2, P2).
// Flujo: alguien pide ayuda (abierto) → otro estudiante la acepta (en camino) → quien pidió confirma (resuelto).
// Quien ayudó gana puntos solo cuando quien pidió confirma: así nadie se da puntos a sí mismo.

export interface NuevoPedido {
  tipo: TipoPedido;
  lugarId: string;
  detalle: string;
}

/** Los resueltos se dejan de mostrar después de un día (la lista no se llena de pedidos viejos). */
const HORAS_VISIBLE_RESUELTO = 24;

const ORDEN_ESTADO: Record<EstadoPedido, number> = { abierto: 0, en_camino: 1, resuelto: 2 };

function buscar(id: string) {
  const pedido = useAppStore.getState().pedidos.find((p) => p.id === id);
  if (!pedido) throw new Error('Este pedido ya no existe. Quizá quien lo publicó lo canceló.');
  return pedido;
}

function actualizar(id: string, cambio: (p: PedidoAyudaVehicular) => PedidoAyudaVehicular) {
  useAppStore.setState((s) => ({ pedidos: s.pedidos.map((p) => (p.id === id ? cambio(p) : p)) }));
}

export const vehicularService = {
  /** Primero los que esperan ayuda, luego los que ya tienen ayudante y al final los resueltos. */
  subscribe(callback: (pedidos: PedidoAyudaVehicular[]) => void) {
    return crearSuscripcion(
      (s) => [s.pedidos],
      (s) => {
        const limite = Date.now() - HORAS_VISIBLE_RESUELTO * 60 * 60 * 1000;
        return s.pedidos
          .filter((p) => p.estado !== 'resuelto' || (p.resueltoEn ?? p.fecha) > limite)
          .sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || b.fecha - a.fecha);
      },
      callback,
    );
  },

  /** Cuántos pedidos esperan ayuda ahora (para el aviso del Inicio). */
  subscribeAbiertos(callback: (cantidad: number) => void) {
    return crearSuscripcion((s) => [s.pedidos], (s) => s.pedidos.filter((p) => p.estado === 'abierto').length, callback);
  },

  async crear(datos: NuevoPedido): Promise<PedidoAyudaVehicular> {
    const yo = idUsuarioActual();
    // Heurística 5: un solo pedido activo por persona (evita duplicados por tocar dos veces).
    if (useAppStore.getState().pedidos.some((p) => p.autorId === yo && p.estado !== 'resuelto')) {
      throw new Error('Ya tienes un pedido de ayuda activo. Márcalo como resuelto o cancélalo antes de publicar otro.');
    }
    const pedido: PedidoAyudaVehicular = { id: generarId('v'), ...datos, estado: 'abierto', autorId: yo, fecha: Date.now() };
    useAppStore.setState((s) => ({ pedidos: [pedido, ...s.pedidos] }));
    return pedido;
  },

  /** "Voy a ayudar": el pedido pasa a "en camino" con este estudiante como ayudante. */
  async aceptar(id: string) {
    const yo = idUsuarioActual();
    const pedido = buscar(id);
    if (pedido.autorId === yo) throw new Error('No puedes aceptar tu propio pedido.');
    if (pedido.estado !== 'abierto') throw new Error('Otro estudiante ya va a ayudar con este pedido. ¡Gracias igual!');
    actualizar(id, (p) => ({ ...p, estado: 'en_camino', ayudanteId: yo }));
  },

  /** El ayudante ya no puede ir: el pedido vuelve a estar abierto para otros. */
  async soltar(id: string) {
    const yo = idUsuarioActual();
    const pedido = buscar(id);
    if (pedido.ayudanteId !== yo) return;
    actualizar(id, ({ ayudanteId: _quitar, ...p }) => ({ ...p, estado: 'abierto' }));
  },

  /** Quien pidió confirma que ya lo ayudaron. El ayudante (si hubo) gana puntos. */
  async resolver(id: string) {
    const yo = idUsuarioActual();
    const pedido = buscar(id);
    if (pedido.autorId !== yo) throw new Error('Solo quien pidió la ayuda puede marcarla como resuelta.');
    actualizar(id, (p) => ({ ...p, estado: 'resuelto', resueltoEn: Date.now() }));
    if (pedido.ayudanteId) {
      // Ayudar a la misma persona da puntos una vez al día (evita pedidos "de mentira" entre amigos).
      sumarAporte(pedido.ayudanteId, 'ayuda_vehicular', 'Ayudaste a un compañero con su vehículo', id, `ayuda:${pedido.autorId}`);
    }
  },

  /** Deshacer "resuelto": vuelve al estado anterior y se quitan los puntos. */
  async reabrir(id: string) {
    const pedido = buscar(id);
    if (pedido.autorId !== idUsuarioActual()) return;
    actualizar(id, ({ resueltoEn: _quitar, ...p }) => ({ ...p, estado: p.ayudanteId ? 'en_camino' : 'abierto' }));
    quitarAportes(id, 'ayuda_vehicular');
  },

  /** Solo quien lo publicó puede cancelarlo (la pantalla pide confirmación antes). */
  async cancelar(id: string) {
    const pedido = buscar(id);
    if (pedido.autorId !== idUsuarioActual()) throw new Error('Solo quien publicó el pedido puede cancelarlo.');
    useAppStore.setState((s) => ({ pedidos: s.pedidos.filter((p) => p.id !== id) }));
    quitarAportes(id);
  },
};
