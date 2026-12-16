import type { CatalogMod } from './mods';
import { slugify } from './sah';
import type { CatalogAbility, CatalogItem, CatalogRitual } from '../types';

/**
 * Sobrevivendo ao Horror: armas, equipamentos, itens paranormais e amaldiçoados,
 * modificações, poderes paranormais e rituais. Resumos próprios — o texto completo
 * está no livro.
 */
const SAH = (page: number) => `Sobrevivendo ao Horror p. ${page}`;

// ---------------------------------------------------------------------------
// Armas
// ---------------------------------------------------------------------------
/** [nome, categoria, dano, crítico, alcance, tipo, espaços, detalhes, observação] */
type W = [string, number, string, string, string, string, number, string, string?];

const WEAPONS: W[] = [
  ['Pregador pneumático', 0, '1d4', 'x4', 'Curto', 'Perfuração', 1, 'Simples · Disparo · Uma mão (conta como arma de fogo)', '300 pregos duram a missão inteira.'],
  ['Estilingue', 0, '1d4', 'x2', 'Curto', 'Impacto', 1, 'Simples · Disparo · Duas mãos'],
  ['Revólver compacto', 1, '2d4', '19/x3', 'Curto', 'Perfuração', 1, 'Simples · Fogo · Leve · Balas curtas', 'Treinado em Crime: carrega sem ocupar espaço.'],
  ['Baioneta', 0, '1d4', '19', '', 'Perfuração', 1, 'Tática · Corpo a corpo · Leve'],
  ['Faca tática', 1, '1d6', '19', 'Curto', 'Corte', 1, 'Tática · Corpo a corpo · Leve'],
  ['Gancho de carne', 0, '1d4', 'x4', '', 'Perfuração', 1, 'Tática · Corpo a corpo · Leve', 'Com corda ou corrente: alcance 4,5m e 2 espaços.'],
  ['Bastão policial', 1, '1d6', 'x2', '', 'Impacto', 1, 'Tática · Corpo a corpo · Uma mão'],
  ['Picareta', 0, '1d6', 'x4', '', 'Perfuração', 1, 'Tática · Corpo a corpo · Uma mão'],
  ['Shuriken', 1, '1d4', 'x2', 'Curto', 'Perfuração', 0.5, 'Tática · Arremesso', 'Veterano em Pontaria: 1 PE para um ataque extra de shuriken por rodada.'],
  ['Pistola pesada', 1, '2d8', '18', 'Curto', 'Balístico', 1, 'Tática · Fogo · Uma mão · Balas curtas', '–O no ataque com uma mão; com as duas, sem penalidade.'],
  ['Espingarda de cano duplo', 2, '4d6', 'x3', 'Curto', 'Balístico', 2, 'Tática · Fogo · Duas mãos · Cartuchos'],
];

const weapons: CatalogItem[] = WEAPONS.map(([name, category, damage, critical, range, damageType, spaces, details, note]) => ({
  id: `arma-${slugify(name)}`,
  name,
  kind: 'arma',
  category,
  spaces,
  damage,
  critical,
  range,
  damageType,
  details,
  summary: `${details}. Dano ${damage}, crítico ${critical}${range ? `, alcance ${range.toLowerCase()}` : ''}.${note ? ` ${note}` : ''}`,
  page: SAH(38),
}));

// ---------------------------------------------------------------------------
// Equipamentos gerais
// ---------------------------------------------------------------------------
/** [nome, categoria, espaços, resumo, página] */
type G = [string, number, number, string, number];

const GENERAL: G[] = [
  // Acessórios
  ['Amuleto sagrado', 0, 1, 'Vestido: +2 em Religião e Vontade.', 39],
  ['Celular', 0, 1, '+2 para buscar informações com internet; lanterna fraca (cone de 4,5m).', 39],
  ['Chave de fenda universal', 0, 1, '+2 em testes para criar ou reparar objetos.', 39],
  ['Chaves', 0, 1, 'Distrair com o barulho: +2 em Furtividade na mesma rodada.', 39],
  ['Documentos falsos', 1, 1, '+2 em Diplomacia, Enganação e Intimidação para se passar pela identidade falsa.', 39],
  ['Manual operacional', 1, 1, 'Uma ação de interlúdio lendo: usa a perícia como treinado até o próximo interlúdio.', 39],
  ['Notebook', 0, 2, '+2 para buscar informações com internet; relaxar recupera +1 SAN.', 39],
  // Explosivos
  ['Dinamite', 1, 1, 'Arremesso em alcance médio: 4d6 impacto + 4d6 fogo em 6m e em chamas (Reflexos reduz).', 40],
  ['Explosivo plástico', 1, 1, 'Duas rodadas para armar; detonação remota causa dano massivo em área.', 40],
  ['Galão vermelho', 0, 2, 'Explode com dano de fogo ou balístico: 12d6 de fogo em 6m (Reflexos DT 25 reduz).', 40],
  ['Granada de gás sonífero', 1, 1, 'Nuvem de 6m: inconsciente fora de combate, exausto em combate (Fortitude reduz).', 40],
  ['Granada de PEM', 1, 1, 'Desliga eletrônicos em 18m; criaturas de Energia sofrem 6d6 e ficam paralisadas.', 40],
  // Itens operacionais
  ['Alarme de movimento', 0, 1, 'Avisa quando há movimento num cone de 30m.', 41],
  ['Alimento energético', 2, 1, 'Ação padrão: recupera 1d4 PE.', 41],
  ['Aplicador de medicamentos', 1, 1, 'Aplica uma dose (até três) com ação de movimento.', 41],
  ['Braçadeira reforçada', 1, 1, '+2 na RD do bloqueio.', 41],
  ['Cão adestrado', 1, 0, 'Parceiro para quem é treinado em Adestramento (+2 Investigação e Percepção; 1 PE: +2 Defesa por 1 rodada).', 41],
  ['Coldre saque rápido', 1, 1, 'Uma vez por rodada saca ou guarda arma de fogo leve como ação livre.', 41],
  ['Equipamento de escuta', 1, 1, 'Receptor de 90m e três transmissores (Crime DT 20 para instalar).', 41],
  ['Estrepes (saco)', 0, 1, 'Cobre 1,5m; quem pisa sofre dano e fica lento.', 41],
  ['Faixa de pregos', 1, 2, 'Para veículos (e pessoas) que passem por cima.', 41],
  ['Isqueiro', 0, 0.5, 'Ação de movimento: chama que ilumina 3m.', 42],
  // Medicamentos
  ['Antibiótico', 1, 0.5, '+5 na próxima Fortitude contra doença no dia.', 42],
  ['Antídoto', 1, 0.5, '+5 na próxima Fortitude contra veneno no dia (específico: remove o veneno).', 42],
  ['Antiemético', 1, 0.5, 'Remove enjoado e dá +5 para evitá-lo na cena.', 42],
  ['Anti-histamínico', 1, 0.5, '+5 no próximo teste contra alergia no dia.', 42],
  ['Anti-inflamatório', 1, 0.5, '1d8+2 PV temporários.', 42],
  ['Antitérmico', 1, 0.5, 'Novo teste contra uma condição mental (uma vez por cena).', 42],
  ['Broncodilatador', 1, 0.5, '+5 para evitar asfixiado ou fatigado no dia.', 42],
  ['Coagulante', 1, 0.5, '+5 para estabilizar sangrando e em Medicina contra morrendo.', 42],
  // Outros
  ['Óculos de visão noturna', 1, 1, 'Visão no escuro; –O contra ofuscamento e efeitos de luz.', 42],
  ['Óculos escuros', 0, 1, 'Não pode ser ofuscado.', 42],
  ['Pá', 0, 2, '+5 em Força para cavar ou mover detritos; serve de bastão.', 42],
  ['Paraquedas', 1, 2, 'Anula dano de queda (Reflexos DT 20 sem treino adequado).', 42],
  ['Traje de mergulho', 1, 2, 'Vestimenta: 1 h de oxigênio, +5 contra efeitos ambientais e RD química 5.', 42],
  ['Traje espacial', 2, 5, 'Vestimenta: 8 h de oxigênio, +10 contra efeitos ambientais.', 42],
];

const MEDICINES = new Set(['Antibiótico', 'Antídoto', 'Antiemético', 'Anti-histamínico', 'Anti-inflamatório', 'Antitérmico', 'Broncodilatador', 'Coagulante']);

const general: CatalogItem[] = GENERAL.map(([name, category, spaces, summary, page]) => ({
  id: `geral-${slugify(name)}`,
  name,
  kind: 'geral',
  category,
  spaces,
  details: MEDICINES.has(name) ? 'Medicamento' : undefined,
  summary,
  page: SAH(page),
}));

// ---------------------------------------------------------------------------
// Itens paranormais (catalisadores e outros)
// ---------------------------------------------------------------------------
const PARANORMAL: G[] = [
  ['Catalisador ampliador', 1, 0.5, 'Consumido no ritual: alcance sobe um passo ou a área dobra.', 44],
  ['Catalisador perturbador', 1, 0.5, 'Consumido no ritual: +2 na DT.', 44],
  ['Catalisador potencializador', 1, 0.5, 'Consumido no ritual: +1 dado de dano do mesmo tipo.', 44],
  ['Catalisador prolongador', 1, 0.5, 'Consumido no ritual: a duração dobra (não vale para instantâneo/sustentado).', 44],
  ['Ligação Direta Infernal', 2, 1, 'Liga um veículo de forma paranormal: RD 20, imune a Sangue e +5 Pilotagem, mas ele quer causar destruição.', 44],
  ['Medidor de Condição Vertebral', 2, 1, 'Vestimenta: +2 Fortitude e mostra a saúde do usuário (+5 em Medicina para tratá-lo).', 44],
  ['Pé de Morto', 2, 1, '+5 em Furtividade; mover-se chama menos atenção em cenas de furtividade.', 45],
  ['Pen drive selado', 2, 0.5, 'Imune a Energia; invade sistemas sem ser contaminado.', 45],
  ['Valete da Salvação', 1, 0.5, 'Aponta a melhor rota de fuga em alcance médio; sucesso numa ação de perseguição.', 45],
];

const paranormal: CatalogItem[] = PARANORMAL.map(([name, category, spaces, summary, page]) => ({
  id: `paranormal-${slugify(name)}`,
  name,
  kind: 'geral',
  category,
  spaces,
  details: 'Item paranormal',
  summary,
  page: SAH(page),
}));

// ---------------------------------------------------------------------------
// Itens amaldiçoados
// ---------------------------------------------------------------------------
/** [nome, elemento, categoria, espaços, resumo, página] */
type C = [string, string, number, number, string, number];

const CURSED: C[] = [
  ['Conector de membros', 'Sangue', 3, 1, 'Reconecta membro ou cabeça decepados há até 3 rodadas; 25% de o membro ganhar vida própria.', 57],
  ['Dose d’A Praga', 'Sangue', 3, 1, 'Ganha Arma de Sangue, Sangue de Ferro e Sangue Vivo na cena; depois Fortitude ou dano mental e Ódio Incontrolável.', 57],
  ['Mandíbula agonizante', 'Sangue', 2, 1, 'Arremessada, grita e encobre sons num raio de 30m; atrai criaturas de Sangue.', 57],
  ['Retalho tenebroso', 'Sangue', 2, 1, 'Máscara: faro, visão no escuro e +1 dano por dia de uso; vulnerável a Morte, –2O social e perde PV.', 58],
  ['Ampulheta do tempo sofrido', 'Morte', 2, 1, '5 PE: recebe na hora os benefícios de uma ação de interlúdio; recarrega com outra ação de interlúdio.', 58],
  ['Injeção de Lodo', 'Morte', 2, 0.5, 'Na cena: vulnerável a balístico e Energia, mas a próxima queda a 0 PV vira 1 PV.', 59],
  ['Instantâneo mortal', 'Morte', 2, 0.5, '1 PE ao procurar pistas ligadas à morte retratada: +O no teste.', 59],
  ['Projétil de Lodo, curto', 'Morte', 2, 1, 'Todo o dano da arma vira Morte; a arma se desfaz no fim da cena.', 59],
  ['Projétil de Lodo, longo', 'Morte', 3, 1, 'Todo o dano da arma vira Morte; a arma se desfaz no fim da cena.', 59],
  ['Rádio chiador', 'Morte', 1, 1, 'Chia perto de criaturas paranormais (alcance extremo), mas as atrai.', 59],
  ['Câmera obscura', 'Conhecimento', 3, 1, 'Câmera de aura com lente de revelação (+10 DT); quem falha sofre 6d6 de frio.', 59],
  ['Enxame fantasmagórico', 'Conhecimento', 3, 1, 'Manto que deixa invisível; 1 de dano mental por turno.', 60],
  ['Repositório do fracasso', 'Conhecimento', 2, 1, 'Ganha cargas com 1 natural de criaturas; carga recupera 1d4 PE (–1 Vontade cumulativo).', 60],
  ['Tábula do saber custoso', 'Conhecimento', 2, 1, 'Treinado em uma perícia por um teste; perde SAN igual ao atributo-chave.', 60],
  ['Arreio neural', 'Energia', 2, 1, 'Sofrer 5+ de eletricidade ou Energia recupera 1 PE (máx. 2× Vigor por dia).', 60],
  ['Centrifugador existencial', 'Energia', 3, 1, 'Ação padrão e 3 PE: turno adicional nesta rodada (Ocultismo ou perde atributos).', 60],
  ['Espelho refletor', 'Energia', 2, 1, 'Vê fora do ângulo (+O Percepção); sacrifique para refletir dano de Energia.', 61],
  ['Fuzil alheio', 'Energia', 4, 2, 'Fuzil de precisão com mira telescópica e laser, dano de Energia, sem munição.', 61],
  ['Primeira Adaga, A', 'Medo', 3, 1, 'Componente ritual com os 4 catalisadores e conjuração em 1 rodada; custa metade dos PV.', 61],
];

const cursed: CatalogItem[] = CURSED.map(([name, element, category, spaces, summary, page]) => ({
  id: `amaldicoado-${slugify(name)}`,
  name,
  kind: 'amaldicoado',
  category,
  spaces,
  details: `Item amaldiçoado · ${element}`,
  summary,
  page: SAH(page),
}));

export const SAH_ITEMS: CatalogItem[] = [...weapons, ...general, ...paranormal, ...cursed];

// ---------------------------------------------------------------------------
// Modificações
// ---------------------------------------------------------------------------
export const SAH_MODS: CatalogMod[] = [
  {
    id: 'mod-carregador-rapido',
    name: 'Carregador Rápido',
    targets: ['fogo'],
    page: SAH(39),
    summary: 'Recarrega como ação livre uma vez por rodada (bestas: cinco recargas livres). Para a regra de contagem de munição.',
  },
  {
    id: 'mod-bateria-potente',
    name: 'Bateria Potente',
    targets: ['acessorio'],
    page: SAH(39),
    summary: 'Objetos elétricos: dobra bateria e alcance da luz; taser causa 1d8, +5 DT e dobra os usos.',
  },
  {
    id: 'mod-lente-de-revelacao',
    name: 'Lente de Revelação',
    targets: ['acessorio'],
    element: 'Conhecimento',
    page: SAH(45),
    summary: 'Câmera de aura: vê invisíveis e incorpóreos; 1 PE para revelar uma criatura na cena (Vontade evita).',
  },
];

// ---------------------------------------------------------------------------
// Poderes paranormais
// ---------------------------------------------------------------------------
function pp(element: string, name: string, summary: string, affinity: string, extra: Partial<CatalogAbility> = {}): CatalogAbility {
  return { id: `paranormal-${slugify(name)}`, kind: 'paranormal', group: element, name, page: SAH(46), summary, affinity, ...extra };
}

export const SAH_PARANORMAL_POWERS: CatalogAbility[] = [
  pp('Sangue', 'Espreitar da Besta', '+5 em Furtividade; caçador em perseguição usa Furtividade; ações discretas sem penalidade.', 'O bônus sobe para +10.', {
    effect: ({ affinity }) => ({ skills: { furtividade: affinity ? 10 : 5 } }),
  }),
  pp('Sangue', 'Instintos Sanguinários', 'Visão no escuro e faro.', 'Não pode ser flanqueado nem fica desprevenido; +5 contra armadilhas.'),
  pp('Morte', 'Antecipar Vitalidade', 'Acumula cargas (até Vigor) para +O em testes; cada carga troca a cura de um sono.', 'Limite +2 cargas; perde 2 por sono.'),
  pp('Morte', 'Aura de Pavor', '2 PE e movimento: uma pessoa ou animal em alcance médio fica apavorado (Vontade reduz).', '+5 na DT e afeta quantos alvos quiser.'),
  pp('Conhecimento', 'Absorver Conhecimento', '1 PE e ação completa: pergunta a uma fonte escrita e obtém a resposta se ela estiver lá.', 'Rituais de Conhecimento de toque em 1 pessoa custam –1 PE.'),
  pp('Conhecimento', 'Apatia Herege', '2 PE: rola de novo um teste contra medo.', 'Decide depois do resultado e fica com o melhor.', { prereq: 'Conhecimento 1', page: SAH(47) }),
  pp('Energia', 'Conexão Empática', 'Ação completa e 2 PE: conversa com um objeto elétrico ligado.', '+5 em perícias de Intelecto ou Presença com o objeto.', { prereq: 'Energia 1', page: SAH(47) }),
  pp('Energia', 'Valer-se do Caos', '+O num teste; se falhar ou o dado extra der 5 ou menos, perde 1d4 SAN.', 'Só perde SAN com falha ou dado extra 1 ou 2.', { page: SAH(47) }),
];

// ---------------------------------------------------------------------------
// Rituais
// ---------------------------------------------------------------------------
type R = Omit<CatalogRitual, 'id' | 'page'> & { page: number };
const rit = (r: R): CatalogRitual => ({ ...r, id: `ritual-${slugify(r.name)}`, page: SAH(r.page) });

export const SAH_RITUALS: CatalogRitual[] = [
  // Sangue
  rit({ name: 'Esfolar', elements: ['Sangue'], circle: 1, execution: 'padrão', range: 'curto', target: '1 ser', duration: 'instantânea', resistance: 'Reflexos parcial', roll: '3d4+3', discente: 2, verdadeiro: 5, summary: 'Lâminas de sangue: 3d4+3 de corte e sangrando.', page: 48 }),
  rit({ name: 'Sede de Adrenalina', elements: ['Sangue'], circle: 2, execution: 'reação', range: 'pessoal', target: 'você', duration: 'instantânea', resistance: '', discente: 3, verdadeiro: 7, summary: 'Repete Acrobacia/Atletismo com Presença ou reduz 20 de dano de impacto (fica atordoado).', page: 49 }),
  rit({ name: 'Odor da Caçada', elements: ['Sangue'], circle: 3, execution: 'padrão', range: 'pessoal', target: 'você', duration: 'cena', resistance: '', discente: 4, verdadeiro: 9, summary: 'Faro e +5 em Atletismo em perseguições; depois sofre fome e sede.', page: 49 }),
  rit({ name: 'Martírio de Sangue', elements: ['Sangue'], circle: 4, execution: 'padrão', range: 'pessoal', target: 'você', duration: 'veja texto', resistance: '', discente: 5, summary: 'Vira uma besta (+10 em ataque, dano e Defesa, 30 PV temp.) e se perde para sempre no fim da cena.', page: 50 }),
  // Morte
  rit({ name: 'Apagar as Luzes', elements: ['Morte'], circle: 1, execution: 'padrão', range: 'pessoal', target: 'você', duration: 'instantânea', resistance: '', discente: 2, verdadeiro: 5, summary: 'Apaga as luzes em alcance curto e você ganha visão no escuro na cena.', page: 50 }),
  rit({ name: 'Língua Morta', elements: ['Morte'], circle: 2, execution: 'padrão', range: 'toque', target: '1 cadáver', duration: 'sustentada', resistance: '', discente: 3, verdadeiro: 7, summary: 'O cadáver responde uma pergunta por rodada (até 3) e depois vira criatura.', page: 51 }),
  rit({ name: 'Fedor Pútrido', elements: ['Morte'], circle: 3, execution: 'padrão', range: 'pessoal', target: 'você', duration: 'sustentada', resistance: '', discente: 4, verdadeiro: 9, summary: 'Parece um cadáver: +5 Furtividade, +10 para fingir de morto; 1d4 de dano por rodada.', page: 52 }),
  rit({ name: 'Singularidade Temporal', elements: ['Morte'], circle: 4, execution: 'padrão', range: 'curto', target: '1 objeto Médio', duration: 'instantânea', resistance: 'veja texto', discente: 5, verdadeiro: 10, summary: 'Envelhece um objeto até o estado mais decomposto possível.', page: 52 }),
  // Conhecimento
  rit({ name: 'Desfazer Sinapses', elements: ['Conhecimento'], circle: 1, execution: 'padrão', range: 'curto', target: '1 ser', duration: 'instantânea', resistance: 'Vontade parcial', roll: '2d6+2', discente: 2, verdadeiro: 5, summary: '2d6+2 de Conhecimento e frustrado por 1 rodada.', page: 53 }),
  rit({ name: 'Aurora da Verdade', elements: ['Conhecimento'], circle: 2, execution: 'padrão', range: 'curto', target: 'esfera de 3m', duration: 'sustentada', resistance: 'Vontade parcial', discente: 3, verdadeiro: 7, summary: 'Quem está na luz só fala a verdade e não consegue se esconder.', page: 53 }),
  rit({ name: 'Relembrar Fragmento', elements: ['Conhecimento'], circle: 3, execution: 'padrão', range: 'toque', target: '1 objeto', duration: 'instantânea', resistance: '', discente: 4, verdadeiro: 9, summary: 'Restaura um texto danificado enquanto você o toca.', page: 54 }),
  rit({ name: 'Pronunciar Sigilo', elements: ['Conhecimento'], circle: 4, execution: 'padrão', range: 'curto', target: '1 ser', duration: 'instantânea', resistance: 'Vontade parcial', discente: 5, verdadeiro: 10, summary: 'Escolha: atordoar (esquecer), cegar ou inexistir o alvo por algumas rodadas.', page: 54 }),
  // Energia
  rit({ name: 'Overclock', elements: ['Energia'], circle: 1, execution: 'reação', range: 'pessoal', target: 'você', duration: 'instantânea', resistance: '', discente: 2, verdadeiro: 5, summary: 'Após um teste de Tecnologia, força o aparelho num jogo de estátua; ele fica inutilizado.', page: 55 }),
  rit({ name: 'Tremeluzir', elements: ['Energia'], circle: 2, execution: 'padrão', range: 'pessoal', target: 'você', duration: 'sustentada', resistance: '', discente: 3, verdadeiro: 7, summary: 'Atravessa objetos sólidos (movimento, 25% de falha); 1d4 de Energia por rodada.', page: 55 }),
  rit({ name: 'Mutar', elements: ['Energia'], circle: 3, execution: 'padrão', range: 'pessoal', target: 'você', duration: 'cena', resistance: '', discente: 4, verdadeiro: 9, summary: 'Silêncio total: +10 Furtividade, mas você também não ouve.', page: 56 }),
  rit({ name: 'Milagre Ionizante', elements: ['Energia'], circle: 3, execution: 'completa', range: 'toque', target: '1 ser', duration: 'instantânea', resistance: '', summary: 'Cura uma condição, doença ou veneno; o alvo faz Fortitude DT 30 ou pega infectcídio.', page: 56 }),
];
