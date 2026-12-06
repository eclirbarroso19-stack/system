// Dados dos Baús: registros do Ouro, gravação e virada do mês (etapa 2.4). Valores fictícios.
import { criarLancamento, criarMovimento, aplicarEdicao, resumoPeriodo, statusMissaoOuro, planoDoOuro, agruparPorDia } from "../js/nucleo/ouro.js";
import { PERFIS, distribuir, acumulado, saldoDoMes } from "../js/nucleo/baus.js";
import { bausFicticios } from "../js/nucleo/ficticios.js";
import { criarServicoDungeon } from "../js/nucleo/dungeon.js";
import { criarCacadorInicial, criarDiaVazio, calcularGanho } from "../js/nucleo/regras.js";
import { registroFicticio } from "./testes-fofa.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}
function falha(f) {
  try { f(); } catch { return true; }
  return false;
}
async function rejeita(promessa) {
  try { await promessa; } catch { return true; }
  return false;
}

const mov = (tipo, bau, valorCentavos, extra = {}) => criarMovimento({ tipo, bau, valorCentavos, ...extra }, "2026-12-05", 1);

// Banco de mentira, na memória.
export function mundoDungeon({ hoje = "2026-12-05", ouro = [], diagnosticos = [] } = {}) {
  const m = { hoje, ouro: [], baus: {}, monstros: [], eventos: [], dia: {}, cacador: criarCacadorInicial("Fictício"), diagnosticos };
  let proximoId = 1;
  // como no banco: sem id ganha um; com id substitui
  const por = (lista, r) => {
    const novo = structuredClone(r);
    if (novo.id === undefined) novo.id = proximoId++;
    const i = lista.findIndex((x) => x.id === novo.id);
    if (i < 0) lista.push(novo); else lista[i] = novo;
    return novo.id;
  };
  m.lancar = (l) => por(m.ouro, l);
  for (const l of ouro) m.lancar(l);
  m.servico = criarServicoDungeon({
    lerBau: async (id) => structuredClone(m.baus[id]),
    salvarBau: async (b) => { m.baus[b.id] = structuredClone(b); },
    listarOuro: async () => structuredClone(m.ouro),
    obterOuro: async (id) => structuredClone(m.ouro.find((l) => l.id === id)),
    listarMonstros: async () => structuredClone(m.monstros),
    adicionarMonstro: async (x) => por(m.monstros, x),
    apagarMonstro: async (id) => { m.monstros = m.monstros.filter((x) => x.id !== id); },
    listarEventos: async () => structuredClone(m.eventos),
    ganhar: async (g) => {
      const dia = m.dia[m.hoje] || criarDiaVazio(m.hoje);
      const r = calcularGanho(m.cacador, dia, g, 1);
      m.cacador = r.cacador; m.dia[m.hoje] = r.dia; m.eventos.push(r.evento);
      return { subiuPara: r.subiuPara, evento: r.evento };
    },
    listarDiagnosticos: async () => structuredClone(m.diagnosticos),
    lerCacador: async () => structuredClone(m.cacador),
    salvarCacador: async (c) => { m.cacador = structuredClone(c); },
    gravarJuntos: async (porStore) => {
      for (const b of porStore.baus || []) m.baus[b.id] = structuredClone(b);
      for (const l of porStore.ouro || []) por(m.ouro, l);
      for (const x of porStore.dividas || []) por(m.monstros, x);
    },
    hoje: () => m.hoje,
    quando: () => 1,
  });
  return m;
}

const organizado = { perfil: "organizado", percentuais: PERFIS.organizado };
const mesBom = (ym) => [
  criarLancamento({ tipo: "entrada", valorCentavos: 100000, categoria: "salario", distribuicao: distribuir(100000, PERFIS.organizado) }, `${ym}-05`, 1),
  criarLancamento({ tipo: "saida", valorCentavos: 30000, categoria: "mercado", bau: "necessidades" }, `${ym}-06`, 2),
];

export const testesDungeon = [
  { nome: "dados: gasto guarda o Baú, entrada guarda a divisão, e sem Baús nada muda", rodar() {
    const g = criarLancamento({ tipo: "saida", valorCentavos: 500, categoria: "outros", essencial: true, bau: "diversao" }, "2026-12-05", 1);
    igual(g.bau, "diversao");
    const e = criarLancamento({ tipo: "entrada", valorCentavos: 500, categoria: "salario", distribuicao: { necessidades: 500 } }, "2026-12-05", 1);
    igual(e.distribuicao.necessidades, 500); igual("bau" in e, false);
    igual("bau" in criarLancamento({ tipo: "saida", valorCentavos: 500, categoria: "mercado" }, "2026-12-05", 1), false);
  } },
  { nome: "dados: GUARDEI e retirada ficam fora de entrou/saiu", rodar() {
    const lista = [mov("guardei", "liberdade", 1000), mov("retirada", "longoPrazo", 300, { motivo: "emergência" }), mov("sobra", "longoPrazo", 700, { mes: "2026-11" })];
    const r = resumoPeriodo(lista);
    igual(r.entrou + r.saiu + r.sobrou, 0);
    const dia = agruparPorDia(lista, "2026-12-06").anteriores[0];
    igual(dia.saiu + dia.entrou, 0); igual(dia.lancamentos.length, 3);
  } },
  { nome: "dados: a Liberdade só recebe e a retirada pede motivo", rodar() {
    igual(falha(() => mov("retirada", "liberdade", 100, { motivo: "x" })), true);
    igual(falha(() => mov("retirada", "longoPrazo", 100, { motivo: "  " })), true);
    igual(falha(() => mov("guardei", "diversao", 100)), true);
    igual(falha(() => mov("guardei", "liberdade", 0)), true);
    igual(mov("retirada", "longoPrazo", 100, { motivo: " meta grande " }).motivo, "meta grande");
  } },
  { nome: "dados: GUARDEI conta como registro do Ouro do dia; retirada e sobra não", rodar() {
    const g = mov("guardei", "liberdade", 100);
    igual(statusMissaoOuro([g]).cumprida, true);
    igual(planoDoOuro({ lancamentosDoDia: [g] }).pagaMissao, true);
    const outros = [mov("retirada", "longoPrazo", 1, { motivo: "x" }), mov("sobra", "liberdade", 1, { mes: "2026-11" })];
    igual(statusMissaoOuro(outros).cumprida, false);
    igual(planoDoOuro({ lancamentosDoDia: outros }).pagarRegistro, false);
    const impulso = criarLancamento({ tipo: "saida", valorCentavos: 100, categoria: "lazer", impulso: true }, "2026-12-05", 1);
    igual(statusMissaoOuro([g, impulso]).cumprida, false);
  } },
  { nome: "dados: editar mantém o Baú e a divisão, a não ser que a base mude", rodar() {
    const g = criarLancamento({ tipo: "saida", valorCentavos: 500, categoria: "outros", essencial: true, bau: "diversao" }, "2026-12-05", 1);
    igual(aplicarEdicao(g, { valorCentavos: 900 }).bau, "diversao");
    igual("bau" in aplicarEdicao(g, { categoria: "mercado" }), false);
    igual(aplicarEdicao(g, { categoria: "mercado", bau: "necessidades" }).bau, "necessidades");
    const e = criarLancamento({ tipo: "entrada", valorCentavos: 500, categoria: "salario", distribuicao: { necessidades: 500 } }, "2026-12-05", 1);
    igual(aplicarEdicao(e, { nota: "x" }).distribuicao.necessidades, 500);
    igual("distribuicao" in aplicarEdicao(e, { valorCentavos: 900 }), false);
    const m = aplicarEdicao({ ...mov("guardei", "longoPrazo", 100), id: 4 }, { valorCentavos: 250, tipo: "retirada", dia: "2030-01-01" });
    igual(m.valorCentavos, 250); igual(m.tipo, "guardei"); igual(m.dia, "2026-12-05"); igual(m.id, 4);
  } },
  { nome: "fictícios: entradas distribuídas, gastos nos Baús e nada duplicado ao repetir", rodar() {
    const config = { perfil: "endividado", percentuais: PERFIS.endividado };
    const antigos = [
      { id: 1, ...criarLancamento({ tipo: "entrada", valorCentavos: 5000, categoria: "renda-extra" }, "2026-12-02", 1) },
      { id: 2, ...criarLancamento({ tipo: "saida", valorCentavos: 900, categoria: "dividas" }, "2026-12-03", 1) },
      { id: 3, ...criarLancamento({ tipo: "saida", valorCentavos: 400, categoria: "outros", essencial: true }, "2026-12-03", 1) },
    ];
    const r = bausFicticios(antigos, config, "2026-12-05");
    igual(r.alterados.length, 3); igual(r.alterados[1].bau, "guerra"); igual(r.alterados[2].bau, "diversao");
    igual(r.novos.length, 3);
    const todos = [...r.alterados, ...r.novos];
    igual(saldoDoMes("guerra", "2026-12", todos, { temGuerra: true }).planejado, 1250 + 37500);
    const outra = bausFicticios(todos, config, "2026-12-05");
    igual(outra.alterados.length + outra.novos.length, 0);
  } },
  { nome: "dungeon: configurar grava o perfil e recusa % inválidas", async rodar() {
    const m = mundoDungeon();
    igual(await rejeita(m.servico.configurar({ perfil: "organizado", percentuais: { ...PERFIS.organizado, doacao: 0 } })), true);
    igual(m.baus.config, undefined);
    await m.servico.configurar(organizado);
    igual(m.baus.config.criadoEm, "2026-12-05"); igual(m.baus.config.mesAberto, "2026-12");
    igual(m.cacador.perfilSugerido, "organizado");
    m.hoje = "2026-12-20";
    await m.servico.configurar({ perfil: "jovem", percentuais: PERFIS.jovem });
    igual(m.baus.config.criadoEm, "2026-12-05"); igual(m.baus.config.perfil, "jovem");
  } },
  { nome: "dungeon: 3 meses com sobra concluem o Controle uma vez e o andar não desce", async rodar() {
    const m = mundoDungeon({ ouro: [...mesBom("2026-09"), ...mesBom("2026-10")] });
    await m.servico.configurar(organizado);
    igual((await m.servico.atualizarAndar()).andar, 2);
    m.ouro.push(...mesBom("2026-11"));
    const r = await m.servico.atualizarAndar();
    igual(r.andar, 3); igual(r.concluidos.join(), "2");
    igual(m.baus.dungeon.historico.length, 1);
    m.ouro = [];
    const depois = await m.servico.atualizarAndar();
    igual(depois.andar, 3); igual(depois.concluidos.length, 0);
  } },
  { nome: "dungeon: diagnóstico no vermelho começa no andar 1 e fica lá", async rodar() {
    const m = mundoDungeon({ diagnosticos: [registroFicticio({ financas: [0, 2, 2, 2, 2, 2] })], ouro: [...mesBom("2026-09"), ...mesBom("2026-10"), ...mesBom("2026-11")] });
    await m.servico.configurar(organizado);
    const r = await m.servico.atualizarAndar();
    igual(r.andar, 1); igual(r.concluidos.length, 0);
    igual(await mundoDungeon().servico.atualizarAndar(), null); // sem Baús não há Dungeon
  } },
  { nome: "virada: no dia 1º pergunta o destino da sobra, uma vez; sem sobra não pergunta", async rodar() {
    const m = mundoDungeon({ hoje: "2026-11-20", ouro: mesBom("2026-11") });
    await m.servico.configurar(organizado);
    igual(await m.servico.verificarVirada(), null);
    m.hoje = "2026-12-01";
    const v = await m.servico.verificarVirada();
    igual(v.sobra, 100000 - 30000); igual(v.meses[0].mes, "2026-11"); // tudo o que não saiu nem foi guardado
    igual(m.baus.config.mesAberto, "2026-12");
    igual((await m.servico.verificarVirada()).sobra, v.sobra); // continua esperando
    igual(await rejeita(m.servico.resolverVirada("guerra")), true); // perfil sem Guerra
    await m.servico.resolverVirada("longoPrazo");
    igual(acumulado("longoPrazo", m.ouro), v.sobra);
    igual(m.ouro.at(-1).tipo, "sobra"); igual(m.ouro.at(-1).mes, "2026-11");
    igual(await m.servico.verificarVirada(), null);
    igual(await m.servico.resolverVirada("liberdade"), null);
    m.hoje = "2027-01-02"; // dezembro sem nada: não pergunta
    igual(await m.servico.verificarVirada(), null);
    igual(m.baus.config.mesAberto, "2027-01");
  } },
  { nome: "dungeon: o Baú Selado abre uma vez, na data, e só no perfil jovem", async rodar() {
    const m = mundoDungeon();
    await m.servico.configurar({ perfil: "jovem", percentuais: PERFIS.jovem });
    await m.servico.salvarSelado({ depositoAnualCentavos: 100000, formatura: "2027-12-10" });
    igual(await m.servico.abrirSelado(), false);
    m.hoje = "2027-12-10";
    igual(await m.servico.abrirSelado(), true);
    igual(await m.servico.abrirSelado(), false);
    igual(m.baus.selado.abertoEm, "2027-12-10");
  } },
];
