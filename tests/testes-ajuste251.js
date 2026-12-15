// Ajuste 2.5.1: mensagem do andar, andar inicial do Endividado, parcela sem impulso e vencimentos.
// Todos os valores aqui são fictícios.
import { msgAndarConcluido } from "../js/nucleo/dungeon.js";
import { PERFIS } from "../js/nucleo/baus.js";
import { criarLancamento, aplicarEdicao, SEM_PERGUNTA_DE_IMPULSO } from "../js/nucleo/ouro.js";
import { criarMonstro, editarMonstro, lerDiaVencimento } from "../js/nucleo/monstros.js";
import { vencimentoNoMes, proximoVencimento, avisosPendentes, textoDoAviso, parcelaPaga } from "../js/nucleo/vencimento.js";
import { monstrosFicticios } from "../js/nucleo/ficticios.js";
import { vencimento as textos, monstros as textosMonstros } from "../js/textos-v2.js";
import { mundoDungeon } from "./testes-dungeon.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}
function falha(f) {
  try { f(); } catch { return true; }
  return false;
}

const endividado = { perfil: "endividado", percentuais: PERFIS.endividado };
const organizado = { perfil: "organizado", percentuais: PERFIS.organizado };
const mesBom = (ym) => [
  criarLancamento({ tipo: "entrada", valorCentavos: 100000, categoria: "salario" }, `${ym}-05`, 1),
  criarLancamento({ tipo: "saida", valorCentavos: 30000, categoria: "mercado" }, `${ym}-06`, 2),
];

const divida = (extra = {}) => ({
  id: 1, nome: "Cartão", tipo: "cartao", hp: 90000, hpMaximo: 90000, parcelaCentavos: 15000, juros: null,
  atrasada: false, criadoEm: "2026-11-01", vencimentoDia: 12, vencimentoDesde: "2026-12-01", ...extra,
});
const parcela = (dia, extra = {}) => criarLancamento({ tipo: "saida", valorCentavos: 15000, categoria: "dividas", monstroId: 1, ...extra }, dia, 1);
const chaves = (m, hoje, pagos = []) => avisosPendentes([m], pagos, hoje).map((a) => a.chave).join();

export const testesAjuste251 = [
  { nome: "2.5.1a: andar concluído com a mensagem neutra, com número e nome", rodar() {
    igual(msgAndarConcluido(1), "[ANDAR 1 CONCLUÍDO: SAIR DO VERMELHO. VOCÊ SUBIU NA DUNGEON.]");
    igual(msgAndarConcluido(3), "[ANDAR 3 CONCLUÍDO: RESERVA. VOCÊ SUBIU NA DUNGEON.]");
  } },
  { nome: "2.5.1b: Endividado começa no Andar 1 sem respostas e só sai com as dívidas em dia", async rodar() {
    const m = mundoDungeon({ ouro: [...mesBom("2026-09"), ...mesBom("2026-10"), ...mesBom("2026-11")] });
    await m.servico.configurar(endividado);
    igual((await m.servico.atualizarAndar()).andar, 1); // 3 meses com sobra não pulam o andar
    await m.servico.novoMonstro({ nome: "Fiado", tipo: "fiado", hp: 1000 });
    m.hoje = "2026-12-06"; // todas em dia: o andar fecha no dia seguinte ao cadastro
    const r = await m.servico.atualizarAndar();
    igual(r.concluidos.includes(1), true);
    igual(r.mensagens.includes(msgAndarConcluido(1)), true);

    const outro = mundoDungeon();
    await outro.servico.configurar(organizado);
    igual((await outro.servico.atualizarAndar()).andar, 2);
  } },
  { nome: "2.5.1b: Endividado salvo no Andar 2 sem ter passado pelo 1 volta ao 1 (uma vez)", async rodar() {
    const m = mundoDungeon();
    await m.servico.configurar(endividado);
    m.baus.dungeon = { id: "dungeon", andar: 2, historico: [] };
    igual((await m.servico.atualizarAndar()).andar, 1);
    igual(m.baus.dungeon.andar, 1);

    m.baus.dungeon = { id: "dungeon", andar: 2, historico: [{ andar: 1, dia: "2026-12-01" }] };
    igual((await m.servico.atualizarAndar()).andar, 2); // passou pelo 1: fica
    m.baus.dungeon = { id: "dungeon", andar: 3, historico: [] };
    igual((await m.servico.atualizarAndar()).andar, 3);

    const outro = mundoDungeon();
    await outro.servico.configurar(organizado);
    outro.baus.dungeon = { id: "dungeon", andar: 2, historico: [] };
    igual((await outro.servico.atualizarAndar()).andar, 2);
  } },
  { nome: "2.5.1c: parcela de dívida não pergunta nem guarda impulso", rodar() {
    igual(SEM_PERGUNTA_DE_IMPULSO.join(), "doacao,dividas");
    igual(criarLancamento({ tipo: "saida", valorCentavos: 100, categoria: "dividas", impulso: true }, "2026-12-07", 1).impulso, false);
    const lazer = criarLancamento({ tipo: "saida", valorCentavos: 100, categoria: "lazer", impulso: true }, "2026-12-07", 1);
    igual(lazer.impulso, true);
    igual(aplicarEdicao(lazer, { categoria: "dividas" }).impulso, false);
  } },
  { nome: "2.5.1d: dia do vencimento de 1 a 31, opcional, e mês curto vale o último dia", rodar() {
    igual(lerDiaVencimento(""), null); igual(lerDiaVencimento("5"), 5); igual(lerDiaVencimento("31"), 31);
    igual(lerDiaVencimento("0"), undefined); igual(lerDiaVencimento("32"), undefined); igual(lerDiaVencimento("1,5"), undefined);
    igual(vencimentoNoMes("2027-02", 31), "2027-02-28"); igual(vencimentoNoMes("2028-02", 30), "2028-02-29");
    igual(vencimentoNoMes("2026-12", 31), "2026-12-31");
    igual(proximoVencimento(12, "2026-12-07"), "2026-12-12");
    igual(proximoVencimento(7, "2026-12-07"), "2026-12-07");
    igual(proximoVencimento(3, "2026-12-29"), "2027-01-03");
    const m = criarMonstro({ nome: "x", tipo: "fiado", hp: 1, vencimentoDia: 10 }, "2026-12-07", 1);
    igual(m.vencimentoDesde, "2026-12-07");
    igual("vencimentoDia" in criarMonstro({ nome: "x", tipo: "fiado", hp: 1 }, "2026-12-07", 1), false);
    igual(editarMonstro(m, { nome: "y" }, "2026-12-20").vencimentoDesde, "2026-12-07");
    igual(editarMonstro(m, { vencimentoDia: 20 }, "2026-12-15").vencimentoDesde, "2026-12-15");
    igual("vencimentoDia" in editarMonstro(m, { vencimentoDia: null }, "2026-12-15"), false);
    igual(falha(() => editarMonstro(m, { vencimentoDia: 40 }, "2026-12-15")), true);
  } },
  { nome: "2.5.1d: avisos 5 dias e 1 dia antes, com os dias certos e sem repetir", rodar() {
    igual(chaves(divida(), "2026-12-06"), ""); // faltam 6
    igual(chaves(divida(), "2026-12-07"), "2026-12-12:5");
    igual(textoDoAviso(divida(), avisosPendentes([divida()], [], "2026-12-07")[0]),
      "[ALERTA DO SISTEMA: CARTÃO ATACA EM 5 DIAS. PARCELA DE R$ 150,00, VENCE DIA 12/12.]");
    const atrasado = avisosPendentes([divida()], [], "2026-12-09")[0]; // app fechado no dia do marco
    igual(atrasado.dias, 3);
    igual(textoDoAviso(divida(), atrasado).includes("EM 3 DIAS"), true);
    const visto = divida({ avisos: ["2026-12-12:5"] });
    igual(chaves(visto, "2026-12-09"), "");
    igual(chaves(visto, "2026-12-11"), "2026-12-12:1");
    igual(textoDoAviso(visto, avisosPendentes([visto], [], "2026-12-11")[0]), "[ALERTA DO SISTEMA: CARTÃO ATACA AMANHÃ. PARCELA DE R$ 150,00.]");
    igual(chaves(divida({ avisos: ["2026-12-12:5", "2026-12-12:1"] }), "2026-12-11"), "");
    igual(chaves(divida(), "2026-12-12"), "2026-12-12:0"); // ajuste 2.6.1: no próprio dia o aviso é o ATACA HOJE
    igual(chaves(divida({ vencimentoDia: undefined }), "2026-12-11"), "");
    igual(chaves(divida({ hp: 0 }), "2026-12-11"), "");
    igual(textoDoAviso(divida({ parcelaCentavos: 0 }), { tipo: "antes", dias: 1, venc: "2026-12-12" }), "[ALERTA DO SISTEMA: CARTÃO ATACA AMANHÃ.]");
  } },
  { nome: "2.5.1d: pago = silêncio (desde o vencimento anterior)", rodar() {
    igual(chaves(divida(), "2026-12-07", [parcela("2026-11-13")]), "");
    igual(chaves(divida(), "2026-12-11", [parcela("2026-12-02")]), "");
    igual(chaves(divida(), "2026-12-13", [parcela("2026-12-02")]), "");
    // paga no dia do vencimento anterior: era a parcela anterior
    igual(chaves(divida(), "2026-12-07", [parcela("2026-11-12")]), "2026-12-12:5");
    igual(chaves(divida(), "2026-12-07", [parcela("2026-12-02", { monstroId: 2 })]), "2026-12-12:5");
    // o JÁ PAGUEI diz qual parcela quitou: pagar hoje a de dezembro não cala janeiro
    const deDezembro = parcela("2026-12-13", { vencimento: "2026-12-12" });
    igual(parcelaPaga(divida(), "2026-12-12", [deDezembro]), true);
    igual(parcelaPaga(divida(), "2027-01-12", [deDezembro]), false);
    igual(aplicarEdicao(deDezembro, { monstroId: 2 }).vencimento, undefined);
    igual(aplicarEdicao(deDezembro, { valorCentavos: 100 }).vencimento, "2026-12-12");
  } },
  { nome: "2.5.1d: prazo passado pergunta (não marca sozinho) e vem primeiro na fila", rodar() {
    igual(chaves(divida(), "2026-12-13"), "2026-12-12:atraso");
    igual(chaves(divida(), "2026-12-20"), "2026-12-12:atraso"); // app fechado: pergunta depois
    igual(chaves(divida({ vencimentoDesde: "2026-12-13" }), "2026-12-13"), ""); // venceu antes de ser informado
    const fila = avisosPendentes([
      divida({ id: 2, vencimentoDia: 17 }), divida({ id: 3, vencimentoDia: 14 }), divida({ id: 4, vencimentoDia: 12 }),
    ], [], "2026-12-13");
    igual(fila.map((a) => `${a.id}:${a.tipo}`).join(), "4:atraso,3:antes,2:antes");
    igual(textoDoAviso(divida(), fila[0]), "[O PRAZO DE CARTÃO PASSOU. VOCÊ PAGOU?]");
  } },
  { nome: "2.5.1d: AINDA NÃO marca ATRASADA; marco visto não volta; abrir não marca nada", async rodar() {
    const m = mundoDungeon({ hoje: "2026-12-07" });
    await m.servico.configurar(endividado);
    await m.servico.novoMonstro({ nome: "Cartão", tipo: "cartao", hp: 90000, parcelaCentavos: 15000, vencimentoDia: 8 });
    const id = m.monstros[0].id;
    const [aviso] = await m.servico.avisosDeVencimento();
    igual(aviso.dias, 1);
    await m.servico.avisoVisto(id, aviso.chave);
    igual((await m.servico.avisosDeVencimento()).length, 0);
    m.hoje = "2026-12-09";
    igual((await m.servico.avisosDeVencimento())[0].tipo, "atraso");
    igual(m.monstros[0].atrasada, false); // o sistema nunca marca atraso sozinho
    await m.servico.naoPaguei(id);
    igual(m.monstros[0].atrasada, true);
    igual(m.monstros[0].conferidoMes, "2026-12");
  } },
  { nome: "2.5.1d: nos fictícios um monstro vence em 5 dias e outro amanhã", rodar() {
    for (const hoje of ["2026-12-07", "2026-12-29", "2027-02-23", "2027-01-31"]) {
      const lista = monstrosFicticios(hoje).map((x, i) => ({ ...x, id: i + 1 }));
      igual(avisosPendentes(lista, [], hoje).map((a) => a.dias).join(), "1,5");
    }
  } },
  { nome: "2.5.1: textos iguais aos de docs/textos-v2.md", async rodar() {
    if (typeof process === "undefined" || !process.versions?.node) return; // pulado no navegador
    const fs = await import("node:fs");
    const md = fs.readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");
    for (const t of [...Object.values(textos), textosMonstros.diaVencimento, textosMonstros.diaVencimentoInvalido]) {
      if (!md.includes(t)) throw new Error("não está nos docs: " + t);
    }
  } },
];
