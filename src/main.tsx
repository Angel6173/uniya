import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import { App } from './app/App';
import { iniciarBackend } from './services/backend';
// Escucha desde el inicio el aviso del navegador de que la app se puede instalar.
import './lib/instalacion';

// Modo Firebase: conecta con Authentication y Firestore. Modo local: no hace nada.
iniciarBackend();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
