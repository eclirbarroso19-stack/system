// Espelho do Dinheiro (Livro 7.1; roteiros de dinheiro de Klontz). Regras puras, sem DOM.
// Não muda o rank de Finanças. Privacidade: nenhuma resposta vai para log ou console.
import { cenasEspelho, escalaEspelho, compromissosOuro, perfisBaus } from "../textos-v2.js";

export const CENAS_ESPELHO = cenasEspelho;
export const ESCALA_ESPELHO = escalaEspelho; // o índice é o valor: 0 a 4
export const COMPROMISSOS = compromissosOuro;
export const PERFIS_BAUS = Object.keys(perfisBaus);

export const ROTEIROS = ["evita", "idolatra", "status", "vigilante"]; // a ordem desempata
export const SOMA_MINIMA = 5; // cada roteiro tem 2 cenas: máximo 8

const VILAO_DO_ROTEIRO = { evita: "mapinguari", idolatra: "curupira", status: "boto" };

export function espelhoCompleto(respostas) {
  return Array.isArray(respostas) && respostas.length === CENAS_ESPELHO.length
    && respostas.every((r) => Number.isInteger(r) && r >= 0 && r <= 4);
}

export function resultadoEspelho(respostas) {
  if (!espelhoCompleto(respostas)) throw new Error("Espelho incompleto.");
  const somas = Object.fromEntries(ROTEIROS.map((r) => [r, 0]));
  CENAS_ESPELHO.forEach((cena, i) => { somas[cena.roteiro] += respostas[i]; });
  const maior = Math.max(...ROTEIROS.map((r) => somas[r]));
  const roteiro = maior >= SOMA_MINIMA ? ROTEIROS.find((r) => somas[r] === maior) : "equilibrado";
  return {
    somas,
    roteiro,
    vilao: VILAO_DO_ROTEIRO[roteiro] || null,
    armaVigilante: somas.vigilante >= SOMA_MINIMA,
    avisoPrudencia: somas.vigilante === 8,
  };
}

// respostasFinancas: as 6 do portal de Finanças (p1 = índice 0).
export function perfilSugerido({ respostasFinancas, recebePeDeMeia }) {
  if (recebePeDeMeia) return "jovem";
  const r = respostasFinancas || [];
  if (r[2] <= 1) return "endividado"; // p3: dívidas
  if (r[0] === 0) return "renda-baixa"; // p1: contas (sem dívida grande, já visto acima)
  return "organizado";
}
