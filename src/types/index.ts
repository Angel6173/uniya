// Tipos del modelo de datos de UniYa.
// Son los mismos documentos que se guardan en Firestore (Fase 2).

export type Categoria =
  | 'facultad'
  | 'aula'
  | 'laboratorio'
  | 'biblioteca'
  | 'oficina'
  | 'estacionamiento'
  | 'espacio_estudio';

export interface Lugar {
  id: string;
  nombre: string;
  categoria: Categoria;
  edificio?: string;
  piso?: number;
  horario?: string;
  lat: number;
  lng: number;
  descripcion?: string;
  /** Palabras extra para el buscador (siglas, apodos que usan los estudiantes). */
  alias?: string[];
  /** Solo estacionamientos: cantidad de espacios para autos (la usa el contador de la entrada). */
  capacidad?: number;
}

export type EstadoEspacio = 'libre' | 'medio' | 'lleno';

export interface ReporteEspacio {
  id: string;
  lugarId: string;
  estado: EstadoEspacio;
  usuarioId: string;
  fecha: number;
}

export interface Respuesta {
  id: string;
  texto: string;
  autorId: string;
  fecha: number;
  util: boolean;
}

export interface Pregunta {
  id: string;
  titulo: string;
  detalle: string;
  curso?: string;
  facultad?: string;
  autorId: string;
  fecha: number;
  respuestas: Respuesta[];
}

export interface GrupoEstudio {
  id: string;
  curso: string;
  tema: string;
  lugarId: string;
  horario: string;
  cupos: number;
  /** El primer miembro es quien creó el grupo. */
  miembros: string[];
}

export type TipoPedido = 'bateria' | 'llanta' | 'combustible' | 'llaves' | 'otro';
export type EstadoPedido = 'abierto' | 'en_camino' | 'resuelto';

export interface PedidoAyudaVehicular {
  id: string;
  tipo: TipoPedido;
  lugarId: string;
  detalle: string;
  estado: EstadoPedido;
  autorId: string;
  ayudanteId?: string;
  fecha: number;
  /** Cuándo se marcó como resuelto. */
  resueltoEn?: number;
}

/** Tablón de proyectos interdisciplinarios: "busco integrante de diseño o de sistemas". */
export interface Proyecto {
  id: string;
  titulo: string;
  descripcion: string;
  curso?: string;
  /** Perfiles que se buscan (ej.: "Sistemas", "Diseño"). */
  buscan: string[];
  autorId: string;
  /** Estudiantes que tocaron "Me interesa unirme". */
  interesados: string[];
  /** false = la convocatoria ya se cerró. */
  abierto: boolean;
  fecha: number;
}

export type TipoEvento = 'evento' | 'taller' | 'conferencia' | 'actividad';

export interface Evento {
  id: string;
  titulo: string;
  tipo: TipoEvento;
  facultad?: string;
  lugarId: string;
  inicio: number;
  fin: number;
  descripcion: string;
  interesados: string[];
  /** Organizador que lo publicó desde la app (los de ejemplo no lo tienen). */
  creadorId?: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  carrera: string;
  rol: 'estudiante' | 'admin';
  puntos: number;
}

/** Registro de cada aporte que suma puntos (se muestra en el historial del perfil). */
export type TipoAporte =
  | 'reporte'
  | 'pregunta'
  | 'respuesta'
  | 'respuesta_util'
  | 'grupo_creado'
  | 'grupo_unido'
  | 'proyecto'
  | 'ayuda_vehicular';

export interface Aporte {
  id: string;
  usuarioId: string;
  tipo: TipoAporte;
  descripcion: string;
  puntos: number;
  fecha: number;
  /** Id del reporte, respuesta, grupo, etc. que generó el aporte (sirve para "Deshacer"). */
  refId: string;
  /** Lo que no debe repetirse para volver a ganar puntos (ej.: el lugar reportado). */
  clave?: string;
}

// ── Preferencias de este dispositivo (accesibilidad e idioma) ──

export type Idioma = 'es' | 'qu' | 'en';
export type TamanoLetra = 'normal' | 'grande' | 'muy_grande';

export interface Preferencias {
  idioma: Idioma;
  letra: TamanoLetra;
  altoContraste: boolean;
}
