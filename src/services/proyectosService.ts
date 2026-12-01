import { useAppStore } from '../store/useAppStore';
import type { Proyecto } from '../types';
import { crearSuscripcion, generarId, idUsuarioActual, quitarAportes, recortar, sumarAporte } from './base';

// Servicio del tablón de proyectos interdisciplinarios (Módulo 2, P2).
// "Busco integrante de diseño o de sistemas": quien publica ve a los interesados y les escribe.

export interface NuevoProyecto {
  titulo: string;
  descripcion: string;
  curso?: string;
  buscan: string[];
}

function buscar(id: string) {
  const proyecto = useAppStore.getState().proyectos.find((p) => p.id === id);
  if (!proyecto) throw new Error('Este proyecto ya no existe.');
  return proyecto;
}

function actualizar(id: string, cambio: (p: Proyecto) => Proyecto) {
  useAppStore.setState((s) => ({ proyectos: s.proyectos.map((p) => (p.id === id ? cambio(p) : p)) }));
}

export const proyectosService = {
  /** Primero los que siguen buscando integrantes, del más nuevo al más antiguo. */
  subscribe(callback: (proyectos: Proyecto[]) => void) {
    return crearSuscripcion(
      (s) => [s.proyectos],
      (s) => [...s.proyectos].sort((a, b) => Number(b.abierto) - Number(a.abierto) || b.fecha - a.fecha),
      callback,
    );
  },

  async crear(datos: NuevoProyecto): Promise<Proyecto> {
    const yo = idUsuarioActual();
    const proyecto: Proyecto = { id: generarId('pr'), ...datos, autorId: yo, interesados: [], abierto: true, fecha: Date.now() };
    useAppStore.setState((s) => ({ proyectos: [proyecto, ...s.proyectos] }));
    sumarAporte(yo, 'proyecto', `Publicaste el proyecto "${recortar(proyecto.titulo)}"`, proyecto.id);
    return proyecto;
  },

  /** "Me interesa unirme" (o quitarlo). Devuelve true si ahora está interesado. */
  async toggleInteres(id: string): Promise<boolean> {
    const yo = idUsuarioActual();
    const proyecto = buscar(id);
    if (proyecto.autorId === yo) throw new Error('Es tu proyecto: ya formas parte.');
    const interesa = !proyecto.interesados.includes(yo);
    // Heurística 5: no se puede postular a una convocatoria cerrada (sí se puede retirar).
    if (interesa && !proyecto.abierto) throw new Error('Esta convocatoria ya se cerró. Mira los otros proyectos del tablón.');
    actualizar(id, (p) => ({ ...p, interesados: interesa ? [...p.interesados, yo] : p.interesados.filter((i) => i !== yo) }));
    return interesa;
  },

  /** Quien publicó cierra o reabre la convocatoria. */
  async cambiarAbierto(id: string, abierto: boolean) {
    if (buscar(id).autorId !== idUsuarioActual()) throw new Error('Solo quien publicó el proyecto puede cerrarlo.');
    actualizar(id, (p) => ({ ...p, abierto }));
  },

  /** Solo quien lo publicó puede eliminarlo (la pantalla pide confirmación antes). */
  async eliminar(id: string) {
    if (buscar(id).autorId !== idUsuarioActual()) throw new Error('Solo quien publicó el proyecto puede eliminarlo.');
    useAppStore.setState((s) => ({ proyectos: s.proyectos.filter((p) => p.id !== id) }));
    quitarAportes(id);
  },
};
