import { Lock, LockOpen, Mail, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/Modal';
import { toast } from '../../components/Toast';
import { Avatar, Button } from '../../components/ui';
import { nombreAutor } from '../../hooks/useUsuarioActual';
import { haceCuanto, primerNombre } from '../../lib/formato';
import { proyectosService } from '../../services/proyectosService';
import type { Proyecto, Usuario } from '../../types';

interface ProyectoCardProps {
  proyecto: Proyecto;
  yoId: string;
  usuarios: Record<string, Usuario>;
  ahora: number;
}

export function ProyectoCard({ proyecto, yoId, usuarios, ahora }: ProyectoCardProps) {
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const soyAutor = proyecto.autorId === yoId;
  const meInteresa = proyecto.interesados.includes(yoId);
  const autor = usuarios[proyecto.autorId];

  async function alternarInteres() {
    try {
      const interesa = await proyectosService.toggleInteres(proyecto.id);
      toast({
        tipo: interesa ? 'exito' : 'info',
        mensaje: interesa
          ? `Listo: ${autor ? primerNombre(autor.nombre) : 'quien publicó'} verá que te interesa y te escribirá a tu correo.`
          : 'Ya no apareces como interesado.',
        onDeshacer: () => void proyectosService.toggleInteres(proyecto.id),
      });
    } catch (e) {
      toast({ tipo: 'error', mensaje: (e as Error).message });
    }
  }

  async function cambiarAbierto() {
    const abierto = !proyecto.abierto;
    await proyectosService.cambiarAbierto(proyecto.id, abierto);
    toast({
      tipo: 'info',
      mensaje: abierto ? 'Convocatoria abierta otra vez' : 'Convocatoria cerrada: ya no se pueden postular',
      onDeshacer: () => void proyectosService.cambiarAbierto(proyecto.id, !abierto),
    });
  }

  async function eliminar() {
    setConfirmarBorrado(false);
    try {
      await proyectosService.eliminar(proyecto.id);
      toast({ tipo: 'info', mensaje: 'Proyecto eliminado' });
    } catch (e) {
      toast({ tipo: 'error', mensaje: (e as Error).message });
    }
  }

  return (
    <Card className={`space-y-3 ${proyecto.abierto ? '' : 'bg-slate-50'}`}>
      <div>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              proyecto.abierto ? 'bg-primary-100 text-primary-800' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {proyecto.abierto ? 'Buscando integrantes' : 'Equipo completo'}
          </span>
          {proyecto.curso && <span className="text-xs font-medium text-slate-600">{proyecto.curso}</span>}
        </div>
        <h3 className="font-bold leading-snug text-slate-900">{proyecto.titulo}</h3>
        <p className="text-sm text-slate-600">
          {nombreAutor(usuarios, proyecto.autorId, yoId)} · {haceCuanto(proyecto.fecha, ahora)}
        </p>
      </div>

      <p className="text-slate-800">{proyecto.descripcion}</p>

      <div>
        <p className="mb-1 text-sm font-semibold text-slate-700">Buscan:</p>
        <ul className="flex flex-wrap gap-1.5">
          {proyecto.buscan.map((perfil) => (
            <li key={perfil} className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-sm text-slate-800">
              {perfil}
            </li>
          ))}
        </ul>
      </div>

      {/* Quien publicó ve a los interesados y puede escribirles. */}
      {soyAutor ? (
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="mb-2 text-sm font-semibold text-slate-800">
            {proyecto.interesados.length === 0
              ? 'Aún no hay interesados. Comparte el proyecto con tus compañeros.'
              : `${proyecto.interesados.length} ${proyecto.interesados.length === 1 ? 'interesado' : 'interesados'}:`}
          </p>
          <ul className="space-y-2">
            {proyecto.interesados.map((id) => {
              const u = usuarios[id];
              return (
                <li key={id} className="flex items-center gap-2">
                  <Avatar nombre={u?.nombre ?? '?'} tamano="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{u?.nombre ?? 'Estudiante'}</span>
                    {u?.carrera && <span className="block truncate text-xs text-slate-600">{u.carrera}</span>}
                  </span>
                  {u && (
                    <a
                      href={`mailto:${u.correo}?subject=${encodeURIComponent(`Proyecto: ${proyecto.titulo}`)}`}
                      aria-label={`Escribir a ${u.nombre}`}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-primary-700 hover:bg-primary-50"
                    >
                      <Mail className="h-5 w-5" aria-hidden />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          {proyecto.interesados.length} {proyecto.interesados.length === 1 ? 'interesado' : 'interesados'}
          {meInteresa && ', contándote a ti'}
        </p>
      )}

      {soyAutor ? (
        <div className="flex gap-2">
          <Button
            variante="secundario"
            className="flex-1"
            icono={proyecto.abierto ? <Lock className="h-4 w-4" aria-hidden /> : <LockOpen className="h-4 w-4" aria-hidden />}
            onClick={cambiarAbierto}
          >
            {proyecto.abierto ? 'Cerrar convocatoria' : 'Reabrir'}
          </Button>
          <Button variante="secundario" className="text-red-700" aria-label="Eliminar proyecto" onClick={() => setConfirmarBorrado(true)}>
            <Trash2 className="h-5 w-5" aria-hidden />
          </Button>
        </div>
      ) : (
        // Heurística 5: con la convocatoria cerrada no se puede postular (sí retirarse).
        <Button
          className="w-full"
          variante={meInteresa ? 'secundario' : 'primario'}
          aria-pressed={meInteresa}
          disabled={!proyecto.abierto && !meInteresa}
          onClick={alternarInteres}
        >
          {meInteresa ? 'Te interesa · tocar para quitar' : proyecto.abierto ? 'Me interesa unirme' : 'Convocatoria cerrada'}
        </Button>
      )}

      <ConfirmDialog
        abierto={confirmarBorrado}
        titulo="¿Eliminar este proyecto?"
        mensaje="Se borrará del tablón junto con la lista de interesados. Esta acción no se puede deshacer."
        textoConfirmar="Sí, eliminar"
        peligroso
        onConfirmar={eliminar}
        onCancelar={() => setConfirmarBorrado(false)}
      />
    </Card>
  );
}
