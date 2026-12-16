import type { Effects } from '../types';

/**
 * Modificações e maldições de itens (Ordem 1). Cada modificação sobe a categoria
 * do item em I; a primeira maldição sobe II e as seguintes, I. Iguais não acumulam.
 * Resumos próprios — o texto completo está no livro indicado.
 */

/** A que tipo de item a modificação se aplica. */
export type ModTarget =
  | 'cac' // armas corpo a corpo e de disparo
  | 'fogo' // armas de fogo
  | 'arma' // qualquer arma (maldições)
  | 'municao'
  | 'protecao'
  | 'protecao-leve'
  | 'protecao-pesada'
  | 'acessorio'
  | 'granada'
  | 'medicamento';

export const MOD_TARGET_LABELS: Record<ModTarget, string> = {
  cac: 'Arma corpo a corpo / disparo',
  fogo: 'Arma de fogo',
  arma: 'Qualquer arma',
  municao: 'Munição',
  protecao: 'Proteção',
  'protecao-leve': 'Proteção leve',
  'protecao-pesada': 'Proteção pesada',
  acessorio: 'Acessório',
  granada: 'Granada',
  medicamento: 'Medicamento',
};

/** Ajustes automáticos nas estatísticas do próprio item. */
export interface ModItemFx {
  attack?: number;
  /** Bônus fixo nas rolagens de dano. */
  damage?: number;
  /** Mais N dados do mesmo tipo no dano. */
  damageDice?: number;
  /** Dano extra somado à rolagem (ex.: "1d8"). */
  extraDamage?: string;
  /** O dano extra também é multiplicado no crítico (ex.: Lancinante). */
  extraMultiplied?: boolean;
  /** Margem de ameaça (+2 = 20 → 18). */
  threat?: number;
  /** Dobra a margem de ameaça (aplicado antes de outros bônus). */
  threatDouble?: boolean;
  critMult?: number;
  defense?: number;
  spaces?: number;
  /** Aumenta o alcance em uma categoria. */
  range?: boolean;
}

export interface CatalogMod {
  id: string;
  name: string;
  targets: ModTarget[];
  /** Maldição: elemento paranormal (custa II na primeira, I nas seguintes). */
  element?: string;
  summary: string;
  page: string;
  item?: ModItemFx;
  /** Efeitos na ficha enquanto o item está equipado/empunhado. */
  effects?: Effects;
}

const P = (page: number) => `OPRPG p. ${page}`;
const mod = (id: string, name: string, targets: ModTarget[], page: number, summary: string, extra: Partial<CatalogMod> = {}): CatalogMod => ({
  id: `mod-${id}`,
  name,
  targets,
  page: P(page),
  summary,
  ...extra,
});
const curse = (element: string, id: string, name: string, targets: ModTarget[], page: number, summary: string, extra: Partial<CatalogMod> = {}) =>
  mod(`maldicao-${id}`, name, targets, page, summary, { element, ...extra });

export const OP1_BASE_MODS: CatalogMod[] = [
  // Armas corpo a corpo e de disparo
  mod('certeira', 'Certeira', ['cac'], 60, '+2 nos testes de ataque.', { item: { attack: 2 } }),
  mod('cruel', 'Cruel', ['cac'], 60, '+2 nas rolagens de dano.', { item: { damage: 2 } }),
  mod('discreta', 'Discreta', ['cac', 'fogo'], 60, '+5 em Crime para ocultar (mesmo sem treino) e ocupa 1 espaço a menos.', { item: { spaces: -1 } }),
  mod('perigosa', 'Perigosa', ['cac'], 60, '+2 na margem de ameaça.', { item: { threat: 2 } }),
  mod('tatica', 'Tática', ['cac', 'fogo'], 60, 'Saca a arma como ação livre.'),
  // Armas de fogo
  mod('alongada', 'Alongada', ['fogo'], 60, '+2 nos testes de ataque.', { item: { attack: 2 } }),
  mod('calibre-grosso', 'Calibre Grosso', ['fogo'], 60, 'Mais um dado de dano do mesmo tipo; usa munição de calibre grosso.', { item: { damageDice: 1 } }),
  mod('compensador', 'Compensador', ['fogo'], 60, 'Só para armas automáticas: anula a penalidade de rajadas.'),
  mod('ferrolho-automatico', 'Ferrolho Automático', ['fogo'], 60, 'A arma se torna automática.'),
  mod('mira-laser', 'Mira Laser', ['fogo'], 60, '+2 na margem de ameaça.', { item: { threat: 2 } }),
  mod('mira-telescopica', 'Mira Telescópica', ['fogo'], 60, 'Alcance sobe uma categoria e permite Ataque Furtivo em qualquer alcance.', { item: { range: true } }),
  mod('silenciador', 'Silenciador', ['fogo'], 60, 'Reduz em –OO a penalidade de Furtividade para se esconder após atacar.'),
  mod('visao-de-calor', 'Visão de Calor', ['fogo'], 60, 'Ignora camuflagem do alvo.'),
  // Munições
  mod('dum-dum', 'Dum Dum', ['municao'], 60, 'Só balas curtas e longas: +1 no multiplicador de crítico.', { item: { critMult: 1 } }),
  mod('explosiva', 'Explosiva', ['municao'], 60, 'Só balas curtas e longas: +2d6 de dano.', { item: { extraDamage: '2d6' } }),
  // Proteções
  mod('antibombas', 'Antibombas', ['protecao-pesada'], 62, '+5 em resistências contra efeitos de área.'),
  mod('blindada', 'Blindada', ['protecao-pesada'], 62, 'Resistência a dano sobe para 5 e ocupa +1 espaço.', { item: { spaces: 1 } }),
  mod('protecao-discreta', 'Discreta', ['protecao-leve'], 62, '+5 em Crime para ocultar e ocupa 1 espaço a menos. Não combina com Reforçada.', { item: { spaces: -1 } }),
  mod('reforcada', 'Reforçada', ['protecao'], 62, '+2 na Defesa e ocupa +1 espaço. Não combina com Discreta.', { item: { defense: 2, spaces: 1 } }),
  // Acessórios
  mod('aprimorado', 'Aprimorado', ['acessorio'], 64, 'O bônus em perícia do acessório sobe para +5.'),
  mod('acessorio-discreto', 'Discreto', ['acessorio'], 64, '+5 em Crime para ocultar e ocupa 1 espaço a menos.', { item: { spaces: -1 } }),
  mod('funcao-adicional', 'Função Adicional', ['acessorio'], 64, '+2 em mais uma perícia à escolha.'),
  mod('instrumental', 'Instrumental', ['acessorio'], 64, 'Funciona como um kit de perícia escolhido.'),

  // Maldições para armas
  curse('Conhecimento', 'antielemento', 'Antielemento', ['arma'], 145, 'Contra criaturas de um elemento, 2 PE para +4d8 de dano no acerto.'),
  curse('Conhecimento', 'ritualistica', 'Ritualística', ['arma'], 145, 'Armazena um ritual e o descarrega no alvo ao acertar.'),
  curse('Conhecimento', 'senciente', 'Senciente', ['arma'], 145, 'Movimento e 2 PE (+1 PE/turno): a arma flutua e ataca sozinha uma vez por rodada.'),
  curse('Energia', 'empuxo', 'Empuxo', ['cac'], 145, 'Pode ser arremessada (mais um dado de dano ao arremessar) e volta para você.'),
  curse('Energia', 'energetica', 'Energética', ['arma'], 145, '2 PE por ataque: +5 no ataque, ignora RD e o dano vira Energia.'),
  curse('Energia', 'vibrante', 'Vibrante', ['arma'], 145, 'Ganha Ataque Extra (ou ele custa 1 PE a menos).'),
  curse('Morte', 'consumidora', 'Consumidora', ['arma'], 145, '2 PE no ataque: o alvo atingido fica imóvel por uma rodada.'),
  curse('Morte', 'erosiva', 'Erosiva', ['arma'], 145, '+1d8 de dano de Morte; 2 PE para mais 2d4 de Morte por duas rodadas.', { item: { extraDamage: '1d8' } }),
  curse('Morte', 'repulsora', 'Repulsora', ['arma'], 145, '+2 na Defesa empunhada; ao bloquear, 2 PE para +5 de Defesa.', { effects: { defense: 2 } }),
  curse('Sangue', 'lancinante', 'Lancinante', ['arma'], 145, '+1d8 de dano de Sangue, multiplicado no crítico.', { item: { extraDamage: '1d8', extraMultiplied: true } }),
  curse('Sangue', 'predadora', 'Predadora', ['arma'], 145, 'Ignora camuflagem e cobertura parcial, alcance +1 categoria (à distância) e dobra a margem de ameaça.', {
    item: { threatDouble: true },
  }),
  curse('Sangue', 'sanguinaria', 'Sanguinária', ['arma'], 145, 'Deixa o alvo sangrando (cumulativo); no crítico, o alvo fica fraco e você ganha 2d10 PV temporários.'),
  // Maldições para proteções
  curse('Conhecimento', 'abascanta', 'Abascanta', ['protecao'], 146, '+5 em resistência contra rituais; 1×/cena reflete um ritual pagando o custo dele.'),
  curse('Conhecimento', 'profetica', 'Profética', ['protecao'], 146, 'Resistência a Conhecimento 10 e 2 PE para rolar de novo uma resistência.'),
  curse('Conhecimento', 'sombria', 'Sombria', ['protecao'], 146, '+5 em Furtividade sem penalidade de carga; pode parecer roupa comum.', { effects: { skills: { furtividade: 5 } } }),
  curse('Energia', 'cinetica', 'Cinética', ['protecao'], 146, '+2 na Defesa e RD 2 (leve/escudo) ou 5 (pesada).', { item: { defense: 2 } }),
  curse('Energia', 'lepida', 'Lépida', ['protecao'], 146, '+10 em Atletismo e +3m de deslocamento; 2 PE para mobilidade sobrenatural no turno.', { effects: { skills: { atletismo: 10 } } }),
  curse('Energia', 'voltaica', 'Voltaica', ['protecao'], 146, 'Resistência a Energia 10; movimento e 2 PE para causar 2d6 de Energia nos adjacentes a cada turno.'),
  curse('Morte', 'letargica', 'Letárgica', ['protecao'], 146, '+2 na Defesa e chance de ignorar o dano extra de críticos e ataques furtivos.', { item: { defense: 2 } }),
  curse('Morte', 'repulsiva', 'Repulsiva', ['protecao'], 146, 'Resistência a Morte 10; movimento e 2 PE: quem o ataca em corpo a corpo sofre 2d8 de Morte.'),
  curse('Sangue', 'regenerativa', 'Regenerativa', ['protecao'], 146, 'Resistência a Sangue 10; movimento e 1 PE para recuperar 1d12 PV.'),
  curse('Sangue', 'sadica', 'Sádica', ['protecao'], 146, '+1 em ataque e dano para cada 10 de dano sofrido desde o seu último turno.'),
  // Maldições para acessórios
  curse('Conhecimento', 'carisma', 'Carisma', ['acessorio'], 147, '+1 em Presença (sem PE adicionais).'),
  curse('Conhecimento', 'conjuracao', 'Conjuração', ['acessorio'], 147, 'Contém um ritual de 1º círculo que você conjura como se conhecesse (ou por –1 PE).'),
  curse('Conhecimento', 'escudo-mental', 'Escudo Mental', ['acessorio'], 147, 'Barreira psíquica que dá resistência mental.'),
  curse('Conhecimento', 'reflexao', 'Reflexão', ['acessorio'], 147, 'Pode refletir rituais de volta ao conjurador.'),
  curse('Conhecimento', 'sagacidade', 'Sagacidade', ['acessorio'], 147, '+1 em Intelecto.'),
  curse('Energia', 'defesa', 'Defesa', ['acessorio'], 147, '+5 na Defesa.', { effects: { defense: 5 } }),
  curse('Energia', 'destreza', 'Destreza', ['acessorio'], 147, '+1 em Agilidade.'),
  curse('Energia', 'potencia', 'Potência', ['acessorio'], 147, '+1 na DT de habilidades, poderes e rituais.', { effects: { ritualDt: 1 } }),
  curse('Morte', 'esforco-adicional', 'Esforço Adicional', ['acessorio'], 147, '+5 PE (após um dia de uso).', { effects: { pe: 5 } }),
  curse('Sangue', 'disposicao', 'Disposição', ['acessorio'], 147, '+1 em Vigor.'),
  curse('Sangue', 'pujanca', 'Pujança', ['acessorio'], 147, '+1 em Força.'),
  curse('Sangue', 'vitalidade', 'Vitalidade', ['acessorio'], 147, '+15 PV (após um dia de uso).', { effects: { pv: 15 } }),
  curse('Varia', 'protecao-elemental', 'Proteção Elemental', ['acessorio'], 147, 'Resistência 10 contra um elemento (o item conta como desse elemento).'),
];
