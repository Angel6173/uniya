# Conectar UniYa con Firebase

Con Firebase, UniYa deja de guardar los datos en cada navegador. Todos los celulares comparten la misma base de datos y los cambios se ven **al instante**: si alguien reporta "Biblioteca: Lleno", la pantalla del stand cambia a rojo sin recargar.

Sin estos pasos la app sigue funcionando en **modo local** con datos de ejemplo, igual que en la Fase 1.

Toma unos 15 minutos y basta con el plan gratuito (Spark).

## 1. Crear el proyecto

1. Entra a <https://console.firebase.google.com> con una cuenta de Google del equipo.
2. **Crear un proyecto** → nombre `uniya-unsa` → puedes desactivar Google Analytics → **Crear**.

## 2. Registrar la app web

1. En la página del proyecto, toca el ícono **`</>`** (Web).
2. Apodo: `uniya-web`. **No** marques Firebase Hosting (la app se publica en Netlify).
3. Firebase muestra un bloque `const firebaseConfig = { apiKey: ..., ... }`. **Déjalo abierto**: lo usarás en el paso 5.

## 3. Activar el inicio de sesión con Google

1. Menú **Compilación → Authentication → Comenzar**.
2. Pestaña **Método de acceso** → **Google** → **Habilitar** → elige el correo de asistencia → **Guardar**.
3. Pestaña **Configuración → Dominios autorizados** → **Agregar dominio** → `uniya-unsa.netlify.app`
   (`localhost` ya viene agregado).

## 4. Crear la base de datos

1. Menú **Compilación → Firestore Database → Crear base de datos**.
2. Ubicación: `southamerica-east1 (São Paulo)`, la más cercana a Arequipa. **No se puede cambiar después.**
3. Elige **Modo de producción** → **Crear**.
4. Pestaña **Reglas**: borra lo que hay, pega todo el archivo [`firestore.rules`](../firestore.rules) → **Publicar**.

## 5. Conectar la app en tu computadora

1. Copia `.env.example` con el nombre `.env.local`.
2. Llena cada línea con los valores del `firebaseConfig` del paso 2:

   | En `.env.local` | En `firebaseConfig` |
   |---|---|
   | `VITE_FIREBASE_API_KEY` | `apiKey` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

3. `npm run dev` y entra con **Continuar con Google** usando tu correo `@unsa.edu.pe`.
4. La **primera** vez que alguien entra, la base de datos se llena sola con los datos de ejemplo.

> `.env.local` no se sube a GitHub (está en `.gitignore`).

## 6. Conectar la versión publicada en Netlify

1. Netlify → sitio `uniya-unsa` → **Site configuration → Environment variables → Add a variable**.
2. Agrega las mismas 6 variables `VITE_FIREBASE_...` con sus valores.
3. **Deploys → Trigger deploy → Deploy site.** Las variables se leen al construir la app, así que hace falta volver a publicar.

## 7. Probar la demo estrella

1. Abre `uniya-unsa.netlify.app` en **dos celulares** y entra con dos cuentas `@unsa.edu.pe` distintas.
2. En uno, ve a **Espacios** y toca **Lleno** en la biblioteca.
3. En el otro, la tarjeta cambia a rojo en uno o dos segundos, sin recargar.

## Plan B sin internet

Si en la feria falla el internet, pon `VITE_MODO_DATOS=local` (en `.env.local` o en Netlify y vuelve a publicar). La app vuelve al modo local y el tiempo real funciona entre **pestañas** de la misma computadora.

## Qué hay que saber

- **Cómo está hecho:** las pantallas no cambiaron. El archivo `src/services/backend/firebase.ts` escucha Firestore con `onSnapshot` y copia los datos al estado de la app. Cuando un servicio cambia algo, sube a Firestore solo lo que cambió.
- **Dos personas a la vez:** los puntos se suman con `increment` y las listas (interesados, miembros, respuestas) usan `arrayUnion`/`arrayRemove`, para que dos acciones simultáneas no se pisen.
- **Sin señal un momento:** Firestore guarda los cambios y los sube al reconectar.
- **Costo:** el plan gratuito permite 50 000 lecturas diarias. Cada vez que alguien abre la app se leen entre 50 y 100 documentos (crece con lo que se publica), así que alcanza de sobra para la feria.
- **Seguridad (limitación del prototipo):** solo entran cuentas `@unsa.edu.pe`, pero los puntos y el rol de organizador se calculan en la app. En una versión real se calcularían en el servidor (Cloud Functions), y el rol lo asignaría la universidad.
- **Recordatorios:** avisan mientras UniYa esté abierta, aunque sea en segundo plano. Para que avisen con la app cerrada harían falta notificaciones push (Firebase Cloud Messaging), que quedan como mejora futura.
- **Restablecer datos:** en modo Firebase solo lo ve un organizador, porque cambia los datos de **todos**.

## Para desarrolladores: probar sin tocar la base real

Los emuladores de Firebase corren en tu computadora, con una base de datos y unas cuentas de Google de prueba. Necesitan Java 11 o superior.

```bash
npx firebase-tools@13 emulators:start --project demo-uniya
```

En otra terminal, con estas variables en `.env.local`:

```
VITE_FIREBASE_API_KEY=demo-key
VITE_FIREBASE_AUTH_DOMAIN=demo-uniya.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=demo-uniya
VITE_FIREBASE_APP_ID=1:demo:web:demo
VITE_FIREBASE_EMULADOR=true
```

`npm run dev`. Al tocar "Continuar con Google" se abre una ventana del emulador donde puedes inventar cualquier cuenta (por ejemplo `prueba@unsa.edu.pe`). Las reglas de `firestore.rules` también se aplican en el emulador.
