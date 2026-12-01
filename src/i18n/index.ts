import { useSyncExternalStore } from 'react';
import { preferenciasService } from '../services/preferenciasService';
import type { Idioma } from '../types';
import { EN } from './en';
import { QU } from './qu';

// Idiomas de la interfaz: español (base), quechua (runasimi) e inglés.
// En el código se escribe el texto en español: t('Ver en el mapa').
// Si un texto no tiene traducción, se muestra en español.
// Para datos variables se usan llaves: t('hace {n} min', { n: 5 }).
// El contenido que escriben los estudiantes (preguntas, eventos…) no se traduce.

const DICCIONARIOS: Record<Idioma, Record<string, string>> = { es: {}, qu: QU, en: EN };

export const IDIOMAS: { id: Idioma; nombre: string; lang: string }[] = [
  { id: 'es', nombre: 'Español', lang: 'es-PE' },
  { id: 'qu', nombre: 'Runasimi (quechua)', lang: 'qu' },
  { id: 'en', nombre: 'English', lang: 'en' },
];

export function idiomaActual(): Idioma {
  return preferenciasService.get().idioma;
}

export function t(texto: string, vars?: Record<string, string | number>): string {
  const traducido = DICCIONARIOS[idiomaActual()][texto] ?? texto;
  if (!vars) return traducido;
  return traducido.replace(/\{(\w+)\}/g, (_, clave: string) => String(vars[clave] ?? `{${clave}}`));
}

/** Locale para fechas y horas. Si el navegador no tiene formato en quechua, se usa el de Perú. */
export function localeFechas(): string {
  const idioma = idiomaActual();
  if (idioma === 'en') return 'en-US';
  if (idioma === 'qu' && Intl.DateTimeFormat.supportedLocalesOf(['qu-PE']).length > 0) return 'qu-PE';
  return 'es-PE';
}

/** Idioma actual; la pantalla se vuelve a dibujar cuando cambia. */
export function useIdioma(): Idioma {
  return useSyncExternalStore(preferenciasService.escuchar, idiomaActual);
}
