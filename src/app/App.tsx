import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect, type ReactNode } from 'react';
import { IDIOMAS, useIdioma } from '../i18n';
import { usePreferencias } from '../hooks/usePreferencias';
import { useUsuarioActual } from '../hooks/useUsuarioActual';
import { AppLayout } from './AppLayout';
import { InicioPage } from '../pages/InicioPage';
import { MapaPage } from '../pages/MapaPage';
import { EspaciosPage } from '../pages/EspaciosPage';
import { EstacionamientosPage } from '../pages/EstacionamientosPage';
import { EventosPage } from '../pages/EventosPage';
import { EventoDetallePage } from '../pages/EventoDetallePage';
import { EventoFormPage } from '../pages/EventoFormPage';
import { ComunidadPage } from '../pages/ComunidadPage';
import { PreguntaDetallePage } from '../pages/PreguntaDetallePage';
import { NuevaPreguntaPage } from '../pages/NuevaPreguntaPage';
import { PerfilPage } from '../pages/PerfilPage';
import { AyudaPage } from '../pages/AyudaPage';
import { LoginPage } from '../pages/LoginPage';
import { NoEncontradoPage } from '../pages/NoEncontradoPage';
import { PantallaCarga } from '../components/PantallaCarga';

/** Si no hay sesión, manda al login y recuerda a dónde quería ir. */
function RequiereSesion({ children }: { children: ReactNode }) {
  const usuario = useUsuarioActual();
  const ubicacion = useLocation();
  if (usuario === undefined) return <PantallaCarga />;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />;
  return <>{children}</>;
}

/**
 * Aplica las preferencias de accesibilidad e idioma a toda la página:
 * tamaño de letra (todo está en rem, así que crece junto), alto contraste e idioma del documento
 * (el atributo `lang` le dice al lector de pantalla con qué voz leer).
 */
function AplicarPreferencias() {
  const { letra, altoContraste, idioma } = usePreferencias();
  useEffect(() => {
    const html = document.documentElement;
    html.style.fontSize = { normal: '100%', grande: '112.5%', muy_grande: '125%' }[letra];
    html.classList.toggle('alto-contraste', altoContraste);
    html.lang = IDIOMAS.find((i) => i.id === idioma)?.lang ?? 'es-PE';
  }, [letra, altoContraste, idioma]);
  return null;
}

export function App() {
  // Al cambiar de idioma se vuelven a dibujar todas las pantallas con los textos nuevos.
  const idioma = useIdioma();
  return (
    // Opciones de React Router v7 activadas desde ya (evitan avisos en la consola).
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AplicarPreferencias />
      <Routes key={idioma}>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequiereSesion>
              <AppLayout />
            </RequiereSesion>
          }
        >
          <Route index element={<InicioPage />} />
          <Route path="mapa" element={<MapaPage />} />
          <Route path="espacios" element={<EspaciosPage />} />
          <Route path="espacios/estacionamientos" element={<EstacionamientosPage />} />
          <Route path="eventos" element={<EventosPage />} />
          <Route path="eventos/nuevo" element={<EventoFormPage />} />
          <Route path="eventos/:id" element={<EventoDetallePage />} />
          <Route path="eventos/:id/editar" element={<EventoFormPage />} />
          <Route path="comunidad" element={<ComunidadPage />} />
          <Route path="comunidad/preguntas/nueva" element={<NuevaPreguntaPage />} />
          <Route path="comunidad/preguntas/:id" element={<PreguntaDetallePage />} />
          <Route path="perfil" element={<PerfilPage />} />
          <Route path="ayuda" element={<AyudaPage />} />
          <Route path="*" element={<NoEncontradoPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
