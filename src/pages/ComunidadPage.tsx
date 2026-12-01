import { Car, MessageCircleQuestion, Plus, Rocket, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pantalla } from '../app/AppLayout';
import { Chip, ChipRow } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { SearchBar } from '../components/SearchBar';
import { Button, CargandoLista } from '../components/ui';
import { FACULTADES } from '../data/campus';
import { CrearGrupoModal } from '../features/community/CrearGrupoModal';
import { CrearProyectoModal, PERFILES } from '../features/community/CrearProyectoModal';
import { GroupCard } from '../features/community/GroupCard';
import { PedidoCard } from '../features/community/PedidoCard';
import { PedirAyudaModal } from '../features/community/PedirAyudaModal';
import { ProyectoCard } from '../features/community/ProyectoCard';
import { QuestionCard } from '../features/community/QuestionCard';
import { useAhora, useLive } from '../hooks/useLive';
import { nombreAutor, useUsuarioActual, useUsuarios } from '../hooks/useUsuarioActual';
import { normalizar } from '../services/placesService';
import { communityService } from '../services/communityService';
import { proyectosService } from '../services/proyectosService';
import { vehicularService } from '../services/vehicularService';

// Módulo 2 · Comunidad de ayuda: preguntas, grupos de estudio, proyectos y auxilio vehicular.
// La pestaña activa se guarda en la URL (?tab=grupos) para que "atrás" funcione bien.

const PESTANAS = [
  { id: 'preguntas', texto: 'Preguntas', icono: MessageCircleQuestion },
  { id: 'grupos', texto: 'Grupos', icono: Users },
  { id: 'proyectos', texto: 'Proyectos', icono: Rocket },
  { id: 'auxilio', texto: 'Auxilio', icono: Car },
] as const;

type Pestana = (typeof PESTANAS)[number]['id'];

export function ComunidadPage() {
  const [params, setParams] = useSearchParams();
  const tab: Pestana = PESTANAS.find((p) => p.id === params.get('tab'))?.id ?? 'preguntas';

  return (
    <Pantalla titulo="Comunidad" subtitulo="Pregunta, estudia en grupo, arma tu equipo y ayuda a otros.">
      {/* Heurística 4: las mismas pestañas de siempre, ahora con dos secciones más. */}
      <div role="tablist" aria-label="Secciones de la comunidad" className="grid grid-cols-4 gap-1 rounded-xl bg-slate-200 p-1">
        {PESTANAS.map(({ id, texto, icono: Icono }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'preguntas' ? {} : { tab: id }, { replace: true })}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold ${
              tab === id ? 'bg-white text-primary-700 shadow' : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            <Icono className="h-5 w-5" aria-hidden />
            {texto}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'preguntas' && <Preguntas />}
        {tab === 'grupos' && <Grupos />}
        {tab === 'proyectos' && <Proyectos />}
        {tab === 'auxilio' && <Auxilio />}
      </div>
    </Pantalla>
  );
}

function Preguntas() {
  const preguntas = useLive(communityService.subscribePreguntas);
  const usuarios = useUsuarios();
  const yo = useUsuarioActual();
  const ahora = useAhora();
  const [texto, setTexto] = useState('');
  const [facultad, setFacultad] = useState('');
  const [sinResponder, setSinResponder] = useState(false);

  const q = normalizar(texto);
  const filtradas = (preguntas ?? []).filter(
    (p) =>
      (!facultad || p.facultad === facultad) &&
      (!sinResponder || p.respuestas.length === 0) &&
      (!q || normalizar(`${p.titulo} ${p.detalle} ${p.curso ?? ''}`).includes(q)),
  );

  return (
    <div className="space-y-3">
      {/* Heurística 8: la acción principal de la pantalla, bien visible. */}
      <Link
        to="/comunidad/preguntas/nueva"
        className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary-600 font-semibold text-white hover:bg-primary-700"
      >
        <Plus className="h-5 w-5" aria-hidden /> Hacer una pregunta
      </Link>
      <SearchBar etiqueta="Buscar preguntas por curso o tema" placeholder="Busca por curso o tema…" valor={texto} onCambiar={setTexto} />
      <ChipRow etiqueta="Filtrar por facultad">
        <Chip activo={!facultad && !sinResponder} onClick={() => { setFacultad(''); setSinResponder(false); }}>
          Todas
        </Chip>
        <Chip activo={sinResponder} onClick={() => setSinResponder(!sinResponder)}>
          Sin responder
        </Chip>
        {FACULTADES.map((f) => (
          <Chip key={f} activo={facultad === f} onClick={() => setFacultad(facultad === f ? '' : f)}>
            {f}
          </Chip>
        ))}
      </ChipRow>

      {preguntas === undefined ? (
        <CargandoLista />
      ) : filtradas.length === 0 ? (
        <EmptyState
          icono={MessageCircleQuestion}
          titulo="No hay preguntas con estos filtros"
          texto="Cambia el filtro o sé el primero en preguntar: alguien de tu facultad seguro sabe la respuesta."
        />
      ) : (
        filtradas.map((p) => <QuestionCard key={p.id} pregunta={p} autor={nombreAutor(usuarios, p.autorId, yo?.id)} ahora={ahora} />)
      )}
    </div>
  );
}

function Grupos() {
  const grupos = useLive(communityService.subscribeGrupos);
  const usuarios = useUsuarios();
  const yo = useUsuarioActual();
  const [filtro, setFiltro] = useState<'todos' | 'mios' | 'cupos'>('todos');
  const [creando, setCreando] = useState(false);

  if (!yo) return null;
  const filtrados = (grupos ?? []).filter((g) =>
    filtro === 'mios' ? g.miembros.includes(yo.id) : filtro === 'cupos' ? g.miembros.length < g.cupos : true,
  );

  return (
    <div className="space-y-3">
      <Button className="w-full" icono={<Plus className="h-5 w-5" aria-hidden />} onClick={() => setCreando(true)}>
        Crear grupo de estudio
      </Button>
      <ChipRow etiqueta="Filtrar grupos">
        <Chip activo={filtro === 'todos'} onClick={() => setFiltro('todos')}>
          Todos
        </Chip>
        <Chip activo={filtro === 'cupos'} onClick={() => setFiltro('cupos')}>
          Con cupos
        </Chip>
        <Chip activo={filtro === 'mios'} onClick={() => setFiltro('mios')}>
          Mis grupos
        </Chip>
      </ChipRow>

      {grupos === undefined ? (
        <CargandoLista />
      ) : filtrados.length === 0 ? (
        <EmptyState
          icono={Users}
          titulo={filtro === 'mios' ? 'Todavía no estás en ningún grupo' : 'No hay grupos aquí'}
          texto={filtro === 'mios' ? 'Únete a un grupo de la lista o crea uno para tu curso.' : 'Crea uno y otros estudiantes podrán unirse.'}
          accion={
            filtro === 'mios' && (
              <Button variante="secundario" onClick={() => setFiltro('todos')}>
                Ver todos los grupos
              </Button>
            )
          }
        />
      ) : (
        filtrados.map((g) => <GroupCard key={g.id} grupo={g} yoId={yo.id} usuarios={usuarios} />)
      )}

      <CrearGrupoModal abierto={creando} onCerrar={() => setCreando(false)} />
    </div>
  );
}

function Proyectos() {
  const proyectos = useLive(proyectosService.subscribe);
  const usuarios = useUsuarios();
  const yo = useUsuarioActual();
  const ahora = useAhora();
  const [perfil, setPerfil] = useState('');
  const [soloAbiertos, setSoloAbiertos] = useState(false);
  const [creando, setCreando] = useState(false);

  if (!yo) return null;
  const filtrados = (proyectos ?? []).filter((p) => (!perfil || p.buscan.includes(perfil)) && (!soloAbiertos || p.abierto));

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">¿Tu proyecto necesita a alguien de otra carrera? Publícalo aquí y te escriben los interesados.</p>
      <Button className="w-full" icono={<Plus className="h-5 w-5" aria-hidden />} onClick={() => setCreando(true)}>
        Publicar proyecto
      </Button>
      <ChipRow etiqueta="Filtrar proyectos por perfil buscado">
        <Chip activo={!perfil && !soloAbiertos} onClick={() => { setPerfil(''); setSoloAbiertos(false); }}>
          Todos
        </Chip>
        <Chip activo={soloAbiertos} onClick={() => setSoloAbiertos(!soloAbiertos)}>
          Buscando integrantes
        </Chip>
        {PERFILES.map((p) => (
          <Chip key={p} activo={perfil === p} onClick={() => setPerfil(perfil === p ? '' : p)}>
            {p}
          </Chip>
        ))}
      </ChipRow>

      {proyectos === undefined ? (
        <CargandoLista />
      ) : filtrados.length === 0 ? (
        <EmptyState
          icono={Rocket}
          titulo={perfil ? `Nadie busca ${perfil} por ahora` : 'No hay proyectos aquí'}
          texto="Publica el tuyo: alguien de otra carrera puede ser justo lo que le falta a tu equipo."
          accion={
            (perfil || soloAbiertos) && (
              <Button variante="secundario" onClick={() => { setPerfil(''); setSoloAbiertos(false); }}>
                Ver todos los proyectos
              </Button>
            )
          }
        />
      ) : (
        filtrados.map((p) => <ProyectoCard key={p.id} proyecto={p} yoId={yo.id} usuarios={usuarios} ahora={ahora} />)
      )}

      <CrearProyectoModal abierto={creando} onCerrar={() => setCreando(false)} />
    </div>
  );
}

function Auxilio() {
  const pedidos = useLive(vehicularService.subscribe);
  const usuarios = useUsuarios();
  const yo = useUsuarioActual();
  const ahora = useAhora();
  const [filtro, setFiltro] = useState<'todos' | 'abiertos' | 'mios'>('todos');
  const [pidiendo, setPidiendo] = useState(false);

  if (!yo) return null;
  const filtrados = (pedidos ?? []).filter((p) =>
    filtro === 'abiertos' ? p.estado === 'abierto' : filtro === 'mios' ? p.autorId === yo.id || p.ayudanteId === yo.id : true,
  );

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">¿Batería baja o llanta pinchada en el estacionamiento? Pide ayuda y otro estudiante puede darte una mano.</p>
      <Button className="w-full" icono={<Car className="h-5 w-5" aria-hidden />} onClick={() => setPidiendo(true)}>
        Pedir ayuda con mi vehículo
      </Button>
      <ChipRow etiqueta="Filtrar pedidos de ayuda">
        <Chip activo={filtro === 'todos'} onClick={() => setFiltro('todos')}>
          Todos
        </Chip>
        <Chip activo={filtro === 'abiertos'} onClick={() => setFiltro('abiertos')}>
          Esperan ayuda
        </Chip>
        <Chip activo={filtro === 'mios'} onClick={() => setFiltro('mios')}>
          Míos
        </Chip>
      </ChipRow>

      {pedidos === undefined ? (
        <CargandoLista />
      ) : filtrados.length === 0 ? (
        <EmptyState
          icono={Car}
          titulo={filtro === 'abiertos' ? 'Nadie necesita ayuda ahora' : filtro === 'mios' ? 'No tienes pedidos' : 'No hay pedidos de ayuda'}
          texto={
            filtro === 'mios'
              ? 'Aquí verás los pedidos que publicaste y a los que fuiste a ayudar.'
              : '¡Buena señal! Si a ti te pasa algo con tu vehículo, publica un pedido.'
          }
        />
      ) : (
        filtrados.map((p) => <PedidoCard key={p.id} pedido={p} yoId={yo.id} usuarios={usuarios} ahora={ahora} />)
      )}

      <PedirAyudaModal abierto={pidiendo} onCerrar={() => setPidiendo(false)} />
    </div>
  );
}
