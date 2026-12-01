import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { CENTRO_CAMPUS, PUERTA_PRINCIPAL, ZOOM_INICIAL } from '../../data/campus';
import { t } from '../../i18n';
import type { EspacioConEstado } from '../../services/spacesService';
import type { EstadoUbicacion } from '../../services/ubicacionService';
import type { Lugar } from '../../types';
import { SEMAFORO, estadoVisible } from '../spaces/estado';
import { CATEGORIAS } from './categorias';
import { iconoLugar, iconoPuerta } from './marcadores';
import type { Ruta } from './ruta';

interface CampusMapProps {
  lugares: Lugar[];
  espacios: EspacioConEstado[];
  ahora: number;
  seleccionadoId: string | null;
  /** Ruta de "Cómo llegar" (null = no se pidió). */
  ruta: Ruta | null;
  ubicacion: EstadoUbicacion;
  /** Cambia cada vez que el usuario pide centrar el mapa en su ubicación. */
  centrarUbicacion: number;
  onSeleccionar: (id: string | null) => void;
}

/** Mueve la cámara cuando cambia el lugar elegido o se pide "Cómo llegar". */
function ControlCamara({ destino, ruta }: { destino: Lugar | undefined; ruta: Ruta | null }) {
  const map = useMap();
  // La ruta se lee de una referencia: si la ubicación se mueve un poco, la línea se actualiza
  // pero la cámara no salta.
  const rutaActual = useRef(ruta);
  rutaActual.current = ruta;
  const hayRuta = ruta !== null;
  const origen = ruta?.origen;

  useEffect(() => {
    if (!destino) return;
    if (rutaActual.current) {
      // Encuadra toda la ruta. El padding inferior deja sitio a la ficha.
      map.flyToBounds(L.latLngBounds(rutaActual.current.puntos), { paddingTopLeft: [40, 140], paddingBottomRight: [40, 300], maxZoom: 18 });
    } else {
      // Centra el lugar un poco más arriba, para que la ficha de abajo no lo tape.
      const zoom = Math.max(map.getZoom(), 18);
      const punto = map.project([destino.lat, destino.lng], zoom).add([0, 110]);
      map.flyTo(map.unproject(punto, zoom), zoom, { duration: 0.6 });
    }
  }, [destino, hayRuta, origen, map]);
  return null;
}

/** Centra el mapa en la ubicación del usuario cuando lo pide (botón "Mi ubicación"). */
function ControlUbicacion({ ubicacion, centrar }: { ubicacion: EstadoUbicacion; centrar: number }) {
  const map = useMap();
  const pendiente = useRef(0);
  useEffect(() => {
    pendiente.current = centrar;
  }, [centrar]);
  useEffect(() => {
    if (pendiente.current && ubicacion.estado === 'activa') {
      pendiente.current = 0;
      map.flyTo([ubicacion.lat, ubicacion.lng], Math.max(map.getZoom(), 17), { duration: 0.6 });
    }
  }, [ubicacion, centrar, map]);
  return null;
}

/** Tocar una zona vacía del mapa cierra la ficha. */
function CerrarAlTocarMapa({ onCerrar }: { onCerrar: () => void }) {
  useMapEvents({ click: onCerrar });
  return null;
}

export function CampusMap({ lugares, espacios, ahora, seleccionadoId, ruta, ubicacion, centrarUbicacion, onSeleccionar }: CampusMapProps) {
  const seleccionado = lugares.find((l) => l.id === seleccionadoId);

  /** Color del marcador: semáforo si es un espacio, color de categoría si no. */
  function colorDe(lugar: Lugar) {
    const espacio = espacios.find((e) => e.lugar.id === lugar.id);
    if (!espacio) return CATEGORIAS[lugar.categoria].color;
    return SEMAFORO[estadoVisible(espacio.ultimoReporte, ahora).estado].color;
  }

  return (
    <MapContainer
      center={[CENTRO_CAMPUS.lat, CENTRO_CAMPUS.lng]}
      zoom={ZOOM_INICIAL}
      minZoom={13}
      maxZoom={19}
      zoomControl={false}
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ControlCamara destino={seleccionado} ruta={seleccionado ? ruta : null} />
      <ControlUbicacion ubicacion={ubicacion} centrar={centrarUbicacion} />
      <CerrarAlTocarMapa onCerrar={() => onSeleccionar(null)} />

      {lugares.map((lugar) => (
        <Marker
          key={lugar.id}
          position={[lugar.lat, lugar.lng]}
          icon={iconoLugar(lugar, colorDe(lugar), lugar.id === seleccionadoId)}
          title={lugar.nombre}
          alt={lugar.nombre}
          zIndexOffset={lugar.id === seleccionadoId ? 1000 : 0}
          eventHandlers={{ click: () => onSeleccionar(lugar.id) }}
        />
      ))}

      {/* "Cómo llegar": línea punteada desde tu ubicación (o la puerta principal) hasta el lugar. */}
      {seleccionado && ruta && (
        <>
          {ruta.pasaPorPuerta && (
            <Marker position={[PUERTA_PRINCIPAL.lat, PUERTA_PRINCIPAL.lng]} icon={iconoPuerta} title={t('Puerta principal')}>
              {ruta.origen === 'puerta' && (
                <Tooltip permanent direction="top" offset={[0, -18]}>
                  {t('Partida: puerta principal')}
                </Tooltip>
              )}
            </Marker>
          )}
          <Polyline
            positions={ruta.puntos.map((p) => [p.lat, p.lng] as [number, number])}
            pathOptions={{ color: '#8f1d42', weight: 5, dashArray: '2 10', lineCap: 'round' }}
          />
        </>
      )}

      {/* Mi ubicación: punto azul con un círculo que indica la precisión del GPS. */}
      {ubicacion.estado === 'activa' && (
        <>
          <Circle
            center={[ubicacion.lat, ubicacion.lng]}
            radius={Math.min(ubicacion.precision, 200)}
            pathOptions={{ color: '#2563eb', weight: 1, fillColor: '#2563eb', fillOpacity: 0.12 }}
            interactive={false}
          />
          <CircleMarker
            center={[ubicacion.lat, ubicacion.lng]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
            interactive={false}
          />
        </>
      )}
    </MapContainer>
  );
}
