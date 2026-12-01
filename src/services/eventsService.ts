import { useAppStore } from '../store/useAppStore';
import type { Evento } from '../types';
import { crearSuscripcion, generarId, idUsuarioActual, usuarioActual } from './base';

// Servicio de eventos, talleres, conferencias y actividades (Módulo 4).
// Los organizadores (rol "admin") pueden crear, editar y eliminar eventos.

export type DatosEvento = Pick<Evento, 'titulo' | 'tipo' | 'facultad' | 'lugarId' | 'inicio' | 'fin' | 'descripcion'>;

function exigirOrganizador() {
  if (usuarioActual().rol !== 'admin') {
    throw new Error('Solo los organizadores pueden hacer esto. Actívalo en Perfil → "Modo organizador".');
  }
}

/** Heurística 5 (prevención de errores): el servicio también valida, no solo el formulario. */
function validar(datos: DatosEvento) {
  if (datos.fin <= datos.inicio) throw new Error('La hora de fin debe ser después de la hora de inicio.');
}

export const eventsService = {
  /** Eventos que aún no terminan, del más próximo al más lejano. */
  subscribe(callback: (eventos: Evento[]) => void) {
    return crearSuscripcion(
      (s) => [s.eventos],
      (s) => s.eventos.filter((e) => e.fin > Date.now()).sort((a, b) => a.inicio - b.inicio),
      callback,
    );
  },

  subscribeOne(id: string, callback: (evento: Evento | null) => void) {
    return crearSuscripcion(
      (s) => [s.eventos],
      (s) => s.eventos.find((e) => e.id === id) ?? null, // null = no existe
      callback,
    );
  },

  /** Marca o desmarca "Me interesa". Devuelve true si ahora el usuario está interesado. */
  async toggleInteres(eventoId: string): Promise<boolean> {
    const yo = idUsuarioActual();
    const evento = useAppStore.getState().eventos.find((e) => e.id === eventoId);
    if (!evento) throw new Error('Este evento ya no existe.');
    const ahoraInteresa = !evento.interesados.includes(yo);
    useAppStore.setState((s) => ({
      eventos: s.eventos.map((e) =>
        e.id !== eventoId
          ? e
          : { ...e, interesados: ahoraInteresa ? [...e.interesados, yo] : e.interesados.filter((id) => id !== yo) },
      ),
    }));
    return ahoraInteresa;
  },

  // ── Solo organizadores ──────────────────────────────────────

  async crear(datos: DatosEvento): Promise<Evento> {
    exigirOrganizador();
    validar(datos);
    const evento: Evento = { id: generarId('e'), ...datos, interesados: [], creadorId: idUsuarioActual() };
    useAppStore.setState((s) => ({ eventos: [...s.eventos, evento] }));
    return evento;
  },

  async actualizar(id: string, datos: DatosEvento) {
    exigirOrganizador();
    validar(datos);
    if (!useAppStore.getState().eventos.some((e) => e.id === id)) throw new Error('Este evento ya no existe.');
    useAppStore.setState((s) => ({ eventos: s.eventos.map((e) => (e.id === id ? { ...e, ...datos } : e)) }));
  },

  /** Devuelve el evento eliminado para poder restaurarlo con "Deshacer". */
  async eliminar(id: string): Promise<Evento> {
    exigirOrganizador();
    const evento = useAppStore.getState().eventos.find((e) => e.id === id);
    if (!evento) throw new Error('Este evento ya no existe.');
    useAppStore.setState((s) => ({ eventos: s.eventos.filter((e) => e.id !== id) }));
    return evento;
  },

  /** Heurística 3 (control y libertad): vuelve a poner un evento recién eliminado. */
  async restaurar(evento: Evento) {
    useAppStore.setState((s) => ({ eventos: s.eventos.some((e) => e.id === evento.id) ? s.eventos : [...s.eventos, evento] }));
  },
};
