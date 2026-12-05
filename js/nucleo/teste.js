// Teste do Despertar completo (Livro 12): 7 portais de 6 desafios. Lógica pura, sem DOM.
// Os textos ficam em textos-v2.js. Respostas = índices de 0 a 4 (null = ainda sem resposta).
// Privacidade: nenhuma resposta vai para log ou console.
import { AREAS, rankDaNota, notaDaOpcao } from "./regras.js";
import { diasEntre } from "./dia.js";

export const PORTAIS = AREAS; // um portal por área, na ordem fixa
export const DESAFIOS_POR_PORTAL = 6;
export const TETO_TESTE_COMPLETO = 89; // Livro 12: o teste completo dá no máximo Rank A
export const PRAZO_PORTAL_DIAS = 7;

// Atributo inicial de cada área. Corpo tem 3 próprios; Mente não tem (o MP vem dos check-ins).
export const ATRIBUTO_DA_AREA = {
  financas: "financas",
  gestao: "disciplina",
  profissional: "inteligencia",
  relacionamentos: "carisma",
  espiritualidade: "espirito",
};

const media = (lista) => lista.reduce((s, v) => s + v, 0) / lista.length;
const comTeto = (v) => Math.min(Math.round(v), TETO_TESTE_COMPLETO);

export function portalCompleto(respostas) {
  return Array.isArray(respostas) && respostas.length === DESAFIOS_POR_PORTAL
    && respostas.every((r) => Number.isInteger(r) && r >= 0 && r <= 4);
}

// Devolve { nota, rank, atributos } de um portal respondido por inteiro.
export function notaDoPortal(area, respostas) {
  if (!portalCompleto(respostas)) throw new Error("Portal incompleto.");
  const pontos = respostas.map(notaDaOpcao); // 0, 25, 50, 75, 100
  let nota;
  let atributos = {};
  if (area === "corpo") {
    const [p1, p2, p3, p4, p5, p6] = pontos;
    atributos = { forca: comTeto(p2), agilidade: comTeto(p3), vitalidade: comTeto(media([p1, p4, p5, p6])) };
    nota = comTeto(media([atributos.forca, atributos.agilidade, atributos.vitalidade]));
  } else {
    nota = comTeto(media(pontos));
    if (ATRIBUTO_DA_AREA[area]) atributos = { [ATRIBUTO_DA_AREA[area]]: nota };
  }
  return { nota, rank: rankDaNota(nota), atributos };
}

// Portais sensíveis: o fechamento mostra a mensagem calma e o CVV 188.
export function precisaCuidado(area, respostas) {
  if (area === "mente") return notaDoPortal(area, respostas).nota <= 25 || respostas[0] === 0 || respostas[1] === 0;
  if (area === "espiritualidade") return respostas[0] === 0 || respostas[5] === 0;
  return false;
}

// Portal aberto (sem concluidoEm) há mais de 7 dias recomeça: as cenas falam das últimas semanas.
export function portalExpirado(portal, hoje) {
  if (!portal || portal.concluidoEm || !portal.iniciadoEm) return false;
  return diasEntre(portal.iniciadoEm, hoje) > PRAZO_PORTAL_DIAS;
}

// Onde o jogador está. portalAtual 0–6 e desafioAtual 0–5 (o primeiro sem resposta).
export function estadoDoTeste(registro, hoje) {
  const portais = registro?.portais || {};
  const indice = PORTAIS.findIndex((a) => !portais[a]?.concluidoEm);
  if (indice === -1) return { portalAtual: PORTAIS.length - 1, desafioAtual: DESAFIOS_POR_PORTAL - 1, concluido: true, expirou: false };
  const portal = portais[PORTAIS[indice]];
  const expirou = portalExpirado(portal, hoje);
  let desafio = 0;
  if (portal && !expirou) {
    desafio = portal.respostas.findIndex((r) => r === null);
    if (desafio === -1) desafio = DESAFIOS_POR_PORTAL - 1;
  }
  return { portalAtual: indice, desafioAtual: desafio, concluido: false, expirou };
}
