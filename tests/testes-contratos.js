// Testes da etapa 3.1, parte B: Contratos (contas fixas que não são dívida). Todos os valores são fictícios.
import {
  CATEGORIAS_CONTRATO, validarContrato, criarContrato, editarContrato, ordenarContratos, vencimentosPagos, vencimentoAtrasado,
  marcaDoContrato, vencimentoEmAberto, contratosEmAberto, avisosPendentes, textoDoAviso, linhasDoTopo, linhaDoContrato,
  pedidoDePagamento, criarServicoContratos, proximoId, NOME_MAX,
} from "../js/nucleo/contratos.js";
import { contratosFicticios } from "../js/nucleo/ficticios.js";
import { criarLancamento, aplicarEdicao, resumoPeriodo } from "../js/nucleo/ouro.js";
import { bauDaCategoria, saldoDoMes, PERFIS } from "../js/nucleo/baus.js";
import { monstrosAConferir } from "../js/nucleo/monstros.js";
import { montarBackup, validarBackup } from "../js/nucleo/backup.js";
import { migrarDados } from "../js/nucleo/migracoes.js";
import { NOMES_STORES } from "../js/nucleo/db.js";
import { contratos as textos } from "../js/textos-v2.js";
import { mundoDungeon } from "./testes-dungeon.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}
const json = (x) => JSON.stringify(x);
const noNode = typeof process !== "undefined" && !!process.versions?.node;

const contrato = (extra = {}) => criarContrato({ nome: "Faculdade", categoria: "educacao", vencimentoDia: 10, valorCentavos: 30000, ...extra }, extra.criadoEm || "2026-12-01", extra.id || 1);
const pago = (c, venc, extra = {}) => criarLancamento({ tipo: "saida", valorCentavos: 30000, categoria: c.categoria, impulso: false, contratoId: c.id, contratoVencimento: venc, ...extra }, "2026-12-08", 5);
const chaves = (lista) => lista.map((a) => a.chave).join();

// serviço com banco de mentira
function mundo(hoje = "2026-12-05") {
  const m = { hoje, contratos: undefined, ouro: [] };
  m.servico = criarServicoContratos({
    lerContratos: async () => structuredClone(m.contratos),
    gravarContratos: async (l) => { m.contratos = structuredClone(l); },
    listarOuro: async () => structuredClone(m.ouro),
    hoje: () => m.hoje,
  });
  return m;
}

export const testesContratos = [
  { nome: "3.1-B Cadastro: nome obrigatório, até 40 letras, categorias sem Dívidas e Outros", rodar() {
    const ok = validarContrato({ nome: "  Faculdade  ", categoria: "educacao", vencimentoDia: "5", valor: "250" });
    igual(ok.ok, true); igual(ok.dados.nome, "Faculdade"); igual(ok.dados.vencimentoDia, 5); igual(ok.dados.valorCentavos, 25000);
    igual(validarContrato({ nome: "   ", categoria: "educacao", vencimentoDia: "5" }).erros.nome, "Escreva o nome do contrato.");
    igual(validarContrato({ nome: "x".repeat(60), categoria: "educacao", vencimentoDia: "5" }).dados.nome.length, NOME_MAX);
    igual(CATEGORIAS_CONTRATO.some((c) => c.id === "dividas" || c.id === "outros"), false);
    igual(CATEGORIAS_CONTRATO.length, 10);
    igual(validarContrato({ nome: "A", categoria: "dividas", vencimentoDia: "5" }).ok, false);
    igual(validarContrato({ nome: "A", categoria: "outros", vencimentoDia: "5" }).ok, false);
  } },
  { nome: "3.1-B Cadastro: dia de 1 a 31; valor vazio varia, valor escrito é maior que zero", rodar() {
    const erroDia = "O dia do vencimento vai de 1 a 31.";
    for (const d of ["", "0", "32", "abc", "-1", "1.5", "100"]) igual(validarContrato({ nome: "A", categoria: "contas", vencimentoDia: d }).erros.dia, erroDia);
    for (const d of ["1", "15", "31", 31, 7]) igual(validarContrato({ nome: "A", categoria: "contas", vencimentoDia: d }).ok, true);
    const erroValor = "Digite um valor maior que zero ou deixe vazio.";
    for (const v of ["0", "0,00", "-5", "abc"]) igual(validarContrato({ nome: "A", categoria: "contas", vencimentoDia: 5, valor: v }).erros.valor, erroValor);
    igual(validarContrato({ nome: "A", categoria: "contas", vencimentoDia: 5, valor: "" }).dados.valorCentavos, 0);
    igual(validarContrato({ nome: "A", categoria: "contas", vencimentoDia: 5, valor: "1.234,56" }).dados.valorCentavos, 123456);
  } },
  { nome: "3.1-B Textos do cadastro e da seção batem com o aprovado", rodar() {
    igual(textos.explicacao, "Contas fixas do mês, como faculdade, luz e internet. Não são dívidas: são acordos que você mantém.");
    igual(textos.novo, "+ NOVO CONTRATO"); igual(textos.nomeExemplo, "Ex.: Faculdade"); igual(textos.valorExemplo, "vazio se varia");
    igual(textos.confirmaApagar, "Apagar este contrato? Os gastos já registrados continuam no Ouro.");
    igual(textos.avisoTitulo, "CONTRATOS DO MÊS"); igual(textos.pergunta, "[É O PAGAMENTO DE UM CONTRATO?]"); igual(textos.outroGasto, "NÃO, É OUTRO GASTO");
    igual(textos.pagamento.replace("{NOME}", "Faculdade").replace("{CATEGORIA}", "Educação"), "📜 Faculdade · Educação");
  } },
  { nome: "3.1-B Criar e editar: mudar o dia do vencimento põe vencimentoDesde em hoje", rodar() {
    const c = criarContrato({ nome: "Luz", categoria: "contas", vencimentoDia: 10, valorCentavos: 0 }, "2026-12-01", 3);
    igual(json(c), json({ id: 3, nome: "Luz", categoria: "contas", vencimentoDia: 10, valorCentavos: 0, criadoEm: "2026-12-01", vencimentoDesde: "2026-12-01", avisos: [] }));
    const mesmo = editarContrato(c, { nome: "Luz da casa", categoria: "contas", vencimentoDia: 10, valorCentavos: 9000 }, "2026-12-20");
    igual(mesmo.vencimentoDesde, "2026-12-01"); igual(mesmo.nome, "Luz da casa"); igual(mesmo.valorCentavos, 9000);
    const outro = editarContrato(c, { nome: "Luz", categoria: "contas", vencimentoDia: 20, valorCentavos: 0 }, "2026-12-15");
    igual(outro.vencimentoDesde, "2026-12-15"); igual(outro.criadoEm, "2026-12-01");
  } },
  { nome: "3.1-B Marcos 5, 1, 0 e depois do vencimento, com os textos literais", rodar() {
    const c = contrato({ nome: "Internet", categoria: "contas", valorCentavos: 10000 }); // vence dia 10, desde 01/12
    const um = (hoje) => avisosPendentes([c], [], hoje);
    igual(um("2026-12-04").length, 0); // faltam 6 dias: ainda não
    igual(textoDoAviso(c, um("2026-12-05")[0]), "[CONTRATO: INTERNET VENCE EM 5 DIAS. R$ 100,00, DIA 10/12.]");
    igual(textoDoAviso(c, um("2026-12-07")[0]), "[CONTRATO: INTERNET VENCE EM 3 DIAS. R$ 100,00, DIA 10/12.]");
    igual(textoDoAviso(c, um("2026-12-09")[0]), "[CONTRATO: INTERNET VENCE AMANHÃ. R$ 100,00.]");
    igual(textoDoAviso(c, um("2026-12-10")[0]), "[CONTRATO: INTERNET VENCE HOJE. R$ 100,00.]");
    const depois = um("2026-12-12");
    igual(depois[0].tipo, "atraso"); igual(depois[0].venc, "2026-12-10");
    igual(textoDoAviso(c, depois[0]), "[CONTRATO: INTERNET VENCEU DIA 10/12. VOCÊ PAGOU?]");
  } },
  { nome: "3.1-B Sem valor: a mesma frase sem o pedaço do valor", rodar() {
    const luz = contrato({ nome: "Luz", categoria: "contas", valorCentavos: 0, vencimentoDia: 10 });
    const t = (hoje) => textoDoAviso(luz, avisosPendentes([luz], [], hoje)[0]);
    igual(t("2026-12-07"), "[CONTRATO: LUZ VENCE EM 3 DIAS, DIA 10/12.]");
    igual(t("2026-12-09"), "[CONTRATO: LUZ VENCE AMANHÃ.]");
    igual(t("2026-12-10"), "[CONTRATO: LUZ VENCE HOJE.]");
    igual(t("2026-12-11"), "[CONTRATO: LUZ VENCEU DIA 10/12. VOCÊ PAGOU?]");
  } },
  { nome: "3.1-B Dia 31 em mês curto e virada de ano", rodar() {
    const c = contrato({ vencimentoDia: 31, criadoEm: "2027-02-01" });
    const a = avisosPendentes([c], [], "2027-02-26");
    igual(a[0].venc, "2027-02-28"); igual(a[0].dias, 2); igual(textoDoAviso(c, a[0]).includes("DIA 28/02"), true);
    const b = avisosPendentes([c], [], "2027-03-02");
    igual(b[0].tipo, "atraso"); igual(b[0].venc, "2027-02-28");
    const ano = contrato({ vencimentoDia: 5, criadoEm: "2026-12-20" });
    const v = avisosPendentes([ano], [], "2026-12-31");
    igual(v[0].venc, "2027-01-05"); igual(v[0].dias, 5); igual(textoDoAviso(ano, v[0]).includes("DIA 05/01"), true);
    const virou = avisosPendentes([ano], [], "2027-01-07");
    igual(virou[0].tipo, "atraso"); igual(virou[0].venc, "2027-01-05");
  } },
  { nome: "3.1-B Cada marco aparece uma vez por contrato", rodar() {
    const c = contrato({ vencimentoDia: 10 });
    igual(chaves(avisosPendentes([c], [], "2026-12-07")), "2026-12-10:5");
    const visto = { ...c, avisos: ["2026-12-10:5"] };
    igual(avisosPendentes([visto], [], "2026-12-08").length, 0); // o marco 5 já foi visto
    igual(chaves(avisosPendentes([visto], [], "2026-12-09")), "2026-12-10:1");
    igual(chaves(avisosPendentes([{ ...visto, avisos: ["2026-12-10:5", "2026-12-10:1"] }], [], "2026-12-10")), "2026-12-10:0");
    igual(chaves(avisosPendentes([c], [], "2026-12-11")), "2026-12-10:atraso");
    igual(avisosPendentes([{ ...c, avisos: ["2026-12-10:atraso"] }], [], "2026-12-12").length, 0);
  } },
  { nome: "3.1-B Contrato pago não avisa mais aquele vencimento", rodar() {
    const c = contrato({ vencimentoDia: 10 });
    igual(avisosPendentes([c], [pago(c, "2026-12-10")], "2026-12-08").length, 0);
    igual(avisosPendentes([c], [pago(c, "2026-12-10")], "2026-12-11").length, 0);
    igual(avisosPendentes([c], [pago(c, "2026-12-10")], "2026-12-30").length, 0);
  } },
  { nome: "3.1-B Vários contratos na mesma lista: o atrasado primeiro, depois os mais perto", rodar() {
    const curso = contrato({ id: 1, nome: "Curso", categoria: "educacao", vencimentoDia: 15 });
    const net = contrato({ id: 2, nome: "Internet", categoria: "contas", vencimentoDia: 14 });
    const luz = contrato({ id: 3, nome: "Luz", categoria: "contas", vencimentoDia: 14, valorCentavos: 0 });
    const velho = contrato({ id: 4, nome: "Água", categoria: "contas", vencimentoDia: 12 });
    const lista = avisosPendentes([curso, net, luz, velho], [], "2026-12-13");
    igual(lista.map((a) => `${a.id}:${a.tipo}`).join(), "4:atraso,2:antes,3:antes,1:antes");
  } },
  { nome: "3.1-B Marca: PAGO ✓, ATRASADO (ganha de PAGO) ou nenhuma; só de vencimentoDesde em diante", rodar() {
    const c = contrato({ vencimentoDia: 10 });
    igual(marcaDoContrato(c, [], "2026-12-05"), null);
    igual(marcaDoContrato(c, [pago(c, "2026-12-10")], "2026-12-05"), "pago"); // pagou adiantado
    igual(marcaDoContrato(c, [pago(c, "2026-12-10")], "2026-12-28"), "pago");
    igual(marcaDoContrato(c, [], "2026-12-11"), "atrasado");
    igual(marcaDoContrato(c, [pago(c, "2026-12-10")], "2027-01-03"), null); // o mês novo ainda não venceu
    igual(marcaDoContrato(c, [pago(c, "2026-12-10")], "2027-01-12"), "atrasado");
    // a coluna do mês que passou, mas que já valia?
    const novo = criarContrato({ nome: "Gás", categoria: "contas", vencimentoDia: 5, valorCentavos: 0 }, "2026-12-20", 7);
    igual(marcaDoContrato(novo, [], "2026-12-25"), null); // venceu dia 5, antes de existir
    igual(vencimentoAtrasado(novo, [], "2026-12-25"), null);
    const mudou = editarContrato(c, { nome: c.nome, categoria: c.categoria, vencimentoDia: 20, valorCentavos: 30000 }, "2026-12-15");
    igual(marcaDoContrato(mudou, [], "2026-12-16"), null); // o dia 10 que passou não é mais cobrado
  } },
  { nome: "3.1-B Vencimento em aberto: o atrasado primeiro; senão o próximo em até 10 dias", rodar() {
    const c = contrato({ vencimentoDia: 10 });
    igual(vencimentoEmAberto(c, [], "2026-12-11").tipo, "atrasado");
    igual(vencimentoEmAberto(c, [], "2026-12-11").venc, "2026-12-10");
    igual(vencimentoEmAberto(c, [], "2026-12-05").tipo, "proximo");
    igual(vencimentoEmAberto(c, [], "2026-12-10").venc, "2026-12-10");
    igual(vencimentoEmAberto(c, [], "2026-12-01").dias, 9);
    igual(vencimentoEmAberto(contrato({ vencimentoDia: 20, criadoEm: "2026-12-01" }), [], "2026-12-05"), null); // 15 dias: longe
    igual(vencimentoEmAberto(c, [pago(c, "2026-12-10")], "2026-12-05"), null); // pago: a pergunta não aparece
  } },
  { nome: "3.1-B Pagar o atrasado não cala o próximo", rodar() {
    const c = contrato({ vencimentoDia: 5, criadoEm: "2026-11-01" });
    const paga = pago(c, "2027-01-05");
    igual(vencimentoEmAberto(c, [], "2027-01-07").venc, "2027-01-05");
    igual(vencimentoEmAberto(c, [paga], "2027-01-07"), null); // fevereiro está longe
    const depois = vencimentoEmAberto(c, [paga], "2027-01-28");
    igual(depois.venc, "2027-02-05"); igual(depois.tipo, "proximo");
    igual(chaves(avisosPendentes([c], [paga], "2027-02-02")), "2027-02-05:5");
  } },
  { nome: "3.1-B JÁ PAGUEI grava UM lançamento só, no Baú da categoria (Educação → Baú da Educação)", rodar() {
    const c = contrato({ categoria: "educacao", valorCentavos: 25000 });
    const pedido = pedidoDePagamento(c, "2026-12-10", () => {});
    igual(pedido.valorCentavos, 25000); igual(pedido.categoria, "educacao"); igual(pedido.contratoId, 1); igual(pedido.contratoVencimento, "2026-12-10");
    igual(pedidoDePagamento(contrato({ valorCentavos: 0 }), "2026-12-10").valorCentavos, 0); // varia: campo vazio
    const l = criarLancamento({ tipo: "saida", valorCentavos: 25000, categoria: pedido.categoria, impulso: false, contratoId: pedido.contratoId, contratoVencimento: pedido.contratoVencimento, bau: bauDaCategoria(pedido.categoria) }, "2026-12-08", 1);
    igual(l.bau, "educacao"); igual(l.impulso, false); igual(l.essencial, true); igual(l.contratoId, 1); igual(l.contratoVencimento, "2026-12-10");
    igual(l.categoria, "educacao");
    igual(saldoDoMes("educacao", "2026-12", [l], {}).usado, 25000);
  } },
  { nome: "3.1-B O total de \"saiu\" conta o pagamento uma vez só", rodar() {
    const c = contrato({ valorCentavos: 25000 });
    const l = pago(c, "2026-12-10", { valorCentavos: 25000 });
    const r = resumoPeriodo([l]);
    igual(r.saiu, 25000); igual(r.qtdImpulsos, 0);
    igual(r.porCategoria.length, 1);
  } },
  { nome: "3.1-B Lançamento à mão: ligado ao contrato ou não ligado", rodar() {
    const c = contrato({ categoria: "educacao", vencimentoDia: 10 });
    const abertos = contratosEmAberto([c], [], "educacao", "2026-12-05");
    igual(abertos.length, 1); igual(abertos[0].aberto.venc, "2026-12-10");
    igual(contratosEmAberto([c], [], "contas", "2026-12-05").length, 0); // outra categoria: nada muda
    const ligado = criarLancamento({ tipo: "saida", valorCentavos: 31000, categoria: "educacao", impulso: false, contratoId: c.id, contratoVencimento: abertos[0].aberto.venc }, "2026-12-05", 1);
    igual(ligado.contratoVencimento, "2026-12-10"); igual(ligado.valorCentavos, 31000); // o valor é o que o jogador digitou
    const solto = criarLancamento({ tipo: "saida", valorCentavos: 4000, categoria: "educacao" }, "2026-12-05", 1);
    igual("contratoId" in solto, false); igual("contratoVencimento" in solto, false);
    igual(contratosEmAberto([c], [solto], "educacao", "2026-12-05").length, 1); // "outro gasto" não paga o contrato
    igual(contratosEmAberto([c], [ligado], "educacao", "2026-12-05").length, 0); // pago: a pergunta não aparece
    const dois = contratosEmAberto([c, contrato({ id: 2, nome: "Curso", categoria: "educacao", vencimentoDia: 8 })], [], "educacao", "2026-12-05");
    igual(dois.map((x) => x.contrato.nome).join(), "Curso,Faculdade"); // por dia de vencimento
    igual(contratosEmAberto([contrato({ categoria: "educacao", vencimentoDia: 10, criadoEm: "2026-12-15" })], [], "educacao", "2026-12-20").length, 0); // 21 dias para o próximo
    igual(contratosEmAberto([c], [], "educacao", "2026-12-11").length, 1); // atrasado
  } },
  { nome: "3.1-B Apagar o gasto deixa o vencimento em aberto de novo", rodar() {
    const c = contrato({ vencimentoDia: 10 });
    const l = pago(c, "2026-12-10");
    igual(vencimentosPagos(c, [l]).has("2026-12-10"), true);
    igual(vencimentoEmAberto(c, [l], "2026-12-05"), null);
    igual(vencimentoEmAberto(c, [], "2026-12-05").venc, "2026-12-10"); // sem o gasto, volta
    igual(marcaDoContrato(c, [], "2026-12-11"), "atrasado");
  } },
  { nome: "3.1-B Editar o gasto: trocar a categoria solta o contrato; valor, data e nota mantêm", rodar() {
    const c = contrato({ categoria: "educacao" });
    const l = { ...pago(c, "2026-12-10"), id: 9, bau: "educacao" };
    const mudou = aplicarEdicao(l, { valorCentavos: 31000, nota: "com juros" });
    igual(mudou.contratoId, 1); igual(mudou.contratoVencimento, "2026-12-10"); igual(mudou.valorCentavos, 31000); igual(mudou.nota, "com juros");
    igual(aplicarEdicao(l, { categoria: "educacao" }).contratoId, 1);
    const trocou = aplicarEdicao(l, { categoria: "lazer" });
    igual("contratoId" in trocou, false); igual("contratoVencimento" in trocou, false); igual(trocou.categoria, "lazer");
    igual(trocou.id, 9);
    igual(vencimentoEmAberto(c, [trocou], "2026-12-05").venc, "2026-12-10"); // o vencimento volta a ficar em aberto
  } },
  { nome: "3.1-B Serviço: criar, editar, apagar e marcar avisos como vistos (apagar não mexe nos gastos)", async rodar() {
    const m = mundo("2026-12-05");
    igual((await m.servico.estado()).contratos.length, 0);
    const a = await m.servico.salvar({ nome: "Curso", categoria: "educacao", vencimentoDia: 10, valorCentavos: 25000 });
    const b = await m.servico.salvar({ nome: "Luz", categoria: "contas", vencimentoDia: 8, valorCentavos: 0 });
    igual(a.id, 1); igual(b.id, 2);
    igual((await m.servico.estado()).contratos.map((c) => c.nome).join(), "Luz,Curso"); // por dia do vencimento
    m.hoje = "2026-12-07";
    m.ouro.push(pago(a, "2026-12-10"));
    const pendentes = await m.servico.avisosPendentes();
    igual(pendentes.map((x) => `${x.id}:${x.chave}`).join(), "2:2026-12-08:1");
    await m.servico.avisosVistos(pendentes.map(({ id, chave }) => ({ id, chave })));
    igual((await m.servico.avisosPendentes()).length, 0);
    await m.servico.salvar({ nome: "Luz da casa", categoria: "contas", vencimentoDia: 20, valorCentavos: 0 }, 2);
    const luz = (await m.servico.estado()).contratos.find((c) => c.id === 2);
    igual(luz.nome, "Luz da casa"); igual(luz.vencimentoDesde, "2026-12-07"); igual(luz.avisos.length, 1);
    await m.servico.apagar(1);
    const estado = await m.servico.estado();
    igual(estado.contratos.length, 1); igual(estado.lancamentos.length, 1); // o gasto continua no Ouro
    igual(proximoId(estado.contratos), 3);
  } },
  { nome: "3.1-B Seção: total por mês, os que variam e a linha de cada contrato", rodar() {
    const a = contrato({ id: 1, valorCentavos: 25000 });
    const b = contrato({ id: 2, valorCentavos: 10000 });
    const c = contrato({ id: 3, valorCentavos: 0 });
    igual(json(linhasDoTopo([])), "[]");
    igual(json(linhasDoTopo([a, b])), json(["SEUS CONTRATOS: R$ 350,00 POR MÊS"]));
    igual(json(linhasDoTopo([a, b, c])), json(["SEUS CONTRATOS: R$ 350,00 POR MÊS", "+ 1 com valor que varia"]));
    igual(json(linhasDoTopo([c, { ...c, id: 4 }])), json(["2 com valor que varia"]));
    igual(linhaDoContrato(contrato({ vencimentoDia: 5, valorCentavos: 25000 })), "vence dia 05 · R$ 250,00");
    igual(linhaDoContrato(contrato({ vencimentoDia: 15, valorCentavos: 0 })), "vence dia 15 · valor varia");
    igual(ordenarContratos([contrato({ id: 1, vencimentoDia: 20 }), contrato({ id: 2, vencimentoDia: 3 })]).map((x) => x.id).join(), "2,1");
  } },
  { nome: "3.1-B Dados fictícios: Curso, Internet e Luz", rodar() {
    const lista = contratosFicticios("2026-12-25");
    igual(lista.map((c) => c.nome).join(), "Curso,Internet,Luz");
    igual(lista[0].categoria, "educacao"); igual(lista[0].valorCentavos, 25000); igual(lista[0].vencimentoDia, 30);
    igual(lista[1].categoria, "contas"); igual(lista[1].valorCentavos, 10000); igual(lista[1].vencimentoDia, 26);
    igual(lista[2].categoria, "contas"); igual(lista[2].valorCentavos, 0); igual(lista[2].vencimentoDia, 26);
    const a = avisosPendentes(lista, [], "2026-12-25");
    igual(a.map((x) => `${x.id}:${x.dias}`).join(), "2:1,3:1,1:5");
  } },
  { nome: "3.1-B Contrato não muda o andar, os monstros nem a conferência", async rodar() {
    const m = mundoDungeon({ hoje: "2026-12-05" });
    await m.servico.configurar({ perfil: "organizado", percentuais: PERFIS.organizado });
    const foto = async () => json({ andar: (await m.servico.atualizarAndar())?.andar, monstros: m.monstros, conferir: monstrosAConferir(m.monstros, "2026-12"), cacador: m.cacador.xpTotal });
    const antes = await foto();
    const c = mundo("2026-12-05");
    const novo = await c.servico.salvar({ nome: "Curso", categoria: "educacao", vencimentoDia: 8, valorCentavos: 25000 });
    m.lancar(pago(novo, "2026-12-08", { valorCentavos: 25000 }));
    igual(await foto(), antes);
    igual(Object.keys(novo).some((k) => ["hp", "hpMaximo", "rank", "furia", "xp"].includes(k)), false);
  } },
  { nome: "3.1-B Backup e restauração levam os contratos; backup antigo sem contratos continua valendo", rodar() {
    const lista = [contrato({ id: 1 }), { ...contrato({ id: 2, nome: "Luz", valorCentavos: 0 }), avisos: ["2026-12-10:5"] }];
    const stores = Object.fromEntries(NOMES_STORES.map((n) => [n, []]));
    stores.meta = [{ chave: "contratos", valor: lista }];
    stores.ouro = [pago(lista[0], "2026-12-10")];
    const arquivo = JSON.parse(json(montarBackup(stores)));
    igual(validarBackup(arquivo).ok, true);
    const volta = migrarDados(arquivo).stores;
    const c = volta.meta.find((x) => x.chave === "contratos").valor;
    igual(c.length, 2); igual(c[1].avisos[0], "2026-12-10:5"); igual(c[0].nome, "Faculdade");
    igual(volta.ouro[0].contratoId, 1); igual(volta.ouro[0].contratoVencimento, "2026-12-10");
    const antigo = { ...JSON.parse(json(montarBackup(Object.fromEntries(NOMES_STORES.map((n) => [n, []]))))), versaoApp: "2.6.0" };
    igual(validarBackup(antigo).ok, true);
    igual(migrarDados(antigo).stores.meta.some((x) => x.chave === "contratos"), false); // sem a chave = lista vazia
  } },
  { nome: "3.1-B A tela dos avisos e o OURO usam os contratos (texto no código)", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const ler = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
    const venc = ler("js/vencimento-ui.js");
    igual(venc.includes("telaDeContratos"), true);
    igual(venc.indexOf("avisosDeVencimento") < venc.indexOf("return telaDeContratos()"), true); // primeiro os monstros
    const ouro = ler("js/telas/ouro.js");
    igual(ouro.includes("secaoContratos") && ouro.includes("passoContrato") && ouro.includes("contratosEmAberto"), true);
    igual(ouro.indexOf("secaoMonstros(estado") < ouro.indexOf("...doContrato()"), true); // abaixo dos MONSTROS
    const sw = ler("sw.js");
    igual(sw.includes("./js/nucleo/contratos.js") && sw.includes("./js/contratos-ui.js"), true);
  } },
];
