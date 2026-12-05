// FOFA em jogo e vilão pessoal (Livro 8, 9 e 12). Regras puras, sem DOM.
// Privacidade: nada daqui vai para log ou console.
import { AREAS, rankDaNota } from "./regras.js";
import { portaisTeste, textosViloes, cadeadosPortais } from "../textos-v2.js";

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
