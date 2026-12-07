// Relatório do Mês e Exame de Promoção (etapa 2.6). Todos os valores aqui são fictícios.
import {
  montarRelatorio, bauCumprido, bausAvaliados, diasComRegistro, metaLiberada, xpMetaBaus, cortesSugeridos, corteCumprido,
} from "../js/nucleo/relatorio.js";
import { criarServicoRelatorio } from "../js/nucleo/relatorio-servico.js";
import { diasDeRegistro, condicoesDoExame, exameVisivel, promover, criarServicoExame } from "../js/nucleo/exame.js";
import { relatorio as textos } from "../js/textos-v2.js";
import { PERFIS, distribuir, encerrarGuerra } from "../js/nucleo/baus.js";
import { criarLancamento, criarMovimento } from "../js/nucleo/ouro.js";
import { criarDiaVazio, criarCacadorInicial, calcularGanho } from "../js/nucleo/regras.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const config = { perfil: "organizado", percentuais: PERFIS.organizado, criadoEm: "2026-11-01" };
const dia = (n, ym = "2026-12") => `${ym}-${String(n).padStart(2, "0")}`;
const gasto = (d, valorCentavos, categoria, extra = {}) => criarLancamento({ tipo: "saida", valorCentavos, categoria, ...extra }, d, 1);
const entrada = (d, valorCentavos) => criarLancamento({ tipo: "entrada", valorCentavos, categoria: "salario", distribuicao: distribuir(valorCentavos, PERFIS.organizado) }, d, 1);
const guardei = (d, bau, valorCentavos) => criarMovimento({ tipo: "guardei", bau, valorCentavos }, d, 1);
const semGastos = (d) => ({ ...criarDiaVazio(d), semGastos: true });

// Banco de mentira do serviço do relatório.
function mundo({ hoje = "2027-01-01", ouro = [], dias = [] } = {}) {
  const m = { hoje, ouro, dias, eventos: [], extras: [], meta: {}, cacador: criarCacadorInicial("Fictício") };
  m.servico = criarServicoRelatorio({
    lerCacador: async () => structuredClone(m.cacador),
    lerBau: async (id) => (id === "config" ? structuredClone(config) : undefined),
    listarOuro: async () => structuredClone(m.ouro),
    listarDias: async () => structuredClone(m.dias),
    listarEventos: async () => structuredClone(m.eventos),
    listarTreinos: async () => [],
    listarCheckins: async () => [],
    listarMonstros: async () => [],
    listarExtras: async () => structuredClone(m.extras),
    adicionarExtra: async (x) => { m.extras.push({ ...x, id: m.extras.length + 1 }); },
    salvarExtra: async (x) => { m.extras = m.extras.map((e) => (e.id === x.id ? x : e)); },
    listarMeta: async () => Object.entries(m.meta).map(([chave, valor]) => ({ chave, valor })),
    lerMeta: async (c) => structuredClone(m.meta[c]),
    gravarMeta: async (c, v) => { m.meta[c] = structuredClone(v); },
    atualizarDungeon: async () => ({ andar: 2, progresso: { meses: 1 }, mensagens: [], subiuPara: [] }),
    ganhar: async (g) => {
      const r = calcularGanho(m.cacador, criarDiaVazio(m.hoje), g, 1);
      m.cacador = r.cacador; m.eventos.push(r.evento);
      return { subiuPara: r.subiuPara, evento: r.evento };
    },
    hoje: () => m.hoje,
    quando: () => 1,
  });
  return m;
}

// Dezembro com 20 dias registrados, tudo dentro do plano e um pouco de lazer.
const dezembro = () => [
  entrada(dia(1), 100000), guardei(dia(1), "liberdade", 10000), guardei(dia(1), "longoPrazo", 10000),
  gasto(dia(2), 8000, "lazer", { impulso: true }),
];
const vinteDias = () => Array.from({ length: 20 }, (_, i) => semGastos(dia(i + 1)));

export const testesRelatorio = [
  { nome: "relatório: cada Baú é cumprido pela sua regra", rodar() {
    const s = (planejado, usado) => ({ planejado, usado });
    for (const b of ["necessidades", "educacao", "diversao", "doacao"]) {
      igual(bauCumprido(b, s(100, 100)), true); igual(bauCumprido(b, s(100, 101)), false); igual(bauCumprido(b, s(100, 0)), true);
    }
    for (const b of ["liberdade", "longoPrazo", "guerra"]) {
      igual(bauCumprido(b, s(100, 100)), true); igual(bauCumprido(b, s(100, 99)), false);
    }
  } },
  { nome: "relatório: sempre 6 Baús, com a Guerra no lugar da Doação para quem tem", rodar() {
    const lista = bausAvaliados(config, "2026-12");
    igual(lista.length, 6); igual(lista.includes("doacao"), true);
    const divida = { perfil: "endividado", percentuais: PERFIS.endividado };
    igual(bausAvaliados(divida, "2026-12").includes("guerra"), true);
    igual(bausAvaliados(divida, "2026-12").includes("doacao"), false);
    const acabou = encerrarGuerra(divida, "2027-01-10"); // em dezembro a Guerra ainda existia
    igual(bausAvaliados(acabou, "2026-12").includes("guerra"), true);
    igual(bausAvaliados(acabou, "2027-01").includes("doacao"), true);
  } },
  { nome: "relatório: dias com registro contam lançamento, GUARDEI e \"não gastei nada\", sem repetir", rodar() {
    const lancamentos = [
      gasto(dia(1), 100, "mercado"), gasto(dia(1), 100, "lazer"), entrada(dia(2), 100), guardei(dia(3), "liberdade", 1),
      criarMovimento({ tipo: "retirada", bau: "longoPrazo", valorCentavos: 1, motivo: "x" }, dia(4), 1), gasto(dia(5, "2026-11"), 1, "mercado"),
    ];
    igual(diasComRegistro("2026-12", lancamentos, [semGastos(dia(3)), semGastos(dia(6)), criarDiaVazio(dia(7))]), 4);
  } },
  { nome: "relatório: a meta trava com 19 dias e libera com 20", rodar() {
    igual(metaLiberada(19), false); igual(metaLiberada(20), true);
    const base = [entrada(dia(1), 100000), guardei(dia(1), "liberdade", 10000), guardei(dia(1), "longoPrazo", 10000)];
    const com = (n) => montarRelatorio("2026-12", { config, lancamentos: base, dias: Array.from({ length: n - 1 }, (_, i) => semGastos(dia(i + 2))) }).baus;
    igual(com(19).liberada, false); igual(com(19).cumpridos, 0); igual(com(19).diasRegistrados, 19);
    igual(com(20).liberada, true); igual(com(20).cumpridos, 6);
    igual(com(20).itens.length, 6);
    igual(xpMetaBaus(6).xp, 300); igual(xpMetaBaus(6).cristais, 30); igual(xpMetaBaus(2).xp, 100);
  } },
  { nome: "relatório: estouro e guardar menos derrubam o Baú; sem plano nenhum Baú conta; antes dos Baús não há meta", rodar() {
    const dias = Array.from({ length: 20 }, (_, i) => semGastos(dia(i + 1)));
    const lancamentos = [entrada(dia(1), 100000), gasto(dia(2), 60000, "mercado"), guardei(dia(3), "liberdade", 10000), guardei(dia(3), "longoPrazo", 9999)];
    const b = montarRelatorio("2026-12", { config, lancamentos, dias }).baus;
    igual(b.itens.filter((i) => !i.cumprido).map((i) => i.id).join(), "necessidades,longoPrazo");
    igual(b.cumpridos, 4);
    igual(montarRelatorio("2026-12", { config, dias }).baus.cumpridos, 0); // nada dividido: nada a cumprir
    const antes = montarRelatorio("2026-10", { config, dias }).baus;
    igual(antes.existiam, false); igual(antes.cumpridos, 0);
  } },
  { nome: "relatório: cortes só em categorias não essenciais, nunca em Doação ou Dívidas", rodar() {
    const lista = [
      gasto(dia(1), 99999, "doacao"), gasto(dia(1), 99999, "dividas"), gasto(dia(1), 99999, "mercado"), gasto(dia(1), 99999, "educacao"),
      gasto(dia(1), 5000, "outros", { essencial: true, impulso: true }), gasto(dia(1), 2000, "outros", { essencial: false }),
    ];
    igual(cortesSugeridos(lista).map((c) => c.categoria).join(), "outros");
    igual(cortesSugeridos(lista)[0].total, 2000);
    igual(cortesSugeridos([gasto(dia(1), 1000, "mercado")]).length, 0);
    igual(cortesSugeridos([]).length, 0);
  } },
  { nome: "relatório: ordem por impulsos, empate pelo total, no máximo 3 e corte de 30% em reais", rodar() {
    const lista = [
      gasto(dia(1), 28000, "comida-fora", { impulso: true }),
      gasto(dia(1), 50000, "lazer", { impulso: true }),
      gasto(dia(1), 90000, "compras"),
      gasto(dia(1), 99000, "outros", { essencial: false }),
    ];
    const cortes = cortesSugeridos(lista);
    igual(cortes.map((c) => c.categoria).join(), "lazer,comida-fora,outros");
    igual(cortes[1].corte, 8400); igual(cortes[1].limite, 19600);
    igual(cortesSugeridos([gasto(dia(1), 1999, "lazer")])[0].corte, 500); // 5,99 vira 5
    igual(cortesSugeridos([gasto(dia(1), 300, "lazer")]).length, 0); // corte menor que R$ 1
  } },
  { nome: "relatório: missão de corte cumprida quando gasta até o limite no mês dela", rodar() {
    const missao = { tipo: "corte", ym: "2026-12", categoria: "lazer", limiteCentavos: 1000 };
    igual(corteCumprido(missao, [gasto(dia(1), 1000, "lazer"), gasto(dia(1, "2027-01"), 9000, "lazer")]), true);
    igual(corteCumprido(missao, [gasto(dia(1), 1001, "lazer")]), false);
  } },
  { nome: "relatório: ouro compara com o mês anterior e conta impulsos", rodar() {
    const lancamentos = [
      entrada(dia(1, "2026-11"), 100000), gasto(dia(2, "2026-11"), 40000, "mercado"),
      entrada(dia(1), 150000), gasto(dia(2), 75000, "mercado"), gasto(dia(3), 25000, "lazer", { impulso: true }),
    ];
    const o = montarRelatorio("2026-12", { lancamentos }).ouro;
    igual(o.entrou, 150000); igual(o.saiu, 100000); igual(o.sobrou, 50000);
    igual(o.anterior.sobrou, 60000); igual(o.impulsos.pct, 25); igual(o.porCategoria[0].categoria, "mercado");
    igual(montarRelatorio("2026-11", { lancamentos }).ouro.anterior, null);
  } },
  { nome: "relatório: Dungeon resume o dano, os derrotados e a reserva", rodar() {
    const lancamentos = [{ ...gasto(dia(2), 5000, "dividas", { monstroId: 1 }), dano: 4000 }, { ...gasto(dia(2, "2026-11"), 5000, "dividas", { monstroId: 1 }), dano: 5000 }];
    const monstros = [{ nome: "Fiado", hp: 0, derrotadoEm: dia(2) }, { nome: "Cartão", hp: 5 }];
    const r = montarRelatorio("2026-12", {
      config, lancamentos, monstros, andar: 3, progresso: { reservaPct: 40 }, hoje: "2027-01-01",
      reserva: { aceita: true, estimativaCentavos: 100000, vencidos: [25] },
    }).dungeon;
    igual(r.andar, 3); igual(r.feito, 40); igual(r.hpCaido, 4000); igual(r.derrotados.join(), "Fiado");
    igual(r.reserva.guardioes.join(), "Piranha");
    igual(montarRelatorio("2026-12", {}).dungeon, null);
  } },
  { nome: "relatório: evolução com XP, níveis, dias completos, treinos, humor e melhor sequência", rodar() {
    const cheio = (d) => ({ ...criarDiaVazio(d), missoes: { treino: true, agua: true, principal: true, ouro: true, sono: true } });
    const tres = (d) => ({ ...criarDiaVazio(d), missoes: { treino: true, agua: true, principal: true, ouro: false, sono: false } });
    const dias = [cheio(dia(30, "2026-11")), cheio(dia(1)), tres(dia(2)), cheio(dia(3)), tres(dia(5)), criarDiaVazio(dia(6))];
    const eventos = [{ dia: dia(1), xp: 200, cristais: 5 }, { dia: dia(2), xp: 0, cristais: -10 }, { dia: dia(1, "2027-01"), xp: 300, cristais: 30 }];
    const e = montarRelatorio("2026-12", {
      dias, eventos, cacador: { ...criarCacadorInicial("x"), xpTotal: 500 },
      treinos: [{ dia: dia(1) }, { dia: dia(2), recuperacao: true }],
      checkins: [{ dia: dia(1), humor: 5 }, { dia: dia(2), humor: 4 }, { dia: dia(1, "2027-01"), humor: 1 }],
    }).evolucao;
    igual(e.xp, 200); igual(e.cristais, 5); igual(e.niveis, 2); // de 0 a 200 XP: nível 1 -> 3
    igual(e.diasContados, 31); igual(e.diasCompletos, 2); igual(e.pctDiasCompletos, 6);
    igual(e.treinos, 1); igual(e.humor, 4.5); igual(e.sequencia, 3);
    igual(montarRelatorio("2026-11", { dias }).evolucao.diasContados, 1); // o app começou no dia 30
  } },
  { nome: "relatório: gera uma vez no mês novo, paga a meta uma única vez e fica no histórico", async rodar() {
    const m = mundo({ ouro: dezembro(), dias: vinteDias() });
    m.hoje = "2027-01-09"; // app aberto dias depois: vale igual
    igual((await m.servico.gerarSePendente()).ym, "2026-12");
    igual(m.cacador.xpTotal, 300); igual(m.cacador.cristais, 30);
    igual(m.meta["relatorio:2026-12"].baus.premio.xp, 300);
    igual(await m.servico.paraAbrir(), "2026-12");
    igual((await m.servico.gerarSePendente()).ym, null);
    delete m.meta.ultimoRelatorio; // mesmo refeito, não paga de novo
    await m.servico.gerarSePendente();
    igual(m.cacador.xpTotal, 300);
    igual(m.meta["relatorio:2026-12"].baus.premio.xp, 300);
    igual((await m.servico.meses()).join(), "2026-12");
  } },
  { nome: "relatório: bloqueado não dá XP; app sem dados no mês não gera nada", async rodar() {
    const m = mundo({ ouro: dezembro(), dias: vinteDias().slice(0, 19) });
    await m.servico.gerarSePendente();
    igual(m.meta["relatorio:2026-12"].baus.liberada, false); igual(m.cacador.xpTotal, 0);
    const novo = mundo();
    igual((await novo.servico.gerarSePendente()).ym, null);
    igual((await novo.servico.meses()).length, 0);
    igual(novo.meta.ultimoRelatorio, "2026-12");
  } },
  { nome: "relatório: corte aceito vira missão do mês e paga +5 XP no fim, se cumprida", async rodar() {
    const m = mundo({ ouro: dezembro(), dias: vinteDias().slice(0, 3) });
    await m.servico.gerarSePendente();
    igual(await m.servico.aceitarCorte("2026-12", "lazer"), true);
    await m.servico.aceitarCorte("2026-12", "lazer"); // tocar de novo não duplica
    igual(m.extras.length, 1); igual(m.extras[0].ym, "2027-01"); igual(m.extras[0].limiteCentavos, 5600);
    m.ouro.push(gasto("2027-01-05", 5600, "lazer"));
    igual((await m.servico.missoesDoMes())[0].gasto, 5600);
    m.hoje = "2027-02-01";
    await m.servico.gerarSePendente();
    igual(m.cacador.xpTotal, 5);
    igual(m.meta["relatorio:2027-01"].missoes[0].cumprida, true);
    igual((await m.servico.aceitarCorte("2026-12", "lazer")), false); // relatório velho não vira missão
    await m.servico.gerarSePendente();
    igual(m.cacador.xpTotal, 5);
  } },
  { nome: "relatório: textos do roteiro iguais aos de docs/textos-v2.md", async rodar() {
    if (typeof process === "undefined" || !process.versions?.node) return; // pulado no navegador
    const fs = await import("node:fs");
    const md = fs.readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");
    for (const t of [textos.abertura, textos.bloqueada, textos.fechamento, textos.corte, textos.aceitar, textos.lista]) {
      if (!md.includes(t)) throw new Error("não está nos docs: " + t);
    }
  } },
];

// ---- Exame de Promoção (2.6.c) ----
const nivel10 = { ...criarCacadorInicial("Fictício"), xpTotal: 1800, testeCompleto: "2026-12-01" };
const comMissao = (d) => ({ ...criarDiaVazio(d), missoes: { ...criarDiaVazio(d).missoes, agua: true } });

testesRelatorio.push(
  { nome: "exame: dias de registro juntam missão, check-in e Ouro sem contar o mesmo dia duas vezes", rodar() {
    igual(diasDeRegistro({
      dias: [comMissao(dia(1)), criarDiaVazio(dia(2)), semGastos(dia(3))],
      checkins: [{ dia: dia(1) }, { dia: dia(4) }],
      ouro: [gasto(dia(4), 1, "mercado"), gasto(dia(5), 1, "mercado"), criarMovimento({ tipo: "retirada", bau: "longoPrazo", valorCentavos: 1, motivo: "x" }, dia(6), 1)],
    }), 4);
  } },
  { nome: "exame: cada condição faltando bloqueia e as 3 juntas liberam", rodar() {
    igual(promover(nivel10, 14).rankCacador, "D");
    igual(promover({ ...nivel10, xpTotal: 1799 }, 14), null);
    igual(promover({ ...nivel10, testeCompleto: null }, 14), null);
    igual(promover(nivel10, 13), null);
    igual(condicoesDoExame(nivel10, 13).map((c) => c.ok).join(), "true,true,false");
    igual(exameVisivel({ ...nivel10, testeCompleto: null }), true);
    igual(exameVisivel({ ...nivel10, xpTotal: 1799 }), false);
    igual(promover(nivel10, 14).xpTotal, 1800); // sem XP extra
  } },
  { nome: "exame: o rank não muda duas vezes", async rodar() {
    let cacador = nivel10;
    let gravacoes = 0;
    const servico = criarServicoExame({
      lerCacador: async () => cacador,
      salvarCacador: async (c) => { cacador = c; gravacoes++; },
      listarDias: async () => Array.from({ length: 14 }, (_, i) => comMissao(dia(i + 1))),
      listarCheckins: async () => [],
      listarOuro: async () => [],
    });
    igual((await servico.estado()).liberado, true);
    igual(await servico.fazer(), true);
    igual(await servico.fazer(), false);
    igual(cacador.rankCacador, "D"); igual(gravacoes, 1);
    igual(await servico.estado(), null);
    igual(promover(cacador, 14), null);
  } },
);
