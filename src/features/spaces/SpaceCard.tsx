import { Car, ChevronRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { t } from '../../i18n';
import { haceCuanto } from '../../lib/formato';
import type { LecturaContador } from '../../services/contadorService';
import type { EspacioConEstado } from '../../services/spacesService';
import type { Lugar } from '../../types';
import { CATEGORIAS } from '../map/categorias';
import { estadoVisible } from './estado';
import { ReportButtons } from './ReportButtons';

/** "Pabellón FIPS · Piso 2" (o la categoría si no tiene edificio). */
export function ubicacionTexto(lugar: Lugar) {
  return (
    [lugar.edificio, lugar.piso && t('Piso {n}', { n: lugar.piso })].filter(Boolean).join(' · ') || t(CATEGORIAS[lugar.categoria].etiqueta)
  );
}

/** Línea que explica qué tan fresco es el dato (Heurística 1: visibilidad del estado). */
export function FrescuraDato({ espacio, ahora }: { espacio: EspacioConEstado; ahora: number }) {
  const { confianza } = estadoVisible(espacio.ultimoReporte, ahora);
  if (!espacio.ultimoReporte) return <p className="text-sm text-slate-600">{t('Nadie lo ha reportado todavía. ¡Sé el primero!')}</p>;
  const cuando = t('Actualizado {cuando}', { cuando: haceCuanto(espacio.ultimoReporte.fecha, ahora) });
  if (confianza === 'ninguna') {
    return (
      <p className="text-sm text-slate-600">
        {cuando}. {t('Puede haber cambiado: si estás ahí, cuéntanos cómo está.')}
      </p>
    );
  }
  const n = espacio.reportesUltimaHora;
  return (
    <p className="text-sm text-slate-600">
      {cuando}
      {n > 1 && ` · ${t('{n} reportes en la última hora', { n })}`}
      {confianza === 'media' && ` · ${t('podría haber cambiado')}`}
    </p>
  );
}

/** Resumen del contador de la entrada (solo estacionamientos). Lleva a la pantalla del contador. */
export function LineaContador({ lectura }: { lectura: LecturaContador }) {
  return (
    <Link
      to="/espacios/estacionamientos"
      className="flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-800 hover:bg-slate-100"
    >
      <Car className="h-4 w-4 shrink-0 text-slate-600" aria-hidden />
      <span className="flex-1">
        {t('Contador de la entrada')}:{' '}
        <strong>
          {lectura.abierto
            ? t('{libres} libres de {capacidad}', { libres: lectura.libres, capacidad: lectura.capacidad })
            : t('Cerrado')}
        </strong>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
    </Link>
  );
}

export function SpaceCard({ espacio, ahora, lectura }: { espacio: EspacioConEstado; ahora: number; lectura?: LecturaContador }) {
  const { lugar } = espacio;
  const { estado } = estadoVisible(espacio.ultimoReporte, ahora);
  const Icono = CATEGORIAS[lugar.categoria].icono;

  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <Icono className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-snug text-slate-900">{lugar.nombre}</h3>
          <p className="text-sm text-slate-600">{ubicacionTexto(lugar)}</p>
        </div>
        <StatusBadge estado={estado} />
      </div>

      <FrescuraDato espacio={espacio} ahora={ahora} />

      <div>
        <p className="mb-1.5 text-sm font-semibold text-slate-800">{t('¿Cómo está ahora?')}</p>
        <ReportButtons lugar={lugar} />
      </div>

      {lectura && <LineaContador lectura={lectura} />}

      <Link
        to={`/mapa?lugar=${lugar.id}`}
        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg text-sm font-semibold text-primary-700 hover:underline"
      >
        <MapPin className="h-4 w-4" aria-hidden />
        {t('Ver en el mapa')}
      </Link>
    </Card>
  );
}
