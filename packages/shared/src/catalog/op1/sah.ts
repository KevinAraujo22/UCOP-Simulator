import type { Op1ClassId } from '../../rules/systems';
import type { CatalogAbility, CatalogOrigin, CatalogTrail, EffectFn } from '../types';

/**
 * Conteúdo de Sobrevivendo ao Horror: origens, poderes de classe, poderes gerais e trilhas.
 * Apenas nomes, números e resumos próprios — o texto completo está no livro.
 */
const SAH = (page: number) => `Sobrevivendo ao Horror p. ${page}`;

export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Bônus de +2 na perícia (a parte de "treinamento" fica a cargo do jogador). */
const skill = (id: string, v = 2): EffectFn => () => ({ skills: { [id]: v } });

// ---------------------------------------------------------------------------
// Origens
// ---------------------------------------------------------------------------
function origin(
  id: string,
  name: string,
  skills: string[],
  page: number,
  power: { name: string; summary: string; cost?: string; effect?: EffectFn },
  skillsNote?: string,
): CatalogOrigin {
  return {
    id,
    name,
    skills,
    skillsNote,
    page: SAH(page),
    power: { id: `origem-${id}`, kind: 'origem', group: name, page: SAH(page), ...power },
  };
}

export const SAH_ORIGINS: CatalogOrigin[] = [
  origin('amigo-dos-animais', 'Amigo dos Animais', ['adestramento', 'percepcao'], 8, {
    name: 'Companheiro Animal',
    summary:
      'Entende animais e muda a atitude deles com Adestramento. Tem um animal aliado (+2 numa perícia; mais benefícios em NEX 35% e 70%). Se ele morrer, perde 10 de SAN permanente.',
  }),
  origin('astronauta', 'Astronauta', ['ciencias', 'fortitude'], 8, {
    name: 'Acostumado ao Extremo',
    cost: '1 PE',
    summary: 'Reduz em 5 um dano de fogo, frio ou mental gastando 1 PE (+1 PE a cada uso na mesma cena).',
  }),
  origin('chef-do-outro-lado', 'Chef do Outro Lado', ['ocultismo', 'profissao'], 9, {
    name: 'Fome do Outro Lado',
    summary:
      'Cozinha partes de criaturas paranormais (interlúdio, Profissão DT 15+O): o prato dá RD 10 contra o elemento da criatura até o fim da próxima cena, ou vulnerabilidade se falhar. Cada refeição custa 1 de SAN permanente.',
  }, 'Profissão (cozinheiro)'),
  origin('colegial', 'Colegial', ['atualidades', 'tecnologia'], 9, {
    name: 'Poder da Amizade',
    summary: 'Com seu melhor amigo em alcance médio e à vista, +2 em testes de perícia. Se ele morrer, perde PE até o fim da missão.',
  }),
  origin('cosplayer', 'Cosplayer', ['artes', 'vontade'], 9, {
    name: 'Não É Fantasia, É Cosplay!',
    summary: 'Faz disfarces com Artes no lugar de Enganação e recebe +2 em testes ligados ao cosplay que está vestindo.',
  }),
  origin('diplomata', 'Diplomata', ['atualidades', 'diplomacia'], 9, {
    name: 'Conexões',
    cost: '2 PE',
    summary: '+2 em Diplomacia. Contatando um NPC capaz, 10 min e 2 PE para trocar um teste da área dele por Diplomacia.',
    effect: skill('diplomacia'),
  }),
  origin('explorador', 'Explorador', ['fortitude', 'sobrevivencia'], 9, {
    name: 'Manual do Sobrevivente',
    cost: '2 PE',
    summary: '2 PE para +5 em testes contra armadilhas, clima, doenças, fome, sede, venenos e afins. Dorme bem em condições precárias.',
  }),
  origin('experimento', 'Experimento', ['atletismo', 'fortitude'], 9, {
    name: 'Mutação',
    summary: 'Resistência a dano 2 e +2 numa perícia de Força, Agilidade ou Vigor, mas –O em Diplomacia.',
  }),
  origin('fanatico-por-criaturas', 'Fanático por Criaturas', ['investigacao', 'ocultismo'], 10, {
    name: 'Conhecimento Oculto',
    summary: 'Identifica criaturas com Ocultismo a partir de pistas indiretas. Ao identificar uma, +2 em testes contra ela até o fim da missão.',
  }),
  origin('fotografo', 'Fotógrafo', ['artes', 'percepcao'], 10, {
    name: 'Através da Lente',
    cost: '2 PE',
    summary: '2 PE para +5 em Investigação ou Percepção olhando por uma câmera ou analisando fotos.',
  }),
  origin('inventor-paranormal', 'Inventor Paranormal', ['profissao', 'vontade'], 10, {
    name: 'Invenção Paranormal',
    summary:
      'Tem um invento que reproduz um ritual de 1º círculo sem custo de PE (Profissão DT 15, +5 por uso na missão; se falhar, enguiça até a manutenção).',
  }, 'Profissão (engenheiro)'),
  origin('jovem-mistico', 'Jovem Místico', ['ocultismo', 'religiao'], 11, {
    name: 'A Culpa é das Estrelas',
    cost: '1 PE',
    summary: 'No início da cena, 1 PE e 1d6: se sair seu número da sorte, +2 em perícias na cena; se não, ganha mais um número da sorte.',
  }),
  origin('legista-do-turno-da-noite', 'Legista do Turno da Noite', ['ciencias', 'medicina'], 11, {
    name: 'Luto Habitual',
    cost: '2 PE',
    summary: 'Metade do dano mental de cenas ligadas à rotina de um legista. 2 PE para +5 em Medicina (primeiros socorros ou necropsia).',
  }),
  origin('mateiro', 'Mateiro', ['percepcao', 'sobrevivencia'], 12, {
    name: 'Mapa Celeste',
    cost: '2 PE',
    summary: 'Vendo o céu, sabe as direções e não se perde. 2 PE para rolar de novo um teste de Sobrevivência. Dorme bem em condições precárias.',
  }),
  origin('mergulhador', 'Mergulhador', ['atletismo', 'fortitude'], 12, {
    name: 'Fôlego de Nadador',
    summary: '+5 PV, prende a respiração pelo dobro do Vigor em rodadas e nada no deslocamento normal.',
    effect: () => ({ pv: 5 }),
  }),
  origin('motorista', 'Motorista', ['pilotagem', 'reflexos'], 12, {
    name: 'Mãos no Volante',
    cost: '2 PE',
    summary: 'Sem penalidade de ataque em veículo em movimento; pilotando, 2 PE para +5 em Pilotagem ou resistência.',
  }),
  origin('nerd-entusiasta', 'Nerd Entusiasta', ['ciencias', 'tecnologia'], 12, {
    name: 'O Inteligentão',
    summary: 'A ação de interlúdio ler dá +1 dado extra (+2d6).',
  }),
  origin('psicologo', 'Psicólogo', ['intuicao', 'profissao'], 13, {
    name: 'Terapia',
    cost: '2 PE',
    summary: 'Usa Profissão (psicólogo) como Diplomacia. 1×/rodada, 2 PE para trocar uma resistência falha contra dano mental (sua ou de aliado próximo) por esse teste.',
  }, 'Profissão (psicólogo)'),
  origin('profetizado', 'Profetizado', ['vontade'], 13, {
    name: 'Luta ou Fuga',
    summary: 'Conhece a cena da própria morte. +2 em Vontade; quando surge uma referência à premonição, +2 PE temporários até o fim da cena.',
    effect: skill('vontade'),
  }, 'Vontade e mais uma ligada à premonição'),
  origin('reporter-investigativo', 'Repórter Investigativo', ['atualidades', 'investigacao'], 13, {
    name: 'Encontrar a Verdade',
    cost: '2 PE',
    summary: 'Usa Investigação no lugar de Diplomacia para persuadir e mudar atitude; 2 PE para +5 em Investigação.',
  }),
];

// ---------------------------------------------------------------------------
// Poderes de classe e poderes gerais
// ---------------------------------------------------------------------------
function power(group: string, page: number, name: string, summary: string, extra: Partial<CatalogAbility> = {}): CatalogAbility {
  return { id: `poder-${slugify(group)}-${slugify(name)}`, kind: 'poder', group, name, page: SAH(page), summary, ...extra };
}

export const SAH_CLASS_POWERS: CatalogAbility[] = [
  // Combatente
  power('combatente', 14, 'Apego Angustiado', 'Não fica inconsciente por estar morrendo, mas perde 2 de SAN a cada rodada que terminar assim.'),
  power('combatente', 14, 'Caminho para Forca', '1 PE para aumentar a ajuda ao sacrificar-se numa perseguição ou ao chamar atenção numa cena de furtividade.', { cost: '1 PE' }),
  power('combatente', 14, 'Ciente das Cicatrizes', 'Usa Luta ou Pontaria para achar pistas ligadas a armas ou ferimentos.', { prereq: 'Treinado em Luta ou Pontaria' }),
  power('combatente', 14, 'Correria Desesperada', '+3m de deslocamento e +O em perícias para fugir numa perseguição.'),
  power('combatente', 14, 'Engolir o Choro', 'Não sofre penalidades de condições em testes para fugir e de Furtividade.'),
  power('combatente', 14, 'Instinto de Fuga', 'Quando começa uma perseguição, +2 em todos os testes de perícia na cena.', { prereq: 'Treinado em Intuição' }),
  power('combatente', 14, 'Mochileiro', '+5 espaços de carga e pode usar uma vestimenta adicional.', { prereq: 'Vig 2', effect: () => ({ load: 5 }) }),
  power('combatente', 14, 'Paranoia Defensiva', '1×/cena, uma rodada e 3 PE: você e cada aliado escolhem +5 na Defesa contra o próximo ataque ou +5 num teste.', { cost: '3 PE' }),
  power('combatente', 15, 'Sacrificar os Joelhos', '1×/perseguição, 2 PE para passar automaticamente no esforço extra.', { cost: '2 PE', prereq: 'Treinado em Atletismo' }),
  power('combatente', 15, 'Sem Tempo, Irmão', '1×/cena de investigação, passa automaticamente ao facilitar a investigação, mas gera uma rolagem extra de evento.'),
  power('combatente', 15, 'Valentão', 'Usa Força no lugar de Presença em Intimidação; 1×/cena, 1 PE para assustar como ação livre.', { cost: '1 PE' }),
  // Especialista
  power('especialista', 22, 'Acolher o Terror', 'Pode se entregar ao medo uma vez adicional por sessão.'),
  power('especialista', 22, 'Contatos Oportunos', 'Ação de interlúdio para conseguir um aliado local até o fim da missão.', { prereq: 'Treinado em Crime' }),
  power('especialista', 22, 'Disfarce Sutil', '1 PE para se disfarçar como ação completa, sem kit (+5 se usar um).', { cost: '1 PE', prereq: 'Pre 2, treinado em Enganação' }),
  power('especialista', 22, 'Esconderijo Desesperado', 'Sem penalidade de Furtividade por se mover normalmente; ao se esconder numa cena de furtividade, a visibilidade cai em 2.'),
  power('especialista', 22, 'Especialista Diletante', 'Aprende um poder de outra classe (exceto de trilha ou paranormal).', { prereq: 'NEX 30%' }),
  power('especialista', 22, 'Flashback', 'Recebe o poder de uma origem que não seja a sua.'),
  power('especialista', 22, 'Leitura Fria', '1×/interlúdio, faz três perguntas pessoais sobre um NPC; cada uma não respondida dá 2 PE temporários.', { prereq: 'Treinado em Intuição' }),
  power('especialista', 22, 'Mãos Firmes', '2 PE para +O em Furtividade ao se esconder ou manipular objetos discretamente.', { cost: '2 PE', prereq: 'Treinado em Furtividade' }),
  power('especialista', 23, 'Plano de Fuga', 'Usa Intelecto para criar obstáculos numa perseguição; 1×/cena, 2 PE para passar automaticamente.', { cost: '2 PE' }),
  power('especialista', 23, 'Remoer Memórias', '1×/cena, 2 PE para trocar um teste de perícia de Int ou Pre por um teste de Intelecto DT 15.', { cost: '2 PE', prereq: 'Int 1' }),
  power('especialista', 23, 'Resistir à Pressão', '1×/investigação, 5 PE: +1 rodada de urgência e +2 em perícias para todos nessa rodada.', { cost: '5 PE', prereq: 'Treinado em Investigação' }),
  // Ocultista
  power('ocultista', 26, 'Deixe os Sussurros Guiarem', '1×/cena, 2 PE e uma rodada: +2 em perícias de investigação, mas perde 1 de SAN a cada falha.', { cost: '2 PE' }),
  power('ocultista', 26, 'Domínio Esotérico', 'Combina os efeitos de até dois catalisadores ritualísticos num ritual.', { prereq: 'Int 3' }),
  power('ocultista', 26, 'Estalos Macabros', '1 PE para usar Ocultismo ao distrair ou fintar (+5 contra pessoas e animais).', { cost: '1 PE' }),
  power('ocultista', 26, 'Minha Dor me Impulsiona', 'Ferido (5+ de dano), 1 PE para +1d6 em Acrobacia, Atletismo ou Furtividade.', { cost: '1 PE', prereq: 'Vig 2' }),
  power('ocultista', 26, 'Nos Olhos do Monstro', 'Uma rodada e 3 PE encarando uma criatura: +5 em testes contra ela (exceto ataque) na cena.', { cost: '3 PE' }),
  power('ocultista', 26, 'Olhar Sinistro', 'Usa Presença no lugar de Intelecto em Ocultismo, e Ocultismo para coagir.', { prereq: 'Pre 1' }),
  power('ocultista', 26, 'Sentido Premonitório', '3 PE (+1 PE por rodada): prevê uma rodada à frente fora de combate (eventos, urgência, ações de inimigos).', { cost: '3 PE' }),
  power('ocultista', 27, 'Sincronia Paranormal', 'Ação padrão e 2 PE (+1 PE/rodada): distribui O de bônus iguais à sua Presença entre aliados que sobreviveram ao paranormal com você.', {
    cost: '2 PE',
    prereq: 'Pre 2',
  }),
  power('ocultista', 27, 'Traçado Conjuratório', '1 PE e ação completa para traçar um símbolo: dentro dele, +2 em Ocultismo e resistências e +2 na DT dos seus rituais.', { cost: '1 PE' }),
];

const general = (name: string, prereq: string | undefined, summary: string, extra: Partial<CatalogAbility> = {}) =>
  power('Geral', 33, name, summary, { prereq, ...extra });

/** Poderes gerais: qualquer classe pode escolher no lugar de um poder de classe. */
export const SAH_GENERAL_POWERS: CatalogAbility[] = [
  general('Acrobático', 'Agi 2', 'Treinado em Acrobacia (ou +2). Terreno difícil não atrapalha seu deslocamento nem investidas.'),
  general('Ás do Volante', 'Agi 2', 'Treinado em Pilotagem (ou +2). 1×/rodada, teste de Pilotagem para evitar dano ao veículo que pilota.'),
  general('Atlético', 'For 2', 'Treinado em Atletismo (ou +2) e +3m de deslocamento.'),
  general('Atraente', 'Pre 2', '+5 em Artes, Diplomacia, Enganação e Intimidação contra quem se sente atraído por você.'),
  general('Dedos Ágeis', 'Agi 2', 'Treinado em Crime (ou +2). Arromba como ação padrão, furta como livre e sabota como completa.'),
  general('Detector de Mentiras', 'Pre 2', 'Treinado em Intuição (ou +2). Quem mente para você sofre –10 em Enganação.'),
  general('Especialista em Emergências', 'Int 2', 'Treinado em Medicina (ou +2). Aplica cicatrizantes e remédios como movimento e saca um como ação livre.'),
  general('Estigmado', undefined, 'Pode converter dano mental de medo em perda de PV.'),
  general('Foco em Perícia', 'Treinado na perícia', 'Escolha uma perícia (exceto Luta/Pontaria): rola +O nela. Pode escolher várias vezes.'),
  general('Informado', 'Int 2', 'Treinado em Atualidades (ou +2). Usa Atualidades no lugar de outras perícias para informações.'),
  general('Interrogador', 'For 2', 'Treinado em Intimidação (ou +2). Coage como ação padrão (1×/cena por pessoa).'),
  general('Inventário Organizado', 'Int 2', 'Soma o Intelecto no limite de carga; itens de 0,5 espaço ocupam 0,25.', {
    effect: ({ attrs }) => ({ load: attrs.int }),
  }),
  general('Mentiroso Nato', 'Pre 2', 'Treinado em Enganação (ou +2). Mentiras implausíveis só dão –O.'),
  general('Observador', 'Int 2', 'Treinado em Investigação (ou +2) e soma o Intelecto em Intuição.', {
    effect: ({ attrs }) => ({ skills: { intuicao: attrs.int } }),
  }),
  general('Pai de Pet', 'Pre 2', 'Treinado em Adestramento (ou +2). Tem um pet aliado que dá +2 em duas perícias.'),
  general('Palavras de Devoção', 'Pre 2', 'Treinado em Religião (ou +2). 1×/cena, 3 PE e ação completa: oração que dá RD mental 5 a até 2× Pre pessoas.'),
  general('Parceiro', 'Treinado em Diplomacia, NEX 30%', 'Tem um parceiro fiel que é um aliado do tipo escolhido.'),
  general('Pensamento Tático', 'Int 2', 'Treinado em Tática (ou +2). Ao analisar terreno, o grupo ganha uma ação de movimento extra no início do combate.'),
  general('Personalidade Esotérica', 'Int 2', '+3 PE e treinado em Ocultismo (ou +2).', { effect: () => ({ pe: 3 }) }),
  general('Persuasivo', 'Pre 2', 'Treinado em Diplomacia (ou +2). Pedidos custosos ou perigosos têm 5 a menos de penalidade.'),
  general('Pesquisador Científico', 'Int 2', 'Treinado em Ciências (ou +2). Usa Ciências para identificar criaturas e animais.'),
  general('Proativo', 'Agi 2', 'Treinado em Iniciativa (ou +2). Um 19 ou 20 na Iniciativa dá uma ação padrão extra no primeiro turno.'),
  general('Provisões de Emergência', undefined, '1×/missão, ação de interlúdio para buscar um esconderijo: novo equipamento como no início da missão.'),
  general('Racionalidade Inflexível', 'Int 3', 'Usa Intelecto no lugar de Presença em Vontade e para calcular PE.'),
  general('Rato de Computador', 'Int 2', 'Treinado em Tecnologia (ou +2). Hackear e afins como ação completa; 1×/investigação procura pistas no computador sem gastar rodada.'),
  general('Resposta Rápida', 'Agi 2', 'Treinado em Reflexos (ou +2). 2 PE para rolar de novo com Reflexos um teste falho para não ficar desprevenido.'),
  general('Sentidos Aguçados', 'Pre 2', 'Treinado em Percepção (ou +2). Não fica desprevenido contra quem não vê e rola de novo a chance de falha por camuflagem.'),
  general('Sobrevivencialista', 'Int 2', 'Treinado em Sobrevivência (ou +2). +2 contra clima; terreno difícil natural não atrapalha.'),
  general('Sorrateiro', 'Agi 2', 'Treinado em Furtividade (ou +2). Sem penalidade por se mover normalmente ou seguir alguém furtivamente.'),
  general('Talentoso', 'Pre 2', 'Treinado em Artes (ou +2). Ao impressionar, o bônus cresce +1 a cada 5 acima da DT.'),
  general('Teimosia Obstinada', 'Pre 2', 'Treinado em Vontade (ou +2). 2 PE para +5 em Vontade contra condições mentais ou mudança de atitude.'),
  general('Tenacidade', 'Vig 2', 'Treinado em Fortitude (ou +2). Morrendo mas consciente, teste de Fortitude (DT 20, +10 por teste) para sair da condição.'),
  general('Vitalidade Reforçada', 'Vig 2', '+1 PV por 5% de NEX e +2 em Fortitude.', {
    effect: ({ steps }) => ({ pv: steps, skills: { fortitude: 2 } }),
  }),
  general('Vontade Inabalável', 'Pre 2', '+1 PE por 10% de NEX e +2 em Vontade.', {
    effect: ({ steps }) => ({ pe: Math.floor(steps / 2), skills: { vontade: 2 } }),
  }),
];

// ---------------------------------------------------------------------------
// Trilhas
// ---------------------------------------------------------------------------
type TrailStep = [number, string, string, EffectFn?];

export function makeTrail(classId: Op1ClassId, id: string, name: string, page: string, summary: string, steps: TrailStep[]): CatalogTrail {
  return {
    id,
    name,
    classId,
    page,
    summary,
    abilities: steps.map(([nex, abName, abSummary, effect]) => ({
      id: `trilha-${id}-${nex}`,
      kind: 'trilha',
      group: name,
      name: abName,
      nex,
      page,
      summary: abSummary,
      effect,
    })),
  };
}

export const SAH_TRAILS: CatalogTrail[] = [
  makeTrail('combatente', 'agente-secreto', 'Agente Secreto', SAH(15), 'Agente governamental infiltrado: documentos, lábia e disfarces.', [
    [10, 'Carteirada', 'Treinado em Diplomacia ou Enganação (ou +2). Recebe documentos com privilégios jurídicos a cada missão.'],
    [40, 'O Sorriso', '+2 em Diplomacia e Enganação; 2 PE para rolar de novo uma falha nelas. 1×/cena, acalma a si mesmo com Diplomacia.', () => ({
      skills: { diplomacia: 2, enganacao: 2 },
    })],
    [65, 'Método Investigativo', '+1 rodada de urgência nas investigações; 2 PE (+2 por uso) para anular um evento de investigação.'],
    [99, 'Multifacetado', '1×/cena, 5 de SAN para ganhar até o fim da cena as habilidades até NEX 65% de outra trilha de combatente ou especialista.'],
  ]),
  makeTrail('combatente', 'cacador', 'Caçador', SAH(16), 'Rastreia e estuda criaturas para virar o predador.', [
    [10, 'Rastrear o Paranormal', 'Treinado em Sobrevivência (ou +2); usa-a para identificar criaturas e achar rastros paranormais.'],
    [40, 'Estudar Fraquezas', 'Ação de interlúdio com uma pista de um ser: descobre uma informação útil e +1 em testes contra ele por pista.'],
    [65, 'Atacar das Sombras', 'Menos penalidade de Furtividade ao se mover e atacar em silêncio; começa cenas de furtividade com visibilidade menor.'],
    [99, 'Estudar a Presa', 'Escolhe um tipo de ser como presa: +O em perícias, +1 na margem e no multiplicador de crítico e RD 5 contra ele.'],
  ]),
  makeTrail('combatente', 'monstruoso', 'Monstruoso', SAH(17), 'Entrega o corpo a uma Entidade; usa a progressão de NEX da regra opcional.', [
    [10, 'Ser Amaldiçoado', 'Treinado em Ocultismo (ou +2). Escolhe Sangue, Morte, Conhecimento ou Energia; com a etapa ritualística diária ganha RD 5 e efeitos do elemento (com penalidades); sem ela, sofre fome e sede.'],
    [40, 'Ser Macabro', 'A RD sobe para 10, a penalidade para –2O e o elemento dá novos efeitos.'],
    [65, 'Ser Assustador', 'A RD sobe para 15, Presença –1 permanente e mais efeitos do elemento.'],
    [99, 'Ser Aterrorizante', 'Efeitos permanentes, RD 20, passa a contar como criatura paranormal e recebe a transformação final do elemento.'],
  ]),
  makeTrail('especialista', 'bibliotecario', 'Bibliotecário', SAH(23), 'Conhecimento de livros como solução para tudo.', [
    [10, 'Conhecimento Prático', '2 PE para trocar o atributo-base de um teste (exceto Luta/Pontaria) por Intelecto.'],
    [40, 'Leitor Contumaz', 'O bônus da ação ler vira 1d8 e vale para qualquer perícia; 2 PE para +1 dado.'],
    [65, 'Rato de Biblioteca', '1×/cena, num lugar cheio de livros, ganha os efeitos de ler ou revisar caso.'],
    [99, 'A Força do Saber', 'Intelecto +1, soma o Intelecto nos PE e troca o atributo-base de uma perícia para Intelecto.', ({ attrs }) => ({ pe: attrs.int })],
  ]),
  makeTrail('especialista', 'perseverante', 'Perseverante', SAH(24), 'O último sobrevivente do filme de terror.', [
    [10, 'Soluções Improvisadas', '2 PE para rolar de novo um dos dados de um teste e ficar com o melhor.'],
    [40, 'Fuga Obstinada', '+O para fugir; como presa numa perseguição, aguenta 4 falhas.'],
    [65, 'Determinação Inquestionável', '1×/cena, 5 PE e ação padrão para remover uma condição de medo, mental ou de paralisia.'],
    [99, 'Só Mais um Passo...', '1×/rodada, 5 PE para ficar com 1 PV em vez de cair a 0 (não vale contra dano massivo).'],
  ]),
  makeTrail('especialista', 'muambeiro', 'Muambeiro', SAH(25), 'Produz ou encontra o equipamento certo.', [
    [10, 'Mascate', 'Treinado em Profissão (armeiro, engenheiro ou químico), +5 de carga e itens improvisados com DT –10.', () => ({ load: 5 })],
    [40, 'Fabricação Própria', 'Fabrica itens mundanos na metade do tempo.'],
    [65, 'Laboratório de Campo', 'Mais uma Profissão de fabricação (ou +5) e fabrica/conserta itens paranormais.'],
    [99, 'Achado Conveniente', 'Ação completa e 5 PE para "produzir" um item de até categoria III que funciona até o fim da cena.'],
  ]),
  makeTrail('ocultista', 'exorcista', 'Exorcista', SAH(27), 'A fé como escudo contra o Outro Lado.', [
    [10, 'Revelação do Mal', 'Treinado em Religião (ou +2); usa-a para achar traços paranormais e no lugar de Ocultismo.'],
    [40, 'Poder da Fé', 'Veterano em Religião (ou +O). 2 PE para repetir com Religião uma resistência falha.'],
    [65, 'Parareligiosidade', '+2 PE ao conjurar para somar o efeito de um catalisador ritualístico.'],
    [99, 'Chagas da Resistência', 'Quando a SAN chega a 0, gasta 10 PV para ficar com 1.'],
  ]),
  makeTrail('ocultista', 'possuido', 'Possuído', SAH(28), 'Uma Entidade cresce dentro de você.', [
    [10, 'Poder Não Desejado', 'Novos poderes de ocultista viram Transcender; ganha pontos de possessão (3 + 2 por Transcender) que curam 10 PV ou 2 PE cada.'],
    [40, 'As Sombras Dentro de Mim', 'Recupera 2 PP por noite de sono; 2 PE para +O em Acrobacia, Atletismo e Furtividade por uma rodada.'],
    [65, 'Ele Me Ensina', 'Transcender ou o primeiro poder de outra trilha de ocultista.'],
    [99, 'Tornamo-nos Um', 'Recebe um presente conforme a afinidade: cura massiva (Sangue), turno extra (Morte), poder temporário (Conhecimento) ou teleporte (Energia).'],
  ]),
  makeTrail('ocultista', 'parapsicologo', 'Parapsicólogo', SAH(29), 'Usa o paranormal para curar a mente. Exige Profissão (psicólogo).', [
    [10, 'Terapia', 'Usa Profissão (psicólogo) como Diplomacia e substitui resistências falhas contra dano mental (2 PE).'],
    [40, 'Palavras-chave', 'Ao acalmar, gasta PE (até o limite) para devolver 1 de SAN (ou PD) por PE.'],
    [65, 'Reprogramação Mental', '5 PE e interlúdio: uma pessoa ganha um poder geral, de classe ou 1º de outra trilha até o próximo interlúdio.'],
    [99, 'A Sanidade Está Lá Fora', 'Ação de movimento e 5 PE para remover todas as condições de medo e mentais de alguém adjacente.'],
  ]),
];
