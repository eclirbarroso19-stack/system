// FOFA em jogo e vilão pessoal (Livro 8, 9 e 12). Regras puras, sem DOM.
// Privacidade: nada daqui vai para log ou console.
import { AREAS, ORDEM_RANKS, rankDaNota } from "./regras.js";
import { portaisTeste, textosViloes, cadeadosPortais, cenasEspelho, espelho as textosEspelho, fofa as textos } from "../textos-v2.js";
import { preencher, perguntasDespertar } from "../textos.js";
import { diaDaSemana } from "./dia.js";
import { listar, obter, salvar } from "./db.js";

const AREA_DO_VILAO = {
  mapinguari: "financas", curupira: "financas", boto: "financas",
  matinta: "corpo", boiuna: "corpo",
  anhanga: "mente", iara: "gestao", lodo: "profissional",
  banzeiro: "relacionamentos", eco: "espiritualidade",
};

export const VILOES = Object.fromEntries(
  Object.entries(AREA_DO_VILAO).map(([id, area]) => [id, { id, area, ...textosViloes[id] }]),
);

const PORTAL_DA_AREA = {
  financas: "alquimista", mente: "silencio", gestao: "silencio", espiritualidade: "silencio",
  relacionamentos: "corte", corpo: "guerreiro", profissional: "fundador",
};

export function portalRecomendado(area) {
  const id = PORTAL_DA_AREA[area];
  if (!id) throw new Error("Área desconhecida.");
  return { id, area, cadeado: cadeadosPortais[id] };
}

// Áreas por nota (ordem: 1 = crescente, -1 = decrescente). Empate: ordem fixa das áreas.
function porNota(notas, ordem) {
  return AREAS.filter((a) => typeof notas[a] === "number").sort((a, b) => ordem * (notas[a] - notas[b]));
}

export function areaMaisFraca(notas) {
  return porNota(notas, 1)[0] ?? null;
}

// Índice da resposta mais baixa (empate: o desafio de número menor).
export function desafioMaisBaixo(respostas) {
  return respostas.indexOf(Math.min(...respostas));
}

// Vilão `id` com o desafio (brecha) por onde ele entrou.
export function entradaVilao(id, area, respostas) {
  const desafio = desafioMaisBaixo(respostas);
  return { id, area, desafio, brecha: portaisTeste[area].desafios[desafio].titulo };
}

// Qual vilão mora numa área. p1 = índice 0.
export function vilaoPessoal(area, respostas) {
  const d = desafioMaisBaixo(respostas);
  let id;
  if (area === "financas") id = d === 2 ? "curupira" : d === 4 ? "boto" : "mapinguari";
  else if (area === "corpo") id = d === 3 ? "matinta" : "boiuna";
  else id = Object.keys(AREA_DO_VILAO).find((v) => AREA_DO_VILAO[v] === area);
  return entradaVilao(id, area, respostas);
}

// Ajuste 2.3.1: área só é arma com rank B ou mais; só é brecha com rank E, D ou C.
export const rankDeArma = (rank) => ORDEM_RANKS.indexOf(rank) >= ORDEM_RANKS.indexOf("B");

// Registro de um teste completo concluído -> { armas, brechas, portais, viloes, notas, respostas }.
// armas e brechas: { areas: [{area, nota, rank}], desafios: [{area, desafio, titulo, resposta}] }.
// viloes: o pessoal (da área de nota mais baixa) primeiro, depois os das outras brechas.
export function montarFofa(registroTeste) {
  const portais = registroTeste.portais;
  const notas = Object.fromEntries(AREAS.map((a) => [a, portais[a].nota]));
  const resumo = (a) => ({ area: a, nota: notas[a], rank: rankDaNota(notas[a]) });
  const respostas = Object.fromEntries(AREAS.map((a) => [a, [...portais[a].respostas]]));
  const desafios = AREAS.flatMap((area) => portais[area].respostas.map((resposta, desafio) => (
    { area, desafio, titulo: portaisTeste[area].desafios[desafio].titulo, resposta }
  )));

  const doMenor = porNota(notas, 1);
  const maisFraca = doMenor[0]; // vilão e portal saem dela, mesmo sem brecha aberta
  const fracas = doMenor.filter((a) => !rankDeArma(rankDaNota(notas[a]))).slice(0, 2);
  const fortes = porNota(notas, -1).filter((a) => rankDeArma(rankDaNota(notas[a]))).slice(0, 2);

  const melhores = desafios.filter((d) => d.resposta === 4).slice(0, 3);
  const piores = desafios.filter((d) => d.resposta <= 1).sort((a, b) => a.resposta - b.resposta).slice(0, 3);

  const viloes = [];
  for (const area of [maisFraca, ...fracas, ...piores.map((d) => d.area)]) {
    const v = vilaoPessoal(area, portais[area].respostas);
    if (!viloes.some((x) => x.id === v.id)) viloes.push(v);
  }

  return {
    armas: { areas: fortes.map(resumo), desafios: melhores },
    brechas: { areas: fracas.map(resumo), desafios: piores },
    portais: portalRecomendado(maisFraca),
    viloes,
    notas,
    respostas,
  };
}

export const CAMPOS_FOFA = ["oportunidade", "ameaca"];

// A área subiu de rank entre dois testes completos?
export function subiuDeRank(anterior, atual, area) {
  const antes = anterior?.portais?.[area]?.rank;
  const depois = atual?.portais?.[area]?.rank;
  return !!antes && !!depois && ORDEM_RANKS.indexOf(depois) > ORDEM_RANKS.indexOf(antes);
}

// ---- Ajuste 2.2.1: gênero do vilão, antes x depois e lembrete da missão recusada ----
export function msgDerrota(id) {
  const v = VILOES[id];
  return preencher(v.feminino ? textos.derrotada : textos.derrotado, { "VILÃO": v.nome.toUpperCase() });
}

export function msgRecusa(id) {
  const v = VILOES[id];
  return preencher(textos.recusa, { "VILÃO": v.nome.toUpperCase(), "ELE/ELA": v.feminino ? "ELA" : "ELE" });
}

const ranksDe = (registro) => Object.fromEntries(AREAS.map((a) => [a, registro.portais[a].rank]));

// O que a reavaliação guarda do teste anterior.
function antesDe(registro) {
  const { brechas, notas, respostas } = montarFofa(registro);
  return { brechas, ranks: ranksDe(registro), notas, respostas };
}

// Princípio 10 (ajuste 2.4.1): queda em Mente ou Espiritualidade pede cuidado, não cobrança.
export const AREAS_SENSIVEIS = ["mente", "espiritualidade"];
export const areaSensivel = (area) => AREAS_SENSIVEIS.includes(area);

// O que aconteceu com uma área em 90 dias (null = nada a contar).
// antes: { ranks, brechas: [áreas] } · depois: { ranks, brechas }
export function mudancaDaArea(area, antes, depois) {
  const r1 = antes.ranks[area];
  const r2 = depois.ranks[area];
  const passo = ORDEM_RANKS.indexOf(r2) - ORDEM_RANKS.indexOf(r1);
  if (passo < 0) return areaSensivel(area) ? "caiuSensivel" : "caiu";
  // subiu e virou arma: rank B ou mais agora, e antes ainda não era (ajuste 2.3.1)
  if (passo > 0 && rankDeArma(r2) && !rankDeArma(r1)) return "virouArma";
  const era = antes.brechas.includes(area);
  const agora = depois.brechas.includes(area);
  if (!era && agora) return "virouBrecha";
  if (passo === 0) return null;
  if (era && !agora) return "brechaFechada";
  return "ganhouTerreno";
}

// Respostas de uma área que trocaram de lado: "fechou" (0–1 virou 3–4) ou "abriu" (3–4 virou 0–1).
export function trocasDeLado(area, antes, agora) {
  if (!antes || !agora) return [];
  const trocas = [];
  agora.forEach((para, desafio) => {
    const de = antes[desafio];
    if (de <= 1 && para >= 3) trocas.push({ area, desafio, tipo: "fechou", de, para });
    else if (de >= 3 && para <= 1) trocas.push({ area, desafio, tipo: "abriu", de, para });
  });
  return trocas;
}

export function compararAreas(antes, depois) {
  const passos = AREAS.map((a) => ORDEM_RANKS.indexOf(depois.ranks[a]) - ORDEM_RANKS.indexOf(antes.ranks[a]));
  const subiram = passos.filter((p) => p > 0).length;
  const cairam = passos.filter((p) => p < 0).length;
  const linhas = AREAS.map((area) => ({ area, caso: mudancaDaArea(area, antes, depois), r1: antes.ranks[area], r2: depois.ranks[area] }))
    .filter((l) => l.caso)
    .map((l) => ({ ...l, trocas: l.r1 === l.r2 ? [] : trocasDeLado(l.area, antes.respostas?.[l.area], depois.respostas?.[l.area]) }));
  return { subiram, cairam, iguais: AREAS.length - subiram - cairam, nenhumRank: subiram + cairam === 0, linhas };
}

// Comparação de uma FOFA de reavaliação (null se não há os ranks de antes).
export function comparacaoDaFofa(f) {
  if (!f?.antes?.ranks) return null;
  const areas = (lista) => lista.areas.map((x) => x.area);
  return compararAreas(
    { ranks: f.antes.ranks, brechas: areas(f.antes.brechas), respostas: f.antes.respostas },
    { ranks: f.ranks, brechas: areas(f.brechas), respostas: f.respostas },
  );
}

// "[EM 90 DIAS: 1 ÁREA SUBIU · 1 CAIU · 5 FICARAM IGUAIS.]"
export function msgResumo({ subiram, cairam, iguais }) {
  return preencher(textos.resumo90, { N: subiram, M: cairam, K: iguais })
    .replace(": 1 ÁREAS SUBIRAM", `: ${textos.singular.subiu}`)
    .replace("· 1 CAÍRAM", `· ${textos.singular.caiu}`)
    .replace("· 1 FICARAM IGUAIS", `· ${textos.singular.igual}`);
}

// Pontos do gráfico da carta EVOLUÇÃO (null se não há as notas dos dois testes).
// A tendência segue o rank, para bater com o resumo e com as linhas de texto.
export function dadosDaEvolucao(f) {
  if (!f?.antes?.notas || !f.notas) return null;
  return AREAS.map((area) => {
    const passo = ORDEM_RANKS.indexOf(f.ranks[area]) - ORDEM_RANKS.indexOf(f.antes.ranks[area]);
    return {
      area, antes: f.antes.notas[area], hoje: f.notas[area],
      tendencia: passo > 0 ? "subiu" : passo < 0 ? "caiu" : "igual",
    };
  });
}

// ---- Ajuste 2.3.1: o que as cartas mostram ----
export const TAMANHO_RESPOSTA = 60;

// A resposta em minúscula, sem o ponto final, cortada numa palavra inteira se passar do limite.
export function respostaCurta(texto, limite = TAMANHO_RESPOSTA) {
  const t = texto.trim().replace(/\.$/, "").toLocaleLowerCase("pt-BR");
  if (t.length <= limite) return t;
  const espaco = t.lastIndexOf(" ", limite);
  return t.slice(0, espaco > 0 ? espaco : limite).replace(/[\s.,;:(]+$/, "") + "…";
}

const opcao = (area, desafio, resposta) => respostaCurta(portaisTeste[area].desafios[desafio].opcoes[resposta]);

// `As dívidas: "estão atrasadas e crescendo"` (FOFA antiga, sem a resposta: só o título).
export function textoDesafio({ area, desafio, titulo, resposta }) {
  return resposta === undefined ? titulo : `${titulo}: "${opcao(area, desafio, resposta)}"`;
}

// `🩸→⚔️ As dívidas: "antes" → "agora"`
export function textoTroca({ area, desafio, tipo, de, para }) {
  const lados = tipo === "fechou" ? "🩸→⚔️" : "⚔️→🩸";
  return `${lados} ${portaisTeste[area].desafios[desafio].titulo}: "${opcao(area, desafio, de)}" → "${opcao(area, desafio, para)}"`;
}

// Os 2 blocos de uma carta: áreas, pontos e a mensagem quando não há área (null se há).
export function blocosArmas(f) {
  const { areas, desafios, vigilante } = f.armas;
  return { areas, pontos: desafios, vigilante: !!vigilante, vazia: areas.length || vigilante ? null : textos.semArma };
}

export function blocosBrechas(f) {
  const { areas, desafios } = f.brechas;
  if (areas.length) return { areas, pontos: desafios, vazia: null };
  const nome = perguntasDespertar.find((p) => p.area === f.portais.area).nome.toUpperCase();
  return { areas, pontos: desafios, vazia: preencher(textos.semBrecha, { "ÁREA": nome }) };
}

// Depois de um "não": a mesma mensagem, no máximo 1 vez por semana, só na sexta.
// Na Zona a missão do vilão não existe, então não há lembrete.
export function deveLembrarVilao(cacador, dia) {
  const v = cacador?.vilao;
  if (!v?.recusadaEm || v.aceitouMissao || cacador.zona?.ativa) return false;
  return diaDaSemana(dia) === 5 && v.recusadaEm !== dia && v.lembradoEm !== dia;
}

// ---- Espelho do Dinheiro (etapa 2.3) ----
export const VILAO_DO_ROTEIRO = { evita: "mapinguari", idolatra: "curupira", status: "boto" };

// Título da cena de maior nota do roteiro daquele vilão (empate: a primeira). Null se não dá para saber.
export function cenaDoEspelho(respostas, vilao) {
  const indices = cenasEspelho.flatMap((c, i) => (VILAO_DO_ROTEIRO[c.roteiro] === vilao && vilao ? [i] : []));
  if (!indices.length || !respostas) return null;
  return cenasEspelho[indices.reduce((m, i) => (respostas[i] > respostas[m] ? i : m))].titulo;
}

// Entrada de um vilão que veio do Espelho: a brecha é a cena dele (ajuste 2.3.1).
function entradaDoEspelho(cacador, id, respostasFinancas) {
  const cena = cacador.espelho?.vilao === id ? cacador.espelho.cena : null;
  if (cena) return { id, area: "financas", brecha: cena, doEspelho: true };
  return { ...entradaVilao(id, "financas", respostasFinancas), doEspelho: true };
}

// A única descrição mostrada na carta de um vilão: a do Espelho quando ele veio de lá.
export function descricaoVilao(entrada) {
  return entrada.doEspelho ? textosEspelho.viloes[entrada.id] : VILOES[entrada.id].representa;
}

// O vilão do Espelho assume o lugar do vilão financeiro: vira o pessoal e o primeiro da carta.
function assumirVilaoFinanceiro(cacador, id, respostasFinancas, hoje) {
  const entrada = entradaDoEspelho(cacador, id, respostasFinancas);
  return {
    ...cacador,
    fofa: { ...cacador.fofa, viloes: [entrada, ...cacador.fofa.viloes.filter((v) => v.area !== "financas")] },
    vilao: cacador.vilao?.id === id ? cacador.vilao : { id, area: "financas", aceitouMissao: false, desde: hoje },
  };
}

// Vigilante não é vilão: é arma na carta ARMAS.
const comArmaDoEspelho = (cacador) => ({
  ...cacador, fofa: { ...cacador.fofa, armas: { ...cacador.fofa.armas, vigilante: !!cacador.espelho.armaVigilante } },
});

// Leva o resultado do Espelho (cacador.espelho) para a FOFA e o vilão. Puro.
// Sem FOFA (teste pela metade) não muda nada: o aplicarFofa cuida disso no fim do teste.
export function aplicarEspelho(cacador, respostasFinancas, hoje) {
  if (!cacador.espelho || !cacador.fofa) return cacador;
  const novo = comArmaDoEspelho(cacador);
  const notas = Object.fromEntries(AREAS.map((a) => [a, cacador.ranksArea[a]?.nota]));
  const { vilao } = cacador.espelho;
  const jaEOPessoal = cacador.vilao?.id === vilao;
  if (!vilao || (areaMaisFraca(notas) !== "financas" && !jaEOPessoal) || !respostasFinancas) return novo;
  return assumirVilaoFinanceiro(novo, vilao, respostasFinancas, hoje);
}

// Grava a FOFA e o vilão no caçador ao concluir um teste completo. Puro.
// anterior = o teste completo concluído antes deste (só existe numa reavaliação).
// Reavaliação: se a área do vilão subiu de rank, ele é derrotado e outro assume; senão, continua.
export function aplicarFofa(cacador, registro, hoje, anterior = null) {
  const nova = montarFofa(registro);
  const antigo = cacador.vilao;
  const derrotado = !!antigo && subiuDeRank(anterior, registro, antigo.area);
  const continua = !!antigo && !derrotado;

  if (continua) {
    const respostas = registro.portais[antigo.area].respostas;
    const anteriorDoEspelho = cacador.fofa?.viloes.find((v) => v.id === antigo.id && v.doEspelho);
    const atual = cacador.espelho?.vilao === antigo.id ? entradaDoEspelho(cacador, antigo.id, respostas)
      : anteriorDoEspelho || entradaVilao(antigo.id, antigo.area, respostas);
    const outros = nova.viloes.filter((v) => v.id !== antigo.id && !(atual.doEspelho && v.area === "financas"));
    nova.viloes = [atual, ...outros];
  } else if (derrotado) {
    // o derrotado não volta na hora
    nova.viloes = nova.viloes.filter((v) => v.id !== antigo.id);
    if (!nova.viloes.length) {
      // sem outra brecha aberta, assume o da próxima área de nota mais baixa
      const proximo = porNota(nova.notas, 1).map((a) => vilaoPessoal(a, nova.respostas[a])).find((v) => v.id !== antigo.id);
      nova.viloes = [proximo];
    }
  }
  const { id, area } = nova.viloes[0];

  const novo = {
    ...cacador,
    fofa: { ...nova, oportunidade: cacador.fofa?.oportunidade || "", ameaca: cacador.fofa?.ameaca || "", quando: hoje },
    vilao: continua ? antigo : { id, area, aceitouMissao: false, desde: hoje },
  };
  if (anterior) {
    novo.fofa.antes = antesDe(anterior);
    novo.fofa.ranks = ranksDe(registro);
    novo.fofa.derrotado = derrotado ? antigo.id : null;
  }
  if (derrotado) {
    novo.viloesDerrotados = [...(cacador.viloesDerrotados || []), { id: antigo.id, area: antigo.area, quando: hoje }];
  }
  if (!cacador.espelho) return novo;
  const comArma = comArmaDoEspelho(novo);
  const doEspelho = cacador.espelho.vilao;
  // só escolhe o vilão quando ele é novo; o derrotado agora não volta por causa do Espelho
  const troca = !continua && area === "financas" && doEspelho && !(derrotado && doEspelho === antigo.id);
  return troca ? assumirVilaoFinanceiro(comArma, doEspelho, registro.portais.financas.respostas, hoje) : comArma;
}

// O último teste completo concluído (ou null).
export function ultimoConcluido(registros) {
  return registros.filter((r) => r.tipo === "completo" && r.status === "concluido").pop() || null;
}

// FOFA gravada antes do ajuste 2.3.1 (sem as respostas): refaz as cartas pelos testes já gravados.
// Não troca o vilão, a missão aceita nem os campos escritos. Devolve o caçador novo ou null.
export function atualizarFofa(cacador, registros) {
  const velha = cacador?.fofa;
  if (!velha || velha.respostas) return null;
  const concluidos = registros.filter((r) => r.tipo === "completo" && r.status === "concluido");
  const ultimo = concluidos[concluidos.length - 1];
  if (!ultimo) return null;
  const anterior = concluidos[concluidos.length - 2];
  const doEspelhoFeito = registros.filter((r) => r.tipo === "espelho" && r.status === "concluido").pop();
  const espelho = cacador.espelho && {
    ...cacador.espelho, cena: cacador.espelho.cena ?? cenaDoEspelho(doEspelhoFeito?.respostas, cacador.espelho.vilao),
  };
  const base = espelho ? { ...cacador, espelho } : cacador;
  const nova = montarFofa(ultimo);
  const { vilao } = cacador;
  let viloes = nova.viloes;
  if (vilao) {
    const respostas = ultimo.portais[vilao.area].respostas;
    const doEspelho = vilao.area === "financas" && espelho?.vilao === vilao.id;
    const entrada = doEspelho ? entradaDoEspelho(base, vilao.id, respostas) : entradaVilao(vilao.id, vilao.area, respostas);
    viloes = [entrada, ...viloes.filter((v) => v.id !== vilao.id && v.id !== velha.derrotado && !(doEspelho && v.area === "financas"))];
  }
  const fofa = {
    ...velha, ...nova, viloes,
    armas: velha.armas.vigilante === undefined ? nova.armas : { ...nova.armas, vigilante: velha.armas.vigilante },
  };
  if (velha.antes && anterior) {
    fofa.antes = antesDe(anterior);
    fofa.ranks = ranksDe(ultimo);
  }
  return { ...base, fofa };
}

// O vilão cuja missão secundária aparece hoje (ou null). Na Zona só existem as missões mínimas.
export function vilaoComMissao(cacador) {
  if (!cacador?.vilao?.aceitouMissao || cacador.zona?.ativa) return null;
  return VILOES[cacador.vilao.id] || null;
}

// ---- Gravação ----
// As dependências entram por parâmetro para os testes rodarem sem banco.
export function criarServicoFofa(banco) {
  let fila = Promise.resolve(); // gravações em ordem: sair do campo e tocar em ACEITAR não se atropelam
  const emOrdem = (f) => (fila = fila.then(f, f));
  const mudar = (transformar) => emOrdem(async () => {
    const novo = transformar(await banco.lerCacador());
    if (novo) await banco.salvarCacador(novo);
    return novo;
  });

  const atualizarAgora = async () => {
    const cacador = await banco.lerCacador();
    if (!cacador?.fofa || cacador.fofa.respostas) return false;
    const novo = atualizarFofa(cacador, await banco.listar());
    if (novo) await banco.salvarCacador(novo);
    return !!novo;
  };

  return {
    // Ao abrir o app: leva uma FOFA antiga para o formato do ajuste 2.3.1. Devolve true se mudou.
    atualizar: () => emOrdem(atualizarAgora),
    // Quem concluiu o teste antes da etapa 2.2 ganha a FOFA agora. Devolve true se criou.
    garantir() {
      return emOrdem(async () => {
        const cacador = await banco.lerCacador();
        if (cacador?.fofa) await atualizarAgora();
        if (!cacador?.testeCompleto || cacador.fofa) return false;
        const registro = ultimoConcluido(await banco.listar());
        if (!registro) return false;
        await banco.salvarCacador(aplicarFofa(cacador, registro, cacador.testeCompleto));
        return true;
      });
    },
    // Os 2 campos opcionais (podem ficar vazios).
    salvarCampo(nome, texto) {
      if (!CAMPOS_FOFA.includes(nome)) throw new Error("Campo desconhecido.");
      return mudar((c) => (c?.fofa ? { ...c, fofa: { ...c.fofa, [nome]: texto.trim() } } : null));
    },
    aceitarMissao() {
      return mudar((c) => (c?.vilao ? { ...c, vilao: { ...c.vilao, aceitouMissao: true } } : null));
    },
    // AGORA NÃO: a escolha fica registrada (o lembrete de sexta depende dela).
    recusarMissao(hoje) {
      return mudar((c) => (c?.vilao ? { ...c, vilao: { ...c.vilao, recusadaEm: hoje } } : null));
    },
    // Devolve a mensagem do lembrete (e marca como mostrado) ou null.
    async lembrarVilao(hoje) {
      const novo = await mudar((c) => (deveLembrarVilao(c, hoje) ? { ...c, vilao: { ...c.vilao, lembradoEm: hoje } } : null));
      return novo ? msgRecusa(novo.vilao.id) : null;
    },
  };
}

export const servicoFofa = criarServicoFofa({
  lerCacador: () => obter("cacador", "eu"),
  salvarCacador: (c) => salvar("cacador", c),
  listar: () => listar("diagnosticos"),
});
