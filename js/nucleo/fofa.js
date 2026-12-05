// FOFA em jogo e vilão pessoal (Livro 8, 9 e 12). Regras puras, sem DOM.
// Privacidade: nada daqui vai para log ou console.
import { AREAS, ORDEM_RANKS, rankDaNota } from "./regras.js";
import { portaisTeste, textosViloes, cadeadosPortais, fofa as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";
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

// Registro de um teste completo concluído -> { armas, brechas, portais, viloes }.
// armas e brechas: { areas: [{area, nota, rank}], desafios: [{area, titulo}] }.
// viloes: o pessoal primeiro, depois os das outras brechas.
export function montarFofa(registroTeste) {
  const portais = registroTeste.portais;
  const notas = Object.fromEntries(AREAS.map((a) => [a, portais[a].nota]));
  const resumo = (a) => ({ area: a, nota: notas[a], rank: rankDaNota(notas[a]) });
  const desafios = AREAS.flatMap((area) => portais[area].respostas.map((resposta, i) => (
    { area, resposta, titulo: portaisTeste[area].desafios[i].titulo }
  )));
  const limpo = ({ area, titulo }) => ({ area, titulo });

  const fracas = porNota(notas, 1).slice(0, 2);
  // uma área nunca é arma e brecha ao mesmo tempo (só acontece com notas empatadas)
  const fortes = porNota(notas, -1).filter((a) => !fracas.includes(a)).slice(0, 2);

  const melhores = desafios.filter((d) => d.resposta === 4).slice(0, 3);
  const piores = desafios.filter((d) => d.resposta <= 1).sort((a, b) => a.resposta - b.resposta).slice(0, 3);

  const viloes = [];
  for (const area of [...fracas, ...piores.map((d) => d.area)]) {
    const v = vilaoPessoal(area, portais[area].respostas);
    if (!viloes.some((x) => x.id === v.id)) viloes.push(v);
  }

  return {
    armas: { areas: fortes.map(resumo), desafios: melhores.map(limpo) },
    brechas: { areas: fracas.map(resumo), desafios: piores.map(limpo) },
    portais: portalRecomendado(fracas[0]),
    viloes,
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

// O que aconteceu com uma área em 90 dias (null = nada a contar).
// antes: { ranks, brechas: [áreas] } · depois: { ranks, brechas, armas }
export function mudancaDaArea(area, antes, depois) {
  const passo = ORDEM_RANKS.indexOf(depois.ranks[area]) - ORDEM_RANKS.indexOf(antes.ranks[area]);
  if (passo < 0) return "caiu";
  const era = antes.brechas.includes(area);
  const agora = depois.brechas.includes(area);
  if (!era && agora) return "virouBrecha";
  if (passo === 0) return null;
  if (era && depois.armas.includes(area)) return "virouArma";
  if (era && !agora) return "brechaFechada";
  return "ganhouTerreno";
}

export function compararAreas(antes, depois) {
  const passos = AREAS.map((a) => ORDEM_RANKS.indexOf(depois.ranks[a]) - ORDEM_RANKS.indexOf(antes.ranks[a]));
  const subiram = passos.filter((p) => p > 0).length;
  const cairam = passos.filter((p) => p < 0).length;
  const linhas = AREAS.map((area) => ({ area, caso: mudancaDaArea(area, antes, depois), r1: antes.ranks[area], r2: depois.ranks[area] }))
    .filter((l) => l.caso);
  return { subiram, cairam, iguais: AREAS.length - subiram - cairam, nenhumRank: subiram + cairam === 0, linhas };
}

// Comparação de uma FOFA de reavaliação (null se não há os ranks de antes).
export function comparacaoDaFofa(f) {
  if (!f?.antes?.ranks) return null;
  const areas = (lista) => lista.areas.map((x) => x.area);
  return compararAreas(
    { ranks: f.antes.ranks, brechas: areas(f.antes.brechas) },
    { ranks: f.ranks, brechas: areas(f.brechas), armas: areas(f.armas) },
  );
}

// Depois de um "não": a mesma mensagem, no máximo 1 vez por semana, só na sexta.
// Na Zona a missão do vilão não existe, então não há lembrete.
export function deveLembrarVilao(cacador, dia) {
  const v = cacador?.vilao;
  if (!v?.recusadaEm || v.aceitouMissao || cacador.zona?.ativa) return false;
  return diaDaSemana(dia) === 5 && v.recusadaEm !== dia && v.lembradoEm !== dia;
}

// ---- Espelho do Dinheiro (etapa 2.3) ----
// O vilão do Espelho assume o lugar do vilão financeiro: vira o pessoal e o primeiro da carta.
function assumirVilaoFinanceiro(cacador, id, respostasFinancas, hoje) {
  const entrada = entradaVilao(id, "financas", respostasFinancas);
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
  if (!cacador.espelho.vilao || areaMaisFraca(notas) !== "financas" || !respostasFinancas) return novo;
  return assumirVilaoFinanceiro(novo, cacador.espelho.vilao, respostasFinancas, hoje);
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
    const atual = entradaVilao(antigo.id, antigo.area, registro.portais[antigo.area].respostas);
    nova.viloes = [atual, ...nova.viloes.filter((v) => v.id !== antigo.id)];
  } else if (derrotado) {
    // o derrotado não volta na hora (as outras brechas sempre trazem outro vilão)
    nova.viloes = nova.viloes.filter((v) => v.id !== antigo.id);
  }
  const { id, area } = nova.viloes[0];

  const novo = {
    ...cacador,
    fofa: { ...nova, oportunidade: cacador.fofa?.oportunidade || "", ameaca: cacador.fofa?.ameaca || "", quando: hoje },
    vilao: continua ? antigo : { id, area, aceitouMissao: false, desde: hoje },
  };
  if (anterior) {
    novo.fofa.antes = { brechas: cacador.fofa?.brechas || montarFofa(anterior).brechas, ranks: ranksDe(anterior) };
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

  return {
    // Quem concluiu o teste antes da etapa 2.2 ganha a FOFA agora. Devolve true se criou.
    garantir() {
      return emOrdem(async () => {
        const cacador = await banco.lerCacador();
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
