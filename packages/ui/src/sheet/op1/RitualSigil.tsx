/**
 * Símbolo de um ritual: desenho original do UCOP, gerado a partir do nome (o mesmo ritual
 * tem sempre o mesmo símbolo) e pintado com a cor do elemento. Não reproduz a arte dos livros.
 */
const COLORS: Record<string, string> = {
  sangue: '#f87171',
  morte: '#a1a1aa',
  conhecimento: '#facc15',
  energia: '#c084fc',
  medo: '#f8fafc',
};

export const elementColor = (element: string) => COLORS[element.trim().toLowerCase()] ?? '#9a92bf';

function hash(text: string): () => number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h >>> 16;
  };
}

const point = (turn: number, r: number) => `${(50 + r * Math.sin(turn * 2 * Math.PI)).toFixed(1)} ${(50 - r * Math.cos(turn * 2 * Math.PI)).toFixed(1)}`;

export function RitualSigil({ name, elements, size = 48 }: { name: string; elements: string[]; size?: number }) {
  const next = hash(name.toLowerCase());
  const points = 5 + (next() % 5);
  const step = 2 + (next() % Math.max(1, Math.floor(points / 2) - 1));
  const star = Array.from({ length: points }, (_, i) => `${i ? 'L' : 'M'}${point(((i * step) % points) / points, 36)}`).join(' ');
  const ring = Array.from({ length: points }, (_, i) => `${i ? 'L' : 'M'}${point(i / points, 36)}`).join(' ');
  const marks = 3 + (next() % 4);
  const twist = (next() % 100) / 100 / marks;
  const inner = next() % 3;
  // Ritual de vários elementos: os traços de fora alternam as cores.
  const color = (i: number) => elementColor(elements[i % elements.length] ?? '');

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" strokeWidth="2.5" strokeLinejoin="round" aria-hidden>
      <circle cx="50" cy="50" r="44" stroke={color(0)} />
      <path d={`${star}Z`} stroke={color(0)} />
      <path d={`${ring}Z`} stroke={color(0)} strokeWidth="1" />
      {Array.from({ length: marks }, (_, i) => (
        <g key={i} stroke={color(i)}>
          <path d={`M${point(twist + i / marks, 44)} L${point(twist + i / marks, 49)}`} />
          <path d={`M${point(twist + i / marks - 0.025, 28)} L${point(twist + i / marks, 17)} L${point(twist + i / marks + 0.025, 28)}`} />
        </g>
      ))}
      {inner === 0 && <circle cx="50" cy="50" r="9" stroke={color(1)} />}
      {inner === 1 && <path d="M38 50 Q50 40 62 50 Q50 60 38 50Z" stroke={color(1)} />}
      {inner === 2 && <path d="M50 39 L60 57 L40 57Z" stroke={color(1)} />}
      <circle cx="50" cy="50" r="2.5" fill={color(1)} />
    </svg>
  );
}
