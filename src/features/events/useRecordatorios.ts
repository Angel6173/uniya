import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '../../components/Toast';
import { remindersService } from '../../services/remindersService';

/**
 * Revisa cada 30 s (y al volver a la app) si un evento que te interesa está por empezar.
 * Heurística 1 (visibilidad del estado): el aviso aparece aunque estés en otra pantalla.
 */
export function useRecordatorios() {
  const navigate = useNavigate();

  useEffect(() => {
    const revisar = () => {
      remindersService.revisar().forEach((evento) => {
        const minutos = Math.max(1, Math.round((evento.inicio - Date.now()) / 60_000));
        toast({
          tipo: 'info',
          mensaje: `En ${minutos} min empieza "${evento.titulo}"`,
          accion: { texto: 'Ver', alTocar: () => navigate(`/eventos/${evento.id}`) },
        });
      });
    };
    revisar();
    const intervalo = setInterval(revisar, 30_000);
    const alVolver = () => document.visibilityState === 'visible' && revisar();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [navigate]);
}
