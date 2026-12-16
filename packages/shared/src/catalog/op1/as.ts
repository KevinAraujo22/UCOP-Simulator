import type { Op1ClassId } from '../../rules/systems';
import type { CatalogMod } from './mods';
import { makeTrail, slugify } from './sah';
import type { CatalogAbility, CatalogItem, CatalogOrigin, CatalogRitual, CatalogTrail, EffectFn } from '../types';

/**
 * Opções de jogador dos Arquivos Secretos (#01 a #07, #09 e #11): origens, poderes,
 * trilhas, rituais, itens e modificações. Apenas nomes, números e resumos próprios —
 * o texto completo está em cada edição.
 */
const AS = (n: number, page: number) => `Arquivos Secretos #${String(n).padStart(2, '0')} p. ${page}`;

// ---------------------------------------------------------------------------
// Origens
// ---------------------------------------------------------------------------
function origin(n: number, page: number, name: string, skills: string[], power: string, summary: string, skillsNote?: string, effect?: EffectFn): CatalogOrigin {
  const id = slugify(name);
  return {
    id,
    name,
    skills,
    skillsNote,
    page: AS(n, page),
    power: { id: `origem-${id}`, kind: 'origem', group: name, name: power, page: AS(n, page), summary, effect },
  };
}

export const AS_ORIGINS: CatalogOrigin[] = [
  origin(1, 43, 'Ferido por Ritual', ['ocultismo'], 'Mácula Ritualística', 'Aprende um ritual de 1º círculo do elemento e o conjura de graça 1×/cena; –O contra efeitos desse elemento.', 'Mais Fortitude (Sangue), Vontade (Morte ou Conhecimento) ou Reflexos (Energia).'),
  origin(1, 44, 'Transtornado Arrependido', ['luta', 'ocultismo'], 'Sofrimento de Sangue', 'RD 2 mental (+1 a cada dois rituais/poderes de Sangue); descanso sempre uma categoria pior.'),
  origin(4, 63, 'Caçador de Recompensas', ['crime', 'investigacao'], 'Quem Não Arrisca, Não Petisca', '+2 contra condições mentais e de medo; ao falhar nelas, +O no próximo teste da cena.'),
  origin(4, 63, 'Influencer Paranormal', ['enganacao', 'tecnologia'], 'Registrar o Paranormal', '2 PE: registra criatura ou ritual; no interlúdio vira +5 para identificar a criatura ou conjura o ritual até o próximo interlúdio.', undefined),
  origin(5, 51, 'Ufólogo', ['ciencias', 'ocultismo'], 'Minha Teoria Absurda', 'No interlúdio apresenta teorias: 1d4+1 PE temporários; teoria correta dá +1 PE máximo no fim da missão.'),
  origin(5, 51, 'Funcionário de Beira de Estrada', ['fortitude', 'intuicao'], 'Turno Invertido', '1×/missão recebe os benefícios de dormir sem dormir; +2 contra efeitos de inconsciência.'),
  origin(6, 66, 'Cientista Ex-Panacea', ['atualidades', 'ciencias'], 'Existe uma Explicação', '2 PE: usa Ciências no lugar de Ocultismo.'),
  origin(6, 66, 'Cobaia Sobrevivente', ['fortitude', 'vontade'], 'Forças para Enfrentar', 'Fica abalado perto do seu trauma, mas 2 PE dá imunidade a medo na cena.'),
  origin(6, 66, 'Segurança Ex-Panacea', ['luta', 'pontaria'], 'Técnicas de Contenção', '2 PE: +5 num teste de manobra de combate.'),
  origin(7, 79, 'Exorcizado', ['fortitude', 'ocultismo'], 'O Que Restou', 'RD 10 contra um elemento (exceto Medo); perde 3 SAN no primeiro contato da cena com ele.'),
  origin(7, 79, 'Sensitivo Rebelde', ['intuicao', 'vontade'], 'Sussurros e Vultos', 'Perde 2 SAN para +5 em Diplomacia, Enganação, Intimidação ou Intuição.'),
  origin(9, 38, 'Veterano de Conflito Armado', ['luta', 'pontaria'], 'Full Metal Jacket', '2 PE: ignora uma penalidade num teste de Luta ou Pontaria.'),
  origin(9, 38, 'Treinado pela Hell Hunters', [], 'Treinamento com Arsenal', 'Proficiência com armas táticas e proteções leves (ou o próximo nível se já tiver).', 'Luta e Fortitude, ou Pontaria e Reflexos.'),
  origin(11, 62, 'Gaudério Abutre', ['luta', 'pilotagem'], 'Fraternidade Gaudéria', '1 PE: troca de lugar com aliado adjacente atacado e vira o alvo; +2 no ataque contra o agressor.'),
  origin(11, 110, 'Carancho do Asfalto', ['luta', 'pilotagem'], 'Sempre Vigilantes, Sempre Juntos', 'Sem penalidades por estar em veículo; 2 PE: +5 em Percepção ou Intuição (dobra numa moto).'),
  origin(11, 110, 'Ex-Carcaça Vermelha', ['luta', 'pilotagem'], 'Metal e Sangue', 'Perde 2 SAN permanentes e ganha Carcaça Protetora (PV temporários) ou Corrente do Mal (puxa e derruba).'),
];

// ---------------------------------------------------------------------------
// Poderes de classe e gerais
// ---------------------------------------------------------------------------
type P = [group: string, n: number, page: number, name: string, summary: string, prereq?: string, effect?: EffectFn];
const power = ([group, n, page, name, summary, prereq, effect]: P): CatalogAbility => ({
  id: `poder-${slugify(group)}-${slugify(name)}`,
  kind: 'poder',
  group,
  name,
  page: AS(n, page),
  summary,
  prereq,
  effect,
});

const POWERS: P[] = [
  // #01
  ['ocultista', 1, 45, 'Ritual Intenso', 'Soma Presença no dano e na cura dos seus rituais.', 'Pre 2'],
  ['ocultista', 1, 45, 'Saúde Sobrenatural', '1×/cena, movimento e 3 PE: PV temporários = Presença × 10.', 'Int 2, Pre 2, conjurar ritual de 1º círculo'],
  ['ocultista', 1, 45, 'Acostumado à Maldição de <Elemento>', 'Não perde SAN ao falhar no preço de itens amaldiçoados do elemento.', 'Int 2, ritual de 2º círculo do elemento'],
  ['ocultista', 1, 45, 'Reter Ritual de Combate', 'Muda para cena a duração de rituais retidos (regra opcional Reter Ritual).', 'Int 2, ritual de 1º círculo'],
  ['Geral', 1, 46, '<Habilidade> Aprimorada', '+2 na DT de uma habilidade ou ritual (duas vezes: +5).'],
  ['Geral', 1, 46, 'Instintos Urbanos', 'Treinado em Crime (ou +2); Crime DT 20 acha rota de fuga: movimento extra e +2 Defesa.', 'Agi 2'],
  ['Geral', 1, 47, 'Cicatrizes Expostas', 'Expor a cicatriz: +1d8 de dano, mas –O em Vontade e testes de calma.', 'Ter cicatrizes'],
  ['Geral', 1, 47, 'Curiosidade Oculta', 'Treinado em Ocultismo (ou +2); 2 PE: usa Ocultismo no lugar de Vontade.', 'Int 2'],
  ['Geral', 1, 47, 'Especialista Exotérico', 'Combina até três catalisadores diferentes num ritual.', 'Int 3, ritual de 2º círculo, Domínio Esotérico'],
  // #02
  ['Geral', 2, 41, 'Revidar Violento', 'Uma segunda reação de defesa na rodada, se for contra-ataque.', 'For 2 ou Agi 2'],
  ['combatente', 2, 41, 'Predador Perfeito', '1×/rodada, 5 PE: ação padrão extra para causar dano.', 'Veterano em Luta ou Pontaria e Sobrevivência'],
  ['Geral', 2, 47, 'Corpo Fechado', 'Uma segunda reação de defesa na rodada, se for bloqueio.', 'Vig 2'],
  ['combatente', 2, 47, 'Golpes de Arena', 'Ao acertar corpo a corpo, 2 PE: ataque ou manobra extra no mesmo alvo.', 'Treinado em Luta'],
  ['Geral', 2, 53, 'Esquiva Tática', 'Uma segunda reação de defesa na rodada, se for esquiva.', 'Agi 2'],
  ['especialista', 2, 53, 'Assassinato Furtivo', '+1d6 no Ataque Furtivo; 2 PE muda os dados furtivos para d8.', 'Ataque Furtivo'],
  ['Geral', 2, 59, 'Palpite Confiante', '1 PE: soma Intelecto num teste de Intelecto ou Presença.', 'Int 2'],
  ['especialista', 2, 59, 'Especialista em Matar', '2 PE: +4 em ataque ou dano; mais PE e bônus conforme o NEX.', 'For 2 ou Agi 2, treinado em Luta ou Pontaria'],
  ['Geral', 2, 71, 'Especialista em Correntes', 'Prende itens ao corpo com correntes (não podem ser desarmados); +2 em manobras com correntes.', 'Agi 2'],
  ['Geral', 2, 71, 'Especialista em Correntes (puxão)', 'Ao acertar com corrente, 2 PE puxa o alvo para perto; afastar-se dá –O nos ataques dele.', 'For 2 ou Agi 2, treinado em Luta'],
  ['Geral', 2, 75, 'Prática com Materiais Ritualísticos', 'Sem –O ao usar materiais na Conjuração Complexa.', 'Int 2, treinado em Ocultismo, conjurar rituais'],
  ['ocultista', 2, 75, 'Dominar Habilidade Ritualística', 'Aprende uma habilidade de trilha de ocultista do seu NEX (até três vezes).', 'Int 3, treinado em Ocultismo, conjurar rituais'],
  ['Geral', 2, 79, 'Estágio Terminal', 'Machucado, 1×/rodada, 2 PE: ação de movimento extra.', 'Agi 2'],
  ['Geral', 2, 79, 'Kian Vai Nos Salvar', 'Com fé envolvida, conjura um ritual de Conhecimento de até 3º círculo na cena.', 'Pre 2, conjurar rituais'],
  ['Geral', 2, 79, 'Tratamento de Emergência', '2 PE: 2d10+10 PV temporários num ser; quando acabam, fica fraco.', 'Int 2, treinado em Medicina'],
  ['Geral', 2, 83, 'Arte da Música Macabra', '2 PE: o próximo ataque de um ser ganha +5 dano, +2 ameaça, +5 ataque ou +9m.'],
  ['Geral', 2, 83, 'Sintonização Mental com Arma', 'No interlúdio, 3 PE: a arma usa outro atributo no ataque e dano.', 'Int 2 ou Pre 2, treinado em Ocultismo, conjurar rituais'],
  ['Geral', 2, 83, 'Sintonização Mental com Proteção', 'No interlúdio, 3 PE: a proteção usa outro atributo na Defesa.', 'Int 2 ou Pre 2, treinado em Ocultismo, conjurar rituais'],
  ['Geral', 2, 87, 'Movimentação Tática', '1 PE: dobra o deslocamento indo para cobertura ou inimigo.', 'For 2, treinado em Atletismo e Tática'],
  ['Geral', 2, 87, 'Sentido Tático', 'Imune a desprevenido; 2 PE: quem você fere falha em Furtividade contra você.', 'Pre 2, treinado em Percepção e Tática'],
  ['combatente', 2, 87, 'Marteladas', 'Ação completa e 3 PE: três ataques desarmados somados como um só dano.', 'For 2, treinado em Luta, Artista Marcial'],
  ['ocultista', 2, 93, 'Liturgia de Fortalecimento Ritualístico', 'No interlúdio, 2 PE: +2 na DT de um ritual até o próximo interlúdio.', 'Int 2, Pre 2'],
  // #03
  ['combatente', 3, 108, 'Guardião da Tropa', 'Reação e 2 PE: sofre o ataque no lugar de um aliado adjacente; se não for afetado, recupera 1 SAN.', 'Ataque Especial, Casca Grossa'],
  ['combatente', 3, 108, 'Ambidestria', 'Com duas armas (uma leve), ataca com as duas sofrendo –O.', 'For 2 ou Agi 2, treinado em Luta'],
  ['combatente', 3, 108, 'Vitalidade Sofrida', 'PV iniciais 24+Vig e 6+Vig por NEX (aplicado automaticamente).', 'Ataque Especial', ({ steps }) => ({ pv: 4 + 2 * Math.max(0, steps - 1) })],
  ['ocultista', 3, 108, 'Flagelo Bem Aproveitado', 'Poder do Flagelo passa a custar 1 PV por PE.', 'Escolhido pelo Outro Lado, Poder do Flagelo'],
  ['ocultista', 3, 108, 'Recuperação Flagelante', 'Recupera por outros meios os PV gastos com Poder do Flagelo (1×/interlúdio).', 'Escolhido pelo Outro Lado, Poder do Flagelo'],
  ['Geral', 3, 109, 'Entrada Triunfal', '1×/sessão anuncia a chegada: +O no primeiro teste no ambiente (ou passa a um aliado).', 'Pre 2'],
  ['Geral', 3, 109, 'Papinho Sedutor', '1 PE: +5 em teste de Presença para seduzir; o alvo fica apaixonado.', 'Pre 2'],
  // #04
  ['combatente', 4, 64, 'Chuva de Balas', 'Munição dura o dobro; rajadas causam mais dois dados de dano.'],
  ['combatente', 4, 64, 'Combatente Esforçado', '+1 PE por NEX (aplicado automaticamente).', 'For 3 ou Vig 3', ({ steps }) => ({ pe: steps })],
  ['combatente', 4, 64, 'Treinamento Militarizado', 'Exercita-se de graça no interlúdio; bônus vira +1d8 (também em dano).'],
  ['especialista', 4, 65, 'Análise Conturbada', 'Teorias sombrias: quem ouvir ganha 1d6 em Int/Pre e perde o mesmo em SAN.'],
  ['especialista', 4, 65, 'Profissão Perigo', 'Ação completa e 4 PE: troca um item por um item operacional equivalente (3×/missão).'],
  ['especialista', 4, 65, 'Quase Novo', 'Manutenção dá +10 PV ao item e uma modificação temporária.'],
  ['ocultista', 4, 65, 'Explorador da Névoa', '2 PE: sente a Membrana; se danificada, perde 1 SAN e rituais custam –1 PE.'],
  ['ocultista', 4, 65, 'Sinestesia Paranormal', 'Em Membrana danificada, perde 1d6 SAN e troca os atributos de dois pares de perícias.'],
  ['ocultista', 4, 66, 'Terrores Noturnos', 'Ao dormir, 50%: pesadelo (–1d4 SAN) mas usa um poder ou ritual extra até o próximo interlúdio.'],
  ['ocultista', 4, 66, 'Gororoba', 'Alimenta-se no interlúdio sem gastar ação nem precisar de comida.'],
  ['Geral', 4, 66, 'Ruído Branco', '+1d6 em Investigação e Percepção em ambiente movimentado; 1 PE para ouvir uma conversa útil.', 'Int 3'],
  ['Geral', 4, 66, 'Uma Última Olhada', '2 PE: +1 rodada na cena de investigação.'],
  // #05
  ['combatente', 5, 55, 'Aura de Confiança', 'Aliados em 18m: +5 em Iniciativa e contra presença perturbadora.'],
  ['combatente', 5, 55, 'Fôlego de Emergência', '1×/cena machucado: movimento para recuperar 2d8+Vig PV ou 1d8+Vig PE.'],
  ['combatente', 5, 55, 'Parede de Carne', 'Aliados adjacentes recebem cobertura leve (+5 Defesa).', 'Vig 3 ou For 3'],
  ['especialista', 5, 55, 'Adepto do Escuro', 'Ignora camuflagem por escuridão; +5 em Investigação e Percepção na penumbra.'],
  ['especialista', 5, 55, 'Saudosista Hi-Tech', '+5 em Tecnologia com aparelhos antigos e para consertar; ação extra no hacking.'],
  ['especialista', 5, 55, 'Treinado nas Telas', '1 PE: soma Intelecto em Iniciativa ou Reflexos.'],
  ['especialista', 5, 56, 'Catálogo de Criaturas Ambulante', 'Identifica criaturas com ação de movimento, até por vestígios.', 'Identificação Paranormal'],
  ['ocultista', 5, 56, 'Meditação Ocultista', 'Nova ação de interlúdio: recupera PE (2× o limite de PE, conforme a condição).'],
  ['ocultista', 5, 56, 'Ruído de Comunicação', 'Reação e 3 PE: inverte um bônus/penalidade em dados de um ser em alcance curto.'],
  ['Geral', 5, 56, 'Apaixonado por Veículos', 'Treinado em Pilotagem (ou +2); +O para proteger o veículo.', 'Agi 2'],
  ['Geral', 5, 56, 'Desafiar o Ego', 'Reação e 1 PE: o ataque do aliado causa +Presença de dano (erro devolve o PE).', 'Pre 2'],
  ['Geral', 5, 56, 'Direção Defensiva', 'Treinado em Pilotagem (ou +2); dirigindo, todos no veículo ganham +2 Defesa e resistências.'],
  // #06
  ['combatente', 6, 67, 'Análise Combativa', '+5 com Ciente das Cicatrizes e +2 contra ameaças já analisadas.', 'Ciente das Cicatrizes'],
  ['combatente', 6, 67, 'Especialista em Proteção Leve', 'Com proteção leve: +2 na Defesa e em Reflexos.'],
  ['especialista', 6, 68, 'Médico da Salvação', 'Paramédico usa d12; 3 PE para usá-lo como movimento.', 'Paramédico'],
  ['especialista', 6, 68, 'Resgatar da Morte', '2 PE: sucesso automático em primeiros socorros (1×/cena por ser).', 'Veterano em Medicina'],
  ['especialista', 6, 68, 'Veterano da Equipe de Trauma', 'Equipe de Trauma remove até três condições.', 'Paramédico, Equipe de Trauma'],
  ['especialista', 6, 68, 'Doutor em Emergências', 'Cura de itens aplicados por você +1d8; +5 em tratamento e +10 no teste do paciente.', 'Especialista em Emergências'],
  ['especialista', 6, 68, 'Farmacêutico de Campo', 'No interlúdio com kit de medicina, cria cicatrizantes ou medicamentos com PE.', 'Treinado em Medicina e Profissão (químico)'],
  ['ocultista', 6, 69, 'Barreira do Oculto', 'Ao conjurar ritual do elemento, 1 PE por +2 de Defesa por 1 rodada.', 'Especialista em Elemento, NEX 30%'],
  ['ocultista', 6, 69, 'Grão-Mestre em Elemento', '1 PE ao conjurar: efeito extra do elemento num aliado ou inimigo.', 'Mestre em Elemento, NEX 60%'],
  ['Geral', 6, 70, 'Adaptação Climática', '+2 em Fortitude e sem dano por clima extremo.', 'Vig 2', () => ({ skills: { fortitude: 2 } })],
  ['Geral', 6, 70, 'Especialista em Armas Improvisadas', 'Sem penalidade com armas improvisadas e +1 dado de dano.', 'For 2 ou Agi 2, treinado em Luta'],
  ['Geral', 6, 70, 'Muito Sorrateiro', 'Visibilidade inicial –1d4 em furtividade e +3 em Furtividade.', 'Sorrateiro', () => ({ skills: { furtividade: 3 } })],
  // #09
  ['combatente', 9, 39, 'Municiador Ambulante', 'Ação de interlúdio municiar: pacotes de munição que não ocupam espaço.', 'Int 2'],
  ['combatente', 9, 39, 'Ripostar Ousado', 'Reação de defesa e 2 PE: +5 Defesa e contra-ataque com +5 se ele errar.', 'Agi 2, treinado em Luta'],
  ['combatente', 9, 39, 'Tiro Intuitivo', 'Sem mirar: +2 na margem de ameaça; 2 PE: +1 multiplicador e ignora 10 de RD.', 'Veterano em Pontaria'],
  ['combatente', 9, 39, 'Tática de Abordagem', 'Interlúdio: plano com Tática DT 25 rende dados de tática (d6) para testes, dano e cura.', 'Int 1, veterano em Tática'],
];

export const AS_CLASS_POWERS: CatalogAbility[] = POWERS.map(power);

// ---------------------------------------------------------------------------
// Poderes paranormais
// ---------------------------------------------------------------------------
type PP = [element: string, n: number, page: number, name: string, summary: string, affinity: string, prereq?: string, effect?: EffectFn];
const pp = ([group, n, page, name, summary, affinity, prereq, effect]: PP): CatalogAbility => ({
  id: `paranormal-${slugify(name)}`,
  kind: 'paranormal',
  group,
  name,
  page: AS(n, page),
  summary,
  affinity,
  prereq,
  effect,
});

export const AS_PARANORMAL_POWERS: CatalogAbility[] = ([
  ['Sangue', 1, 47, 'Ferro Maculado', 'Movimento e 2 PV: um projétil causa +1d6 de Sangue.', 'O dano vira +1d8.'],
  ['Sangue', 1, 47, 'Placas Sanguinolentas', 'Ao conjurar ritual de Sangue, +círculo na Defesa até o próximo turno.', 'Bônus = círculo +2.', 'Conjurar ritual de Sangue'],
  ['Sangue', 1, 47, 'Sangue Corrosivo', 'Movimento e 1 PE: quem o fere adjacente sofre 1d10 de Sangue na cena.', 'O dano vira 2d10.'],
  ['Sangue', 1, 48, 'Sangue Prazeroso', 'Machucado: RD 5.', 'Machucado: também +20 PV temporários 1×/cena.', 'Sangue 1'],
  ['Sangue', 2, 41, 'Predador de Sangue', 'Ação padrão e 3 PE: memoriza o odor de uma vítima, +O para rastrear, perceber e atacar.', 'Até três vítimas ao mesmo tempo.'],
  ['Energia', 2, 47, 'Pressão Atmosférica', 'Acerto corpo a corpo em agarrado, 3 PE: +1d10 de Energia e atordoado (Fortitude evita).', 'O alvo também fica caído e sangrando.'],
  ['Conhecimento', 2, 53, 'Zona dos Sussurros', 'Ação completa e 3 PE: marca uma área com +5 no ataque e Furtividade sem penalidade.', 'Rola de novo 1 e 2 no dano contra desprevenidos ou flanqueados.'],
  ['Morte', 2, 59, 'Disparo da Morte', '3 PE antes de atirar: +2 na margem de ameaça.', 'Ignora cobertura e 10 de RD.'],
  ['Sangue', 2, 93, 'Engolir Sangue', 'Ação completa: come carne humana para curar 2d8+2 PV e perde 1d4 SAN.', 'A cura vira 4d8+4.'],
  ['Energia', 3, 109, 'Instrumento Elétrico de Combate', 'Um instrumento vira arma de Energia (2d8, Artes no ataque, Presença no dano, alcance curto).', 'Atinge todos os alvos escolhidos em alcance curto.'],
  ['Conhecimento', 3, 109, 'Conhecimento de Direção Precognitiva', '+5 em Percepção ou Sobrevivência para se orientar até um lugar.', 'O bônus vira +10.'],
  ['Energia', 4, 67, 'Foco Gravitacional', '2 PE: voo 9m até o fim do turno; usos repetidos podem falhar (10% cumulativo).', 'A chance cumulativa cai para 5%.'],
  ['Energia', 4, 67, 'Sobrepor Imprevisível', 'Reação no início da rodada: rola 1d20 e soma (par) ou subtrai (ímpar) da iniciativa.', 'Rola 2d20 e escolhe.'],
  ['Energia', 4, 67, 'Traço de Inconsistência', 'Reação e 2 PE: esconde sua identidade em fotos e vídeos.', 'Nunca aparece em imagens digitais e a voz sai distorcida.'],
  ['Energia', 5, 57, 'Ácido Corrosivo', '1 PE: +2 no ataque e +5 no dano desarmado (químico) na cena; arma comum é destruída.', 'Bônus +4 e +10.', 'Energia 1'],
  ['Conhecimento', 5, 57, 'Dead Man Switch', 'Machucado: um alvo recebe seu treino em uma perícia.', 'Até três alvos e mais uma perícia; dura a missão se você morrer.'],
  ['Conhecimento', 5, 57, 'Paralinguística Ampliada', '+5 para decifrar linguagens do Outro Lado e aprende Compreensão Paranormal.', '+10 e sempre sob Compreensão Paranormal verdadeira.'],
  ['Morte', 6, 71, 'Escudo Espiral Temporal', 'Reação e 2 PE: RD 20 contra projétil ou RD 10 contra arma corpo a corpo, que envelhece.', 'Várias vezes por rodada e dano químico 20.', 'Morte 2'],
  ['Morte', 6, 71, 'Grilhões de Lodo', '2 PE: área de 9m com 3d6 de Morte e lentidão (Fortitude reduz).', 'Dano 6d6 e enredado.'],
  ['Energia', 6, 71, 'Salto de Dados', 'Marca um símbolo; 3 PE depois volta ao estado daquele momento, mas perde a memória.', 'O símbolo dura 1 ano.', 'Energia 2'],
] as PP[]).map(pp);

// ---------------------------------------------------------------------------
// Trilhas
// ---------------------------------------------------------------------------
const trail = (classId: Op1ClassId, n: number, page: number, name: string, summary: string, steps: [number, string, string][], id = slugify(name)): CatalogTrail =>
  makeTrail(classId, id, name, AS(n, page), summary, steps);

export const AS_TRAILS: CatalogTrail[] = [
  trail('ocultista', 1, 45, 'Maledictólogo', 'Estuda, transfere e reproduz maldições de itens amaldiçoados.', [
    [10, 'Identificação Macabra', '1 PE: +1d10 para identificar item amaldiçoado ou ritual; identificar item rápido só dá –O.'],
    [40, 'Compreensão de Maldições', 'Interlúdio e 3 PE: aprende o ritual do item ou transfere as maldições (até para uma tatuagem).'],
    [65, 'Reproduzir Maldição', 'Memoriza maldições e as aplica num item até o fim da missão (Ocultismo, perde SAN).'],
    [99, 'Maldição Suprema', 'Ao reproduzir maldições, o item conta três categorias a menos.'],
  ]),
  trail('combatente', 3, 118, 'Combatente Performático', 'Luta como espetáculo em sincronia com a trupe (trilha geral: serve às três classes).', [
    [10, 'Ensaio', 'Ação de interlúdio ensaiar: +1 na margem de ameaça (cresce com o NEX), também para quem ensaiar junto.'],
    [40, 'Frase de Efeito', '2 PE num crítico seu ou de aliado: multiplicador vira sua Presença (ou +1).'],
    [65, 'Mosh Pit', 'Cercando um alvo, todos ganham +1d6 de dano por aliado em volta (até +5d6).'],
    [99, 'Ritmo Contagiante', 'Você e aliados em alcance médio ganham +5 Defesa no combate (+1 a cada crítico).'],
  ]),
  trail('especialista', 4, 69, 'Granadeiro Blaster', 'Nerd de explosivos que fabrica as próprias granadas.', [
    [10, 'Meus Bebês', 'Treinado em Profissão (químico) ou +5; começa a missão com explosivos autorais (1 categoria menor).'],
    [40, 'O Calor do Momento', '1×/cena cria um explosivo autoral com PE; usa granadas 40mm como arremessáveis.'],
    [65, 'Fogo Amigo', 'Recebe Perito em Explosivos (ou melhora) e +6m de área nos seus explosivos.'],
    [99, 'Memória Muscular', 'Saca explosivos como ação livre, 4 PE para usá-los como movimento, e o dano dobra.'],
  ]),
  trail('ocultista', 5, 57, 'Criptologista do Oculto', 'Domina selos e linguagens usados para falar com o Outro Lado.', [
    [10, 'Método Intuitivo', 'Recebe Criar Selo e cria 2 selos por interlúdio (+1 por habilidade da trilha).'],
    [40, 'Caligrafia Eficiente', 'Usar seus selos fica mais fácil; +5 para identificar rituais.'],
    [65, 'Decifrar à Distância', 'Usa selos em alcance curto só de lê-los; +5 para decifrar sigilos.'],
    [99, 'Selo Supremo', 'Selos dispensam testes, ganham +5 DT, +3 dados de dano e formas avançadas de graça.'],
  ]),
  trail('especialista', 7, 80, 'Monstruoso (Especialista)', 'Variante do Monstruoso: experimentos cruéis no próprio corpo com um elemento.', [
    [10, 'Ser Experimentado', 'Ocultismo; experimento diário cura e dá efeitos do elemento; –2 em Diplomacia, Enganação e Intuição.'],
    [40, 'Ser Testado', 'Experimentos mais fortes (cura 2d8+2 e efeitos extras); penalidade vira –5.'],
    [65, 'Ser Expurgado', 'Troca um braço por um braço paranormal (–1 Presença permanente).'],
    [99, 'Ser Apavorante', 'O corpo se torna morada da entidade (–1 Presença, penalidade –10).'],
  ], 'monstruoso-especialista'),
  trail('ocultista', 7, 84, 'Monstruoso (Ocultista)', 'Variante do Monstruoso: escarificações rituais ligam o corpo a uma entidade.', [
    [10, 'Ser Escarificado', '+2 Ocultismo; PE e DT de rituais passam a usar o atributo do elemento (+1 nele).'],
    [40, 'Ser Perfurado', 'A escarificação recupera mais PE e dá efeitos extras; penalidade vira –5.'],
    [65, 'Ser Rasgado', 'A entidade vive em você (–1 Presença permanente).'],
    [99, 'Ser Mutilado', 'Rituais marcados ficam sempre ativos (–1 Presença, penalidade –10).'],
  ], 'monstruoso-ocultista'),
  trail('combatente', 9, 40, 'Incursor', 'Especialista em invadir complexos com precisão tática.', [
    [10, 'Close Quarters Battle', 'Treinado em Tática (ou +2); dano extra com armas de fogo = bônus em Tática; sem –O contra alvo engajado.'],
    [40, 'Especialista Tático', 'Recebe Tática de Abordagem; repetido, PE aumentam o dado de tática.'],
    [65, 'Proteger Reféns', '2 PE: vira o alvo de efeitos contra alguém a até 3m (e 2 PE reduz o dano à metade).'],
    [99, 'Alvo-prioritário', '5 PE: marca um inimigo; VD 200 ou menos cai a 0 PV com seu dano, senão +5 na ameaça.'],
  ]),
  trail('especialista', 9, 41, 'Piloto de Drone', 'Transforma um drone em ferramenta de combate e apoio.', [
    [10, 'Companheiro Drone', 'Treinado em Pilotagem ou Tecnologia (ou +2); recebe um drone de combate tático.'],
    [40, 'Drone em Combate', '3 PE protegem o drone; ele recebe duas modificações.'],
    [65, 'Drone em Interlúdio', 'O drone vigia o descanso (+2 PV e PE) e ganha mais modificações.'],
    [99, 'Drone de Eficiência Máxima', '5 PE: o drone ajuda até cinco seres ao mesmo tempo na cena.'],
  ]),
];

// ---------------------------------------------------------------------------
// Rituais
// ---------------------------------------------------------------------------
type R = Omit<CatalogRitual, 'id' | 'page'> & { n: number; page: number };
const rit = ({ n, page, ...r }: R): CatalogRitual => ({ ...r, id: `ritual-${slugify(r.name)}`, page: AS(n, page) });

export const AS_RITUALS: CatalogRitual[] = [
  rit({ n: 1, page: 48, name: 'Passagem de Conhecimento', elements: ['Sangue', 'Conhecimento'], circle: 2, execution: 'completa', range: 'toque', target: '1 pessoa', duration: 'cena', resistance: 'Vontade evita', discente: 3, verdadeiro: 7, summary: 'Toma o corpo do alvo ou troca de corpo com ele (atributos físicos trocam).' }),
  rit({ n: 1, page: 49, name: 'Passagem de Conhecimento Expandido', elements: ['Sangue', 'Conhecimento'], circle: 4, execution: '1 dia', range: 'curto', target: 'até 10 pessoas', duration: 'permanente', resistance: '', summary: 'Troca as consciências de dois grupos de pessoas, que assumem os corpos novos.' }),
  rit({ n: 2, page: 65, name: 'Mapa Sanguíneo', elements: ['Sangue'], circle: 2, execution: 'padrão', range: 'toque', target: '1 superfície', duration: 'cena', resistance: 'Vontade evita', discente: 3, summary: 'Mapa de sangue mostra em tempo real os seres num raio de 1 km.' }),
  rit({ n: 2, page: 66, name: 'Labirinto Mental', elements: ['Conhecimento'], circle: 2, execution: 'padrão', range: 'médio', target: '1 pessoa', duration: '1d4 rodadas', resistance: 'Vontade evita', discente: 3, verdadeiro: 7, summary: 'O alvo gasta as ações andando em direção aleatória (novo teste a cada turno).' }),
  rit({ n: 2, page: 66, name: 'Capturar Momento', elements: ['Morte'], circle: 2, execution: 'padrão', range: 'médio', target: 'esfera de 18m', duration: 'cena', resistance: 'veja texto', discente: 3, verdadeiro: 7, summary: 'Símbolo que capta os seres da área; formas avançadas o fazem explodir em dano de Morte.' }),
  rit({ n: 2, page: 67, name: 'Rajada Caótica', elements: ['Energia'], circle: 2, execution: 'padrão', range: 'médio', target: '1 ser', duration: 'instantânea', resistance: 'Reflexos reduz à metade', roll: '8d6', discente: 3, verdadeiro: 7, summary: 'Raio de estática que causa 8d6 de Energia.' }),
  rit({ n: 4, page: 68, name: 'Backup', elements: ['Energia'], circle: 2, execution: 'completa', range: 'curto', target: 'veja texto', duration: '1 dia', resistance: '', discente: 3, verdadeiro: 7, summary: 'Cria uma cópia sua; reação para trocar de lugar com ela (perde 2d4 SAN).' }),
  rit({ n: 6, page: 72, name: 'Hesitação Forçada', elements: ['Conhecimento'], circle: 1, execution: 'padrão', range: 'curto', target: '1 pessoa', duration: 'sustentada', resistance: 'Vontade parcial', discente: 2, verdadeiro: 5, summary: 'Dúvidas: a cada turno que falhar, o alvo rola de novo o maior dado dos seus testes.' }),
  rit({ n: 7, page: 76, name: 'Vampirismo', elements: ['Sangue'], circle: 2, execution: 'completa', range: 'toque', target: '1 pessoa', duration: '1 dia', resistance: '', discente: 7, verdadeiro: 12, summary: 'Consome vasos do alvo: ataque, ritual, cura, rastreio ou perícia dele.' }),
];

// ---------------------------------------------------------------------------
// Itens
// ---------------------------------------------------------------------------
type Wpn = { damage: string; critical: string; range?: string; damageType: string; details: string };
function item(
  n: number,
  page: number,
  name: string,
  kind: CatalogItem['kind'],
  category: number,
  spaces: number,
  summary: string,
  extra: Partial<CatalogItem> & Partial<Wpn> = {},
): CatalogItem {
  const prefix = kind === 'arma' ? 'arma' : kind === 'protecao' ? 'protecao' : kind === 'municao' ? 'municao' : kind === 'amaldicoado' ? 'amaldicoado' : 'geral';
  return { id: `${prefix}-${slugify(name)}`, name, kind, category, spaces, summary, page: AS(n, page), ...extra };
}
const cursedWeapon = (element: string, details: string, damage: string, critical: string, damageType: string, range = '') => ({
  details: `Amaldiçoada (${element}) · ${details}`,
  damage,
  critical,
  damageType,
  range,
});
const cursed = (element: string) => ({ details: `Item amaldiçoado · ${element}` });
const paranormal = { details: 'Item paranormal' };

export const AS_ITEMS: CatalogItem[] = [
  // #01
  item(1, 54, 'Agrupador Ritualístico', 'geral', 2, 1, 'Prende até quatro componentes ou catalisadores, que contam como empunhados.', paranormal),
  item(1, 54, 'Amuleto Sinalizador de <Elemento>', 'geral', 2, 1, 'Vestido: avisa quando uma criatura do elemento entra em alcance longo.', paranormal),
  item(1, 54, 'Rubra', 'geral', 2, 1, 'Droga: +5 em For, Agi e Vig e 10 PV temporários; depois perde atributos e arrisca insanidade.', paranormal),
  item(1, 55, 'Arpão do Pescador', 'arma', 3, 1, 'Arremessado, deixa o alvo lento até arrancá-lo (Atletismo).', cursedWeapon('Sangue', 'Simples · Corpo a corpo · Uma mão · Arremesso', '1d8+1d12', 'x3', 'Perfuração + Sangue', 'Curto')),
  item(1, 55, 'Combustível de Sangue', 'amaldicoado', 3, 1, 'Munição de lança-chamas ou galão: o dano vira Sangue e cada dado sobe um passo.', cursed('Sangue')),
  item(1, 55, 'Marreta Transtornada', 'arma', 4, 2, 'Perde 1d6 PV ao empunhar ou atacar; crítico pode quebrar ossos (fraco/debilitado).', cursedWeapon('Sangue', 'Tática · Corpo a corpo · Duas mãos', '2d10+2d12', 'x4', 'Impacto + Sangue')),
  // #02
  item(2, 25, 'Bandagem', 'geral', 1, 0.5, 'Curativo simples para ferimentos.'),
  item(2, 25, 'Bússola', 'geral', 1, 1, 'Utensílio: +2 em Sobrevivência para se orientar.'),
  item(2, 25, 'Caixa de Ferramentas', 'geral', 1, 2, 'Utensílio: +2 em Profissão quando as ferramentas ajudarem.'),
  item(2, 25, 'Dose de Álcool', 'geral', 1, 0.5, '+2 contra infecções; com bandagem a cura vira 2d8+2; inflamável.'),
  item(2, 25, 'Incenso', 'geral', 1, 0.5, 'Ação de interlúdio: todos na cena recuperam 1d4 PE (1×/dia).'),
  item(2, 25, 'Kit de Escalada', 'geral', 1, 2, 'Utensílio: +2 em Atletismo para escalar.'),
  item(2, 25, 'Pedra de Amolar', 'geral', 1, 0.5, 'Amola uma arma de corte ou perfuração: +1d4 de dano na próxima cena.'),
  item(2, 41, 'Machado do Mutilador', 'arma', 4, 1, '1 PE ao acertar: o alvo sangra (cumulativo).', cursedWeapon('Sangue', 'Tática · Corpo a corpo · Uma mão', '1d8+1d8', 'x3', 'Corte + Sangue')),
  item(2, 47, 'Elmo do Colosso', 'amaldicoado', 3, 2, 'Vestimenta com RD 5; com o escafandro completo, conta como traje de mergulho.', cursed('Energia')),
  item(2, 47, 'Manoplas do Colosso', 'arma', 4, 2, 'Usadas em par; seguem as regras de ataque desarmado.', cursedWeapon('Energia', 'Tática · Corpo a corpo · Uma mão (par)', '1d6+1d10', 'x2', 'Impacto + Energia')),
  item(2, 53, 'Punhal X', 'arma', 4, 1, '2 PE: alvo desprevenido contra o ataque e cego por 1 rodada se acertar.', cursedWeapon('Conhecimento', 'Simples · Corpo a corpo · Uma mão · Ágil · Arremesso', '1d4+1d6', '19', 'Perfuração + Conhecimento', 'Curto')),
  item(2, 59, 'Sniper Fantasma', 'arma', 4, 2, 'Veterano mirando: +5 na margem; quem cai a 0 PV morre em 2 turnos.', cursedWeapon('Morte', 'Tática · Fogo · Duas mãos', '2d10+2d4', '19/x3', 'Balístico + Morte', 'Longo')),
  item(2, 67, 'A Antena', 'arma', 4, 2, 'Improvisada (–O); +3 na DT dos seus rituais e armazena um ritual para soltar depois.', cursedWeapon('Medo', 'Simples · Corpo a corpo · Duas mãos', '1d6', 'x2', 'Impacto')),
  item(2, 75, 'Catalisador Sofisticado e Horrorizado', 'geral', 3, 1, 'Vestido e não consumido: 3d6 por cena para +1d6 em dano, cura ou DT de rituais.', paranormal),
  item(2, 93, 'Faca Predadora', 'arma', 4, 1, '2 PE: se acertar, cura 2d10 PV (excedente vira temporário).', cursedWeapon('Sangue', 'Simples · Corpo a corpo · Uma mão · Ágil · Arremesso', '1d4+2d10', '19/x3', 'Perfuração + Sangue', 'Curto')),
  // #03
  item(3, 111, 'Paçoca', 'geral', 0, 0.5, 'Prato rápido; em ocasiões especiais cura 1d8+1 de PV, PE e SAN (1×/dia).'),
  item(3, 111, 'Garra do Harpia', 'arma', 1, 2, 'Ao causar dano, 2 PE: agarra como ação livre; vale como arma leve para duas armas.', { details: 'Tática · Corpo a corpo · Duas mãos · Ágil · Arremesso', damage: '2d8', critical: '19', damageType: 'Corte', range: 'Curto' }),
  item(3, 112, 'Bloody Mary Batizada', 'geral', 2, 1, 'Remove uma condição mental ou de medo, mas causa 2d4 de dano mental.'),
  item(3, 112, 'Crânio Dominador', 'geral', 3, 1, '2 PE: correntes paralisam até dois alvos (Reflexos evita); 1×/dia.', paranormal),
  item(3, 112, 'Gaiola do Corvo', 'geral', 4, 2, 'Aberta, cobre 18m de Lodo: terreno difícil e 3d10 de Morte por rodada.', paranormal),
  item(3, 113, 'Camiseta Psikolera', 'amaldicoado', 2, 1, 'Vestida e machucado: +2d8 de Sangue em todo dano.', cursed('Sangue')),
  item(3, 113, 'Dupla Obsessiva', 'arma', 3, 2, 'Maça com o dano abaixo e florete (1d6+2d4, crítico 18). Com as duas, dois ataques; 2 PE para proteger aliados.', cursedWeapon('Sangue', 'Tática · Corpo a corpo · Uma mão', '2d4+1d6', 'x3', 'Perfuração + Sangue')),
  item(3, 114, 'Armadura de Guevara', 'protecao', 3, 0, 'Defesa +10 (+1 por semana, até +20), RD 5 e Sangue 10, vulnerável a Morte; difícil de tirar.', { details: 'Proteção pesada amaldiçoada · Sangue', defense: 10 }),
  // #04
  item(4, 70, 'Granada de Gás Lacrimogêneo', 'geral', 1, 1, '6m: 4d6 químico, enjoado e asfixiado (Fortitude reduz).', { details: 'Granada' }),
  item(4, 70, 'Granada de Tinta', 'geral', 0, 1, '6m: alvos vulneráveis e –2O em Furtividade (Reflexos evita).', { details: 'Granada' }),
  item(4, 70, 'Granada Ctrl+C Ctrl+V', 'amaldicoado', 2, 1, 'Granada de 8d6 de Energia que pode se copiar e explodir de novo (até 4 vezes).', { details: 'Item amaldiçoado · Energia · Granada' }),
  item(4, 71, 'Lançador de Granadas', 'arma', 2, 2, 'Dispara granadas 40mm (até 6) em alcance longo; o efeito é o da granada.', { details: 'Pesada · Fogo · Duas mãos', damage: '', critical: '', damageType: '', range: 'Longo' }),
  // #05
  item(5, 60, 'Câmera Filmadora', 'geral', 1, 1, 'Utensílio: +2 em Investigação e Percepção; lanterna e visão noturna.'),
  item(5, 60, 'Faixas da Vidência', 'amaldicoado', 3, 1, 'Vestida: +5 Defesa/resistências perto (alcance médio), –5 longe; +2 Intimidação.', cursed('Morte')),
  item(5, 60, 'Joias da Mente', 'amaldicoado', 3, 1, 'Vestidas (as duas peças): +2 em Diplomacia e RD mental 10.', { ...cursed('Conhecimento'), }),
  item(5, 61, 'Larva da Fúria', 'amaldicoado', 2, 1, 'Ingerida: +4 em ataque e dano corpo a corpo na cena, sem ações de calma.', cursed('Sangue')),
  item(5, 61, 'Skate Caótico', 'amaldicoado', 2, 2, 'Transporte (+3m), arma improvisada (1d12) ou escudo (+5 Defesa).', cursed('Energia')),
  item(5, 61, 'Tênis Lépidos', 'amaldicoado', 3, 1, 'Vestidos: +12 Atletismo e +3m; 2 PE ignora terreno difícil e escala.', cursed('Energia')),
  // #06
  item(6, 72, 'Anel Invertido', 'amaldicoado', 2, 0.5, 'Reação e 2 PE: RD 4d10 contra dano de nidere.', cursed('Morte')),
  item(6, 72, 'Aplicador de Adrenalina', 'geral', 1, 1, '2d8+2 PV temporários, +3m e +2 em For/Agi/Vig na cena; depois fica fatigado.', { details: 'Medicamento' }),
  item(6, 72, 'Lança-nitrogênio', 'arma', 3, 2, 'Linha de 1,5m em alcance curto; atingidos ficam enredados. Usa combustível.', { details: 'Pesada · Fogo · Duas mãos', damage: '6d6', critical: 'x2', damageType: 'Frio', range: 'Curto' }),
  // #07
  item(7, 77, 'Carranca Caçadora', 'geral', 1, 2, 'Com material de uma criatura, aponta o caminho (sempre o mais perigoso) até ela.', paranormal),
  item(7, 77, 'Cajado da Cruz de Sangue', 'arma', 3, 2, 'Ocultista com ritual de Sangue: –1 PE, +1 DT e +1 dado nos rituais e poderes de Sangue.', cursedWeapon('Sangue', 'Simples · Corpo a corpo · Duas mãos · Ágil', '1d12', 'x2', 'Corte')),
  item(7, 78, 'Pé de Coelho', 'geral', 1, 1, 'Vestido, 1×/cena: +1d4 em todos os testes; ímpar no d4 machuca o pé (1d4 PV).', paranormal),
  item(7, 78, 'Sal Dourado', 'geral', 1, 1, 'Linha ou círculo que barra criaturas de Energia de VD 80 ou menos (Vontade DT 20).', paranormal),
  item(7, 78, 'Terço Maculado', 'amaldicoado', 2, 1, '+2d10 em testes a favor da súplica herdada; não sai do corpo.', cursed('Sangue')),
  // #09
  item(9, 42, 'Aríete Portátil', 'geral', 0, 5, 'Duas mãos: +10 para arrombar.'),
  item(9, 42, 'Capacete Tático', 'protecao', 2, 1, 'Vestido; conta como proteção pesada e dá fortificação 25%.', { details: 'Proteção pesada · capacete', defense: 0 }),
  item(9, 42, 'Boroscópio Articulado', 'geral', 1, 1, 'Câmera em cabo de 3m para olhar por frestas (com visão no escuro).'),
  item(9, 43, 'Rifle de Atirador Designado', 'arma', 3, 3, 'Ataque Furtivo até alcance médio; veterano mirando: +5 na margem.', { details: 'Tática · Fogo · Duas mãos · Balas longas', damage: '2d10', critical: '19/x3', damageType: 'Balístico', range: 'Médio' }),
  item(9, 44, 'Drone de Combate Tático', 'geral', 3, 2, 'Aliado drone com câmera, controle e maleta (raio de 5 km).'),
  item(9, 49, 'Escudo Balístico LED', 'protecao', 2, 2, 'Escudo: +2 Defesa, RD balístico 10, cobertura leve e lanterna que ofusca.', { details: 'Escudo · proteção pesada', defense: 2 }),
  item(9, 50, 'Lançador de Granadas Portátil', 'arma', 2, 1, 'Como o lançador de granadas, mas com uma granada por vez.', { details: 'Tática · Fogo', damage: '', critical: '', damageType: '', range: 'Longo' }),
  item(9, 50, 'Machado Tático', 'arma', 2, 1, '+2 no contra-ataque; sacrificado num bloqueio dá +20 de RD.', { details: 'Tática · Corpo a corpo · Uma mão · Ágil · Arremesso', damage: '1d8', critical: 'x3', damageType: 'Corte', range: 'Curto' }),
  item(9, 50, 'Espingarda Serrada', 'arma', 1, 1, 'Metade do dano em alcance médio ou maior.', { details: 'Tática · Fogo · Uma mão · Cartuchos', damage: '3d6', critical: 'x3', damageType: 'Balístico', range: 'Curto' }),
  item(9, 51, 'Dardos Condutores', 'municao', 1, 1, 'Munição de pistola taser.'),
  item(9, 51, 'Pistola Taser', 'arma', 2, 1, 'Atordoa por 1 rodada (Fortitude evita), 1×/cena por alvo.', { details: 'Simples · Disparo · Uma mão · Dardos condutores', damage: '2d6', critical: 'x3', damageType: 'Eletricidade', range: 'Curto' }),
].map((i) => {
  if (i.kind !== 'arma' || i.summary.includes('Dano')) return i;
  const stats = i.damage ? ` Dano ${i.damage}, crítico ${i.critical}${i.range ? `, alcance ${i.range.toLowerCase()}` : ''}.` : '';
  return { ...i, summary: `${i.summary}${stats}` };
});

// ---------------------------------------------------------------------------
// Modificações
// ---------------------------------------------------------------------------
const asMod = (n: number, page: number, name: string, targets: CatalogMod['targets'], summary: string, element?: string): CatalogMod => ({
  id: `mod-${element ? 'maldicao-' : ''}${slugify(name)}`,
  name,
  targets,
  page: AS(n, page),
  summary,
  element,
});

export const AS_MODS: CatalogMod[] = [
  asMod(4, 71, 'Adesiva', ['granada'], 'Gruda no alvo (ataque à distância); acertando, ele falha nas resistências contra ela.'),
  asMod(4, 71, 'Dupla', ['granada'], 'Ativa também o efeito de outra granada de categoria igual ou menor.'),
  asMod(4, 71, 'Programada', ['granada'], 'Temporizador: você define em quantos turnos ela ativa.'),
  asMod(6, 73, 'Emulsificante Químico', ['medicamento'], 'Ativa também o efeito de outro medicamento de categoria igual ou menor.'),
  asMod(6, 73, 'Potencializador Químico', ['medicamento'], '+5 no bônus, +2d8 de cura/PV temporários ou dois usos por cena.'),
  asMod(6, 73, 'Aceleração Espiral', ['medicamento'], '3 PE: uma ação padrão extra (não para rituais); Fortitude DT 20 ou perde 2d8 PV.', 'Morte'),
  asMod(6, 73, 'Esforço Espiral', ['medicamento'], 'Também recupera 1d8+1 PE; Fortitude DT 20 ou envelhece e fica frustrado.', 'Morte'),
];
