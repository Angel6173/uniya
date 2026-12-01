import { Bell, CircleHelp, Contrast, Download, Languages, LogOut, Pencil, RotateCcw, ShieldCheck, Star, Trophy, Type } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pantalla } from '../app/AppLayout';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog, Modal } from '../components/Modal';
import { toast } from '../components/Toast';
import { Avatar, Button, SectionTitle, SelectField, TextField } from '../components/ui';
import { CARRERAS } from '../data/campus';
import { calcularNivel } from '../features/profile/niveles';
import { useAhora, useLive } from '../hooks/useLive';
import { usePreferencias } from '../hooks/usePreferencias';
import { useUsuarioActual } from '../hooks/useUsuarioActual';
import { IDIOMAS, t } from '../i18n';
import { instalarApp, useSePuedeInstalar } from '../lib/instalacion';
import { haceCuanto } from '../lib/formato';
import { authService, usersService } from '../services/authService';
import { demoService } from '../services/demoService';
import { preferenciasService } from '../services/preferenciasService';
import type { TamanoLetra } from '../types';
import { MINUTOS_ANTES, remindersService, type PermisoNotificaciones } from '../services/remindersService';

export function PerfilPage() {
  const navigate = useNavigate();
  const yo = useUsuarioActual();
  const aportes = useLive(usersService.subscribeMisAportes) ?? [];
  const ahora = useAhora();
  const [editando, setEditando] = useState(false);
  const [confirmar, setConfirmar] = useState<'salir' | 'restablecer' | null>(null);
  const recordatorios = useLive(remindersService.subscribeActivos) ?? true;
  const [permiso, setPermiso] = useState<PermisoNotificaciones>(remindersService.permisoNavegador());
  const preferencias = usePreferencias();
  const sePuedeInstalar = useSePuedeInstalar();

  if (!yo) return null;
  const nivel = calcularNivel(yo.puntos);
  const esOrganizador = yo.rol === 'admin';
  const enLaNube = authService.modo === 'firebase';
  // En la nube, restablecer afecta a TODOS: solo un organizador puede hacerlo.
  const puedeRestablecer = !enLaNube || esOrganizador;

  async function cambiarRol() {
    const nuevo = esOrganizador ? 'estudiante' : 'admin';
    await usersService.cambiarRol(nuevo);
    toast({
      tipo: 'info',
      mensaje: nuevo === 'admin' ? t('Modo organizador activado: ya puedes publicar eventos') : t('Volviste al modo estudiante'),
      onDeshacer: () => void usersService.cambiarRol(esOrganizador ? 'admin' : 'estudiante'),
    });
  }

  async function pedirPermiso() {
    const resultado = await remindersService.pedirPermiso();
    setPermiso(resultado);
    toast(
      resultado === 'granted'
        ? { mensaje: t('Listo: también te avisaremos con una notificación del navegador') }
        : { tipo: 'info', mensaje: t('Sin permiso del navegador: los avisos se verán solo dentro de UniYa') },
    );
  }

  return (
    <Pantalla titulo={t('Mi perfil')}>
      <Card className="flex items-center gap-4">
        <Avatar nombre={yo.nombre} tamano="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-slate-900">{yo.nombre}</h2>
          <p className="text-sm text-slate-700">{yo.carrera}</p>
          <p className="truncate text-sm text-slate-500">{yo.correo}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditando(true)}
          aria-label={t('Editar mi perfil')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
        >
          <Pencil className="h-5 w-5" aria-hidden />
        </button>
      </Card>

      {/* Puntos y nivel (Heurística 1: el usuario ve el efecto de aportar) */}
      <Card className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100">
            <Trophy className="h-6 w-6 text-amber-700" aria-hidden />
          </span>
          <div className="flex-1">
            <p className="text-sm text-slate-600">{t('Nivel')}</p>
            <p className="text-lg font-extrabold text-slate-900">{nivel.actual.nombre}</p>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1 text-2xl font-extrabold text-amber-700">
              <Star className="h-5 w-5 fill-amber-400 text-amber-500" aria-hidden />
              {yo.puntos}
            </p>
            <p className="text-sm text-slate-600">{t('puntos')}</p>
          </div>
        </div>
        <div
          className="h-2.5 overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-label={nivel.siguiente ? t('Progreso hacia {nivel}', { nivel: nivel.siguiente.nombre }) : t('Nivel máximo')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(nivel.progreso * 100)}
        >
          <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${nivel.progreso * 100}%` }} />
        </div>
        <p className="text-sm text-slate-600">
          {nivel.siguiente
            ? t('Te faltan {n} puntos para ser {nivel}.', { n: nivel.faltan, nivel: nivel.siguiente.nombre })
            : t('¡Llegaste al nivel más alto! Gracias por ayudar tanto.')}
        </p>
      </Card>

      <section>
        <SectionTitle titulo={t('Mis aportes')} />
        {aportes.length === 0 ? (
          <EmptyState
            icono={Star}
            titulo={t('Aún no tienes aportes')}
            texto={t('Reporta un espacio, responde una pregunta o únete a un grupo. Cada aporte suma puntos.')}
            accion={
              <Link to="/espacios" className="font-semibold text-primary-700 underline">
                {t('Reportar un espacio')}
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl bg-white shadow-suave">
            {aportes.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-900">{a.descripcion}</p>
                  <p className="text-xs text-slate-500">{haceCuanto(a.fecha, ahora)}</p>
                </div>
                <span className="shrink-0 font-bold text-amber-700">+{a.puntos}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Accesibilidad: letra más grande, alto contraste e idioma. Se guardan en este dispositivo. */}
      <section>
        <SectionTitle titulo={t('Accesibilidad e idioma')} />
        <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-suave">
          <Opciones
            icono={<Type className="h-5 w-5 text-primary-600" aria-hidden />}
            titulo={t('Tamaño de letra')}
            valor={preferencias.letra}
            opciones={TAMANOS.map((o) => ({ ...o, texto: t(o.texto) }))}
            onCambiar={(letra) => preferenciasService.cambiar({ letra })}
          />
          <Interruptor
            icono={<Contrast className="h-5 w-5 text-primary-600" aria-hidden />}
            titulo={t('Alto contraste')}
            texto={t('Textos y bordes más oscuros para leer mejor.')}
            activo={preferencias.altoContraste}
            onCambiar={(altoContraste) => preferenciasService.cambiar({ altoContraste })}
          />
          <Opciones
            icono={<Languages className="h-5 w-5 text-primary-600" aria-hidden />}
            titulo={t('Idioma')}
            valor={preferencias.idioma}
            opciones={IDIOMAS.map((i) => ({ id: i.id, texto: i.nombre, lang: i.lang }))}
            onCambiar={(idioma) => preferenciasService.cambiar({ idioma })}
            vertical
          />
        </div>
        <p className="mt-2 px-1 text-xs text-slate-500">{t('UniYa funciona con el lector de pantalla del celular (TalkBack o VoiceOver).')}</p>
      </section>

      <section>
        <SectionTitle titulo={t('Ajustes')} />
        <div className="divide-y divide-slate-100 rounded-2xl bg-white shadow-suave">
          <Interruptor
            icono={<Bell className="h-5 w-5 text-primary-600" aria-hidden />}
            titulo={t('Recordatorios de eventos')}
            texto={t('Te avisamos {n} min antes de los eventos que marcaste con "Me interesa".', { n: MINUTOS_ANTES })}
            activo={recordatorios}
            onCambiar={(activo) => {
              void remindersService.activar(activo);
              toast({ tipo: 'info', mensaje: activo ? t('Recordatorios activados') : t('Recordatorios desactivados') });
            }}
          >
            {recordatorios && permiso === 'default' && (
              <Button variante="fantasma" className="-ml-4 mt-1 text-sm" onClick={pedirPermiso}>
                {t('Avisarme también con notificaciones del navegador')}
              </Button>
            )}
            {recordatorios && permiso === 'denied' && (
              <p className="mt-1 text-xs text-slate-500">
                {t('El navegador tiene bloqueadas las notificaciones de este sitio; verás los avisos dentro de la app.')}
              </p>
            )}
          </Interruptor>
          <Interruptor
            icono={<ShieldCheck className="h-5 w-5 text-primary-600" aria-hidden />}
            titulo={t('Modo organizador')}
            texto={t('Permite publicar, editar y eliminar eventos.')}
            activo={esOrganizador}
            onCambiar={() => void cambiarRol()}
          />
        </div>
      </section>

      <section className="space-y-2">
        {sePuedeInstalar && (
          <Button
            className="w-full justify-start"
            icono={<Download className="h-5 w-5" aria-hidden />}
            onClick={async () => {
              if (await instalarApp()) toast({ mensaje: t('UniYa se instaló en tu dispositivo') });
            }}
          >
            {t('Instalar UniYa en este dispositivo')}
          </Button>
        )}
        <Link to="/ayuda" className="flex min-h-[48px] items-center gap-3 rounded-xl bg-white px-4 font-semibold text-slate-800 shadow-suave hover:bg-slate-50">
          <CircleHelp className="h-5 w-5 text-primary-600" aria-hidden /> {t('¿Cómo funciona UniYa?')}
        </Link>
        {puedeRestablecer && (
          <Button variante="secundario" className="w-full justify-start" icono={<RotateCcw className="h-5 w-5" aria-hidden />} onClick={() => setConfirmar('restablecer')}>
            {t('Restablecer datos de ejemplo')}
          </Button>
        )}
        <Button variante="secundario" className="w-full justify-start text-red-700" icono={<LogOut className="h-5 w-5" aria-hidden />} onClick={() => setConfirmar('salir')}>
          {t('Cerrar sesión')}
        </Button>
      </section>

      <EditarPerfil abierto={editando} onCerrar={() => setEditando(false)} nombreInicial={yo.nombre} carreraInicial={yo.carrera} />

      <ConfirmDialog
        abierto={confirmar === 'salir'}
        titulo={t('¿Cerrar sesión?')}
        mensaje={t('Tus puntos y aportes se guardan. Puedes volver a entrar con tu correo.')}
        textoConfirmar={t('Cerrar sesión')}
        onConfirmar={async () => {
          await authService.logout();
          navigate('/login', { replace: true });
        }}
        onCancelar={() => setConfirmar(null)}
      />
      <ConfirmDialog
        abierto={confirmar === 'restablecer'}
        titulo={t('¿Restablecer los datos de ejemplo?')}
        mensaje={`Se borrarán los reportes, preguntas, grupos, proyectos, pedidos y puntos que se agregaron, y todo volverá a como estaba al inicio${enLaNube ? '. OJO: esto cambia los datos de TODOS los que usan la app' : ''}. Úsalo antes de una demo o prueba con usuarios.`}
        textoConfirmar={t('Restablecer')}
        peligroso
        onConfirmar={async () => {
          await demoService.restablecer();
          setConfirmar(null);
          toast({ tipo: 'info', mensaje: t('Datos de ejemplo restablecidos') });
        }}
        onCancelar={() => setConfirmar(null)}
      />
    </Pantalla>
  );
}

function EditarPerfil({ abierto, onCerrar, nombreInicial, carreraInicial }: { abierto: boolean; onCerrar: () => void; nombreInicial: string; carreraInicial: string }) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [carrera, setCarrera] = useState(carreraInicial);
  const [error, setError] = useState('');

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (nombre.trim().split(/\s+/).length < 2) {
      setError(t('Escribe tu nombre y apellido (ej.: Ana Quispe).'));
      return;
    }
    await usersService.actualizarPerfil({ nombre: nombre.trim(), carrera });
    toast({ mensaje: t('Perfil actualizado') });
    onCerrar();
  }

  return (
    <Modal abierto={abierto} titulo={t('Editar perfil')} onCerrar={onCerrar}>
      <form onSubmit={guardar} noValidate className="space-y-4">
        <TextField etiqueta={t('Nombre y apellido')} value={nombre} onChange={(e) => setNombre(e.target.value)} error={error} maxLength={60} />
        <SelectField etiqueta={t('Carrera')} value={carrera} onChange={(e) => setCarrera(e.target.value)}>
          {CARRERAS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        <Button type="submit" className="w-full">
          {t('Guardar cambios')}
        </Button>
      </form>
    </Modal>
  );
}

interface InterruptorProps {
  icono: ReactNode;
  titulo: string;
  texto: string;
  activo: boolean;
  onCambiar: (activo: boolean) => void;
  children?: ReactNode;
}

const TAMANOS: { id: TamanoLetra; texto: string }[] = [
  { id: 'normal', texto: 'Normal' },
  { id: 'grande', texto: 'Grande' },
  { id: 'muy_grande', texto: 'Muy grande' },
];

interface OpcionesProps<T extends string> {
  icono: ReactNode;
  titulo: string;
  valor: T;
  opciones: { id: T; texto: string; lang?: string }[];
  onCambiar: (valor: T) => void;
  vertical?: boolean;
}

/** Fila de ajuste con varias opciones (role="radiogroup": el lector de pantalla dice cuál está elegida). */
function Opciones<T extends string>({ icono, titulo, valor, opciones, onCambiar, vertical }: OpcionesProps<T>) {
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 shrink-0">{icono}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900" id={`opciones-${titulo}`}>
          {titulo}
        </p>
        <div role="radiogroup" aria-labelledby={`opciones-${titulo}`} className={`mt-2 gap-2 ${vertical ? 'grid' : 'grid grid-cols-3'}`}>
          {opciones.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={valor === o.id}
              lang={o.lang}
              onClick={() => onCambiar(o.id)}
              className={`min-h-[44px] rounded-xl border-2 px-3 text-sm font-semibold ${vertical ? 'text-left' : ''} ${
                valor === o.id ? 'border-primary-600 bg-primary-50 text-primary-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {o.texto}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Fila de ajuste con un interruptor (role="switch" para lectores de pantalla). */
function Interruptor({ icono, titulo, texto, activo, onCambiar, children }: InterruptorProps) {
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 shrink-0">{icono}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900">{titulo}</p>
        <p className="text-sm text-slate-600">{texto}</p>
        {children}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-label={titulo}
        onClick={() => onCambiar(!activo)}
        className="flex h-11 w-14 shrink-0 items-center justify-center"
      >
        <span className={`relative h-7 w-12 rounded-full transition-colors ${activo ? 'bg-primary-600' : 'bg-slate-300'}`}>
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${activo ? 'left-[22px]' : 'left-0.5'}`} />
        </span>
      </button>
    </div>
  );
}
