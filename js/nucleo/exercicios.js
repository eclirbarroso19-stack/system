// Treino do CORPO por rank, em 3 partes (etapa 2.7). Lógica pura, sem DOM e sem banco.
// Tabela aprovada em 19/12/2026 (Livro 5.1). O rank usado é o rank do CORPO mostrado no STATUS.
import { somarDias } from "./dia.js";
import { aplicarTetoDiagnostico } from "./regras.js";
import { formatarNumero } from "./formato.js";

export const PARTES = ["superiores", "tronco", "inferiores"];
export const RANKS_TREINO = ["E", "D", "C", "B", "A", "S"];

export const TREINO_POR_RANK = {
  E: {
    superiores: ["2×8 flexões (pode apoiar os joelhos)", "2×10 mergulhos no banco", "2×10 roscas com mochila"],
    tronco: ["2×20s prancha", "2×8 remadas invertidas (joelhos dobrados)", "2×10 superman"],
    inferiores: ["2×12 agachamentos", "2×8 afundos por perna", "2×12 panturrilhas", "15 min caminhada"],
  },
  D: {
    superiores: ["3×10 flexões", "3×10 mergulhos no banco", "3×12 roscas com mochila"],
    tronco: ["3×20s prancha", "3×8 remadas invertidas", "3×12 superman", "3×12 abdominais curtos"],
    inferiores: ["3×15 agachamentos", "3×10 afundos por perna", "3×15 pontes de glúteo", "3×15 panturrilhas", "20 min caminhada"],
  },
  C: {
    superiores: ["3×12 flexões", "3×8 flexões diamante", "3×12 mergulhos no banco", "3×12 roscas com mochila"],
    tronco: ["3×30s prancha", "3×10 remadas invertidas", "3×20s prancha lateral por lado", "3×12 elevações de joelhos deitado"],
    inferiores: ["3×20 agachamentos", "3×10 afundos por perna", "3×15 pontes de glúteo", "3×20 panturrilhas", "20 min caminhada ou trote"],
  },
  B: {
    superiores: ["4×15 flexões", "4×10 flexões diamante", "3×15 mergulhos no banco (ou 3×8 nas paralelas)", "3×8 barras supinadas"],
    tronco: ["3×45s prancha", "4×12 remadas invertidas", "3×6 barras fixas", "3×12 elevações de pernas deitado", "3×30s prancha lateral por lado"],
    inferiores: ["4×20 agachamentos", "3×12 afundos por perna", "3×10 búlgaros por perna", "3×10 pontes com uma perna", "4×20 panturrilhas", "20 min corrida leve"],
  },
  A: {
    superiores: ["4×12 flexões pés elevados", "4×12 flexões diamante", "4×10 mergulhos nas paralelas", "4×10 barras supinadas", "3×8 flexões pike"],
    tronco: ["3×60s prancha", "4×8 barras fixas", "4×12 elevações de joelhos na barra", "3×15 remadas invertidas pés elevados"],
    inferiores: ["4×15 agachamentos com salto", "4×12 búlgaros por perna", "3×12 pontes com uma perna", "4×15 panturrilhas com uma perna", "25 min corrida"],
  },
  S: {
    superiores: ["5×6 flexões arqueiro por lado", "5×15 mergulhos nas paralelas", "5×12 barras supinadas", "4×8 flexões pike pés elevados"],
    tronco: ["4×12 barras fixas", "4×15 elevações de pernas na barra", "3×30s canoa (hollow)", "3×20s L-sit"],
    inferiores: ["5×6 agachamentos numa perna (com apoio) por perna", "4×15 búlgaros por perna", "4×20 panturrilhas com uma perna", "30 min corrida"],
  },
};

// Séries já preenchidas na janela "+ OUTRO EXERCÍCIO" e repetições padrão.
export const SERIES_POR_RANK = { E: 2, D: 3, C: 3, B: 4, A: 4, S: 5 };
export const REPETICOES_PADRAO = 12;
export const NOME_MAX = 40;

// Rank do CORPO (com o teto do diagnóstico). Sem rank ou rank estranho = E.
export function rankDoCorpo(ranksArea) {
  const r = aplicarTetoDiagnostico(ranksArea)?.corpo?.rank;
  return RANKS_TREINO.includes(r) ? r : "E";
}

export function exerciciosDaParte(rank, parte) {
  return (TREINO_POR_RANK[RANKS_TREINO.includes(rank) ? rank : "E"] || TREINO_POR_RANK.E)[parte] || [];
}

export function padroesDoExtra(rank) {
  return { series: SERIES_POR_RANK[RANKS_TREINO.includes(rank) ? rank : "E"], valor: REPETICOES_PADRAO, unidade: "repeticoes" };
}

// A parte sugerida para hoje: a treinada há mais tempo (ou nunca treinada), nunca a que foi
// treinada no dia do jogo anterior; empate segue SUPERIORES → TRONCO → INFERIORES.
// treinos: registros da store "treinos". Registros antigos, sem "partes", não contam.
export function sugerirParte(treinos, hoje) {
  const ontem = somarDias(hoje, -1);
  const ultimo = Object.fromEntries(PARTES.map((p) => [p, ""])); // "" = nunca treinada
  for (const t of treinos || []) {
    if (t.recuperacao || !Array.isArray(t.partes)) continue;
    for (const p of t.partes) if (p in ultimo && t.dia > ultimo[p]) ultimo[p] = t.dia;
  }
  let candidatas = PARTES.filter((p) => ultimo[p] !== ontem);
  if (!candidatas.length) candidatas = [...PARTES];
  return candidatas.reduce((melhor, p) => (ultimo[p] < ultimo[melhor] ? p : melhor), candidatas[0]);
}

// Muda as partes ligadas com um toque. Sempre 1 ou 2 ligadas: não dá para desligar a última,
// e ligar uma terceira troca a mais antiga. Devolve uma lista nova, na ordem em que foram ligadas.
export function alternarParte(ligadas, parte) {
  const atual = (ligadas || []).filter((p) => PARTES.includes(p));
  if (atual.includes(parte)) return atual.length > 1 ? atual.filter((p) => p !== parte) : atual;
  return atual.length >= 2 ? [atual[1], parte] : [...atual, parte];
}

// ---- Exercícios criados pelo jogador ----

// Lê "12,5" ou "12.5" como número; vazio = null; inválido = NaN.
function lerNumero(texto) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (t === "") return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

const inteiroPositivo = (n) => Number.isInteger(n) && n > 0;

// Valida o que veio da janela. entrada: { nome, series, valor, unidade: "repeticoes"|"segundos", kg }
// Devolve { ok: true, exercicio } (sem id) ou { ok: false, erro: "nome"|"series"|"valor"|"kg" }.
export function validarExtra({ nome, series, valor, unidade, kg } = {}) {
  const n = String(nome ?? "").trim().replace(/\s+/g, " ");
  if (!n || n.length > NOME_MAX) return { ok: false, erro: "nome" };
  const s = lerNumero(series);
  if (!inteiroPositivo(s)) return { ok: false, erro: "series" };
  const v = lerNumero(valor);
  if (!inteiroPositivo(v)) return { ok: false, erro: "valor" };
  const peso = lerNumero(kg);
  if (peso !== null && !(peso > 0)) return { ok: false, erro: "kg" };
  const porSegundos = unidade === "segundos";
  return {
    ok: true,
    exercicio: { nome: n, series: s, repeticoes: porSegundos ? null : v, segundos: porSegundos ? v : null, kg: peso },
  };
}

// "3×12 Rosca" · "3×30s Prancha" · com carga: "3×12 Rosca · 12,5 kg"
export function textoDoExtra(ex) {
  const medida = ex.segundos ? `${ex.segundos}s` : String(ex.repeticoes);
  return `${ex.series}×${medida} ${ex.nome}${ex.kg ? ` · ${formatarNumero(ex.kg)} kg` : ""}`;
}

export function extrasVazios() {
  return { superiores: [], tronco: [], inferiores: [] };
}

// Lista de exercícios criados, sempre com as 3 partes (cacador antigo não tem o campo).
export function lerExtras(cacador) {
  const e = cacador?.exerciciosCriados || {};
  return Object.fromEntries(PARTES.map((p) => [p, Array.isArray(e[p]) ? e[p] : []]));
}

// Devolve um novo objeto de extras com o exercício no fim da parte (id novo).
export function incluirExtra(extras, parte, exercicio, id) {
  const base = lerExtras({ exerciciosCriados: extras });
  return { ...base, [parte]: [...base[parte], { ...exercicio, id }] };
}

// Tira só da lista guardada daquela parte; os treinos já registrados não mudam.
export function retirarExtra(extras, parte, id) {
  const base = lerExtras({ exerciciosCriados: extras });
  return { ...base, [parte]: base[parte].filter((x) => x.id !== id) };
}

// ---- Marcação e registro ----

// Chaves do toque de marcar: texto da tabela ou "extra:ID".
export const chaveTabela = (parte, texto) => `${parte}:${texto}`;
export const chaveExtra = (parte, id) => `${parte}:extra:${id}`;

// O que vai para "exercicios" do registro: texto da tabela, ou o exercício criado completo
// (nome, séries, repetições ou segundos, kg). Só entram as partes ligadas.
export function exerciciosMarcados({ marcados, partes, rank, extras }) {
  const marcadas = new Set(marcados || []);
  const lista = [];
  const todosExtras = lerExtras({ exerciciosCriados: extras });
  for (const parte of partes || []) {
    for (const texto of exerciciosDaParte(rank, parte)) if (marcadas.has(chaveTabela(parte, texto))) lista.push(texto);
    for (const ex of todosExtras[parte]) {
      if (marcadas.has(chaveExtra(parte, ex.id))) lista.push({ nome: ex.nome, series: ex.series, repeticoes: ex.repeticoes, segundos: ex.segundos, kg: ex.kg });
    }
  }
  return lista;
}

// Registro da store "treinos". "partes" só entra quando há partes (treino antigo não tem o campo).
export function montarRegistroTreino({ dia, quando, modalidade, minutos, esforco, exercicios = [], nota = "", partes = [] }) {
  const registro = { dia, quando, modalidade, minutos, esforco, recuperacao: false, exercicios, nota };
  const validas = (partes || []).filter((p) => PARTES.includes(p));
  if (validas.length) registro.partes = validas;
  return registro;
}

const NOME_DA_PARTE = { superiores: "Superiores", tronco: "Tronco", inferiores: "Inferiores" };

// "Inferiores + Superiores" ("" se o treino é antigo, sem partes)
export function textoDasPartes(partes) {
  return (Array.isArray(partes) ? partes : []).filter((p) => p in NOME_DA_PARTE).map((p) => NOME_DA_PARTE[p]).join(" + ");
}

// ---- Rascunho do treino do dia ----

// Confere o que volta do rascunho (partes ligadas, exercícios marcados, janela aberta). Estranho vira vazio.
export function escolhasDoTreino(salvo) {
  const e = salvo && typeof salvo === "object" ? salvo : {};
  const partes = [];
  for (const p of Array.isArray(e.partes) ? e.partes : []) if (PARTES.includes(p) && !partes.includes(p)) partes.push(p);
  const j = e.janela;
  const janela = j && PARTES.includes(j.parte) ? { parte: j.parte, unidade: j.unidade === "segundos" ? "segundos" : "repeticoes" } : null;
  return {
    partes: partes.slice(-2),
    marcados: (Array.isArray(e.marcados) ? e.marcados : []).filter((m) => typeof m === "string"),
    janela,
  };
}
