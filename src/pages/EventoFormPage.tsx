import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pantalla } from '../app/AppLayout';
import { Chip, ChipRow } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/Modal';
import { toast } from '../components/Toast';
import { Button, Skeleton, SelectField, TextArea, TextField } from '../components/ui';
import { FACULTADES } from '../data/campus';
import { TIPOS_EVENTO } from '../features/events/tipos';
import { CATEGORIAS, ORDEN_CATEGORIAS } from '../features/map/categorias';
import { useLive } from '../hooks/useLive';
import { useUsuarioActual } from '../hooks/useUsuarioActual';
import { eventsService, type DatosEvento } from '../services/eventsService';
import { placesService } from '../services/placesService';
import type { Evento, TipoEvento } from '../types';

// Crear o editar un evento (solo organizadores, P2).
// /eventos/nuevo → crear · /eventos/:id/editar → editar
// Heurística 5: validación antes de guardar y confirmación si sales con cambios sin guardar.

const LUGARES_POR_CATEGORIA = ORDEN_CATEGORIAS.map((c) => ({
  categoria: c,
  lugares: placesService.getAll().filter((l) => l.categoria === c),
}));

const dos = (n: number) => String(n).padStart(2, '0');
/** ms → "2026-11-30" (fecha local, para <input type="date">) */
const aFecha = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};
/** ms → "16:00" */
const aHora = (ms: number) => {
  const d = new Date(ms);
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
};
/** "2026-11-30" + "16:00" → ms (hora local) */
const aMs = (fecha: string, hora: string) => new Date(`${fecha}T${hora}`).getTime();

export function EventoFormPage() {
  const { id } = useParams();
  const yo = useUsuarioActual();
  const evento = useLive<Evento | null>((cb) => (id ? eventsService.subscribeOne(id, cb) : (cb(null), () => {})), [id]);

  if (!yo || evento === undefined) return <Skeleton className="m-4 h-96" />;

  // Heurística 9: si no es organizador, se explica por qué y cómo activarlo.
  if (yo.rol !== 'admin') {
    return (
      <Pantalla>
        <EmptyState
          icono={ShieldCheck}
          titulo="Solo para organizadores"
          texto='Para publicar o editar eventos activa el "Modo organizador" en tu perfil.'
          accion={
            <Link to="/perfil" className="font-semibold text-primary-700 underline">
              Ir a mi perfil
            </Link>
          }
        />
      </Pantalla>
    );
  }
  if (id && !evento) {
    return (
      <Pantalla>
        <EmptyState
          icono={ShieldCheck}
          titulo="No encontramos este evento"
          texto="Puede que otro organizador lo haya eliminado."
          accion={
            <Link to="/eventos" className="font-semibold text-primary-700 underline">
              Ver todos los eventos
            </Link>
          }
        />
      </Pantalla>
    );
  }
  return <Formulario evento={evento ?? undefined} />;
}

interface Errores {
  titulo?: string;
  lugarId?: string;
  fecha?: string;
  horas?: string;
  descripcion?: string;
}

function Formulario({ evento }: { evento?: Evento }) {
  const navigate = useNavigate();
  const manana = Date.now() + 24 * 60 * 60 * 1000;
  const inicial = {
    titulo: evento?.titulo ?? '',
    tipo: evento?.tipo ?? ('taller' as TipoEvento),
    facultad: evento?.facultad ?? '',
    lugarId: evento?.lugarId ?? '',
    fecha: aFecha(evento?.inicio ?? manana),
    horaInicio: evento ? aHora(evento.inicio) : '10:00',
    horaFin: evento ? aHora(evento.fin) : '12:00',
    descripcion: evento?.descripcion ?? '',
  };
  const [datos, setDatos] = useState(inicial);
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);

  const cambiar = <K extends keyof typeof datos>(campo: K, valor: (typeof datos)[K]) => setDatos((d) => ({ ...d, [campo]: valor }));
  const hayCambios = JSON.stringify(datos) !== JSON.stringify(inicial);

  function validar(): Errores {
    const e: Errores = {};
    const inicio = aMs(datos.fecha, datos.horaInicio);
    const fin = aMs(datos.fecha, datos.horaFin);
    if (datos.titulo.trim().length < 8) e.titulo = 'Escribe un título claro (mínimo 8 letras), ej.: "Taller de Python desde cero".';
    if (!datos.lugarId) e.lugarId = 'Elige dónde será: así los estudiantes lo encuentran en el mapa.';
    if (!datos.fecha || Number.isNaN(inicio)) e.fecha = 'Elige la fecha del evento.';
    else if (fin <= inicio) e.horas = 'La hora de fin debe ser después de la hora de inicio.';
    else if (!evento && inicio < Date.now()) e.fecha = 'Esa fecha y hora ya pasaron. Elige una fecha futura.';
    else if (fin < Date.now()) e.fecha = 'Con esa fecha el evento ya habría terminado. Elige una fecha futura.';
    if (datos.descripcion.trim().length < 20) e.descripcion = 'Cuenta de qué trata y qué deben llevar (mínimo 20 letras).';
    return e;
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    const nuevos: DatosEvento = {
      titulo: datos.titulo.trim(),
      tipo: datos.tipo,
      facultad: datos.facultad || undefined,
      lugarId: datos.lugarId,
      inicio: aMs(datos.fecha, datos.horaInicio),
      fin: aMs(datos.fecha, datos.horaFin),
      descripcion: datos.descripcion.trim(),
    };
    setGuardando(true);
    try {
      if (evento) {
        await eventsService.actualizar(evento.id, nuevos);
        toast({ mensaje: 'Cambios guardados. Todos ya ven la nueva información.' });
        navigate(-1);
      } else {
        const creado = await eventsService.crear(nuevos);
        toast({ mensaje: 'Evento publicado', onDeshacer: () => void eventsService.eliminar(creado.id) });
        navigate(`/eventos/${creado.id}`, { replace: true });
      }
    } catch (err) {
      setGuardando(false);
      toast({ tipo: 'error', mensaje: (err as Error).message });
    }
  }

  function volver() {
    if (hayCambios) setConfirmarSalida(true);
    else navigate(-1);
  }

  return (
    <Pantalla>
      <button
        type="button"
        onClick={volver}
        className="-ml-2 flex min-h-[44px] items-center gap-1 rounded-lg px-2 font-semibold text-primary-700 hover:bg-primary-50"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden /> Volver
      </button>
      <h1 className="text-2xl font-extrabold text-slate-900">{evento ? 'Editar evento' : 'Publicar evento'}</h1>

      <form onSubmit={guardar} noValidate className="space-y-4">
        <TextField
          etiqueta="Título"
          placeholder="Ej.: Taller de Python desde cero"
          value={datos.titulo}
          onChange={(e) => cambiar('titulo', e.target.value)}
          error={errores.titulo}
          maxLength={90}
        />

        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-slate-800">Tipo</legend>
          <ChipRow etiqueta="Tipo de evento">
            {(Object.keys(TIPOS_EVENTO) as TipoEvento[]).map((t) => (
              <Chip key={t} activo={datos.tipo === t} onClick={() => cambiar('tipo', t)}>
                {TIPOS_EVENTO[t].etiqueta}
              </Chip>
            ))}
          </ChipRow>
        </fieldset>

        <SelectField etiqueta="Lugar" value={datos.lugarId} onChange={(e) => cambiar('lugarId', e.target.value)} error={errores.lugarId}>
          <option value="">Elige un lugar del campus…</option>
          {LUGARES_POR_CATEGORIA.map(({ categoria, lugares }) => (
            <optgroup key={categoria} label={CATEGORIAS[categoria].plural}>
              {lugares.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </optgroup>
          ))}
        </SelectField>

        <TextField
          etiqueta="Fecha"
          type="date"
          value={datos.fecha}
          min={evento ? undefined : aFecha(Date.now())}
          onChange={(e) => cambiar('fecha', e.target.value)}
          error={errores.fecha}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField etiqueta="Empieza" type="time" value={datos.horaInicio} onChange={(e) => cambiar('horaInicio', e.target.value)} />
          <TextField etiqueta="Termina" type="time" value={datos.horaFin} onChange={(e) => cambiar('horaFin', e.target.value)} error={errores.horas} />
        </div>

        <SelectField etiqueta="Facultad (opcional)" value={datos.facultad} onChange={(e) => cambiar('facultad', e.target.value)}>
          <option value="">Abierto a todo el campus</option>
          {FACULTADES.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </SelectField>

        <TextArea
          etiqueta="Descripción"
          placeholder="¿De qué trata? ¿Qué deben llevar? ¿Hay constancia o inscripción?"
          value={datos.descripcion}
          onChange={(e) => cambiar('descripcion', e.target.value)}
          error={errores.descripcion}
          maxLength={500}
        />

        <Button type="submit" className="w-full" cargando={guardando}>
          {evento ? 'Guardar cambios' : 'Publicar evento'}
        </Button>
      </form>

      <ConfirmDialog
        abierto={confirmarSalida}
        titulo="¿Salir sin guardar?"
        mensaje="Los cambios que hiciste en el evento se perderán."
        textoConfirmar="Salir sin guardar"
        peligroso
        onConfirmar={() => navigate(-1)}
        onCancelar={() => setConfirmarSalida(false)}
      />
    </Pantalla>
  );
}
