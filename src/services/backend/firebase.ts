import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteField,
  doc,
  increment,
  initializeFirestore,
  onSnapshot,
  writeBatch,
  type DocumentData,
  type FirestoreError,
  type UpdateData,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import { UNIVERSIDAD } from '../../data/campus';
import { crearDatosIniciales } from '../../data/mock';
import { COLECCIONES, useAppStore, type AppState, type Coleccion } from '../../store/useAppStore';
import { FIREBASE_CONFIG } from './config';

// Conexión con Firebase (Fase 2). Este archivo solo se descarga si la app está en modo Firebase.
//
// Cómo funciona (la idea clave para explicarla):
// 1. BAJAR: cada colección de Firestore se escucha con `onSnapshot`. Cuando alguien, desde cualquier
//    celular, cambia algo, Firestore avisa y se copia al store → las pantallas se actualizan solas.
// 2. SUBIR: cuando un servicio cambia el store (reportar, responder, unirse…), se compara con la
//    última versión conocida de Firestore y se suben SOLO los documentos que cambiaron.
// Así los servicios y las pantallas son los mismos de la Fase 1: solo cambió de dónde vienen los datos.

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
// Para desarrollar y probar sin tocar la base real: emuladores de Firebase en esta computadora
// (`firebase emulators:start`). Se activa con VITE_FIREBASE_EMULADOR=true.
const EMULADOR = import.meta.env.VITE_FIREBASE_EMULADOR === 'true';

// ignoreUndefinedProperties: los campos opcionales vacíos (ej.: curso sin llenar) no dan error.
// Con el emulador se usa "long polling": su conexión por streaming se corta en Chrome/Windows.
const db = initializeFirestore(app, { ignoreUndefinedProperties: true, experimentalForceLongPolling: EMULADOR });

if (EMULADOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

type Documento = { id: string } & Record<string, unknown>;

/** Última versión de cada documento que se sabe que está en Firestore (para saber qué cambió). */
const conocidos = Object.fromEntries(COLECCIONES.map((c) => [c, new Map<string, Documento>()])) as Record<Coleccion, Map<string, Documento>>;
/** true mientras se copia al store algo que vino de Firestore (eso no se vuelve a subir). */
let aplicandoRemoto = false;
/** true cuando hay sesión y ya llegaron los datos: desde ahí los cambios locales se suben. */
let subiendo = false;
let escuchas: Unsubscribe[] = [];
let iniciado = false;

export function correoPermitido(correo: string) {
  return correo.toLowerCase().endsWith(`@${UNIVERSIDAD.dominioCorreo}`);
}

/** Se llama una sola vez al abrir la app (desde main.tsx). */
export function iniciar() {
  if (iniciado) return;
  iniciado = true;

  // SUBIR: cada cambio local del store se compara y se manda a Firestore.
  useAppStore.subscribe((estado, previo) => {
    if (aplicandoRemoto || !subiendo) return;
    const cambiadas = COLECCIONES.filter((c) => estado[c] !== previo[c]);
    if (cambiadas.length > 0) subir(cambiadas, estado);
  });

  onAuthStateChanged(auth, (usuario) => void alCambiarSesion(usuario));
}

async function alCambiarSesion(usuario: User | null) {
  detener();
  if (!usuario) {
    aplicarDesdeFirestore({ sesionId: null, cuenta: null, sincronizado: true, errorConexion: null, ...vaciarColecciones() });
    return;
  }
  const correo = (usuario.email ?? '').toLowerCase();
  // Seguridad: aunque Google deje elegir otra cuenta, solo entran correos de la universidad.
  if (!correoPermitido(correo)) {
    await signOut(auth); // esto vuelve a llamar a alCambiarSesion(null)
    return;
  }
  useAppStore.setState({
    sesionId: usuario.uid,
    cuenta: { correo, nombre: usuario.displayName ?? '' },
    sincronizado: false,
    errorConexion: null,
  });
  escuchar();
}

// ── BAJAR: Firestore → store ───────────────────────────────────

function escuchar() {
  const faltan = new Set<Coleccion>(COLECCIONES);
  escuchas = COLECCIONES.map((coleccion) =>
    onSnapshot(
      collection(db, coleccion),
      (foto) => {
        const docs = foto.docs.map((d) => ({ ...d.data(), id: d.id }) as Documento);
        aplicarColeccion(coleccion, docs);
        // Solo cuenta como "cargado" si la respuesta viene del servidor (no de la caché sin internet).
        if (!foto.metadata.fromCache && faltan.delete(coleccion) && faltan.size === 0) alTerminarCarga();
      },
      (error) => alFallarLectura(error),
    ),
  );
}

function aplicarColeccion(coleccion: Coleccion, docs: Documento[]) {
  conocidos[coleccion] = new Map(docs.map((d) => [d.id, d]));
  aplicarDesdeFirestore({ [coleccion]: docs } as Partial<AppState>);
}

/** Copia al store algo que vino de Firestore, sin que el "subir" lo devuelva. */
function aplicarDesdeFirestore(cambio: Partial<AppState>) {
  aplicandoRemoto = true;
  try {
    useAppStore.setState(cambio);
  } finally {
    aplicandoRemoto = false;
  }
}

function alTerminarCarga() {
  subiendo = true;
  const { usuarios, eventos } = useAppStore.getState();
  // Primera vez que se usa este proyecto de Firebase: se llena con los datos de ejemplo.
  // (Los ids de ejemplo son fijos, así que si dos celulares lo hacen a la vez no se duplica nada.)
  if (usuarios.length === 0 && eventos.length === 0) {
    useAppStore.setState({ ...crearDatosIniciales(), seedAt: Date.now() });
  }
  useAppStore.setState({ sincronizado: true });
}

function detener() {
  escuchas.forEach((dejarDeEscuchar) => dejarDeEscuchar());
  escuchas = [];
  subiendo = false;
  COLECCIONES.forEach((c) => conocidos[c].clear());
}

function vaciarColecciones() {
  return Object.fromEntries(COLECCIONES.map((c) => [c, []])) as unknown as Pick<AppState, Coleccion>;
}

// ── SUBIR: store → Firestore ───────────────────────────────────

/** Firestore acepta hasta 500 operaciones por lote; se deja margen. */
const TAMANO_LOTE = 400;

function subir(colecciones: Coleccion[], estado: AppState) {
  const operaciones: ((lote: WriteBatch) => void)[] = [];

  for (const coleccion of colecciones) {
    const antes = conocidos[coleccion];
    const ahora = new Map((estado[coleccion] as unknown as Documento[]).map((d) => [d.id, d]));

    for (const [id, documento] of ahora) {
      const anterior = antes.get(id);
      if (anterior === documento) continue; // mismo objeto = no cambió
      const ref = doc(db, coleccion, id);
      if (!anterior) {
        operaciones.push((lote) => lote.set(ref, documento));
      } else {
        const campos = camposCambiados(anterior, documento);
        if (Object.keys(campos).length > 0) operaciones.push((lote) => lote.update(ref, campos as UpdateData<DocumentData>));
      }
    }
    for (const id of antes.keys()) {
      if (!ahora.has(id)) operaciones.push((lote) => lote.delete(doc(db, coleccion, id)));
    }
    conocidos[coleccion] = ahora;
  }

  for (let i = 0; i < operaciones.length; i += TAMANO_LOTE) {
    const lote = writeBatch(db);
    operaciones.slice(i, i + TAMANO_LOTE).forEach((op) => op(lote));
    // Sin internet, Firestore guarda el cambio y lo sube al reconectar (la promesa espera).
    lote.commit().catch(alFallarEscritura);
  }
}

/**
 * Solo los campos que cambiaron. Para que dos estudiantes puedan actuar a la vez sin pisarse:
 * - puntos: se suma la diferencia (increment) en vez de escribir el total.
 * - listas (interesados, miembros, respuestas): se agrega o quita solo el elemento (arrayUnion / arrayRemove).
 */
function camposCambiados(anterior: Documento, nuevo: Documento) {
  const campos: Record<string, unknown> = {};
  for (const clave of new Set([...Object.keys(anterior), ...Object.keys(nuevo)])) {
    const a = anterior[clave];
    const b = nuevo[clave];
    if (iguales(a, b)) continue;
    if (b === undefined) campos[clave] = deleteField();
    else if (clave === 'puntos' && typeof a === 'number' && typeof b === 'number') campos[clave] = increment(b - a);
    else if (Array.isArray(a) && Array.isArray(b)) campos[clave] = cambioDeLista(a, b);
    else campos[clave] = b;
  }
  return campos;
}

function cambioDeLista(antes: unknown[], despues: unknown[]) {
  const agregados = despues.filter((x) => !antes.some((y) => iguales(x, y)));
  const quitados = antes.filter((x) => !despues.some((y) => iguales(x, y)));
  if (quitados.length === 0 && agregados.length > 0) return arrayUnion(...agregados);
  if (agregados.length === 0 && quitados.length > 0) return arrayRemove(...quitados);
  return despues; // cambió un elemento por dentro (ej.: respuesta marcada útil): se reemplaza la lista
}

/** Compara dos valores por contenido (ignora campos con valor undefined). */
function iguales(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => iguales(x, b[i]));
  }
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const clavesA = Object.keys(objA).filter((k) => objA[k] !== undefined);
  const clavesB = Object.keys(objB).filter((k) => objB[k] !== undefined);
  return clavesA.length === clavesB.length && clavesA.every((k) => iguales(objA[k], objB[k]));
}

// ── Errores ────────────────────────────────────────────────────
// Heurística 9: cada error dice qué pasó y qué hacer.

function alFallarLectura(error: FirestoreError) {
  console.error('[UniYa] Error al leer Firestore', error);
  const mensaje =
    error.code === 'permission-denied'
      ? 'Firestore no deja leer los datos. Revisa que las reglas de seguridad (firestore.rules) estén publicadas en la consola de Firebase.'
      : 'No se pudo conectar con la base de datos. Revisa tu conexión a internet y vuelve a abrir la app.';
  useAppStore.setState({ errorConexion: mensaje });
}

async function alFallarEscritura(error: FirestoreError) {
  console.error('[UniYa] Error al guardar en Firestore', error);
  // Import diferido para que los servicios no dependan de componentes al cargar.
  const { toast } = await import('../../components/Toast');
  toast({
    tipo: 'error',
    mensaje:
      error.code === 'permission-denied'
        ? 'No se guardó el cambio: tu cuenta no tiene permiso. Cierra sesión y entra con tu correo de la universidad.'
        : 'No se pudo guardar el cambio. Revisa tu conexión e inténtalo otra vez.',
  });
}

function mensajeErrorGoogle(error: unknown) {
  const codigo = (error as { code?: string }).code ?? '';
  if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') {
    return 'Cerraste la ventana de Google antes de terminar. Toca el botón otra vez para entrar.';
  }
  if (codigo === 'auth/popup-blocked') {
    return 'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio e inténtalo otra vez.';
  }
  if (codigo === 'auth/network-request-failed') return 'No hay conexión a internet. Revisa tu wifi o tus datos e inténtalo de nuevo.';
  if (codigo === 'auth/unauthorized-domain') {
    return 'Este sitio aún no está autorizado para entrar con Google. Agrega el dominio en Firebase → Authentication → Settings → Authorized domains.';
  }
  return 'No se pudo entrar con Google. Inténtalo otra vez en unos segundos.';
}

// ── Lo que usa authService ─────────────────────────────────────

/** Abre la ventana de Google. Devuelve si la cuenta ya tiene perfil en UniYa o es nueva. */
export async function entrarConGoogle(): Promise<'ok' | 'nuevo'> {
  const proveedor = new GoogleAuthProvider();
  // `hd` hace que Google sugiera primero las cuentas de la universidad.
  proveedor.setCustomParameters({ hd: UNIVERSIDAD.dominioCorreo, prompt: 'select_account' });

  let usuario: User;
  try {
    usuario = (await signInWithPopup(auth, proveedor)).user;
  } catch (error) {
    throw new Error(mensajeErrorGoogle(error));
  }

  const correo = (usuario.email ?? '').toLowerCase();
  if (!correoPermitido(correo)) {
    await signOut(auth);
    throw new Error(
      `Entraste con ${correo || 'una cuenta sin correo'}. Solo se puede usar tu cuenta de la ${UNIVERSIDAD.sigla} ` +
        `(termina en @${UNIVERSIDAD.dominioCorreo}). Toca el botón otra vez y elige esa cuenta.`,
    );
  }

  await esperarCarga(usuario.uid);
  return useAppStore.getState().usuarios.some((u) => u.id === usuario.uid) ? 'ok' : 'nuevo';
}

/** Espera a que lleguen los datos de Firestore para esta sesión. */
function esperarCarga(uid: string) {
  return new Promise<void>((resolver, rechazar) => {
    const revisar = (s: AppState) => {
      if (s.errorConexion) {
        dejar();
        rechazar(new Error(s.errorConexion));
      } else if (s.sincronizado && s.sesionId === uid) {
        dejar();
        resolver();
      }
    };
    const dejar = useAppStore.subscribe(revisar);
    revisar(useAppStore.getState());
  });
}

export async function salir() {
  await signOut(auth);
}
