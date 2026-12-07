import { Check, Mail, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button } from '../../components/ui';
import { nombreAutor } from '../../hooks/useUsuarioActual';
import { haceCuanto, primerNombre } from '../../lib/formato';
import { puntosDeAccion } from '../../services/base';
import { placesService } from '../../services/placesService';
import { vehicularService } from '../../services/vehicularService';
import type { PedidoAyudaVehicular, Usuario } from '../../types';
import { ESTADOS_PEDIDO, ORDEN_ESTADOS, TIPOS_PEDIDO } from './vehicular';

interface PedidoCardProps {
  pedido: PedidoAyudaVehicular;
  yoId: string;
  usuarios: Record<string, Usuario>;
  ahora: number;
}

/** Ejecuta una acción del servicio y muestra el error si algo falla (Heurística 9). */
async function intentar(accion: () => Promise<unknown>, alTerminar: () => void) {
  try {
    await accion();
    alTerminar();
  } catch (e) {
    toast({ tipo: 'error', mensaje: (e as Error).message });
  }
}

export function PedidoCard({ pedido, yoId, usuarios, ahora }: PedidoCardProps) {
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const tipo = TIPOS_PEDIDO[pedido.tipo];
  const estado = ESTADOS_PEDIDO[pedido.estado];
  const lugar = placesService.getById(pedido.lugarId);
  const soyAutor = pedido.autorId === yoId;
  const soyAyudante = pedido.ayudanteId === yoId;
  const autor = usuarios[pedido.autorId];
  const ayudante = pedido.ayudanteId ? usuarios[pedido.ayudanteId] : undefined;
  const pasoActual = ORDEN_ESTADOS.indexOf(pedido.estado);
  const Icono = tipo.icono;

  const aceptar = () =>
    intentar(
      () => vehicularService.aceptar(pedido.id),
      () =>
        toast({
          mensaje: `¡Gracias! ${autor ? primerNombre(autor.nombre) : 'Tu compañero'} ya sabe que vas en camino.`,
          onDeshacer: () => void vehicularService.soltar(pedido.id),
        }),
    );

  const soltar = () =>
    intentar(
      () => vehicularService.soltar(pedido.id),
      () => toast({ tipo: 'info', mensaje: 'El pedido volvió a estar abierto para otros.', onDeshacer: () => void vehicularService.aceptar(pedido.id) }),
    );

  const resolver = () =>
    intentar(
      () => vehicularService.resolver(pedido.id),
      () =>
        toast({
          mensaje:
            ayudante && puntosDeAccion('ayuda_vehicular', pedido.id, ayudante.id).puntos > 0
              ? `Marcado como resuelto. ${primerNombre(ayudante.nombre)} gana +${puntosDeAccion('ayuda_vehicular', pedido.id, ayudante.id).puntos} pts`
              : 'Marcado como resuelto',
          onDeshacer: () => void vehicularService.reabrir(pedido.id),
        }),
    );

  const cancelar = () => {
    setConfirmarCancelar(false);
    void intentar(() => vehicularService.cancelar(pedido.id), () => toast({ tipo: 'info', mensaje: 'Pedido cancelado' }));
  };

  return (
    <Card className={`space-y-3 ${pedido.estado === 'resuelto' ? 'opacity-80' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <Icono className="h-6 w-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900">{tipo.etiqueta}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${estado.clase}`}>{estado.etiqueta}</span>
          </div>
          <p className="text-sm text-slate-600">
            {nombreAutor(usuarios, pedido.autorId, yoId)} · {haceCuanto(pedido.fecha, ahora)}
          </p>
        </div>
      </div>

      {lugar && (
        <Link to={`/mapa?lugar=${lugar.id}`} className="flex min-h-[32px] items-center gap-2 text-sm font-semibold text-primary-700 hover:underline">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden /> {lugar.nombre}
        </Link>
      )}
      <p className="text-slate-800">{pedido.detalle}</p>

      {/* Heurística 1: el estado del pedido se ve como pasos (abierto → en camino → resuelto). */}
      <ol className="flex items-center gap-1 text-xs font-semibold" aria-label={`Estado: ${estado.etiqueta}`}>
        {ORDEN_ESTADOS.map((e, i) => (
          <li key={e} className="flex flex-1 items-center gap-1" aria-current={i === pasoActual ? 'step' : undefined}>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                i <= pasoActual ? 'bg-primary-600 text-white' : 'bg-slate-200 text-slate-500'
              }`}
            >
              {i < pasoActual || pedido.estado === 'resuelto' ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={i <= pasoActual ? 'text-slate-900' : 'text-slate-500'}>{ESTADOS_PEDIDO[e].paso}</span>
            {i < ORDEN_ESTADOS.length - 1 && <span className={`h-0.5 flex-1 rounded ${i < pasoActual ? 'bg-primary-600' : 'bg-slate-200'}`} aria-hidden />}
          </li>
        ))}
      </ol>

      {/* Contacto: solo lo ven quien pidió y quien ayuda. */}
      {pedido.estado === 'en_camino' && soyAutor && ayudante && (
        <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
          <strong>{ayudante.nombre}</strong> va a ayudarte.{' '}
          <a href={`mailto:${ayudante.correo}`} className="inline-flex items-center gap-1 font-semibold underline">
            <Mail className="h-4 w-4" aria-hidden /> Escríbele
          </a>
        </p>
      )}
      {pedido.estado === 'en_camino' && soyAyudante && autor && (
        <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
          Vas a ayudar a <strong>{autor.nombre}</strong>.{' '}
          <a href={`mailto:${autor.correo}`} className="inline-flex items-center gap-1 font-semibold underline">
            <Mail className="h-4 w-4" aria-hidden /> Avísale que vas
          </a>
        </p>
      )}
      {pedido.estado === 'en_camino' && !soyAutor && !soyAyudante && ayudante && (
        <p className="text-sm text-slate-600">{primerNombre(ayudante.nombre)} ya va a ayudar.</p>
      )}
      {pedido.estado === 'resuelto' && ayudante && (
        <p className="text-sm text-slate-600">Ayudó: {nombreAutor(usuarios, ayudante.id, yoId)} 🙌</p>
      )}

      {/* Acciones según quién mira el pedido. */}
      {soyAutor && pedido.estado !== 'resuelto' && (
        <div className="flex gap-2">
          <Button variante="secundario" className="flex-1" onClick={() => setConfirmarCancelar(true)}>
            Cancelar pedido
          </Button>
          <Button className="flex-1" onClick={resolver}>
            {pedido.estado === 'en_camino' ? 'Ya me ayudaron' : 'Ya lo solucioné'}
          </Button>
        </div>
      )}
      {!soyAutor && pedido.estado === 'abierto' && (
        <Button className="w-full" onClick={aceptar}>
          Voy a ayudar
        </Button>
      )}
      {soyAyudante && pedido.estado === 'en_camino' && (
        <Button variante="secundario" className="w-full" onClick={soltar}>
          Ya no puedo ir
        </Button>
      )}

      <ConfirmDialog
        abierto={confirmarCancelar}
        titulo="¿Cancelar tu pedido de ayuda?"
        mensaje={ayudante ? `${primerNombre(ayudante.nombre)} ya iba en camino: avísale que ya no es necesario.` : 'El pedido dejará de verse en la lista.'}
        textoConfirmar="Sí, cancelar"
        peligroso
        onConfirmar={cancelar}
        onCancelar={() => setConfirmarCancelar(false)}
      />
    </Card>
  );
}
