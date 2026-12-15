// Relatório do Mês (Livro 6.3; textos-v2.md, etapa 2.6). Regras puras, sem DOM e sem banco.
import { mesDoDia, somarMes, resumoPeriodo, ehRegistro, nomeDoMes, categoriaPorId } from "./ouro.js";
import { formatarReais } from "./formato.js";
import { relatorio as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";
import { saldoDoMes, temGuerraAtiva, temGuerraNoHistorico, BAUS_DE_GUARDAR, progressoDoAndar } from "./baus.js";
import { quadroReserva } from "./reserva.js";
import { nivelDe, MISSOES_V1, MISSOES_ZONA } from "./regras.js";
import { somarDias, diasEntre } from "./dia.js";

export const DIAS_PARA_A_META = 20;
export const XP_POR_BAU = { xp: 50, cristais: 5 };
export const CATEGORIAS_DE_CORTE = ["comida-fora", "lazer", "compras"]; // e "outros" não essencial
export const PORCENTAGEM_DO_CORTE = 30;
export const MISSOES_PARA_A_SEQUENCIA = 3; // dia "cumprido": o que não perde HP

export const idMetaBaus = (ym) => `metaBaus:${ym}`; // fica em eventos.tipo: a meta paga uma vez por mês
export const idCorte = (ym, categoria) => `corte:${ym}:${categoria}`;

const doMes = (lista, ym) => lista.filter((x) => mesDoDia(x.dia) === ym);
const somar = (lista, valor) => lista.reduce((s, x) => s + valor(x), 0);

// ---- Os Baús ----
// Sempre 6: quem tem Baú de Guerra naquele mês troca a Doação por ele.
export function bausAvaliados(config, ym) {
  const guerra = temGuerraAtiva(config) || (!!config.guerraEncerrada && mesDoDia(config.guerraEncerrada.dia) > ym);
  return ["necessidades", "liberdade", "educacao", "longoPrazo", "diversao", guerra ? "guerra" : "doacao"];
}

// % do Baú naquele mês (ajuste 2.6.1). Mês de antes de a Guerra ser desfeita usa as % de antes dela.
export function percentualDoBau(config, bau, ym) {
  const encerrada = config?.guerraEncerrada && mesDoDia(config.guerraEncerrada.dia) > ym;
  return (encerrada ? config.guerraEncerrada.antes : config?.percentuais)?.[bau] || 0;
}

// Guardar e Guerra: cumprido = recebeu (ou pagou) o planejado. Os outros: não estourou.
export function bauCumprido(bau, { planejado, usado }) {
  return BAUS_DE_GUARDAR.includes(bau) || bau === "guerra" ? usado >= planejado : usado <= planejado;
}

// Dias do mês com lançamento, GUARDEI ou "Hoje não gastei nada".
export function diasComRegistro(ym, lancamentos, dias = []) {
  return new Set([
    ...doMes(lancamentos, ym).filter(ehRegistro).map((l) => l.dia),
    ...doMes(dias, ym).filter((d) => d.semGastos).map((d) => d.dia),
  ]).size;
}

export const metaLiberada = (diasRegistrados) => diasRegistrados >= DIAS_PARA_A_META;
export const xpMetaBaus = (cumpridos) => ({ xp: cumpridos * XP_POR_BAU.xp, cristais: cumpridos * XP_POR_BAU.cristais });

function secaoBaus(ym, { config, lancamentos, dias }) {
  const diasRegistrados = diasComRegistro(ym, lancamentos, dias);
  if (!config || mesDoDia(config.criadoEm) > ym) return { existiam: false, diasRegistrados, liberada: false, itens: [], cumpridos: 0, total: 0 };
  const opcoes = { temGuerra: temGuerraNoHistorico(config) };
  const saldos = bausAvaliados(config, ym).map((id) => ({ id, ...saldoDoMes(id, ym, lancamentos, opcoes) }));
  // sem nenhuma entrada dividida não há plano: nenhum Baú conta como cumprido
  const planejou = saldos.some((s) => s.planejado > 0);
  // ajuste 2.6.1: Baú com 0% não entra na conta (nem como cumprido, nem no total da meta)
  const itens = saldos.map((s) => {
    const conta = percentualDoBau(config, s.id, ym) > 0;
    return { ...s, conta, cumprido: conta && planejou && bauCumprido(s.id, s) };
  });
  const liberada = metaLiberada(diasRegistrados);
  return {
    existiam: true, diasRegistrados, liberada, itens,
    cumpridos: liberada ? itens.filter((i) => i.cumprido).length : 0,
    total: itens.filter((i) => i.conta).length,
  };
}

// ---- Cortes ----
const cortavel = (l) => l.tipo === "saida"
  && (CATEGORIAS_DE_CORTE.includes(l.categoria) || (l.categoria === "outros" && l.essencial === false));

export const gastoDoCorte = (categoria, lancamentos) => somar(lancamentos.filter((l) => l.categoria === categoria && cortavel(l)), (l) => l.valorCentavos);

// Até 3 categorias não essenciais: mais impulsos; empate, maior total. Corte de 30%, em reais inteiros.
export function cortesSugeridos(lancamentos) {
  const grupos = {};
  for (const l of lancamentos.filter(cortavel)) {
    const g = (grupos[l.categoria] ||= { categoria: l.categoria, total: 0, impulsos: 0 });
    g.total += l.valorCentavos;
    if (l.impulso) g.impulsos++;
  }
  return Object.values(grupos)
    .map((g) => {
      const corte = Math.floor((g.total * PORCENTAGEM_DO_CORTE) / 10000) * 100;
      return { ...g, corte, limite: g.total - corte };
    })
    .filter((g) => g.corte > 0)
    .sort((a, b) => b.impulsos - a.impulsos || b.total - a.total || a.categoria.localeCompare(b.categoria))
    .slice(0, 3);
}

// A linha de um corte. No perfil Endividado o dinheiro cortado vai contra os monstros (ajuste 2.6.1).
export function linhaDoCorte(corte, nomeDaCategoria, perfil) {
  const modelo = perfil === "endividado" ? textos.corteEndividado : textos.corte;
  return preencher(modelo, {
    CATEGORIA: nomeDaCategoria, VALOR: formatarReais(corte.total), N: corte.impulsos, CORTE: formatarReais(corte.corte),
  }).replace("(1 impulsos)", "(1 impulso)");
}

// Missão de corte no fim do mês: cumprida = gastou até o limite.
export const corteCumprido = (missao, lancamentos) => gastoDoCorte(missao.categoria, doMes(lancamentos, missao.ym)) <= missao.limiteCentavos;

// ---- Ouro, Dungeon e evolução ----
function secaoOuro(ym, lancamentos) {
  const r = resumoPeriodo(doMes(lancamentos, ym));
  const antes = doMes(lancamentos, somarMes(ym, -1)).filter((l) => l.tipo === "entrada" || l.tipo === "saida");
  const a = antes.length ? resumoPeriodo(antes) : null;
  return {
    entrou: r.entrou, saiu: r.saiu, sobrou: r.sobrou,
    anterior: a && { entrou: a.entrou, saiu: a.saiu, sobrou: a.sobrou },
    impulsos: { qtd: r.qtdImpulsos, valor: r.impulsos, pct: r.saiu ? Math.round((r.impulsos / r.saiu) * 100) : 0 },
    porCategoria: r.porCategoria,
  };
}

function secaoDungeon(ym, { config, lancamentos, monstros = [], reserva, andar, progresso, hoje }) {
  if (!config || !andar) return null;
  const { feito, total } = progressoDoAndar(andar, progresso);
  const quadro = reserva?.aceita ? quadroReserva(reserva, config.perfil, lancamentos, hoje, { temGuerra: temGuerraNoHistorico(config) }) : null;
  return {
    andar, feito, total,
    monstros: monstros.length,
    hpCaido: somar(doMes(lancamentos, ym).filter((l) => l.tipo === "saida" && l.monstroId), (l) => l.dano || 0),
    derrotados: monstros.filter((m) => m.derrotadoEm && mesDoDia(m.derrotadoEm) === ym).map((m) => m.nome),
    reserva: quadro && { pct: quadro.pct, guardioes: quadro.guardioes.filter((g) => g.vencido).map((g) => g.nome) },
  };
}

const missoesDoRegistro = (d) => (d.resultado?.zona ? MISSOES_ZONA : MISSOES_V1);
const cumpridasDoDia = (d) => missoesDoRegistro(d).filter((m) => d.missoes?.[m.id]).length;

function secaoEvolucao(ym, { dias, eventos, treinos, checkins, cacador }) {
  const meus = doMes(eventos, ym);
  const xp = somar(meus, (e) => e.xp || 0);
  const depois = somar(eventos.filter((e) => mesDoDia(e.dia) > ym), (e) => e.xp || 0);
  const noFim = Math.max(0, (cacador?.xpTotal || 0) - depois);
  const porDia = new Map(dias.map((d) => [d.dia, d]));
  // os dias contados começam no primeiro dia do app (quem entrou no meio do mês não é punido)
  const primeiro = dias.map((d) => d.dia).sort()[0];
  const ultimo = somarDias(`${somarMes(ym, 1)}-01`, -1);
  const inicio = primeiro && primeiro > `${ym}-01` ? primeiro : `${ym}-01`;
  const contados = inicio <= ultimo ? diasEntre(inicio, ultimo) + 1 : 0;
  let completos = 0, sequencia = 0, atual = 0;
  for (let i = 0; i < contados; i++) {
    const d = porDia.get(somarDias(inicio, i));
    const feitas = d ? cumpridasDoDia(d) : 0;
    if (d && feitas === missoesDoRegistro(d).length) completos++;
    atual = feitas >= MISSOES_PARA_A_SEQUENCIA ? atual + 1 : 0;
    sequencia = Math.max(sequencia, atual);
  }
  const humores = doMes(checkins, ym).map((c) => c.humor).filter((h) => h > 0);
  return {
    xp,
    niveis: nivelDe(noFim).nivel - nivelDe(Math.max(0, noFim - xp)).nivel,
    cristais: somar(meus, (e) => Math.max(0, e.cristais || 0)),
    diasCompletos: completos,
    diasContados: contados,
    pctDiasCompletos: contados ? Math.round((completos / contados) * 100) : 0,
    treinos: doMes(treinos, ym).filter((t) => !t.recuperacao).length,
    humor: humores.length ? Math.round((somar(humores, (h) => h) / humores.length) * 10) / 10 : null,
    sequencia,
  };
}

// ---- Avaliação do Sistema (ajuste 2.6.1) ----
// Uma linha escolhida por regra, na ordem: sem mês anterior · saiu mais do que entrou · sobrou mais · sobrou menos.
// Devolve { tipo, ... } (os textos saem de textoDaAvaliacao).
export function avaliarMes(ym, lancamentos, ouro) {
  if (!ouro.anterior) return { tipo: "primeiro" };
  if (ouro.saiu > ouro.entrou) return { tipo: "saiuMais" };
  const mesAnterior = somarMes(ym, -1);
  if (ouro.sobrou > ouro.anterior.sobrou) return { tipo: "mais", mesAnterior, dif: ouro.sobrou - ouro.anterior.sobrou };
  // a maior brecha: a categoria com mais impulsos (empate: o maior valor de impulso; depois a ordem alfabética)
  const grupos = {};
  for (const l of doMes(lancamentos, ym).filter((x) => x.tipo === "saida" && x.impulso)) {
    const g = (grupos[l.categoria] ||= { categoria: l.categoria, impulsos: 0, valor: 0 });
    g.impulsos++;
    g.valor += l.valorCentavos;
  }
  const brecha = Object.values(grupos).sort((a, b) => b.impulsos - a.impulsos || b.valor - a.valor || a.categoria.localeCompare(b.categoria))[0];
  if (brecha) return { tipo: "menos", mesAnterior, categoria: brecha.categoria, impulsos: brecha.impulsos };
  return { tipo: "menosSemImpulso", mesAnterior, categoria: ouro.porCategoria[0]?.categoria || null };
}

const nomeDaCategoria = (id) => categoriaPorId("saida", id)?.nome || id;

export function textoDaAvaliacao(av) {
  if (!av) return null;
  const t = textos.avaliacao;
  const base = {
    "MÊS ANTERIOR": av.mesAnterior ? nomeDoMes(av.mesAnterior).split(" ")[0].toUpperCase() : "",
    DIF: formatarReais(av.dif || 0),
    CATEGORIA: av.categoria ? nomeDaCategoria(av.categoria).toUpperCase() : "",
    N: av.impulsos,
  };
  // sem saída nenhuma o mês não tem "maior saída": a segunda frase some
  if (av.tipo === "menosSemImpulso" && !av.categoria) {
    return preencher(t.menosSemImpulso, base).replace(" A MAIOR SAÍDA FOI .", "");
  }
  return preencher(t[av.tipo], base).replace(": 1 IMPULSOS.", ": 1 IMPULSO.");
}

// Houve algum uso no mês? (sem isso não há relatório)
export const temDadosNoMes = (ym, { lancamentos = [], dias = [] }) => doMes(lancamentos, ym).length > 0 || doMes(dias, ym).length > 0;

// As 5 seções de um mês fechado. dados: { lancamentos, dias, eventos, treinos, checkins, cacador, config,
// monstros, reserva, andar, progresso, missoes (de corte), hoje }.
export function montarRelatorio(ym, dados) {
  const d = { lancamentos: [], dias: [], eventos: [], treinos: [], checkins: [], missoes: [], ...dados };
  const ouro = secaoOuro(ym, d.lancamentos);
  return {
    ym,
    perfil: d.config?.perfil || null,
    avaliacao: avaliarMes(ym, d.lancamentos, ouro),
    ouro,
    baus: secaoBaus(ym, d),
    cortes: cortesSugeridos(doMes(d.lancamentos, ym)),
    missoes: d.missoes.filter((m) => m.tipo === "corte" && m.ym === ym)
      .map((m) => ({ categoria: m.categoria, limiteCentavos: m.limiteCentavos, cumprida: !!m.cumprida })),
    dungeon: secaoDungeon(ym, d),
    evolucao: secaoEvolucao(ym, d),
  };
}
