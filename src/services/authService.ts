import { UNIVERSIDAD } from '../data/campus';
import { useAppStore } from '../store/useAppStore';
import type { Aporte, Usuario } from '../types';
import { cargarFirebase, MODO } from './backend';
import { crearSuscripcion, esperar, generarId, idUsuarioActual } from './base';

// Servicio de sesión y usuarios.
// - Modo Firebase (Fase 2): Firebase Authentication con Google, solo cuentas @unsa.edu.pe.
// - Modo local: inicio de sesión SIMULADO (solo se valida el correo, no hay contraseña).

export type ResultadoLogin = { tipo: 'ok'; usuario: Usuario } | { tipo: 'nuevo'; correo: string };

/**
 * Heurística 9 (mensajes de error útiles): dice QUÉ pasó y CÓMO arreglarlo.
 * Devuelve null si el correo es válido.
 */
export function validarCorreo(correoCrudo: string): string | null {
  const correo = correoCrudo.trim().toLowerCase();
  const dominio = `@${UNIVERSIDAD.dominioCorreo}`;
  const ejemplo = `Ejemplo: jperez${dominio}`;
  if (!correo) return `Escribe tu correo institucional. ${ejemplo}`;
  if (/\s/.test(correo)) return `El correo no puede tener espacios. ${ejemplo}`;
  const partes = correo.split('@');
  if (partes.length !== 2 || !partes[0] || !partes[1]) return `Falta la parte "${dominio}" o el usuario antes de la @. ${ejemplo}`;
  if (`@${partes[1]}` !== dominio) {
    return `Usaste @${partes[1]}. Solo se puede entrar con tu correo de la ${UNIVERSIDAD.sigla} (termina en ${dominio}).`;
  }
  if (!/^[a-z0-9._%+-]+$/.test(partes[0])) return `El usuario solo puede tener letras, números, puntos o guiones. ${ejemplo}`;
  return null;
}

export const authService = {
  /** 'firebase' = entrar con Google; 'local' = correo sin contraseña (prototipo). */
  modo: MODO,

  subscribeUsuarioActual(callback: (usuario: Usuario | null) => void) {
    return crearSuscripcion(
      (s) => [s.sesionId, s.usuarios],
      (s) => s.usuarios.find((u) => u.id === s.sesionId) ?? null,
      callback,
    );
  },

  /**
   * Error al conectar con la base de datos (null = todo bien).
   * No usa crearSuscripcion porque debe avisar justo mientras los datos aún no cargan.
   */
  subscribeErrorConexion(callback: (error: string | null) => void) {
    callback(useAppStore.getState().errorConexion);
    return useAppStore.subscribe((s, previo) => {
      if (s.errorConexion !== previo.errorConexion) callback(s.errorConexion);
    });
  },

  estaLogueado() {
    return useAppStore.getState().sesionId !== null;
  },

  /**
   * Firebase: cuenta de Google que ya entró pero aún no completa su perfil (nombre y carrera).
   * null = no hay nada pendiente.
   */
  subscribeCuentaPendiente(callback: (cuenta: { correo: string; nombre: string } | null) => void) {
    return crearSuscripcion(
      (s) => [s.sesionId, s.usuarios, s.cuenta],
      (s) => (s.sesionId && s.cuenta && !s.usuarios.some((u) => u.id === s.sesionId) ? s.cuenta : null),
      callback,
    );
  },

  /** Firebase: abre la ventana de Google. Lanza un error con un mensaje claro si algo falla. */
  async entrarConGoogle(): Promise<'ok' | 'nuevo'> {
    const firebase = await cargarFirebase();
    return firebase.entrarConGoogle();
  },

  /** Modo local: si el correo ya existe, inicia sesión. Si no, pide completar el perfil. */
  async login(correoCrudo: string): Promise<ResultadoLogin> {
    const error = validarCorreo(correoCrudo);
    if (error) throw new Error(error);
    await esperar(600); // simula la red para mostrar el estado "Ingresando…"
    const correo = correoCrudo.trim().toLowerCase();
    const usuario = useAppStore.getState().usuarios.find((u) => u.correo === correo);
    if (!usuario) return { tipo: 'nuevo', correo };
    useAppStore.setState({ sesionId: usuario.id });
    return { tipo: 'ok', usuario };
  },

  /** Crea el perfil la primera vez. En Firebase el id es el de la cuenta de Google. */
  async registrar(datos: { correo: string; nombre: string; carrera: string }): Promise<Usuario> {
    if (MODO === 'local') await esperar(400);
    const id = MODO === 'firebase' ? idUsuarioActual() : generarId('u');
    const usuario: Usuario = { id, ...datos, rol: 'estudiante', puntos: 0 };
    useAppStore.setState((s) => ({ usuarios: [...s.usuarios, usuario], sesionId: usuario.id }));
    return usuario;
  },

  async logout() {
    if (MODO === 'firebase') await (await cargarFirebase()).salir();
    useAppStore.setState({ sesionId: null });
  },
};

export const usersService = {
  /** Todos los usuarios por id (para mostrar el nombre de quien publicó algo). */
  subscribeAll(callback: (usuarios: Record<string, Usuario>) => void) {
    return crearSuscripcion(
      (s) => [s.usuarios],
      (s) => Object.fromEntries(s.usuarios.map((u) => [u.id, u])),
      callback,
    );
  },

  /** Historial de aportes del usuario con sesión (más reciente primero). */
  subscribeMisAportes(callback: (aportes: Aporte[]) => void) {
    return crearSuscripcion(
      (s) => [s.aportes, s.sesionId],
      (s) => s.aportes.filter((a) => a.usuarioId === s.sesionId),
      callback,
    );
  },

  async actualizarPerfil(datos: { nombre: string; carrera: string }) {
    const id = idUsuarioActual();
    useAppStore.setState((s) => ({ usuarios: s.usuarios.map((u) => (u.id === id ? { ...u, ...datos } : u)) }));
  },

  /**
   * Cambio de rol SIMULADO para la demo (Perfil → "Modo organizador").
   * En una versión real lo asignaría la universidad, no el propio estudiante.
   */
  async cambiarRol(rol: Usuario['rol']) {
    const id = idUsuarioActual();
    useAppStore.setState((s) => ({ usuarios: s.usuarios.map((u) => (u.id === id ? { ...u, rol } : u)) }));
  },
};
