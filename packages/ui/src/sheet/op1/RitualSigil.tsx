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

/** Rituais do livro base têm símbolo próprio; os demais mostram o símbolo do elemento. */
export const isBaseBook = (page: string | undefined) => !!page && /^OPRPG/i.test(page);

/** Símbolo do elemento (desenho original do UCOP). */
function ElementGlyph({ element }: { element: string }) {
  const c = elementColor(element);
  switch (element.trim().toLowerCase()) {
    case 'sangue':
      return <path d="M50 22 C50 22 31 46 31 60 a19 19 0 0 0 38 0 C69 46 50 22 50 22Z M42 62 a8 8 0 0 0 8 8" stroke={c} />;
    case 'morte':
      return (
        <g stroke={c}>
          <path d="M31 52 a19 19 0 0 1 38 0 v7 l-8 4 v9 H39 v-9 l-8 -4Z" />
          <circle cx="42" cy="53" r="4.5" />
          <circle cx="58" cy="53" r="4.5" />
          <path d="M47 71 v6 M53 71 v6" />
        </g>
      );
    case 'conhecimento':
      return (
        <g stroke={c}>
          <path d="M22 54 Q50 30 78 54 Q50 78 22 54Z" />
          <circle cx="50" cy="54" r="9" />
          <path d="M50 18 v10 M30 26 l6 8 M70 26 l-6 8" />
        </g>
      );
    case 'energia':
      return <path d="M57 18 L33 55 H50 L43 83 L68 44 H51Z" stroke={c} />;
    case 'medo':
      return (
        <g stroke={c}>
          <path d="M50 80 L22 30 H78Z" />
          <circle cx="50" cy="49" r="7" />
          <path d="M50 38 v-4" />
        </g>
      );
    default:
      return <circle cx="50" cy="50" r="10" stroke={c} />;
  }
}

export function RitualSigil({ name, elements, size = 48, generic = false }: { name: string; elements: string[]; size?: number; generic?: boolean }) {
  if (generic) {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
        <circle cx="50" cy="50" r="44" stroke={elementColor(elements[0] ?? '')} />
        <circle cx="50" cy="50" r="38" stroke={elementColor(elements[0] ?? '')} strokeWidth="1" />
        <ElementGlyph element={elements[0] ?? ''} />
      </svg>
    );
  }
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
