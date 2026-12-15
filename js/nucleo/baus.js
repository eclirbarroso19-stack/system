// Os 6 Baús do Caçador e a Dungeon do Ouro (Livro 7.1 e 7.1.1). Regras puras, sem DOM e sem banco.
// Os Baús são envelopes de mentira: o app só anota de quem é cada pedaço. Dinheiro em centavos.
import { nomesBaus, andaresDungeon, dungeon as textosDungeon } from "../textos-v2.js";
import { preencher } from "../textos.js";
import { resumoPeriodo, mesDoDia, somarMes } from "./ouro.js";

export const BAUS = nomesBaus;
export const ORDEM_BAUS = ["necessidades", "liberdade", "educacao", "longoPrazo", "diversao", "doacao", "guerra"];
export const BAUS_MENSAIS = ["necessidades", "educacao", "diversao", "doacao"]; // zeram no dia 1º
export const BAUS_DE_GUARDAR = ["liberdade", "longoPrazo"]; // não têm gasto: têm o GUARDEI
export const DIVERSAO_MINIMA = 5; // perfis endividado e renda muito baixa
export const PASSO_PERCENTUAL = 5;

// % padrão de cada perfil (o Livro dá faixas; aqui viraram números que somam 100).
export const PERFIS = {
  organizado: { necessidades: 55, liberdade: 10, educacao: 10, longoPrazo: 10, diversao: 10, doacao: 5 },
  endividado: { necessidades: 70, liberdade: 0, educacao: 0, longoPrazo: 0, diversao: 5, doacao: 0, guerra: 25 },
  "renda-baixa": { necessidades: 85, liberdade: 0, educacao: 5, longoPrazo: 5, diversao: 5, doacao: 0 },
  jovem: { necessidades: 30, liberdade: 20, educacao: 20, longoPrazo: 10, diversao: 20, doacao: 0 },
};
// Perfis em que a Liberdade começa só no simbólico (R$ 1 por dia no GUARDEI).
export const PERFIS_SIMBOLICOS = ["endividado", "renda-baixa"];
export const SIMBOLICO_CENTAVOS = 100;

export const temGuerra = (perfil) => "guerra" in (PERFIS[perfil] || {});
export const bausDoPerfil = (perfil) => ORDEM_BAUS.filter((b) => b in (PERFIS[perfil] || PERFIS.organizado));
// Baús de onde pode sair um gasto (Liberdade e Longo Prazo não têm gasto).
export const bausDeGasto = (perfil) => bausDoPerfil(perfil).filter((b) => !BAUS_DE_GUARDAR.includes(b));

// Os Baús que existem hoje saem das porcentagens gravadas: o de Guerra some quando o último monstro cai.
export const bausDaConfig = (config) => ORDEM_BAUS.filter((b) => b in (config?.percentuais || {}));
export const bausDeGastoDaConfig = (config) => bausDaConfig(config).filter((b) => !BAUS_DE_GUARDAR.includes(b));
export const temGuerraAtiva = (config) => "guerra" in (config?.percentuais || {});
// Para as contas do passado: um Baú de Guerra desfeito continua dono dos gastos que foram dele.
export const temGuerraNoHistorico = (config) => temGuerraAtiva(config) || !!config?.guerraEncerrada;

// Último monstro derrotado (Livro 7.1.1): metade do % da Guerra vai para a Liberdade e metade para o
// Longo Prazo (ponto ímpar: Longo Prazo, porque a reserva vem primeiro).
export function encerrarGuerra(config, dia) {
  if (!temGuerraAtiva(config)) return config;
  const { guerra, ...p } = config.percentuais;
  const liberdade = Math.floor(guerra / 2);
  return {
    ...config,
    percentuais: { ...p, liberdade: (p.liberdade || 0) + liberdade, longoPrazo: (p.longoPrazo || 0) + guerra - liberdade },
    guerraEncerrada: { dia, antes: { ...config.percentuais } },
  };
}

// Voltou a existir monstro: o Baú de Guerra volta (devolvendo as metades, ou como era antes).
export function reabrirGuerra(config) {
  if (!config?.guerraEncerrada || temGuerraAtiva(config) || !temGuerra(config.perfil)) return config;
  const { guerraEncerrada: { antes }, ...resto } = config;
  const liberdade = Math.floor(antes.guerra / 2);
  const p = { ...config.percentuais, guerra: antes.guerra };
  p.liberdade -= liberdade;
  p.longoPrazo -= antes.guerra - liberdade;
  return { ...resto, percentuais: p.liberdade >= 0 && p.longoPrazo >= 0 ? p : { ...antes } };
}

// Categoria de saída -> Baú (textos-v2.md, "Para qual Baú vai cada gasto").
// "dividas" vai para o Baú de Guerra; em "outros" o jogador escolhe (null).
export const MAPA_BAU = {
  moradia: "necessidades",
  contas: "necessidades",
  mercado: "necessidades",
  transporte: "necessidades",
  saude: "necessidades",
  educacao: "educacao",
  dividas: "guerra",
  "comida-fora": "diversao",
  lazer: "diversao",
  compras: "diversao",
  doacao: "doacao",
  outros: null,
};

// Baú de uma categoria. Perfil sem Baú de Guerra: dívidas caem em Necessidades.
export function bauDaCategoria(categoria, { temGuerra = false } = {}) {
  const bau = MAPA_BAU[categoria] ?? null;
  return bau === "guerra" && !temGuerra ? "necessidades" : bau;
}

// O Baú de um gasto. Lançamento sem o campo "bau" (feito antes dos Baús) usa o da categoria.
export function bauDoLancamento(l, opcoes = {}) {
  if (l.bau === undefined) return bauDaCategoria(l.categoria, opcoes);
  return l.bau === "guerra" && !opcoes.temGuerra ? "necessidades" : l.bau;
}

// Devolve { ok, total, erro: null | "invalido" | "soma" | "diversao" }.
// semGuerra: o Baú de Guerra já foi desfeito.
export function validarPercentuais(p, perfil, { semGuerra = false } = {}) {
  const chaves = Object.keys(PERFIS[perfil] || {}).filter((b) => !(semGuerra && b === "guerra"));
  const valores = chaves.map((b) => p?.[b]);
  const total = valores.reduce((s, v) => s + (Number.isInteger(v) ? v : 0), 0);
  const sobrando = Object.keys(p || {}).some((b) => !chaves.includes(b));
  let erro = null;
  if (!chaves.length || sobrando || valores.some((v) => !Number.isInteger(v) || v < 0)) erro = "invalido";
  else if (total !== 100) erro = "soma";
  else if (PERFIS_SIMBOLICOS.includes(perfil) && p.diversao < DIVERSAO_MINIMA) erro = "diversao";
  return { ok: !erro, total, erro };
}

// Divide uma entrada pelas %, sem perder nenhum centavo: o resto vai para Necessidades.
export function distribuir(valorCentavos, percentuais) {
  if (!Number.isInteger(valorCentavos) || valorCentavos < 0) throw new Error("Valor inválido.");
  const partes = {};
  let usado = 0;
  for (const [bau, pct] of Object.entries(percentuais)) {
    partes[bau] = Math.floor((valorCentavos * pct) / 100);
    usado += partes[bau];
  }
  partes.necessidades = (partes.necessidades || 0) + (valorCentavos - usado);
  return partes;
}

// Divisão feita à mão: centavos inteiros, nenhum negativo e a soma igual à entrada.
export function distribuicaoValida(partes, valorCentavos) {
  const valores = Object.values(partes || {});
  return valores.every((v) => Number.isInteger(v) && v >= 0) && valores.reduce((s, v) => s + v, 0) === valorCentavos;
}

// Entradas do mês que ainda não foram divididas nos Baús.
export function semDistribuir(lancamentos, ym) {
  return lancamentos.filter((l) => l.tipo === "entrada" && !l.distribuicao && mesDoDia(l.dia) === ym);
}

// Verde; amarela a partir de 80% usado; vermelha quando passa de 100%.
export function corDaBarra(usado, planejado) {
  if (usado > planejado) return "vermelha";
  return planejado > 0 && usado * 100 >= planejado * 80 ? "amarela" : "verde";
}

const somar = (lista, valor) => lista.reduce((s, l) => s + valor(l), 0);
const planejadoDe = (bau, lista) => somar(lista, (l) => (l.tipo === "entrada" ? l.distribuicao?.[bau] || 0 : 0));
const gastoDe = (bau, lista, opcoes) => somar(lista, (l) => (l.tipo === "saida" && bauDoLancamento(l, opcoes) === bau ? l.valorCentavos : 0));
const movimento = (tipo, bau, lista) => somar(lista, (l) => (l.tipo === tipo && l.bau === bau ? l.valorCentavos : 0));

// Planejado (distribuições do mês) x usado (gastos do Baú). Nos Baús de guardar, "usado" é o que foi guardado.
// Devolve { planejado, usado, pct, cor }.
export function saldoDoMes(bau, ym, lancamentos, opcoes = {}) {
  const doMes = lancamentos.filter((l) => mesDoDia(l.dia) === ym);
  const planejado = planejadoDe(bau, doMes);
  const guardar = BAUS_DE_GUARDAR.includes(bau);
  const usado = guardar ? movimento("guardei", bau, doMes) : gastoDe(bau, doMes, opcoes);
  const pct = planejado > 0 ? Math.round((usado / planejado) * 100) : usado > 0 ? 100 : 0;
  return { planejado, usado, pct, cor: guardar ? "verde" : corDaBarra(usado, planejado) };
}

// Liberdade e Longo Prazo: o que foi guardado (mais as sobras e o que veio do Baú de Guerra) menos as retiradas.
export function acumulado(bau, lancamentos) {
  return movimento("guardei", bau, lancamentos) + movimento("sobra", bau, lancamentos)
    + movimento("conversao", bau, lancamentos) - movimento("retirada", bau, lancamentos);
}

// Baú de Guerra: acumula mês a mês. Disponível = o que veio de antes + o que entrou no mês.
// desde = "AAAA-MM" em que os Baús foram criados (gastos de antes não contam contra ele).
// Pagar mais do que havia não deixa o Baú negativo no mês seguinte.
export function guerraNoMes(ym, lancamentos, desde = ym) {
  let mes = desde < ym ? desde : ym;
  let veio = 0;
  for (;;) {
    const doMes = lancamentos.filter((l) => mesDoDia(l.dia) === mes);
    // "conversao": o que saiu da Guerra para a Liberdade e o Longo Prazo quando ela foi desfeita
    const convertido = somar(doMes, (l) => (l.tipo === "conversao" ? l.valorCentavos : 0));
    const disponivel = Math.max(0, veio + planejadoDe("guerra", doMes) + movimento("sobra", "guerra", doMes) - convertido);
    const usado = gastoDe("guerra", doMes, { temGuerra: true });
    const resta = Math.max(0, disponivel - usado);
    if (mes === ym) {
      const pct = disponivel > 0 ? Math.round((usado / disponivel) * 100) : usado > 0 ? 100 : 0;
      return { planejado: disponivel, usado, resta, pct, cor: corDaBarra(usado, disponivel) };
    }
    veio = resta;
    mes = somarMes(mes, 1);
  }
}

// Fecha um mês: os 4 Baús mensais zeram. Nenhum centavo some na virada, então a sobra junta:
// o que restou nos 4 mensais, o planejado para Liberdade e Longo Prazo que não foi guardado (ajuste 2.4.1)
// e as entradas que ficaram sem distribuir. O que um mensal estourou (e o gasto sem Baú) sai dessa conta,
// porque o dinheiro é um só. Liberdade, Longo Prazo e Guerra acumulam.
export function fecharMes(ym, lancamentos, opcoes = {}) {
  const porBau = Object.fromEntries(BAUS_MENSAIS.map((b) => [b, saldoDoMes(b, ym, lancamentos, opcoes)]));
  const naoGuardado = somar(BAUS_DE_GUARDAR, (b) => {
    const s = saldoDoMes(b, ym, lancamentos);
    return Math.max(0, s.planejado - s.usado);
  });
  const semDestino = somar(semDistribuir(lancamentos, ym), (e) => e.valorCentavos);
  const semBau = somar(lancamentos, (l) => (mesDoDia(l.dia) === ym && l.tipo === "saida" && !bauDoLancamento(l, opcoes) ? l.valorCentavos : 0));
  const sobra = Math.max(0, somar(Object.values(porBau), (s) => s.planejado - s.usado) + naoGuardado + semDestino - semBau);
  return { mes: ym, sobra, naoGuardado, semDestino, porBau };
}

// Para onde a sobra pode ir.
export const destinosDaSobra = (config) => ["liberdade", "longoPrazo", ...(temGuerraAtiva(config) ? ["guerra"] : [])];

// ---- Dungeon do Ouro ----
export const ANDARES = andaresDungeon;
export const MESES_PARA_RESERVA = 3;

// A escada da Dungeon (ajuste 2.6.1): 5 degraus. estado: "concluido" ✓ · "atual" ▶ · "proximo" (aberto, ainda não chegou)
// · "trancado" 🔒 (4 e 5 na v2, mesmo quando o andar salvo já é 4: o degrau só destranca na versão futura).
export function degrausDaEscada(andar) {
  return ANDARES.map((a) => {
    const estado = a.cadeado ? "trancado" : a.numero < andar ? "concluido" : a.numero === andar ? "atual" : "proximo";
    return { numero: a.numero, curto: a.curto, cor: a.cor, estado, marca: { concluido: "✓", atual: "▶", trancado: "🔒", proximo: "" }[estado] };
  });
}

// Texto alternativo da escada (quem não enxerga a cor nem a forma).
export function textoDaEscada(andar) {
  const degraus = degrausDaEscada(andar);
  const atual = ANDARES[andar - 1];
  if (atual?.cadeado) return preencher(textosDungeon.escadaNoTrancado, { N: atual.numero, NOME: atual.nome });
  const lista = (estado) => degraus.filter((d) => d.estado === estado).map((d) => d.numero).join(", ");
  return [
    preencher(textosDungeon.escada, { N: andar, NOME: atual.nome }),
    lista("concluido") && preencher(textosDungeon.escadaConcluidos, { LISTA: lista("concluido") }),
    lista("trancado") && preencher(textosDungeon.escadaTrancados, { LISTA: lista("trancado") }),
  ].filter(Boolean).join(" ");
}

// Quantos meses seguidos, terminando no mês passado, fecharam com sobra no Registro do Ouro.
export function mesesComSobra(lancamentos, mesAtual) {
  let n = 0;
  for (let mes = somarMes(mesAtual, -1); ; mes = somarMes(mes, -1), n++) {
    if (resumoPeriodo(lancamentos.filter((l) => mesDoDia(l.dia) === mes)).sobrou <= 0) return n;
  }
}

// Diagnóstico no vermelho: Finanças p1 (contas) ou p3 (dívidas) com 0 ou 1.
export function noVermelho(respostasFinancas) {
  return !!respostasFinancas && (respostasFinancas[0] <= 1 || respostasFinancas[2] <= 1);
}

// estado: { andar (o salvo, se houver), respostasFinancas, atrasadas (nº de monstros atrasados),
// dividasEmDia (true/false/null quando não dá para saber), mesesComSobra, reservaCompleta }.
// O andar nunca desce sozinho: subir é conquista. 4 e 5 ficam com cadeado na v2.
export function andarAtual({ andar, respostasFinancas, atrasadas = 0, dividasEmDia = null, mesesComSobra: meses = 0, reservaCompleta = false }) {
  let a = andar ?? (noVermelho(respostasFinancas) || atrasadas > 0 ? 1 : 2);
  if (a === 1 && dividasEmDia === true && !atrasadas) a = 2;
  if (a === 2 && !atrasadas && meses >= MESES_PARA_RESERVA) a = 3;
  if (a === 3 && reservaCompleta) a = 4;
  return a;
}

// Barra até o próximo andar. 1: dívidas em dia; 2: meses com sobra; 3: % da reserva.
export function progressoDoAndar(andar, { meses = 0, dividas, reservaPct = 0 } = {}) {
  if (andar === 1) return dividas?.total ? dividas : { feito: 0, total: 1 };
  if (andar === 2) return { feito: Math.min(meses, MESES_PARA_RESERVA), total: MESES_PARA_RESERVA };
  if (andar === 3) return { feito: reservaPct, total: 100 };
  return { feito: 0, total: 1 };
}

// ---- Jovem Pé-de-Meia ----
export const seladoPodeAbrir = (selado, hoje) => !!selado?.formatura && hoje >= selado.formatura;
