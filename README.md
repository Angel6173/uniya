# UniYa — todo tu campus en una app

Prototipo del curso **Interacción Humano-Computador (IHC)**. Web app *mobile-first* e instalable (PWA) para estudiantes de la UNSA (Área de Ingenierías): mapa del campus con "mi ubicación", disponibilidad de espacios, contador de estacionamientos, comunidad de ayuda (preguntas, grupos, proyectos y auxilio vehicular) y eventos. Disponible en español, quechua e inglés, con letra grande y alto contraste.

> La app funciona de dos formas:
> - **Con Firebase:** inicio de sesión con Google (solo `@unsa.edu.pe`) y datos compartidos en **tiempo real** entre celulares. Cómo activarlo: [docs/FIREBASE.md](docs/FIREBASE.md).
> - **Sin configurar nada (modo local):** datos de ejemplo guardados en el navegador, como en la Fase 1. Sirve también de plan B sin internet.

## Cómo correrlo

Requisitos: [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install      # solo la primera vez
npm run dev      # abre http://localhost:5173
```

- **Probar en el celular:** con la PC y el celular en la misma red Wi-Fi, abre la dirección `Network:` que muestra `npm run dev` (por ejemplo `http://192.168.1.20:5173`).
- **Probar a 375 px en la PC:** F12 → ícono de celular (modo dispositivo) → iPhone SE o 375 de ancho.
- **Versión final:** `npm run build` genera la carpeta `dist/`; `npm run preview` la sirve (ahí se puede probar la PWA: instalar y abrir sin internet).
- **Publicar:** Netlify publica solo cada vez que se sube a GitHub (`netlify.toml`). Para el modo Firebase, las variables `VITE_FIREBASE_...` van en Netlify (ver [docs/FIREBASE.md](docs/FIREBASE.md), paso 6).

## Para la demo

- **Entrar:** con Firebase, "Continuar con Google" con tu cuenta `@unsa.edu.pe`. En modo local, cualquier correo `@unsa.edu.pe` sin contraseña; también puedes usar `lquispe@unsa.edu.pe` (usuaria de ejemplo). La primera vez se piden nombre y carrera.
- **Tiempo real:** con Firebase, abre la app en **dos celulares**, reporta "Lleno" en uno y el otro cambia en uno o dos segundos. En modo local funciona entre **dos pestañas** del mismo navegador.
- **Organizador:** Perfil → "Modo organizador" activa publicar, editar y eliminar eventos.
- **Recordatorios:** marca "Me interesa" en un evento; 30 min antes aparece un aviso (y una notificación del navegador si le diste permiso).
- **Mi ubicación y ruta:** en el Mapa, el botón de ubicación muestra dónde estás; "Cómo llegar" traza la ruta desde ahí (o desde la puerta principal si estás lejos).
- **Contador de estacionamientos:** Espacios → "Contador de estacionamientos": autos dentro, espacios libres, entradas y salidas de la última hora. Es una simulación con la curva típica de un día de clases; en una versión real lo enviaría el sensor de cada puerta.
- **Accesibilidad e idioma:** Perfil → tamaño de letra, alto contraste e idioma (español, runasimi, inglés). Funciona con TalkBack y VoiceOver.
- **Instalar:** en Android, Perfil → "Instalar UniYa en este dispositivo" (o el menú del navegador). En iPhone: Compartir → "Agregar a inicio".
- **Volver a empezar:** Perfil → "Restablecer datos de ejemplo". En modo Firebase solo lo ve un organizador, porque cambia los datos de todos. En modo local los datos también se regeneran solos si tienen más de 12 horas.

## Estructura

```
src/
  app/          Rutas y layout (cabecera + barra inferior)
  pages/        Una pantalla por archivo: Inicio, Mapa, Espacios, Eventos, Comunidad, Perfil, Login…
  components/   Piezas reutilizables: Card, Chip, StatusBadge, Toast, Modal, SearchBar, BottomNav…
  features/     Lógica y componentes de cada módulo (map/, spaces/, community/, events/, profile/)
  services/     Capa de datos. Las pantallas SOLO hablan con los servicios.
    backend/    De dónde vienen los datos: config (modo local o Firebase) y firebase.ts (sincroniza con Firestore)
  store/        Estado de la app (Zustand). Modo local: guardado en el navegador. Firebase: copia viva de Firestore.
  data/         campus.ts (lugares y coordenadas) y mock.ts (datos de ejemplo)
  hooks/        useLive (suscribirse a un servicio), useAhora, useUsuarioActual, usePreferencias
  i18n/         Traducciones: t('texto en español') → quechua (qu.ts) o inglés (en.ts)
  lib/          Formato de fechas, distancias y textos; instalación de la PWA
  types/        Tipos de TypeScript del modelo de datos
docs/AVANCE.md   Resumen para la reunión de avance
docs/FIREBASE.md Paso a paso para conectar Firebase (y probar con emuladores)
firestore.rules  Reglas de seguridad de la base de datos
netlify.toml     Publicación en Netlify (rutas de la app y service worker)
.env.example     Variables para conectar Firebase (copiar como .env.local)
```

**Regla de arquitectura:** los componentes nunca leen el store. Usan `useLive(servicio.subscribe)` y llaman a métodos como `spacesService.report(id, 'lleno')`. Por eso conectar Firebase no obligó a cambiar las pantallas: `services/backend/firebase.ts` escucha Firestore con `onSnapshot`, copia los datos al store y sube solo lo que cambia.

**Heurísticas de Nielsen:** busca `Heurística` en el código para encontrar dónde se aplica cada una (útil para la monografía).

## Traducir textos

En el código los textos visibles se escriben en español dentro de `t('…')`. Para traducir uno nuevo, agrega la misma frase como clave en `src/i18n/en.ts` y `src/i18n/qu.ts`. Si falta una traducción, se muestra en español. Las traducciones al quechua deben revisarse con un hablante.

## Ajustar el campus

Las coordenadas de los pabellones en `src/data/campus.ts` son **aproximadas** (marcadas con `TODO`). Para corregirlas: en [openstreetmap.org](https://www.openstreetmap.org), clic derecho sobre el edificio → "Mostrar dirección", copia la latitud y la longitud y pégalas en el lugar correspondiente.
