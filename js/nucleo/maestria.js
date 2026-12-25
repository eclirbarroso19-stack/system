// Maestria das 7 áreas (Livro 4.1): a letra E–S continua gravada por dentro; na tela a área mostra nome + estrelas.
// Regras puras, sem DOM. A cor continua vindo só de corDoRank (regras.js).
import { ORDEM_RANKS } from "./regras.js";
import { maestria as textos } from "../textos-v2.js";

export const NOMES_MAESTRIA = { E: "NOVATO", D: "APRENDIZ", C: "ADEPTO", B: "VETERANO", A: "MESTRE", S: "LENDA" };
export const TOTAL_ESTRELAS = 6;

// Nota mínima de cada Maestria (as mesmas faixas de rankDaNota).
export const MINIMA_DO_RANK = { E: 0, D: 20, C: 40, B: 60, A: 75, S: 90 };

// "E" → { nome: "NOVATO", estrelas: 1, texto: "★☆☆☆☆☆" }. Rank vazio ou estranho → null.
export function maestriaDoRank(rank) {
  const i = ORDEM_RANKS.indexOf(rank);
  if (i < 0) return null;
  const estrelas = i + 1;
  return { nome: NOMES_MAESTRIA[rank], estrelas, texto: "★".repeat(estrelas) + "☆".repeat(TOTAL_ESTRELAS - estrelas) };
}

// "VETERANO ★★★★☆☆", para quem só precisa do texto.
export function textoDaMaestria(rank) {
  const m = maestriaDoRank(rank);
  return m ? `${m.nome} ${m.texto}` : "";
}

// Só o nome ("VETERANO"), ou "" se o rank for estranho.
export const nomeDaMaestria = (rank) => maestriaDoRank(rank)?.nome ?? "";

// A frase pequena do STATUS (A5). Null quando não há frase: LENDA, provisória, sem nota ou rank estranho.
export function faltaParaProxima({ nota, rank, provisorio } = {}) {
  if (provisorio) return null;
  const i = ORDEM_RANKS.indexOf(rank);
  if (i < 0 || rank === "S") return null;
  if (rank === "A") return textos.mestre;
  if (typeof nota !== "number" || !Number.isFinite(nota)) return null;
  const proximo = ORDEM_RANKS[i + 1];
  const n = Math.max(1, Math.ceil(MINIMA_DO_RANK[proximo] - nota));
  const modelo = n === 1 ? textos.falta1 : textos.faltam;
  return modelo.replace("{N}", String(n)).replace("{PRÓXIMA}", NOMES_MAESTRIA[proximo]);
}
