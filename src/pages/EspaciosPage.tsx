import { Car, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pantalla } from '../app/AppLayout';
import { Chip, ChipRow } from '../components/Chip';
import { CargandoLista } from '../components/ui';
import { SEMAFORO, estadoVisible, type EstadoVisible } from '../features/spaces/estado';
import { SpaceCard } from '../features/spaces/SpaceCard';
import { useAhora, useLive } from '../hooks/useLive';
import { t } from '../i18n';
import { contadorService } from '../services/contadorService';
import { spacesService } from '../services/spacesService';

// Módulo 3 · Disponibilidad de espacios.

type Filtro = 'todos' | 'estudio' | 'estacionamiento';

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todos', texto: 'Todos' },
  { id: 'estudio', texto: 'Para estudiar' },
  { id: 'estacionamiento', texto: 'Estacionamientos' },
];

export function EspaciosPage() {
  const espacios = useLive(spacesService.subscribe);
  const lecturas = useLive(contadorService.subscribe) ?? [];
  const ahora = useAhora();
  const [filtro, setFiltro] = useState<Filtro>('todos');

  // El orden de la lista es FIJO (no se reordena por estado):
  // si la tarjeta saltara de lugar justo después de tocar "Lleno", el usuario se perdería.
  const visibles = (espacios ?? []).filter((e) =>
    filtro === 'todos' ? true : filtro === 'estacionamiento' ? e.lugar.categoria === 'estacionamiento' : e.lugar.categoria !== 'estacionamiento',
  );

  const conteo: Record<EstadoVisible, number> = { libre: 0, medio: 0, lleno: 0, sin_datos: 0 };
  visibles.forEach((e) => conteo[estadoVisible(e.ultimoReporte, ahora).estado]++);

  return (
    <Pantalla titulo={t('Espacios')} subtitulo={t('Mira si hay sitio antes de ir. Toca cómo está un lugar y ayudas a todos.')}>
      <ChipRow etiqueta={t('Filtrar espacios')}>
        {FILTROS.map((f) => (
          <Chip key={f.id} activo={filtro === f.id} onClick={() => setFiltro(f.id)}>
            {t(f.texto)}
          </Chip>
        ))}
      </ChipRow>

      {/* Resumen + leyenda del semáforo (Heurística 6: no hay que recordar qué significa cada color). */}
      <div className="grid grid-cols-4 gap-2 rounded-2xl bg-white p-3 shadow-suave" aria-label={t('Resumen de disponibilidad')}>
        {(Object.keys(SEMAFORO) as EstadoVisible[]).map((estado) => (
          <div key={estado} className="text-center">
            <div className="flex items-center justify-center gap-1.5">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: SEMAFORO[estado].color }} aria-hidden />
              <span className="text-xl font-extrabold text-slate-900">{conteo[estado]}</span>
            </div>
            <span className="text-xs leading-tight text-slate-600">{t(SEMAFORO[estado].etiqueta)}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-600">{t('Gris = nadie reportó en los últimos 60 minutos.')}</p>

      {/* Contador de autos de cada puerta: una vista aparte para quien llega en auto. */}
      {filtro !== 'estudio' && (
        <Link
          to="/espacios/estacionamientos"
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-suave hover:border-primary-300"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white">
            <Car className="h-5 w-5" aria-hidden />
          </span>
          <span className="flex-1 text-sm text-slate-700">
            <strong className="block text-slate-900">{t('Contador de estacionamientos')}</strong>
            {t('Autos dentro de cada estacionamiento, según el contador de su puerta.')}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden />
        </Link>
      )}

      {espacios === undefined ? (
        <CargandoLista />
      ) : (
        <div className="space-y-3">
          {visibles.map((e) => (
            <SpaceCard key={e.lugar.id} espacio={e} ahora={ahora} lectura={lecturas.find((l) => l.lugar.id === e.lugar.id)} />
          ))}
        </div>
      )}
    </Pantalla>
  );
}
