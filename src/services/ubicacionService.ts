// "Mi ubicación" (GPS del celular) para el mapa.
// La ubicación NO se guarda ni se comparte: solo se usa en este dispositivo mientras el mapa está abierto.

export type EstadoUbicacion =
  | { estado: 'apagada' }
  | { estado: 'buscando' }
  | { estado: 'activa'; lat: number; lng: number; precision: number }
  | { estado: 'error'; motivo: 'denegada' | 'no_disponible' };

let actual: EstadoUbicacion = { estado: 'apagada' };
let idSeguimiento: number | null = null;
const oyentes = new Set<(e: EstadoUbicacion) => void>();

function publicar(nuevo: EstadoUbicacion) {
  actual = nuevo;
  oyentes.forEach((cb) => cb(actual));
}

export const ubicacionService = {
  /** Se llama de inmediato con el estado actual y cada vez que cambia. */
  subscribe(callback: (e: EstadoUbicacion) => void) {
    oyentes.add(callback);
    callback(actual);
    return () => void oyentes.delete(callback);
  },

  /** Pide permiso y empieza a seguir la ubicación. */
  activar() {
    if (!('geolocation' in navigator)) return publicar({ estado: 'error', motivo: 'no_disponible' });
    if (idSeguimiento !== null) return;
    publicar({ estado: 'buscando' });
    idSeguimiento = navigator.geolocation.watchPosition(
      (p) => publicar({ estado: 'activa', lat: p.coords.latitude, lng: p.coords.longitude, precision: p.coords.accuracy }),
      (error) => {
        // Sin permiso: se deja de seguir. Otros errores (señal débil, demora) suelen ser pasajeros:
        // se sigue intentando y, si ya teníamos una ubicación, se conserva.
        if (error.code === error.PERMISSION_DENIED) {
          ubicacionService.desactivar();
          publicar({ estado: 'error', motivo: 'denegada' });
        } else if (actual.estado !== 'activa') {
          publicar({ estado: 'error', motivo: 'no_disponible' });
        }
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
  },

  desactivar() {
    if (idSeguimiento !== null) navigator.geolocation.clearWatch(idSeguimiento);
    idSeguimiento = null;
    publicar({ estado: 'apagada' });
  },
};
