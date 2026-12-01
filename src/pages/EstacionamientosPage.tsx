import { ArrowDownRight, ArrowLeft, ArrowUpRight, MapPin, Minus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Pantalla } from '../app/AppLayout';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';
import { CargandoLista } from '../components/ui';
import { SEMAFORO, type EstadoVisible } from '../features/spaces/estado';
import { useAhora, useLive } from '../hooks/useLive';
import { t } from '../i18n';
import { hora } from '../lib/formato';
import { contadorService, SEGUNDOS_ENTRE_LECTURAS, type LecturaContador } from '../services/contadorService';

// Contador de estacionamientos: cuántos autos hay dentro de cada uno, según el contador de su puerta.
// Heurística 4 (consistencia): usa los mismos colores del semáforo que el resto de la app.
// Heurística 1 (visibilidad): número de espacios libres en grande y la hora de la última lectura.

/** Mismo semáforo que los reportes: menos de 60 % libre, hasta 90 % medio, más de 90 % lleno. */
export function estadoDeLectura(l: LecturaContador): EstadoVisible {
  if (!l.abierto) return 'sin_datos';
  return l.porcentaje < 60 ? 'libre' : l.porcentaje < 90 ? 'medio' : 'lleno';
}

const TENDENCIA = {
  subiendo: { texto: 'Se está llenando', icono: ArrowUpRight },
  bajando: { texto: 'Se está vaciando', icono: ArrowDownRight },
  estable: { texto: 'Estable', icono: Minus },
};

export function EstacionamientosPage() {
  const lecturas = useLive(contadorService.subscribe);
  useAhora(); // vuelve a dibujar la pantalla con la hora al día

  return (
    <Pantalla>
      <Link
        to="/espacios"
        className="-ml-2 inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 font-semibold text-primary-700 hover:bg-primary-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden /> {t('Espacios')}
      </Link>
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t('Contador de estacionamientos')}</h1>
        <p className="mt-0.5 text-sm text-slate-600">{t('Cada puerta cuenta los autos que entran y salen.')}</p>
      </div>

      {lecturas === undefined ? (
        <CargandoLista />
      ) : (
        <div className="space-y-3">
          {lecturas.map((l) => (
            <TarjetaContador key={l.lugar.id} lectura={l} />
          ))}
        </div>
      )}

      <p className="text-center text-xs text-slate-500">
        {lecturas?.[0] && t('Última lectura: {hora}', { hora: hora(lecturas[0].actualizado) })} ·{' '}
        {t('se actualiza cada {n} s', { n: SEGUNDOS_ENTRE_LECTURAS })}
      </p>
    </Pantalla>
  );
}

function TarjetaContador({ lectura: l }: { lectura: LecturaContador }) {
  const estado = estadoDeLectura(l);
  const tendencia = TENDENCIA[l.tendencia];
  const IconoTendencia = tendencia.icono;

  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold leading-snug text-slate-900">{l.lugar.nombre}</h2>
          <p className="text-sm text-slate-600">{l.lugar.edificio}</p>
        </div>
        <StatusBadge estado={estado} etiqueta={l.abierto ? undefined : t('Cerrado')} />
      </div>

      {l.abierto ? (
        <>
          <div className="flex items-end justify-between gap-2">
            <p className="text-slate-900">
              <span className="text-3xl font-extrabold">{l.libres}</span>{' '}
              <span className="text-sm font-semibold">{t('espacios libres')}</span>
            </p>
            <p className="text-right text-sm text-slate-600">{t('{dentro} de {capacidad} autos', { dentro: l.dentro, capacidad: l.capacidad })}</p>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label={t('Ocupación de {lugar}', { lugar: l.lugar.nombre })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={l.porcentaje}
            aria-valuetext={t('{n} % ocupado', { n: l.porcentaje })}
          >
            <div className="h-full rounded-full transition-all" style={{ width: `${l.porcentaje}%`, backgroundColor: SEMAFORO[estado].color }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-slate-700">
            <span className="inline-flex items-center gap-1 font-semibold">
              <IconoTendencia className="h-4 w-4" aria-hidden />
              {t(tendencia.texto)}
            </span>
            <span>
              {t('Última hora: {entradas} entraron · {salidas} salieron', { entradas: l.entradasUltimaHora, salidas: l.salidasUltimaHora })}
            </span>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-600">
          {t('Fuera del horario de atención')} ({l.lugar.horario}).
        </p>
      )}

      <Link
        to={`/mapa?lugar=${l.lugar.id}`}
        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg text-sm font-semibold text-primary-700 hover:underline"
      >
        <MapPin className="h-4 w-4" aria-hidden />
        {t('Ver en el mapa')}
      </Link>
    </Card>
  );
}
