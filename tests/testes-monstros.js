// Monstros das dívidas e Missão da Reserva (etapa 2.5). Todos os valores aqui são fictícios.
import {
  rankDoMonstro, filaDeAtaque, diferencaAvalanche, atacar, comHp, criarMonstro, editarMonstro, lerJuros,
  dividasEmDia, monstrosAConferir, XP_CONQUISTAS_OURO,
} from "../js/nucleo/monstros.js";
import { custoEssencial, sobraMedia, metaReserva, prazoMeses, pctReserva, guardioes, msgRitmo, msgDaRetirada, quadroReserva } from "../js/nucleo/reserva.js";
import { PERFIS, andarAtual, mesesComSobra, encerrarGuerra, reabrirGuerra, acumulado, guerraNoMes } from "../js/nucleo/baus.js";
import { criarLancamento, criarMovimento } from "../js/nucleo/ouro.js";
import { LIMITE_XP_DIA } from "../js/nucleo/regras.js";
import { monstros as textos, reserva as textosReserva, guardioesReserva } from "../js/textos-v2.js";
import { mundoDungeon } from "./testes-dungeon.js";
import { monstrosFicticios, mesesFechadosFicticios } from "../js/nucleo/ficticios.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}
function falha(f) {
  try { f(); } catch { return true; }
  return false;
}

const monstro = (id, hp, juros = null, extra = {}) => ({ id, nome: `M${id}`, tipo: "outro", hp, hpMaximo: hp, juros, parcelaCentavos: 10000, atrasada: false, criadoEm: "2026-11-01", ...extra });
const ids = (lista) => lista.map((m) => m.id).join();
const entrada = (dia, valorCentavos) => criarLancamento({ tipo: "entrada", valorCentavos, categoria: "salario" }, dia, 1);
const mercado = (dia, valorCentavos) => criarLancamento({ tipo: "saida", valorCentavos, categoria: "mercado" }, dia, 2);
const mes = (ym, ganhou = 300000, gastou = 100000) => [entrada(`${ym}-05`, ganhou), mercado(`${ym}-06`, gastou)];
const tresMeses = [...mes("2026-09"), ...mes("2026-10"), ...mes("2026-11")];

export const testesMonstros = [
  { nome: "monstros: o rank vem do tamanho, nos limites", rodar() {
    const casos = [[1, "E"], [20000, "E"], [20001, "D"], [45000, "D"], [50000, "D"], [50001, "C"], [200000, "C"], [200001, "B"], [300000, "B"], [500000, "B"], [500001, "A"], [2000000, "A"], [2000001, "S"]];
    for (const [v, r] of casos) igual(rankDoMonstro(v), r);
  } },
  { nome: "monstros: bola de neve pelo menor HP (empate: o atrasado) e derrotado sai da fila", rodar() {
    const lista = [monstro(1, 500), monstro(2, 100), monstro(3, 100, null, { atrasada: true }), monstro(4, 0)];
    igual(ids(filaDeAtaque(lista)), "3,2,1");
  } },
  { nome: "monstros: avalanche pelo maior juro, com \"não sei\" no fim", rodar() {
    const lista = [monstro(1, 100), monstro(2, 900, 12), monstro(3, 500, 0), monstro(4, 800, 3)];
    igual(ids(filaDeAtaque(lista, "avalanche")), "2,4,3,1");
  } },
  { nome: "monstros: a diferença da avalanche só sai com todos os juros", rodar() {
    const lista = [monstro(1, 100000, 1), monstro(2, 500000, 12)];
    const d = diferencaAvalanche(lista, 100000);
    igual(d.economia > 0, true); igual(d.economia, d.bolaDeNeve - d.avalanche);
    igual(diferencaAvalanche([...lista, monstro(3, 100)], 100000), null);
    igual(diferencaAvalanche(lista, 0), null);
    igual(diferencaAvalanche([monstro(1, 100000000, 15)], 100), null); // nunca termina
    igual(diferencaAvalanche([monstro(1, 100000, 0), monstro(2, 200000, 0)], 20000).economia, 0);
  } },
  { nome: "monstros: golpe maior que o HP zera, sem ficar negativo", rodar() {
    const a = atacar(monstro(1, 500), 900);
    igual(a.hp, 0); igual(a.derrotado, true);
    igual(atacar(monstro(1, 500), 200).hp, 300);
    igual(atacar(monstro(1, 0), 200).derrotado, false);
    const volta = comHp(comHp(monstro(1, 500), 0, "2026-12-01"), 300, "2026-12-02");
    igual(volta.derrotadoEm, null); igual(volta.hpMaximo, 500);
  } },
  { nome: "monstros: cadastro valida, juro \"não sei\" vale e marcar em dia fica registrado", rodar() {
    const m = criarMonstro({ nome: " Fiado ", tipo: "fiado", hp: 45000, juros: null, atrasada: true }, "2026-12-05", 1);
    igual(m.nome, "Fiado"); igual(m.hpMaximo, 45000); igual(m.juros, null); igual(m.conferidoMes, "2026-12");
    igual(lerJuros(""), null); igual(lerJuros("12,5"), 12.5); igual(lerJuros("0"), 0); igual(lerJuros("abc"), undefined);
    igual(falha(() => criarMonstro({ nome: "", tipo: "fiado", hp: 1 }, "2026-12-05", 1)), true);
    igual(falha(() => criarMonstro({ nome: "x", tipo: "fiado", hp: 0 }, "2026-12-05", 1)), true);
    const emDia = editarMonstro(m, { atrasada: false }, "2026-12-05");
    igual(emDia.emDiaEm, "2026-12-05");
    igual(editarMonstro(emDia, { hp: 4500 }, "2026-12-05").hpMaximo, 4500); // correção de cadastro
    igual(editarMonstro({ ...emDia, hp: 100 }, { hp: 90 }, "2026-12-05").hpMaximo, 45000);
    igual(editarMonstro(emDia, { hp: 0 }, "2026-12-06").derrotadoEm, "2026-12-06");
  } },
  { nome: "monstros: dívidas em dia (o dia do cadastro espera) e HP a conferir no mês novo", rodar() {
    igual(dividasEmDia([], "2026-12-05"), null);
    const novo = monstro(1, 100, null, { criadoEm: "2026-12-05" });
    igual(dividasEmDia([novo], "2026-12-05"), null);
    igual(dividasEmDia([novo], "2026-12-06"), true);
    igual(dividasEmDia([{ ...novo, atrasada: true }], "2026-12-06"), false);
    igual(dividasEmDia([{ ...novo, emDiaEm: "2026-12-05" }], "2026-12-05"), true);
    igual(dividasEmDia([{ ...novo, hp: 0 }], "2026-12-05"), true);
    igual(monstrosAConferir([novo, { ...novo, id: 2, hp: 0 }], "2026-12").length, 0);
    igual(monstrosAConferir([novo, { ...novo, id: 2, hp: 0 }], "2027-01").length, 1);
    igual(monstrosAConferir([{ ...novo, conferidoMes: "2027-01" }], "2027-01").length, 0);
  } },
  { nome: "monstros: valores de XP das conquistas do Ouro (Livro 3.1)", rodar() {
    const v = (t) => `${XP_CONQUISTAS_OURO[t].xp}/${XP_CONQUISTAS_OURO[t].cristais}`;
    igual([v("monstro"), v("guardiao"), v("cheia"), v("andar")].join(), "50/5,50/5,150/15,200/20");
  } },
  { nome: "reserva: custo essencial é a média dos 3 meses fechados; faltando mês, null", rodar() {
    igual(custoEssencial([...mes("2026-09", 1, 90000), ...mes("2026-10", 1, 100000), ...mes("2026-11", 1, 110000), mercado("2026-12-01", 999999)], "2026-12-05"), 100000);
    igual(custoEssencial([...mes("2026-10"), ...mes("2026-11")], "2026-12-05"), null);
    igual(sobraMedia([...mes("2026-10", 3000, 1000), ...mes("2026-11", 5000, 1000)], "2026-12-05"), 3000);
    igual(sobraMedia([], "2026-12-05"), null);
  } },
  { nome: "reserva: meta 6× para o organizado e mini-reserva de 1× para os outros", rodar() {
    for (const perfil of Object.keys(PERFIS)) igual(metaReserva(perfil, 1000), perfil === "organizado" ? 6000 : 1000);
  } },
  { nome: "reserva: prazo arredonda para cima; sem sobra é null", rodar() {
    igual(prazoMeses(100000, 0, 30000), 4); igual(prazoMeses(90000, 0, 30000), 3);
    igual(prazoMeses(100000, 0, 0), null); igual(prazoMeses(100000, 0, -5), null); igual(prazoMeses(100000, 0, null), null);
    igual(prazoMeses(100000, 100000, 0), 0);
    igual(msgRitmo(4), "[NO SEU RITMO: 4 MESES.]"); igual(msgRitmo(1), "[NO SEU RITMO: 1 MÊS.]"); igual(msgRitmo(11), "[NO SEU RITMO: 11 MESES.]");
  } },
  { nome: "reserva: guardiões em 25/50/75/100%; vencido não \"desvence\"", rodar() {
    const nomes = (pct, v) => guardioes(pct, v).filter((g) => g.vencido).map((g) => g.nome).join();
    igual(nomes(24), ""); igual(nomes(25), "Piranha"); igual(nomes(75), "Piranha,Poraquê,Jacaré-açu");
    igual(nomes(100), "Piranha,Poraquê,Jacaré-açu,Guardião da Cheia");
    igual(nomes(0, [25, 50]), "Piranha,Poraquê");
    igual(pctReserva(999, 1000), 99); igual(pctReserva(5000, 1000), 100);
    const q = quadroReserva({ vencidos: [25], estimativaCentavos: 1000 }, "endividado", [], "2026-12-05");
    igual(q.custo, 1000); igual(q.meta, 1000); igual(q.pct, 0); igual(q.guardioes[0].vencido, true); igual(q.prazo, null);
  } },
  { nome: "reserva: saque do Longo Prazo com a missão aceita não castiga, só avisa", rodar() {
    const saque = { tipo: "retirada", bau: "longoPrazo" };
    igual(msgDaRetirada({ aceita: true }, saque), textosReserva.cumpriu);
    igual(msgDaRetirada({ aceita: false }, saque), null);
    igual(msgDaRetirada({ aceita: true }, { tipo: "guardei", bau: "longoPrazo" }), null);
  } },
  { nome: "dungeon: o Andar 3 passa com a reserva completa e para no 4", rodar() {
    igual(andarAtual({ andar: 3, reservaCompleta: true }), 4);
    igual(andarAtual({ andar: 2, mesesComSobra: 3, reservaCompleta: true }), 4);
    igual(andarAtual({ andar: 4, reservaCompleta: true }), 4);
    igual(andarAtual({ andar: 1, reservaCompleta: true }), 1);
  } },
  { nome: "baús: a Guerra desfeita vira metade Liberdade, metade Longo Prazo, e pode voltar", rodar() {
    const config = { perfil: "endividado", percentuais: PERFIS.endividado };
    const fim = encerrarGuerra(config, "2026-12-05");
    igual("guerra" in fim.percentuais, false);
    igual(fim.percentuais.liberdade, 12); igual(fim.percentuais.longoPrazo, 13);
    igual(Object.values(fim.percentuais).reduce((s, v) => s + v, 0), 100);
    const volta = reabrirGuerra(fim);
    igual(volta.percentuais.guerra, 25); igual(volta.percentuais.longoPrazo, 0); igual("guerraEncerrada" in volta, false);
    igual(encerrarGuerra({ perfil: "organizado", percentuais: PERFIS.organizado }, "x").percentuais.liberdade, 10);
    const mov = [criarMovimento({ tipo: "conversao", bau: "liberdade", valorCentavos: 300 }, "2026-12-05", 1)];
    igual(acumulado("liberdade", mov), 300);
    const ent = criarLancamento({ tipo: "entrada", valorCentavos: 1000, categoria: "salario", distribuicao: { guerra: 1000 } }, "2026-12-01", 1);
    igual(guerraNoMes("2026-12", [ent, ...mov]).resta, 700);
  } },
  { nome: "conquistas: o XP do andar passa por fora do limite do dia e não paga 2 vezes", async rodar() {
    const m = mundoDungeon({ ouro: tresMeses });
    m.dia["2026-12-05"] = { dia: "2026-12-05", xpDia: LIMITE_XP_DIA, missoes: {} };
    await m.servico.configurar({ perfil: "organizado", percentuais: PERFIS.organizado });
    const r = await m.servico.atualizarAndar();
    igual(r.andar, 3); igual(m.cacador.xpTotal, 200); igual(m.cacador.cristais, 20);
    igual(r.mensagens[0], "[ANDAR 2 CONCLUÍDO: CONTROLE. VOCÊ SUBIU NA DUNGEON.]");
    igual(r.mensagens[1], "[CONQUISTA DO OURO: +200 XP · +20 CRISTAIS]");
    igual(m.dia["2026-12-05"].xpDia, LIMITE_XP_DIA);
    igual((await m.servico.atualizarAndar()).mensagens.length, 0);
    igual(m.cacador.xpTotal, 200);
  } },
  { nome: "conquistas: andar concluído antes da 2.5 é pago na primeira conferência", async rodar() {
    const m = mundoDungeon();
    await m.servico.configurar({ perfil: "organizado", percentuais: PERFIS.organizado });
    m.baus.dungeon = { id: "dungeon", andar: 3, historico: [{ andar: 2, dia: "2026-12-04" }] };
    igual((await m.servico.atualizarAndar()).mensagens.length, 2);
    igual(m.eventos.filter((e) => e.tipo === "conquista:andar:2").length, 1);
  } },
  { nome: "monstros: textos do roteiro iguais aos de docs/textos-v2.md", async rodar() {
    if (typeof process === "undefined" || !process.versions?.node) return; // pulado no navegador
    const md = (await import("node:fs")).readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");
    for (const t of [textos.qualAtacou, textos.derrotado, textos.proximo, textos.atualize, textosReserva.ritmo, textosReserva.completa, textosReserva.cumpriu, ...guardioesReserva.map((g) => g.nome)]) {
      if (!md.includes(t)) throw new Error("não está em textos-v2.md: " + t);
    }
  } },
];

// ---- Gravação: golpes, derrotas, Baú de Guerra e Reserva pelo serviço ----
async function emDivida() {
  const m = mundoDungeon();
  await m.servico.configurar({ perfil: "endividado", percentuais: PERFIS.endividado });
  await m.servico.novoMonstro({ nome: "Fiado", tipo: "fiado", hp: 45000, parcelaCentavos: 5000, juros: 0 });
  await m.servico.novoMonstro({ nome: "Cartão", tipo: "cartao", hp: 100000, parcelaCentavos: 10000, juros: 12 });
  return m;
}
// um gasto em "Dívidas e parcelas" gravado e aplicado ao monstro
async function golpear(m, monstroId, valorCentavos) {
  const id = m.lancar(criarLancamento({ tipo: "saida", valorCentavos, categoria: "dividas", bau: "guerra", monstroId }, m.hoje, 3));
  return { id, r: await m.servico.ataque(null, id) };
}
const achar = (m, nome) => m.monstros.find((x) => x.nome === nome);
const pagas = (m, parte) => m.eventos.filter((e) => e.tipo.startsWith(`conquista:${parte}`)).length;

testesMonstros.push(
  { nome: "golpe: o gasto tira HP, e editar ou apagar o lançamento devolve", async rodar() {
    const m = await emDivida();
    const fiado = achar(m, "Fiado").id;
    const { id, r } = await golpear(m, fiado, 20000);
    igual(achar(m, "Fiado").hp, 25000); igual(r.atacado.de, 45000); igual(r.atacado.para, 25000); igual(m.ouro.find((l) => l.id === id).dano, 20000);
    const antes = m.ouro.find((l) => l.id === id);
    m.lancar({ ...antes, valorCentavos: 5000 });
    await m.servico.ataque(antes, id);
    igual(achar(m, "Fiado").hp, 40000);
    // trocar de monstro: um recupera, o outro apanha
    const velho = m.ouro.find((l) => l.id === id);
    m.lancar({ ...velho, monstroId: achar(m, "Cartão").id });
    await m.servico.ataque(velho, id);
    igual(achar(m, "Fiado").hp, 45000); igual(achar(m, "Cartão").hp, 95000);
    const ultimo = m.ouro.find((l) => l.id === id);
    m.ouro = m.ouro.filter((l) => l.id !== id);
    await m.servico.ataque(ultimo, null);
    igual(achar(m, "Cartão").hp, 100000);
  } },
  { nome: "derrota: mensagens, próximo alvo, XP uma vez só e título Caçador de Dívidas", async rodar() {
    const m = await emDivida();
    const fiado = achar(m, "Fiado").id;
    const { id, r } = await golpear(m, fiado, 90000);
    igual(achar(m, "Fiado").hp, 0); igual(m.ouro.find((l) => l.id === id).dano, 45000); // só o que faltava
    igual(r.mensagens.join(" "), "[MONSTRO FIADO DERROTADO.] [O VALOR QUE IA PARA ELE AGORA ATACA CARTÃO.] [CONQUISTA DO OURO: +50 XP · +5 CRISTAIS] [TÍTULO DESBLOQUEADO: CAÇADOR DE DÍVIDAS]");
    igual(m.cacador.titulo, textos.titulo); igual(m.cacador.xpTotal, 50);
    const golpe = m.ouro.find((l) => l.id === id);
    m.ouro = m.ouro.filter((l) => l.id !== id);
    await m.servico.ataque(golpe, null);
    igual(achar(m, "Fiado").hp, 45000); igual(achar(m, "Fiado").derrotadoEm, null);
    await golpear(m, fiado, 45000);
    igual(m.cacador.xpTotal, 50); igual(pagas(m, "monstro"), 1);
  } },
  { nome: "último monstro: a Guerra vira Liberdade e Longo Prazo, com o que sobrou nela", async rodar() {
    const m = await emDivida();
    m.lancar(criarLancamento({ tipo: "entrada", valorCentavos: 1000000, categoria: "salario", distribuicao: { necessidades: 750000, guerra: 250000 } }, m.hoje, 1));
    await golpear(m, achar(m, "Fiado").id, 45000);
    igual("guerra" in m.baus.config.percentuais, true);
    const { id } = await golpear(m, achar(m, "Cartão").id, 100000);
    igual("guerra" in m.baus.config.percentuais, false);
    igual(m.baus.config.percentuais.liberdade + m.baus.config.percentuais.longoPrazo, 25);
    igual(acumulado("liberdade", m.ouro) + acumulado("longoPrazo", m.ouro), 250000 - 145000);
    igual(guerraNoMes("2026-12", m.ouro).resta, 0);
    // apagar o último golpe: o monstro volta, o Baú também, e o dinheiro está nele
    const golpe = m.ouro.find((l) => l.id === id);
    m.ouro = m.ouro.filter((l) => l.id !== id);
    await m.servico.ataque(golpe, null);
    igual(m.baus.config.percentuais.guerra, 25); igual(guerraNoMes("2026-12", m.ouro).resta, 100000);
  } },
  { nome: "andar 1: o último monstro derrotado conclui o Sair do Vermelho (+200 XP)", async rodar() {
    const m = mundoDungeon();
    await m.servico.configurar({ perfil: "endividado", percentuais: PERFIS.endividado });
    m.baus.dungeon = { id: "dungeon", andar: 1, historico: [] };
    await m.servico.novoMonstro({ nome: "Cartão", tipo: "cartao", hp: 1000, atrasada: true });
    igual(m.baus.dungeon.andar, 1);
    const { r } = await golpear(m, achar(m, "Cartão").id, 1000);
    igual(m.baus.dungeon.andar, 2);
    igual(r.mensagens.includes("[ANDAR 1 CONCLUÍDO: SAIR DO VERMELHO. VOCÊ SUBIU NA DUNGEON.]"), true);
    igual(m.cacador.xpTotal, 250); igual(m.cacador.cristais, 25);
  } },
  { nome: "conferência do mês: HP novo, zero derrota e quem foi conferido não volta", async rodar() {
    const m = await emDivida();
    m.hoje = "2027-01-01";
    igual(monstrosAConferir(m.monstros, "2027-01").length, 2);
    const r = await m.servico.conferirMonstros([{ id: achar(m, "Fiado").id, hp: 0 }, { id: achar(m, "Cartão").id, hp: 112000 }]);
    igual(achar(m, "Cartão").hp, 112000); igual(achar(m, "Cartão").hpMaximo, 112000);
    igual(r.derrotados.length, 1); igual(monstrosAConferir(m.monstros, "2027-01").length, 0);
  } },
  { nome: "reserva: só abre no Andar 3 e pede estimativa sem 3 meses de Necessidades", async rodar() {
    const m = mundoDungeon();
    await m.servico.configurar({ perfil: "endividado", percentuais: PERFIS.endividado });
    m.baus.dungeon = { id: "dungeon", andar: 2, historico: [] };
    let erro = 0;
    await m.servico.aceitarReserva({ estimativaCentavos: 1000 }).catch(() => erro++);
    m.baus.dungeon.andar = 3;
    await m.servico.aceitarReserva().catch(() => erro++);
    igual(erro, 2); igual(m.baus.reserva, undefined);
  } },
  { nome: "reserva: guardiões pagam uma vez, completa conclui o Andar 3 e o saque não desfaz", async rodar() {
    const m = mundoDungeon();
    await m.servico.configurar({ perfil: "endividado", percentuais: PERFIS.endividado });
    m.baus.dungeon = { id: "dungeon", andar: 3, historico: [] };
    await m.servico.aceitarReserva({ estimativaCentavos: 100000 });
    m.lancar(criarMovimento({ tipo: "guardei", bau: "longoPrazo", valorCentavos: 50000 }, m.hoje, 1));
    let r = await m.servico.atualizarAndar();
    igual(r.mensagens[0], "[GUARDIÃO VENCIDO: PIRANHA.]"); igual(pagas(m, "guardiao"), 2); igual(m.cacador.xpTotal, 100); igual(r.progresso.reservaPct, 50);
    const saque = m.lancar(criarMovimento({ tipo: "retirada", bau: "longoPrazo", valorCentavos: 40000, motivo: "emergência" }, m.hoje, 2));
    r = await m.servico.atualizarAndar();
    igual(r.progresso.reservaPct, 10); igual(m.baus.reserva.vencidos.join(), "25,50"); igual(m.cacador.xpTotal, 100);
    m.ouro = m.ouro.filter((l) => l.id !== saque);
    m.lancar(criarMovimento({ tipo: "guardei", bau: "longoPrazo", valorCentavos: 50000 }, m.hoje, 3));
    r = await m.servico.atualizarAndar();
    igual(r.mensagens.includes(textosReserva.completa), true); igual(r.andar, 4);
    igual(pagas(m, "guardiao"), 3); igual(pagas(m, "cheia"), 1); igual(pagas(m, "andar"), 1);
    igual(m.cacador.xpTotal, 100 + 50 + 150 + 200);
    igual((await m.servico.atualizarAndar()).mensagens.length, 0);
  } },
);

testesMonstros.push(
  { nome: "fictícios: 3 monstros (1 atrasado) e 3 meses fechados com sobra para a Reserva", rodar() {
    const hoje = "2026-12-05";
    const lista = monstrosFicticios(hoje);
    igual(lista.length, 3); igual(lista.filter((m) => m.atrasada).length, 1);
    igual(lista.map((m) => rankDoMonstro(m.hp)).join(), "E,C,B");
    igual(monstrosAConferir(lista, "2026-12").length, 0);
    const parcelas = lista.reduce((s, m) => s + m.parcelaCentavos, 0);
    igual(diferencaAvalanche(lista, parcelas).economia > 0, true); // trocar a ordem mostra a diferença
    const config = { perfil: "endividado", percentuais: PERFIS.endividado };
    const ruim = [criarLancamento({ tipo: "saida", valorCentavos: 9000, categoria: "lazer", bau: "diversao" }, "2026-11-20", 1)];
    const novos = mesesFechadosFicticios(ruim, config, hoje);
    const todos = [...ruim, ...novos];
    igual(custoEssencial(todos, hoje) > 0, true);
    igual(sobraMedia(todos, hoje), 150000);
    igual(andarAtual({ andar: 2, mesesComSobra: mesesComSobra(todos, hoje) }), 3);
    igual(mesesFechadosFicticios(todos, config, hoje).length, 0);
  } },
);
