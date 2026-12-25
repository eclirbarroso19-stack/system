// Regras do Registro do Ouro (Livro 7.1). Lógica pura, sem DOM e sem banco. Dinheiro em centavos.
import { categoriasSaida, categoriasEntrada } from "../textos.js";
import { somarDias, diaDaSemana } from "./dia.js";
import { formatarReais } from "./formato.js";

// Livro 5.2: um lançamento pode ter data passada, até 60 dias atrás e nunca no futuro.
export const DIAS_ATRAS_MAX = 60;

export function limitesDaData(hoje) {
  return { min: somarDias(hoje, -DIAS_ATRAS_MAX), max: hoje };
}

export function dataDoLancamentoValida(data, hoje) {
  const { min, max } = limitesDaData(hoje);
  return /^\d{4}-\d{2}-\d{2}$/.test(data || "") && somarDias(data, 0) === data && data >= min && data <= max;
}

// Só o lançamento do próprio dia dá XP/Cristais e mexe na missão 4.
export function mexeNoDia(lancamento, hoje) {
  return lancamento?.dia === hoje;
}

// essencialPadrao: true, false, ou null quando o jogador precisa escolher ("Outros").
export const CATEGORIAS_SAIDA = categoriasSaida.map((c) => ({
  ...c,
  essencialPadrao: c.tipo === "essencial" ? true : c.tipo === "nao-essencial" ? false : null,
}));
export const CATEGORIAS_ENTRADA = categoriasEntrada.map((c) => ({ ...c, essencialPadrao: null }));

export function categoriaPorId(tipo, id) {
  const lista = tipo === "entrada" ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA;
  return lista.find((c) => c.id === id) || null;
}

// Movimentos entre Baús (etapa 2.4): não entram em "entrou" nem em "saiu".
export const BAUS_DO_MOVIMENTO = {
  guardei: ["liberdade", "longoPrazo"],
  retirada: ["longoPrazo"], // a Liberdade só recebe
  sobra: ["liberdade", "longoPrazo", "guerra"], // destino da sobra na virada do mês
  conversao: ["liberdade", "longoPrazo"], // o que veio do Baú de Guerra desfeito (etapa 2.5)
};
export const ehMovimento = (l) => !!l && l.tipo in BAUS_DO_MOVIMENTO;
// O que conta como "registro do Ouro" num dia (retirada e sobra não contam).
export const ehRegistro = (l) => l.tipo === "saida" || l.tipo === "entrada" || l.tipo === "guardei";

export function criarMovimento({ tipo, bau, valorCentavos, motivo = "", mes = null }, dia, quando) {
  if (!(tipo in BAUS_DO_MOVIMENTO)) throw new Error("Tipo inválido.");
  if (!BAUS_DO_MOVIMENTO[tipo].includes(bau)) throw new Error("Baú inválido.");
  if (!Number.isInteger(valorCentavos) || valorCentavos <= 0) throw new Error("Valor inválido.");
  const novo = { dia, quando, tipo, bau, valorCentavos };
  if (tipo === "retirada") {
    if (!motivo.trim()) throw new Error("A retirada pede o motivo.");
    novo.motivo = motivo.trim();
  }
  if (tipo === "sobra") novo.mes = mes;
  return novo;
}

// Não perguntam "Foi por impulso?": doação (2.4.1) e parcela de dívida (2.5.1).
export const SEM_PERGUNTA_DE_IMPULSO = ["doacao", "dividas"];

// Monta o registro do banco. `dia` vem de diaDoJogo() (madrugada até 4h conta no dia anterior).
// bau (só gasto) e distribuicao (só entrada) são guardados quando informados (etapa 2.4).
// monstroId e dano (quanto do HP este gasto tirou) só existem em "Dívidas e parcelas" (etapa 2.5).
// vencimento: a parcela que o JÁ PAGUEI do aviso quitou (ajuste 2.5.1).
// contratoId e contratoVencimento ("AAAA-MM-DD"): o gasto que paga um Contrato (etapa 3.1); um lançamento só, como qualquer gasto.
export function criarLancamento({ tipo, valorCentavos, categoria, essencial = null, impulso = false, nota = "", bau, distribuicao, monstroId, dano, vencimento, contratoId, contratoVencimento }, dia, quando) {
  if (tipo !== "saida" && tipo !== "entrada") throw new Error("Tipo inválido.");
  if (!Number.isInteger(valorCentavos) || valorCentavos <= 0) throw new Error("Valor inválido.");
  const cat = categoriaPorId(tipo, categoria);
  if (!cat) throw new Error("Categoria inválida.");
  const ehSaida = tipo === "saida";
  return {
    dia, quando, tipo, valorCentavos, categoria,
    essencial: ehSaida ? (essencial === null || essencial === undefined ? cat.essencialPadrao : !!essencial) : null,
    impulso: ehSaida && categoria !== "dividas" ? !!impulso : false, // parcela nunca é impulso
    nota: nota || "",
    ...(ehSaida && bau !== undefined ? { bau } : {}),
    ...(ehSaida && categoria === "dividas" && monstroId ? { monstroId, ...(dano === undefined ? {} : { dano }), ...(vencimento ? { vencimento } : {}) } : {}),
    ...(!ehSaida && distribuicao ? { distribuicao } : {}),
    ...(ehSaida && contratoId && contratoVencimento ? { contratoId, contratoVencimento } : {}),
  };
}

// Totais de um período. Tudo em centavos.
// essencial = saídas essenciais; naoEssencial = as demais saídas. impulsos = soma das saídas por impulso.
// Doação e dízimo (ajuste 2.4.1) sai do dinheiro, mas fica fora das duas somas: tem a própria linha.
export const foraDoEssencial = (l) => l.categoria === "doacao";

export function tagsDoLancamento(l) {
  return [
    ...(l.impulso ? ["impulso"] : []),
    ...(l.tipo === "saida" && l.essencial === false && !foraDoEssencial(l) ? ["naoEssencial"] : []),
  ];
}

export function resumoPeriodo(lancamentos = []) {
  let entrou = 0, saiu = 0, essencial = 0, naoEssencial = 0, doacao = 0, impulsos = 0, qtdImpulsos = 0;
  const porCat = {};
  for (const l of lancamentos) {
    if (l.tipo === "entrada") { entrou += l.valorCentavos; continue; }
    if (l.tipo !== "saida") continue;
    saiu += l.valorCentavos;
    if (foraDoEssencial(l)) doacao += l.valorCentavos;
    else if (l.essencial === true) essencial += l.valorCentavos;
    else naoEssencial += l.valorCentavos;
    if (l.impulso) { impulsos += l.valorCentavos; qtdImpulsos++; }
    porCat[l.categoria] = (porCat[l.categoria] || 0) + l.valorCentavos;
  }
  const porCategoria = Object.entries(porCat)
    .map(([categoria, total]) => ({ categoria, total }))
    .sort((a, b) => b.total - a.total || a.categoria.localeCompare(b.categoria));
  return { entrou, saiu, sobrou: entrou - saiu, essencial, naoEssencial, doacao, impulsos, qtdImpulsos, porCategoria };
}

// Missão 4: >=1 registro de saída ou GUARDEI (ou "Hoje não gastei nada") e nenhum gasto por impulso.
// motivo: "impulso" | "sem-registro" | "registros" | "sem-gastos"
export function statusMissaoOuro(lancamentosDoDia = [], semGastos = false) {
  const saidas = lancamentosDoDia.filter((l) => l.tipo === "saida");
  if (saidas.some((l) => l.impulso)) return { cumprida: false, motivo: "impulso" };
  if (saidas.length > 0 || lancamentosDoDia.some((l) => l.tipo === "guardei")) return { cumprida: true, motivo: "registros" };
  if (semGastos) return { cumprida: true, motivo: "sem-gastos" };
  return { cumprida: false, motivo: "sem-registro" };
}

// O Ouro paga no máximo +10 XP +1 Cristal por dia.
// Devolve o que fazer agora, dado o estado do dia:
//  - completarMissao: marcar a missão 4 (e pagá-la, se ainda não pagou)
//  - desmarcarMissao: um impulso derrubou a missão (a recompensa já paga NÃO é estornada)
//  - pagarRegistro: pagar "Registro do Ouro do dia" (quando há impulso e nada foi pago)
export function planoDoOuro({ lancamentosDoDia = [], semGastos = false, missaoMarcada = false, jaPagou = false }) {
  const st = statusMissaoOuro(lancamentosDoDia, semGastos);
  const temRegistro = lancamentosDoDia.some(ehRegistro);
  return {
    status: st,
    completarMissao: st.cumprida && !missaoMarcada,
    desmarcarMissao: !st.cumprida && missaoMarcada,
    pagarRegistro: !jaPagou && !st.cumprida && temRegistro,
    pagaMissao: st.cumprida && !missaoMarcada && !jaPagou,
  };
}

// ---- Lista por dia (tela OURO) ----
// Separa os lançamentos em { hoje: [...], anteriores: [{dia, lancamentos, saiu, entrou}] }.
// Dias do mais recente ao mais antigo (só os que têm lançamento); dentro do dia, o mais novo primeiro.
export function agruparPorDia(lancamentos = [], hoje) {
  const ordenados = [...lancamentos].sort((a, b) => b.dia.localeCompare(a.dia) || b.quando - a.quando);
  const anteriores = [];
  for (const l of ordenados) {
    if (l.dia === hoje) continue;
    let grupo = anteriores[anteriores.length - 1];
    if (grupo?.dia !== l.dia) anteriores.push((grupo = { dia: l.dia, lancamentos: [], saiu: 0, entrou: 0 }));
    grupo.lancamentos.push(l);
    if (l.tipo === "entrada") grupo.entrou += l.valorCentavos;
    else if (l.tipo === "saida") grupo.saiu += l.valorCentavos;
  }
  return { hoje: ordenados.filter((l) => l.dia === hoje), anteriores };
}

const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Ex.: "▸ Sáb 28/11 · 3 lançamentos · −R$ 230,28". Dia só com entrada mostra apenas o "+R$".
export function tituloDoDia({ dia, lancamentos, saiu, entrou }, aberto = false) {
  const [, m, d] = dia.split("-");
  const n = lancamentos.length;
  const partes = [`${aberto ? "▾" : "▸"} ${SEMANA_CURTA[diaDaSemana(dia)]} ${d}/${m}`, `${n} ${n === 1 ? "lançamento" : "lançamentos"}`];
  if (saiu > 0) partes.push(`−${formatarReais(saiu)}`);
  if (entrou > 0) partes.push(`+${formatarReais(entrou)}`);
  return partes.join(" · ");
}

// ---- Meses ("AAAA-MM") ----
export function mesDoDia(dia) {
  return dia.slice(0, 7);
}

export function limitesDoMes(ym) {
  return { inicio: `${ym}-01`, fim: `${ym}-31` }; // "AAAA-MM-31" compara certo como texto
}

export function somarMes(ym, n) {
  const [a, m] = ym.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

const NOMES_MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function nomeDoMes(ym) {
  const [a, m] = ym.split("-").map(Number);
  const nome = NOMES_MESES[m - 1];
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${a}`;
}

// Aplica uma edição. Nunca altera "id", "tipo" de movimento, "dia" nem "quando" (a hora exata do lançamento).
export function aplicarEdicao(atual, mudancas = {}) {
  const base = { ...atual };
  // outra categoria: o Baú volta a vir dela. Outro valor de entrada: a divisão antiga não vale mais.
  // trocar a categoria também solta o gasto do Contrato que ele pagava (mudar valor, data ou nota mantém).
  if (mudancas.categoria && mudancas.categoria !== atual.categoria) { delete base.bau; delete base.contratoId; delete base.contratoVencimento; }
  if (atual.tipo === "entrada" && mudancas.valorCentavos !== undefined && mudancas.valorCentavos !== atual.valorCentavos) delete base.distribuicao;
  if (mudancas.monstroId !== undefined && mudancas.monstroId !== atual.monstroId) delete base.vencimento;
  const dados = { ...base, ...mudancas };
  const novo = ehMovimento(atual)
    ? criarMovimento({ ...dados, tipo: atual.tipo }, atual.dia, atual.quando)
    : criarLancamento(dados, atual.dia, atual.quando);
  if (atual.id !== undefined) novo.id = atual.id;
  return novo;
}
