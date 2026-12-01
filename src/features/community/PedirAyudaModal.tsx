import { ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, SelectField, TextArea } from '../../components/ui';
import { placesService } from '../../services/placesService';
import { vehicularService } from '../../services/vehicularService';
import type { TipoPedido } from '../../types';
import { TIPOS_PEDIDO } from './vehicular';

// Formulario para pedir ayuda con el vehículo.
// Heurística 6: el problema se elige tocando una opción, no hay que escribirlo.
// Heurística 5: se valida antes de enviar.

const TODOS = placesService.getAll();
const ESTACIONAMIENTOS = TODOS.filter((l) => l.categoria === 'estacionamiento');
const OTROS = TODOS.filter((l) => l.categoria !== 'estacionamiento');

export function PedirAyudaModal({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [tipo, setTipo] = useState<TipoPedido | ''>('');
  const [lugarId, setLugarId] = useState('');
  const [detalle, setDetalle] = useState('');
  const [errores, setErrores] = useState<{ tipo?: string; lugarId?: string; detalle?: string }>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const e: typeof errores = {};
    if (!tipo) e.tipo = 'Elige qué problema tienes.';
    if (!lugarId) e.lugarId = 'Elige dónde estás para que te encuentren.';
    if (detalle.trim().length < 10) e.detalle = 'Cuenta un poco más: modelo o color del vehículo y qué necesitas.';
    setErrores(e);
    if (Object.keys(e).length > 0 || !tipo) return;

    setEnviando(true);
    try {
      const pedido = await vehicularService.crear({ tipo, lugarId, detalle: detalle.trim() });
      setTipo('');
      setLugarId('');
      setDetalle('');
      onCerrar();
      toast({ mensaje: 'Pedido publicado: los demás estudiantes ya lo ven.', onDeshacer: () => void vehicularService.cancelar(pedido.id) });
    } catch (err) {
      toast({ tipo: 'error', mensaje: (err as Error).message });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal abierto={abierto} titulo="Pedir ayuda con mi vehículo" onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate className="space-y-4">
        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-slate-800">¿Qué pasó?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(TIPOS_PEDIDO) as TipoPedido[]).map((t) => {
              const { etiqueta, icono: Icono } = TIPOS_PEDIDO[t];
              const activo = tipo === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setTipo(t)}
                  className={`flex min-h-[56px] items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold ${
                    activo ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Icono className="h-5 w-5 shrink-0" aria-hidden /> {etiqueta}
                </button>
              );
            })}
          </div>
          {errores.tipo && <p className="mt-1 text-sm text-red-700" role="alert">{errores.tipo}</p>}
        </fieldset>

        <SelectField etiqueta="¿Dónde estás?" value={lugarId} onChange={(e) => setLugarId(e.target.value)} error={errores.lugarId}>
          <option value="">Elige un lugar…</option>
          <optgroup label="Estacionamientos">
            {ESTACIONAMIENTOS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </optgroup>
          <optgroup label="Otro lugar del campus">
            {OTROS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </optgroup>
        </SelectField>

        <TextArea
          etiqueta="Detalle"
          placeholder="Ej.: Yaris plomo, fila 3. Tengo cables, necesito otro auto para pasar corriente."
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          error={errores.detalle}
          maxLength={300}
          rows={3}
        />

        <p className="flex gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          <ShieldAlert className="h-5 w-5 shrink-0 text-slate-500" aria-hidden />
          Si te sientes en peligro o hay un accidente, avisa primero al personal de seguridad del campus.
        </p>

        <Button type="submit" className="w-full" cargando={enviando}>
          Publicar pedido
        </Button>
      </form>
    </Modal>
  );
}
