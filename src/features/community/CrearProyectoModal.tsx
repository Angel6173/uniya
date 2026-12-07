import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Button, TextArea, TextField } from '../../components/ui';
import { textoPuntos } from '../profile/textoPuntos';
import { communityService } from '../../services/communityService';
import { proyectosService } from '../../services/proyectosService';

// Formulario para publicar un proyecto interdisciplinario.
// Heurística 6: los perfiles que se buscan se eligen tocando, no se escriben.

export const PERFILES = ['Sistemas', 'Diseño', 'Electrónica', 'Civil', 'Industrial', 'Mecánica', 'Química', 'Minas', 'Negocios'];

export function CrearProyectoModal({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [curso, setCurso] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [buscan, setBuscan] = useState<string[]>([]);
  const [errores, setErrores] = useState<{ titulo?: string; descripcion?: string; buscan?: string }>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const e: typeof errores = {};
    if (titulo.trim().length < 8) e.titulo = 'Ponle un nombre claro a tu proyecto (mínimo 8 letras).';
    if (descripcion.trim().length < 20) e.descripcion = 'Cuenta de qué trata y qué haría la persona que se una (mínimo 20 letras).';
    if (buscan.length === 0) e.buscan = 'Marca al menos un perfil que buscas.';
    setErrores(e);
    if (Object.keys(e).length > 0) return;

    setEnviando(true);
    const proyecto = await proyectosService.crear({
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      curso: curso.trim() || undefined,
      buscan: PERFILES.filter((p) => buscan.includes(p)),
    });
    setEnviando(false);
    setTitulo('');
    setCurso('');
    setDescripcion('');
    setBuscan([]);
    onCerrar();
    toast({ mensaje: `Proyecto publicado. ${textoPuntos('proyecto', proyecto.id)}`, onDeshacer: () => void proyectosService.eliminar(proyecto.id) });
  }

  return (
    <Modal abierto={abierto} titulo="Publicar proyecto" onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate className="space-y-4">
        <TextField
          etiqueta="Nombre del proyecto"
          placeholder="Ej.: App para reciclar en el campus"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          error={errores.titulo}
          maxLength={80}
        />
        <TextField
          etiqueta="Curso (opcional)"
          placeholder="Ej.: Ingeniería de Software"
          list="cursos-proyecto"
          value={curso}
          onChange={(e) => setCurso(e.target.value)}
          maxLength={50}
        />
        <datalist id="cursos-proyecto">
          {communityService.getCursos().map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <TextArea
          etiqueta="¿De qué trata?"
          placeholder="Qué quieren lograr, qué ya tienen y qué haría la persona que se una."
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          error={errores.descripcion}
          maxLength={500}
        />
        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-slate-800">¿A quién buscan?</legend>
          <div className="flex flex-wrap gap-2">
            {PERFILES.map((p) => {
              const activo = buscan.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setBuscan(activo ? buscan.filter((x) => x !== p) : [...buscan, p])}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-medium ${
                    activo ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
          {errores.buscan && <p className="mt-1 text-sm text-red-700" role="alert">{errores.buscan}</p>}
        </fieldset>
        <Button type="submit" className="w-full" cargando={enviando}>
          Publicar proyecto
        </Button>
      </form>
    </Modal>
  );
}
