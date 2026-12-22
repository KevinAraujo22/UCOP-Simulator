import type Konva from 'konva';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Layer, Shape } from 'react-konva';
import { rulerDistance, type MapPoint, type MapSignalKind } from '@ucop/shared';
import type { GameSocket } from '@client/socket';
import { colorFor } from '../dice/Rolls';

/** Quanto cada coisa dura na tela, em ms. */
const TRAIL_MS = 900;
const PULSE_MS = 1500;
/** A régua some ao soltar; isto só vale se o aviso de soltar se perder. */
const RULER_MS = 15_000;
/** Envio para a mesa: no máximo ~10 vezes por segundo. */
const SEND_MS = 100;

interface Person {
  name: string;
  trail: { p: MapPoint; t: number; start: boolean }[];
  pulses: { p: MapPoint; t: number }[];
  ruler: { from: MapPoint; to: MapPoint; t: number } | null;
}

export interface SignalHandle {
  /** Sinal feito aqui: desenha na hora e manda à mesa. `start` = começo de um traço. */
  signal(kind: MapSignalKind, points: MapPoint[], start?: boolean): void;
}

interface SignalLayerProps {
  socket: GameSocket;
  sceneId: string;
  gridSize: number;
  /** Zoom do tabuleiro: traços e textos têm tamanho fixo na tela. */
  scale: number;
  userId: string;
  userName: string;
}

/** Apontador, laser e régua de todos. Nada é gravado; o desenho não passa pelo React. */
export const SignalLayer = forwardRef<SignalHandle, SignalLayerProps>(function SignalLayer(
  { socket, sceneId, gridSize, scale, userId, userName },
  ref,
) {
  const people = useRef(new Map<string, Person>());
  const layer = useRef<Konva.Layer>(null);
  const frame = useRef(0);
  const pending = useRef<{ kind: 'laser' | 'ruler'; points: MapPoint[] } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  /** Apaga o que venceu e redesenha enquanto houver algo na tela. */
  const animate = useCallback(() => {
    if (frame.current) return;
    const step = () => {
      const now = Date.now();
      for (const [id, person] of people.current) {
        person.trail = person.trail.filter((x) => now - x.t < TRAIL_MS);
        person.pulses = person.pulses.filter((x) => now - x.t < PULSE_MS);
        if (person.ruler && now - person.ruler.t > RULER_MS) person.ruler = null;
        if (!person.trail.length && !person.pulses.length && !person.ruler) people.current.delete(id);
      }
      layer.current?.batchDraw();
      frame.current = people.current.size ? requestAnimationFrame(step) : 0;
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const add = useCallback(
    (id: string, name: string, kind: MapSignalKind, points: MapPoint[], start: boolean) => {
      const person = people.current.get(id) ?? { name, trail: [], pulses: [], ruler: null };
      people.current.set(id, person);
      const t = Date.now();
      if (kind === 'point' && points[0]) person.pulses.push({ p: points[0], t });
      if (kind === 'laser') points.forEach((p, i) => person.trail.push({ p, t, start: start && i === 0 }));
      if (kind === 'ruler' && points.length > 1) person.ruler = { from: points[0], to: points[points.length - 1], t };
      if (kind === 'clear') person.ruler = null;
      animate();
    },
    [animate],
  );

  const emit = useCallback(
    (kind: MapSignalKind, points: MapPoint[]) => {
      // Sem conexão, sinal velho não vale a pena guardar para depois.
      if (!socket.connected) return;
      const input = { sceneId, kind, points };
      if (kind === 'laser' || kind === 'ruler') socket.volatile.emit('map:signal', input);
      else socket.emit('map:signal', input);
    },
    [socket, sceneId],
  );

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const next = pending.current;
    pending.current = null;
    if (next) emit(next.kind, next.points);
  }, [emit]);

  useImperativeHandle(
    ref,
    () => ({
      signal(kind, points, start = false) {
        add(userId, userName, kind, points, start);
        if (kind === 'laser' || kind === 'ruler') {
          if (start) flush();
          const before = kind === 'laser' && pending.current?.kind === 'laser' ? pending.current.points : [];
          pending.current = { kind, points: [...before, ...points].slice(-40) };
          timer.current ??= window.setTimeout(flush, SEND_MS);
          return;
        }
        // Soltar a régua descarta o que faltava enviar dela; o resto do laser vai antes.
        if (kind === 'clear' && pending.current?.kind === 'ruler') pending.current = null;
        flush();
        emit(kind, points);
      },
    }),
    [add, emit, flush, userId, userName],
  );

  useEffect(() => {
    const receive = (s: Parameters<Parameters<typeof socket.on<'map:signaled'>>[1]>[0]) => {
      if (s.sceneId === sceneId) add(s.userId, s.userName, s.kind, s.points, !!s.start);
    };
    socket.on('map:signaled', receive);
    return () => {
      socket.off('map:signaled', receive);
    };
  }, [socket, sceneId, add]);

  // Ao trocar de cena, nada da anterior fica na tela.
  useEffect(
    () => () => {
      people.current.clear();
      pending.current = null;
      window.clearTimeout(timer.current);
      timer.current = undefined;
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [sceneId],
  );

  return (
    <Layer ref={layer} listening={false}>
      <Shape
        sceneFunc={(context) => {
          const ctx = context._context;
          const px = 1 / scale;
          const at = (p: MapPoint): [number, number] => [p[0] * gridSize, p[1] * gridSize];
          const now = Date.now();
          const label = (text: string, [x, y]: [number, number], color: string) => {
            ctx.font = `600 ${13 * px}px system-ui, sans-serif`;
            ctx.lineWidth = 4 * px;
            ctx.strokeStyle = 'rgba(0,0,0,0.8)';
            ctx.strokeText(text, x + 12 * px, y - 10 * px);
            ctx.fillStyle = color;
            ctx.fillText(text, x + 12 * px, y - 10 * px);
          };
          const dot = ([x, y]: [number, number], radius: number, color: string) => {
            ctx.beginPath();
            ctx.arc(x, y, radius * px, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
          };

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (const [id, person] of people.current) {
            const color = colorFor(id);
            const { trail, pulses, ruler } = person;

            for (let i = 1; i < trail.length; i++) {
              if (trail[i].start) continue;
              ctx.globalAlpha = Math.max(0, 1 - (now - trail[i].t) / TRAIL_MS);
              ctx.beginPath();
              ctx.moveTo(...at(trail[i - 1].p));
              ctx.lineTo(...at(trail[i].p));
              ctx.strokeStyle = color;
              ctx.lineWidth = 6 * px;
              ctx.stroke();
            }
            const head = trail[trail.length - 1];
            if (head) {
              ctx.globalAlpha = 1;
              dot(at(head.p), 6, color);
              label(person.name, at(head.p), '#ffffff');
            }

            for (const pulse of pulses) {
              const age = (now - pulse.t) / PULSE_MS;
              ctx.globalAlpha = Math.max(0, 1 - age);
              ctx.beginPath();
              ctx.arc(...at(pulse.p), (8 + 34 * ((age * 2) % 1)) * px, 0, Math.PI * 2);
              ctx.strokeStyle = color;
              ctx.lineWidth = 4 * px;
              ctx.stroke();
              dot(at(pulse.p), 7, color);
              label(person.name, at(pulse.p), '#ffffff');
            }

            if (ruler) {
              ctx.globalAlpha = 1;
              ctx.beginPath();
              ctx.moveTo(...at(ruler.from));
              ctx.lineTo(...at(ruler.to));
              ctx.strokeStyle = 'rgba(0,0,0,0.6)';
              ctx.lineWidth = 6 * px;
              ctx.stroke();
              ctx.strokeStyle = color;
              ctx.lineWidth = 3 * px;
              ctx.stroke();
              dot(at(ruler.from), 5, color);
              dot(at(ruler.to), 5, color);
              const { cells, meters } = rulerDistance(ruler.from, ruler.to);
              const distance = `${cells} ${cells === 1 ? 'casa' : 'casas'} · ${meters.toLocaleString('pt-BR')} m`;
              label(id === userId ? distance : `${person.name}: ${distance}`, at(ruler.to), '#ffffff');
            }
          }
          ctx.restore();
        }}
      />
    </Layer>
  );
});
