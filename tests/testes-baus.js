// Dungeon do Ouro e 6 Baús (etapa 2.4). Todos os valores aqui são fictícios.
import {
  PERFIS, ORDEM_BAUS, MAPA_BAU, bauDaCategoria, bauDoLancamento, bausDoPerfil, bausDeGasto, validarPercentuais,
  distribuir, distribuicaoValida, semDistribuir, corDaBarra, saldoDoMes, acumulado, guerraNoMes, fecharMes,
  destinosDaSobra, mesesComSobra, andarAtual, progressoDoAndar, seladoPodeAbrir,
} from "../js/nucleo/baus.js";
import { categoriasSaida } from "../js/textos.js";
import { dungeon as textos, andaresDungeon, nomesBaus } from "../js/textos-v2.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;
const entrada = (dia, valorCentavos, distribuicao) => ({ dia, tipo: "entrada", valorCentavos, categoria: "salario", ...(distribuicao ? { distribuicao } : {}) });
const gasto = (dia, valorCentavos, categoria = "mercado", extra = {}) => ({ dia, tipo: "saida", valorCentavos, categoria, ...extra });
const mov = (tipo, dia, bau, valorCentavos) => ({ dia, tipo, bau, valorCentavos });
const soma = (o) => Object.values(o).reduce((s, v) => s + v, 0);

export const testesBaus = [
  { nome: "baús: as 12 categorias de saída têm o Baú certo", rodar() {
    igual(categoriasSaida.length, 12);
    const esperado = {
      moradia: "necessidades", contas: "necessidades", mercado: "necessidades", transporte: "necessidades", saude: "necessidades",
      educacao: "educacao", dividas: "guerra", "comida-fora": "diversao", lazer: "diversao", compras: "diversao", doacao: "doacao", outros: null,
    };
    for (const c of categoriasSaida) igual(bauDaCategoria(c.id, { temGuerra: true }), esperado[c.id]);
    igual(bauDaCategoria("dividas"), "necessidades");
    igual(Object.keys(MAPA_BAU).length, 12);
  } },
  { nome: "baús: lançamento antigo sem o campo usa a categoria; Guerra sem perfil vira Necessidades", rodar() {
    igual(bauDoLancamento(gasto("2026-12-01", 1, "lazer")), "diversao");
    igual(bauDoLancamento(gasto("2026-12-01", 1, "outros", { bau: null })), null);
    igual(bauDoLancamento(gasto("2026-12-01", 1, "outros", { bau: "educacao" })), "educacao");
    igual(bauDoLancamento(gasto("2026-12-01", 1, "dividas"), { temGuerra: true }), "guerra");
    igual(bauDoLancamento(gasto("2026-12-01", 1, "dividas", { bau: "guerra" })), "necessidades");
  } },
  { nome: "baús: os 4 perfis somam 100 e são válidos; só o endividado tem Guerra", rodar() {
    for (const [perfil, p] of Object.entries(PERFIS)) {
      igual(soma(p), 100);
      igual(validarPercentuais(p, perfil).ok, true);
      igual(bausDoPerfil(perfil).length, perfil === "endividado" ? 7 : 6);
      igual(bausDeGasto(perfil).includes("liberdade"), false);
      igual(destinosDaSobra({ percentuais: PERFIS[perfil] }).includes("guerra"), perfil === "endividado");
    }
    igual(PERFIS.organizado.necessidades, 55); igual(PERFIS.endividado.guerra, 25);
    igual(PERFIS["renda-baixa"].necessidades, 85); igual(PERFIS.jovem.liberdade, 20);
    igual(ORDEM_BAUS.length, 7);
  } },
  { nome: "baús: % inválidas (soma, negativo, quebrado, Baú de fora, Diversão zerada)", rodar() {
    const org = PERFIS.organizado;
    igual(validarPercentuais({ ...org, necessidades: 60 }, "organizado").erro, "soma");
    igual(validarPercentuais({ ...org, necessidades: 60 }, "organizado").total, 105);
    igual(validarPercentuais({ ...org, necessidades: 70, doacao: -10 }, "organizado").erro, "invalido");
    igual(validarPercentuais({ ...org, necessidades: 55.5, doacao: 4.5 }, "organizado").erro, "invalido");
    igual(validarPercentuais({ ...org, guerra: 0 }, "organizado").erro, "invalido");
    igual(validarPercentuais({ ...PERFIS.endividado, diversao: 0, guerra: 30 }, "endividado").erro, "diversao");
    igual(validarPercentuais({ ...PERFIS["renda-baixa"], diversao: 0, necessidades: 90 }, "renda-baixa").erro, "diversao");
    igual(validarPercentuais({ ...org, diversao: 0, necessidades: 65 }, "organizado").ok, true);
  } },
  { nome: "baús: distribuir não perde nenhum centavo (R$ 100,01); o resto vai para Necessidades", rodar() {
    const d = distribuir(10001, PERFIS.organizado);
    igual(soma(d), 10001); igual(d.necessidades, 5501); igual(d.liberdade, 1000); igual(d.doacao, 500);
    for (const valor of [1, 99, 12345, 150003]) {
      for (const p of Object.values(PERFIS)) igual(soma(distribuir(valor, p)), valor);
    }
    igual(distribuicaoValida(d, 10001), true);
    igual(distribuicaoValida(d, 10000), false);
    igual(distribuicaoValida({ necessidades: 20, diversao: -10 }, 10), false);
  } },
  { nome: "baús: barra verde até 79%, amarela a partir de 80%, vermelha acima de 100%", rodar() {
    igual(corDaBarra(7900, 10000), "verde"); igual(corDaBarra(8000, 10000), "amarela");
    igual(corDaBarra(10000, 10000), "amarela"); igual(corDaBarra(10100, 10000), "vermelha");
    igual(corDaBarra(0, 0), "verde"); igual(corDaBarra(1, 0), "vermelha");
  } },
  { nome: "baús: saldo do mês = distribuições x gastos do Baú", rodar() {
    const l = [
      entrada("2026-12-01", 100000, distribuir(100000, PERFIS.organizado)),
      entrada("2026-12-02", 5000),
      gasto("2026-12-03", 8800, "comida-fora"),
      gasto("2026-11-30", 9999, "lazer"),
      mov("guardei", "2026-12-04", "liberdade", 4000),
    ];
    const d = saldoDoMes("diversao", "2026-12", l);
    igual(d.planejado, 10000); igual(d.usado, 8800); igual(d.pct, 88); igual(d.cor, "amarela");
    const lib = saldoDoMes("liberdade", "2026-12", l);
    igual(lib.planejado, 10000); igual(lib.usado, 4000); igual(lib.cor, "verde");
    igual(semDistribuir(l, "2026-12").length, 1);
  } },
  { nome: "baús: Liberdade e Longo Prazo acumulam guardado e sobras, menos as retiradas", rodar() {
    const l = [mov("guardei", "2026-11-04", "longoPrazo", 4000), mov("sobra", "2026-12-01", "longoPrazo", 1500), mov("retirada", "2026-12-02", "longoPrazo", 500), mov("guardei", "2026-12-02", "liberdade", 100)];
    igual(acumulado("longoPrazo", l), 5000); igual(acumulado("liberdade", l), 100);
  } },
  { nome: "baús: o Baú de Guerra acumula entre os meses e não fica negativo", rodar() {
    const l = [
      gasto("2026-10-10", 90000, "dividas"), // antes dos Baús: não conta
      entrada("2026-11-05", 100000, { necessidades: 75000, guerra: 25000 }),
      gasto("2026-11-20", 10000, "dividas"),
      entrada("2026-12-05", 100000, { necessidades: 75000, guerra: 25000 }),
      gasto("2026-12-06", 8000, "dividas"),
    ];
    const g = guerraNoMes("2026-12", l, "2026-11");
    igual(g.planejado, 40000); igual(g.usado, 8000); igual(g.resta, 32000);
    const estourado = guerraNoMes("2026-12", [...l, gasto("2026-11-21", 50000, "dividas")], "2026-11");
    igual(estourado.planejado, 25000);
  } },
  { nome: "baús: fechamento do mês soma a sobra dos 4 mensais (estouro desconta)", rodar() {
    const l = [
      entrada("2026-11-01", 100000, distribuir(100000, PERFIS.organizado)), // nec 550, edu 100, div 100, doa 50
      gasto("2026-11-02", 40000, "mercado"),
      gasto("2026-11-03", 13000, "lazer"), // estourou 30
      mov("guardei", "2026-11-04", "liberdade", 10000),
    ];
    const f = fecharMes("2026-11", l);
    igual(f.sobra, 15000 + 10000 - 3000 + 5000 + 10000); // + Longo Prazo planejado e não guardado
    igual(f.porBau.diversao.cor, "vermelha");
    igual(fecharMes("2026-12", l).sobra, 0);
    igual(fecharMes("2026-11", [...l, gasto("2026-11-05", 99999, "contas")]).sobra, 0);
  } },
  { nome: "dungeon: 3 meses seguidos com sobra sobem para a Reserva; 2 não", rodar() {
    const mes = (ym) => [entrada(`${ym}-05`, 10000), gasto(`${ym}-06`, 4000)];
    const dois = [...mes("2026-10"), ...mes("2026-11")];
    const tres = [...mes("2026-09"), ...dois];
    igual(mesesComSobra(dois, "2026-12"), 2); igual(mesesComSobra(tres, "2026-12"), 3);
    igual(andarAtual({ andar: 2, mesesComSobra: 2 }), 2);
    igual(andarAtual({ andar: 2, mesesComSobra: 3 }), 3);
    igual(progressoDoAndar(2, { meses: 2 }).feito, 2);
  } },
  { nome: "dungeon: o mês atual não conta e um mês sem sobra quebra a sequência", rodar() {
    const l = [entrada("2026-09-05", 100), entrada("2026-11-05", 100), entrada("2026-12-05", 100)];
    igual(mesesComSobra(l, "2026-12"), 1);
    igual(mesesComSobra([...l, entrada("2026-10-05", 100), gasto("2026-10-06", 100)], "2026-12"), 1);
    igual(mesesComSobra([], "2026-12"), 0);
  } },
  { nome: "dungeon: começa no vermelho (p1 ou p3 com 0–1, ou dívida atrasada) e nunca desce", rodar() {
    igual(andarAtual({ respostasFinancas: [1, 4, 4, 4, 4, 4] }), 1);
    igual(andarAtual({ respostasFinancas: [4, 4, 0, 4, 4, 4] }), 1);
    igual(andarAtual({ respostasFinancas: [2, 0, 2, 0, 0, 0] }), 2);
    igual(andarAtual({}), 2);
    igual(andarAtual({ atrasadas: 1 }), 1);
    igual(andarAtual({ andar: 1, mesesComSobra: 5 }), 1); // só sai com as dívidas em dia (2.5)
    igual(andarAtual({ andar: 1, dividasEmDia: true }), 2);
    igual(andarAtual({ andar: 1, dividasEmDia: true, mesesComSobra: 3 }), 3);
    igual(andarAtual({ andar: 3, respostasFinancas: [0, 0, 0, 0, 0, 0], atrasadas: 2 }), 3);
    igual(andarAtual({ andar: 3, mesesComSobra: 50 }), 3); // 4 e 5 com cadeado
  } },
  { nome: "baús: o Baú Selado abre na data da formatura", rodar() {
    igual(seladoPodeAbrir({ formatura: "2027-12-10" }, "2027-12-09"), false);
    igual(seladoPodeAbrir({ formatura: "2027-12-10" }, "2027-12-10"), true);
    igual(seladoPodeAbrir(undefined, "2027-12-10"), false);
  } },
  { nome: "baús: textos iguais aos de docs (mensagens, andares e nomes)", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const ler = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
    const md = ler("../docs/textos-v2.md");
    const etapa = ler("../docs/prompts/v2/2.4-dungeon-baus.md");
    const tem = (doc, t) => { if (!doc.includes(t)) throw new Error("não está nos docs: " + t); };
    for (const t of [textos.concluido, textos.distribuir, textos.liberdadeSoRecebe, textos.sobraram, textos.seladoAberto]) tem(md, t);
    tem(etapa, textos.bloqueado);
    tem(etapa, textos.andar);
    for (const a of andaresDungeon) tem(md, `| ${a.numero} | ${a.nome} |`);
    for (const id of Object.keys(nomesBaus)) tem(md, nomesBaus[id].nome);
  } },
];
