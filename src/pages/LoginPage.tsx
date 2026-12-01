import { ArrowLeft, Mail } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PantallaCarga } from '../components/PantallaCarga';
import { Button, SelectField, TextField } from '../components/ui';
import { CARRERAS, UNIVERSIDAD } from '../data/campus';
import { useLive } from '../hooks/useLive';
import { useErrorConexion, useUsuarioActual } from '../hooks/useUsuarioActual';
import { authService, validarCorreo } from '../services/authService';

// Inicio de sesión.
// - Modo Firebase (Fase 2): "Continuar con Google", solo cuentas @unsa.edu.pe.
// - Modo local: correo institucional sin contraseña (prototipo de la Fase 1).
// En los dos, la primera vez se piden nombre y carrera.

export function LoginPage() {
  const ubicacion = useLocation();
  const yo = useUsuarioActual();
  const destino = (ubicacion.state as { desde?: string } | null)?.desde ?? '/';

  // Al entrar (o al completar el perfil) `yo` deja de ser null y se va a donde quería ir.
  if (yo) return <Navigate to={destino} replace />;
  return authService.modo === 'firebase' ? <LoginGoogle /> : <LoginCorreo />;
}

function Marco({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <main className="w-full max-w-[420px] rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-6 text-center">
          <img src="/favicon.svg" alt="" className="mx-auto mb-3 h-16 w-16" />
          <h1 className="text-3xl font-extrabold text-primary-700">UniYa</h1>
          <p className="text-slate-600">Todo tu campus en una app</p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            {UNIVERSIDAD.sigla} · {UNIVERSIDAD.campus}
          </p>
        </div>
        {children}
      </main>
    </div>
  );
}

// ── Modo Firebase ──────────────────────────────────────────────

function LoginGoogle() {
  // undefined = todavía no se sabe si hay sesión (Firebase está revisando).
  const pendiente = useLive(authService.subscribeCuentaPendiente);
  const errorConexion = useErrorConexion();
  const [entrando, setEntrando] = useState(false);
  const [error, setError] = useState('');

  if (pendiente === undefined && !entrando) return <PantallaCarga mensaje="Conectando…" />;
  if (errorConexion) return <PantallaCarga />;

  async function entrar() {
    setError('');
    setEntrando(true);
    try {
      await authService.entrarConGoogle();
    } catch (e) {
      // Heurística 9: el servicio ya devuelve un mensaje que dice qué hacer.
      setError((e as Error).message);
    } finally {
      setEntrando(false);
    }
  }

  return (
    <Marco>
      {pendiente ? (
        <CompletarPerfil
          correo={pendiente.correo}
          nombreInicial={pendiente.nombre}
          textoVolver="Usar otra cuenta"
          onVolver={() => void authService.logout()}
        />
      ) : (
        <div className="space-y-4">
          <Button variante="secundario" className="w-full border-slate-400" cargando={entrando} icono={<LogoGoogle />} onClick={entrar}>
            {entrando ? 'Esperando a Google…' : 'Continuar con Google'}
          </Button>
          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">
              {error}
            </p>
          )}
          <p className="text-center text-sm text-slate-600">
            Usa tu cuenta <strong>@{UNIVERSIDAD.dominioCorreo}</strong>. Google solo nos da tu nombre y correo, nunca tu contraseña.
          </p>
        </div>
      )}
    </Marco>
  );
}

/** Logo "G" de Google (uso permitido en botones de inicio de sesión). */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// ── Modo local ─────────────────────────────────────────────────

function LoginCorreo() {
  const [paso, setPaso] = useState<'correo' | 'perfil'>('correo');
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    // Heurística 5 y 9: se valida antes de enviar y el error explica cómo arreglarlo.
    const problema = validarCorreo(correo);
    setError(problema ?? '');
    if (problema) return;
    setCargando(true);
    try {
      const resultado = await authService.login(correo);
      if (resultado.tipo === 'nuevo') setPaso('perfil');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Marco>
      {paso === 'correo' ? (
        <form onSubmit={entrar} noValidate className="space-y-4">
          <TextField
            etiqueta="Correo institucional"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder={`tuusuario@${UNIVERSIDAD.dominioCorreo}`}
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              if (error) setError('');
            }}
            error={error}
            ayuda={`Solo estudiantes con correo @${UNIVERSIDAD.dominioCorreo}`}
            autoFocus
          />
          <Button type="submit" className="w-full" cargando={cargando} icono={<Mail className="h-5 w-5" aria-hidden />}>
            {cargando ? 'Ingresando…' : 'Ingresar'}
          </Button>
          <p className="text-center text-sm text-slate-600">¿Primera vez? Ingresa tu correo y te pediremos dos datos más.</p>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            No se pide contraseña. Puedes usar{' '}
            <code className="font-semibold">lquispe@{UNIVERSIDAD.dominioCorreo}</code>{' '}
            <button
              type="button"
              className="font-semibold text-primary-700 underline"
              onClick={() => {
                setCorreo(`lquispe@${UNIVERSIDAD.dominioCorreo}`);
                setError('');
              }}
            >
              (usar este)
            </button>
          </div>
        </form>
      ) : (
        <CompletarPerfil correo={correo.trim().toLowerCase()} textoVolver="Cambiar correo" onVolver={() => setPaso('correo')} />
      )}
    </Marco>
  );
}

// ── Paso 2 (los dos modos): nombre y carrera ───────────────────

interface CompletarPerfilProps {
  correo: string;
  nombreInicial?: string;
  textoVolver: string;
  onVolver: () => void;
}

function CompletarPerfil({ correo, nombreInicial = '', textoVolver, onVolver }: CompletarPerfilProps) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [carrera, setCarrera] = useState('');
  const [errores, setErrores] = useState<{ nombre?: string; carrera?: string }>({});
  const [cargando, setCargando] = useState(false);

  async function registrar(e: FormEvent) {
    e.preventDefault();
    const nuevos: typeof errores = {};
    if (nombre.trim().split(/\s+/).length < 2) nuevos.nombre = 'Escribe tu nombre y apellido (ej.: Ana Quispe).';
    if (!carrera) nuevos.carrera = 'Elige tu carrera de la lista.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;
    setCargando(true);
    await authService.registrar({ correo, nombre: nombre.trim(), carrera });
  }

  return (
    <form onSubmit={registrar} noValidate className="space-y-4">
      <button
        type="button"
        onClick={onVolver}
        className="-ml-2 flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> {textoVolver}
      </button>
      <div>
        <h2 className="text-lg font-bold text-slate-900">¡Bienvenido/a a UniYa!</h2>
        <p className="text-sm text-slate-600">
          Es tu primera vez con <strong>{correo}</strong>. Cuéntanos quién eres.
        </p>
      </div>
      <TextField
        etiqueta="Nombre y apellido"
        autoComplete="name"
        placeholder="Ej.: Ana Quispe"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={errores.nombre}
        maxLength={60}
        autoFocus
      />
      <SelectField etiqueta="Carrera" value={carrera} onChange={(e) => setCarrera(e.target.value)} error={errores.carrera}>
        <option value="">Elige tu carrera…</option>
        {CARRERAS.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </SelectField>
      <Button type="submit" className="w-full" cargando={cargando}>
        Empezar
      </Button>
    </form>
  );
}
