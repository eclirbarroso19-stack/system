// Ajuste 2.6.1 (aprovado em 14/12): cortes do Endividado, JÁ PAGUEI com valor, aviso do dia do vencimento,
// pagamento atrasado, meta dos Baús, avaliação do relatório, cerimônia do Rank, escada da Dungeon e histórico do CORPO.
// Todos os valores aqui são fictícios.
import { montarRelatorio, linhaDoCorte, avaliarMes, textoDaAvaliacao, percentualDoBau } from "../js/nucleo/relatorio.js";
import { avisosPendentes, textoDoAviso, parcelaPaga, pedidoDePagamento, valorNoCampo } from "../js/nucleo/vencimento.js";
import { textoDoProximoExame } from "../js/nucleo/exame.js";
import { degrausDaEscada, textoDaEscada, ANDARES, PERFIS, encerrarGuerra } from "../js/nucleo/baus.js";
import { agruparPorMes, tituloDoMes } from "../js/nucleo/treino.js";
import { criarLancamento } from "../js/nucleo/ouro.js";
import { criarDiaVazio } from "../js/nucleo/regras.js";
import { distribuir } from "../js/nucleo/baus.js";
import { relatorio as textosRelatorio, vencimento as textosVenc, exame as textosExame, dungeon as textosDungeon, corpoHistorico } from "../js/textos-v2.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const gasto = (d, valorCentavos, categoria, extra = {}) => criarLancamento({ tipo: "saida", valorCentavos, categoria, ...extra }, d, 1);
const entrada = (d, valorCentavos, perfil) => criarLancamento({ tipo: "entrada", valorCentavos, categoria: "salario", distribuicao: distribuir(valorCentavos, PERFIS[perfil]) }, d, 1);
const semGastos = (d) => ({ ...criarDiaVazio(d), semGastos: true });
const vinteDias = (ym) => Array.from({ length: 20 }, (_, i) => semGastos(`${ym}-${String(i + 1).padStart(2, "0")}`));

const divida = (extra = {}) => ({
  id: 1, nome: "Cartão", tipo: "cartao", hp: 90000, hpMaximo: 90000, parcelaCentavos: 15000, juros: null,
  atrasada: false, criadoEm: "2026-11-01", vencimentoDia: 12, vencimentoDesde: "2026-12-01", ...extra,
});
const parcela = (dia, extra = {}) => criarLancamento({ tipo: "saida", valorCentavos: 15000, categoria: "dividas", monstroId: 1, ...extra }, dia, 1);
const chaves = (m, hoje, pagos = []) => avisosPendentes([m], pagos, hoje).map((a) => a.chave).join();

const corte = { categoria: "lazer", total: 20000, impulsos: 3, corte: 6000, limite: 14000 };

// Novembro e dezembro de mentira para a avaliação (entrou, saiu, impulsos).
const mes = (ym, entrou, saidas) => [
  criarLancamento({ tipo: "entrada", valorCentavos: entrou, categoria: "salario" }, `${ym}-05`, 1),
  ...saidas.map(([valor, categoria, impulso], i) => criarLancamento({ tipo: "saida", valorCentavos: valor, categoria, impulso: !!impulso }, `${ym}-${String(6 + i).padStart(2, "0")}`, 2 + i)),
];
const avaliar = (lancamentos) => {
  const r = montarRelatorio("2026-12", { lancamentos, config: null });
  return { r, texto: textoDaAvaliacao(r.avaliacao) };
};

export const testesAjuste261 = [
  { nome: "2.6.1a: cortes no perfil Endividado vão contra os monstros; nos outros, na Liberdade", rodar() {
    igual(linhaDoCorte(corte, "Lazer", "endividado"), "Lazer: R$ 200,00 (3 impulsos). Cortando 30% → R$ 60,00 a mais por mês contra os monstros.");
    for (const perfil of ["organizado", "renda-baixa", "jovem", null, undefined]) {
      igual(linhaDoCorte(corte, "Lazer", perfil), "Lazer: R$ 200,00 (3 impulsos). Cortando 30% → R$ 60,00 a mais por mês na Liberdade.");
    }
    igual(linhaDoCorte({ ...corte, impulsos: 1 }, "Lazer", "endividado").includes("(1 impulso)"), true);
    // o relatório guarda o perfil do mês (relatório antigo, sem ele, cai na Liberdade)
    const config = { perfil: "endividado", percentuais: PERFIS.endividado, criadoEm: "2026-11-01" };
    igual(montarRelatorio("2026-12", { config, lancamentos: [] }).perfil, "endividado");
    igual(montarRelatorio("2026-12", { lancamentos: [] }).perfil, null);
  } },
  { nome: "2.6.1b: JÁ PAGUEI abre o + GASTO com o valor da parcela, editável, e sem parcela o campo fica vazio", rodar() {
    const aviso = { id: 1, tipo: "antes", venc: "2026-12-12", dias: 1, chave: "2026-12-12:1" };
    const p = pedidoDePagamento(divida(), aviso, () => {});
    igual(p.valorCentavos, 15000); igual(p.monstroId, 1); igual(p.vencimento, "2026-12-12"); igual(typeof p.aoFechar, "function");
    igual(valorNoCampo(p.valorCentavos), "150,00"); // o campo é de texto: dá para mudar
    igual(valorNoCampo(123456), "1.234,56");
    igual(pedidoDePagamento(divida({ hp: 8000 }), aviso).valorCentavos, 8000); // não paga mais do que falta
    igual(pedidoDePagamento(divida({ parcelaCentavos: 0 }), aviso).valorCentavos, 0);
    igual(pedidoDePagamento(divida({ parcelaCentavos: undefined }), aviso).valorCentavos, 0);
  } },
  { nome: "2.6.1c: aviso no dia do vencimento, com as mesmas regras dos outros", rodar() {
    igual(chaves(divida(), "2026-12-12"), "2026-12-12:0");
    const [aviso] = avisosPendentes([divida()], [], "2026-12-12");
    igual(aviso.dias, 0); igual(aviso.tipo, "antes");
    igual(textoDoAviso(divida(), aviso), "[ALERTA DO SISTEMA: CARTÃO ATACA HOJE. PARCELA DE R$ 150,00.]");
    igual(textoDoAviso(divida({ parcelaCentavos: 0 }), aviso), "[ALERTA DO SISTEMA: CARTÃO ATACA HOJE.]");
    // abrir no dia do vencimento mostra só o de hoje (os de 5 dias e 1 dia antes já passaram)
    igual(chaves(divida({ avisos: [] }), "2026-12-12"), "2026-12-12:0");
    igual(chaves(divida({ avisos: ["2026-12-12:0"] }), "2026-12-12"), ""); // uma vez só
    igual(chaves(divida(), "2026-12-12", [parcela("2026-12-10")]), ""); // pago = silêncio
    igual(chaves(divida({ hp: 0 }), "2026-12-12"), ""); // derrotado
    igual(chaves(divida({ vencimentoDia: undefined }), "2026-12-12"), ""); // sem dia, sem aviso
    igual(chaves(divida({ avisos: ["2026-12-12:5", "2026-12-12:1"] }), "2026-12-12"), "2026-12-12:0");
    // no dia seguinte, sem pagamento, volta a pergunta do prazo
    igual(chaves(divida({ avisos: ["2026-12-12:0"] }), "2026-12-13"), "2026-12-12:atraso");
  } },
  { nome: "2.6.1d: pagamento depois de um vencimento sem pagamento cobre ESSE vencimento; o do mês seguinte continua", rodar() {
    // 12/12 passou sem pagar; o gasto de 14/12 (lançado à mão) quita o de 12/12
    const atrasado = [parcela("2026-12-14")];
    igual(parcelaPaga(divida(), "2026-12-12", atrasado), true);
    igual(parcelaPaga(divida(), "2027-01-12", atrasado), false);
    igual(chaves(divida(), "2027-01-07", atrasado), "2027-01-12:5"); // o aviso de janeiro continua
    igual(chaves(divida(), "2026-12-13", []), "2026-12-12:atraso"); // antes de pagar, a pergunta existia
    igual(chaves(divida(), "2026-12-15", atrasado), ""); // depois de pagar, silêncio
    // pagar antes do vencimento (ou nele) quita o próprio vencimento
    igual(parcelaPaga(divida(), "2026-12-12", [parcela("2026-12-12")]), true);
    igual(parcelaPaga(divida(), "2027-01-12", [parcela("2026-12-12")]), false);
    igual(parcelaPaga(divida(), "2027-01-12", [parcela("2026-12-12"), parcela("2027-01-10")]), true);
    igual(parcelaPaga(divida(), "2027-01-12", [parcela("2027-01-10")]), false); // com dezembro sem pagar, o gasto de janeiro cobre o de dezembro
    // dois gastos: o primeiro cobre o atrasado e o segundo, o próximo
    const dois = [parcela("2026-12-14"), parcela("2026-12-20")];
    igual(parcelaPaga(divida(), "2026-12-12", dois), true);
    igual(parcelaPaga(divida(), "2027-01-12", dois), true);
    // vencimento de antes de o campo ser preenchido não é cobrado: o gasto de 2/12 vale para o 12/12
    igual(parcelaPaga(divida(), "2026-12-12", [parcela("2026-12-02")]), true);
    // gasto de outro monstro não vale
    igual(parcelaPaga(divida(), "2026-12-12", [parcela("2026-12-14", { monstroId: 2 })]), false);
    // o JÁ PAGUEI continua dizendo qual vencimento quitou
    igual(parcelaPaga(divida(), "2026-12-12", [parcela("2026-12-14", { vencimento: "2026-12-12" })]), true);
    igual(parcelaPaga(divida(), "2027-01-12", [parcela("2026-12-14", { vencimento: "2026-12-12" })]), false);
  } },
  { nome: "2.6.1e: Baú com 0% não entra na meta; o fechamento mostra X/N com N = Baús com % maior que zero", rodar() {
    const config = { perfil: "endividado", percentuais: PERFIS.endividado, criadoEm: "2026-11-01" };
    const lancamentos = [entrada("2026-12-01", 100000, "endividado")];
    const b = montarRelatorio("2026-12", { config, lancamentos, dias: vinteDias("2026-12") }).baus;
    // endividado: necessidades 70, diversão 5 e guerra 25 (liberdade, educação e longo prazo em 0%)
    igual(b.itens.length, 6);
    igual(b.total, 3);
    igual(b.itens.filter((i) => i.conta).map((i) => i.id).sort().join(), "diversao,guerra,necessidades");
    igual(b.itens.filter((i) => !i.conta).every((i) => !i.cumprido), true);
    igual(b.cumpridos <= 3, true);
    igual(b.cumpridos, 2); // o Baú de Guerra recebeu e ninguém pagou: não cumpriu
    // os 6 Baús com % (organizado) continuam valendo 6
    const org = { perfil: "organizado", percentuais: PERFIS.organizado, criadoEm: "2026-11-01" };
    igual(montarRelatorio("2026-12", { config: org, lancamentos: [entrada("2026-12-01", 100000, "organizado")], dias: vinteDias("2026-12") }).baus.total, 6);
    igual(montarRelatorio("2026-12", { config: org, lancamentos: [], dias: [] }).baus.total, 6);
    igual(montarRelatorio("2026-10", { config: org }).baus.total, 0); // os Baús ainda não existiam
    igual(textosRelatorio.fechamento.replace("{X}", "2").replace("{N}", "3").replace("{XP}", "100"), "[RELATÓRIO CONCLUÍDO. META DOS BAÚS: 2/3. +100 XP.]");
    // a % do mês que a Guerra ainda existia vem do que valia antes de ela ser desfeita
    const acabou = encerrarGuerra(config, "2027-01-10");
    igual(percentualDoBau(acabou, "guerra", "2026-12"), 25);
    igual(percentualDoBau(acabou, "guerra", "2027-01"), 0);
    igual(percentualDoBau(acabou, "liberdade", "2026-12"), 0);
  } },
  { nome: "2.6.1f: avaliação do Sistema: primeiro mês, saiu mais, sobrou mais e sobrou menos", rodar() {
    // sem mês anterior
    igual(avaliar(mes("2026-12", 100000, [[20000, "lazer"]])).texto, "[AVALIAÇÃO DO SISTEMA: PRIMEIRO MÊS REGISTRADO. AGORA O SISTEMA CONHECE O SEU TERRENO.]");
    // saiu mais do que entrou (vence a comparação com o mês anterior)
    const saiu = [...mes("2026-11", 100000, [[10000, "mercado"]]), ...mes("2026-12", 50000, [[80000, "lazer", true]])];
    igual(avaliar(saiu).texto, "[AVALIAÇÃO DO SISTEMA: SAIU MAIS DO QUE ENTROU. ISSO VIRA MONSTRO SE NÃO FOR CORTADO AGORA.]");
    // sobrou mais: novembro sobrou 70.000, dezembro sobrou 90.000
    const mais = [...mes("2026-11", 100000, [[30000, "mercado"]]), ...mes("2026-12", 100000, [[10000, "mercado"]])];
    igual(avaliar(mais).texto, "[AVALIAÇÃO DO SISTEMA: VOCÊ FECHOU O MÊS MAIS FORTE QUE NOVEMBRO: SOBRARAM R$ 200,00 A MAIS.]");
    // sobrou menos, com impulsos: a maior brecha é a categoria com mais impulsos (não a de maior gasto)
    const menos = [
      ...mes("2026-11", 100000, [[10000, "mercado"]]),
      ...mes("2026-12", 100000, [[40000, "mercado"], [3000, "comida-fora", true], [4000, "comida-fora", true], [90000 / 10, "lazer", true]]),
    ];
    igual(avaliar(menos).texto, "[AVALIAÇÃO DO SISTEMA: O MÊS FOI MAIS PESADO QUE NOVEMBRO. A MAIOR BRECHA FOI COMIDA FORA E DELIVERY: 2 IMPULSOS. O PRÓXIMO MÊS COMEÇA AGORA.]");
    // um impulso só: no singular
    const um = [...mes("2026-11", 100000, [[10000, "mercado"]]), ...mes("2026-12", 100000, [[40000, "mercado"], [5000, "lazer", true]])];
    igual(avaliar(um).texto.includes("LAZER E ASSINATURAS: 1 IMPULSO. O PRÓXIMO"), true);
    // sobrou menos, sem impulsos: a maior saída
    const semImpulso = [...mes("2026-11", 100000, [[10000, "mercado"]]), ...mes("2026-12", 100000, [[40000, "mercado"], [5000, "lazer"]])];
    igual(avaliar(semImpulso).texto, "[AVALIAÇÃO DO SISTEMA: O MÊS FOI MAIS PESADO QUE NOVEMBRO. A MAIOR SAÍDA FOI MERCADO E FEIRA. O PRÓXIMO MÊS COMEÇA AGORA.]");
    // empate de impulsos: o de maior valor
    const empate = [...mes("2026-11", 100000, []), ...mes("2026-12", 100000, [[1000, "lazer", true], [9000, "compras", true]])];
    igual(avaliar(empate).r.avaliacao.categoria, "compras");
    // o relatório guarda os dados; sem eles (relatório da 2.6) não há texto
    igual(textoDaAvaliacao(undefined), null);
    igual(avaliarMes("2026-12", [], { anterior: null }).tipo, "primeiro");
    // cada texto do roteiro está no relatório
    igual(Object.keys(textosRelatorio.avaliacao).length, 5);
  } },
  { nome: "2.6.1g: cerimônia do Rank mostra o próximo exame pela tabela 4.2 do Livro", rodar() {
    igual(textoDoProximoExame("D"), "PRÓXIMO EXAME: RANK C · nível 25 · 4 áreas em APRENDIZ ou mais · 1º Soldado Sombra");
    igual(textoDoProximoExame("C"), "PRÓXIMO EXAME: RANK B · nível 45 · 5 áreas em ADEPTO ou mais · Baú de Longo Prazo iniciado");
    igual(textoDoProximoExame("B"), "PRÓXIMO EXAME: RANK A · nível 70 · 6 áreas em VETERANO ou mais · 1 Portal Oculto concluído");
    igual(textoDoProximoExame("A"), "PRÓXIMO EXAME: RANK S · nível 100 · 7 áreas em MESTRE ou mais · Declaração de Propósito revisada");
    igual(textoDoProximoExame("S"), null);
    igual(textosExame.concluido, "[EXAME DE PROMOÇÃO CONCLUÍDO. RANK DO CAÇADOR: D.]");
    igual(textosExame.cerimonia, "Você provou constância: 14 dias registrando a própria vida. Poucos passam do primeiro mês. Você passou.");
    igual(textosExame.continuar, "CONTINUAR");
  } },
  { nome: "2.6.1h: escada da Dungeon: cores, estados e texto alternativo com o andar atual", rodar() {
    igual(ANDARES.map((a) => a.cor).join(), "#FF3B5C,#FF8A3D,#2BE38B,#00D4FF,#FFD34D");
    igual(ANDARES.map((a) => a.curto).join(), "Vermelho,Controle,Reserva,Investir,Liberdade");
    const e2 = degrausDaEscada(2);
    igual(e2.length, 5);
    igual(e2.map((d) => d.estado).join(), "concluido,atual,proximo,trancado,trancado");
    igual(e2.map((d) => d.marca).join("|"), "✓|▶||🔒|🔒");
    igual(degrausDaEscada(1).map((d) => d.estado).join(), "atual,proximo,proximo,trancado,trancado");
    igual(degrausDaEscada(3).map((d) => d.estado).join(), "concluido,concluido,atual,trancado,trancado");
    igual(textoDaEscada(2), "Escada da Dungeon do Ouro. Você está no andar 2: Controle. Andares concluídos: 1. Andares trancados: 4, 5.");
    igual(textoDaEscada(1), "Escada da Dungeon do Ouro. Você está no andar 1: Sair do Vermelho. Andares trancados: 4, 5.");
    igual(textoDaEscada(3).includes("Andares concluídos: 1, 2."), true);
    igual(textoDaEscada(4), "Escada da Dungeon do Ouro. O andar 4, Investir, está trancado.");
    igual(textoDaEscada(2).includes("Controle"), true);
    igual(textosDungeon.escada.includes("{N}"), true);
  } },
  { nome: "2.6.1i: histórico do CORPO agrupa por mês, com o resumo no título", rodar() {
    const t = (dia, extra = {}) => ({ dia, quando: Number(dia.replace(/-/g, "")), modalidade: "Calistenia", minutos: 30, esforco: 5, recuperacao: false, ...extra });
    const lista = [
      t("2026-11-03"), t("2026-12-01"), t("2026-12-03", { recuperacao: true, minutos: 0, esforco: 0 }), t("2026-12-05", { minutos: 20, esforco: 6 }),
      t("2026-12-07", { recuperacao: true, minutos: 0, esforco: 0 }),
    ];
    const g = agruparPorMes(lista);
    igual(g.map((m) => m.ym).join(), "2026-12,2026-11"); // o mês mais novo primeiro
    igual(g[0].treinos, 2); igual(g[0].descansos, 2); igual(g[0].carga, 150 + 120);
    igual(g[0].itens.map((i) => i.dia).join(), "2026-12-07,2026-12-05,2026-12-03,2026-12-01"); // dentro do mês, o mais recente primeiro
    igual(tituloDoMes(g[0]), "Dezembro 2026 · 2 treinos · 2 descansos · carga 270");
    igual(tituloDoMes(g[1]), "Novembro 2026 · 1 treino · 0 descansos · carga 150");
    igual(tituloDoMes({ ym: "2027-01", treinos: 0, descansos: 1, carga: 0 }), "Janeiro 2027 · 0 treinos · 1 descanso · carga 0");
    igual(agruparPorMes([]).length, 0);
    igual(corpoHistorico.mes, "{MÊS} {ANO} · {TREINOS} · {DESCANSOS} · carga {TOTAL}");
  } },
  { nome: "2.6.1: textos iguais aos de docs/textos-v2.md", async rodar() {
    if (typeof process === "undefined" || !process.versions?.node) return; // pulado no navegador
    const fs = await import("node:fs");
    const md = fs.readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");
    const secao = md.slice(md.indexOf("## Ajuste 2.6.1"));
    const textos = [
      textosRelatorio.corteEndividado, textosRelatorio.fechamento, ...Object.values(textosRelatorio.avaliacao),
      textosVenc.hoje, textosVenc.hojeSemParcela,
      textosExame.concluido, textosExame.cerimonia, textosExame.proximo, textosExame.continuar,
      textosDungeon.escada, textosDungeon.escadaConcluidos, textosDungeon.escadaTrancados, textosDungeon.escadaNoTrancado,
      corpoHistorico.mes, corpoHistorico.treinos, corpoHistorico.treino, corpoHistorico.descansos, corpoHistorico.descanso,
      ...ANDARES.map((a) => a.curto), ...ANDARES.map((a) => a.cor),
    ];
    for (const x of textos) if (!secao.includes(x)) throw new Error("não está na seção do ajuste 2.6.1: " + x);
    for (const marcado of ["implementação (07/12/2026) — APROVADO 14/12", "textos do Claude, 07/12/2026) — APROVADO 14/12"]) {
      if (!md.includes(marcado)) throw new Error("falta marcar como aprovado: " + marcado);
    }
    if (/2\.6[^\n]*aguardando revisão/.test(md)) throw new Error("ainda há texto da 2.6 aguardando revisão");
  } },
];
