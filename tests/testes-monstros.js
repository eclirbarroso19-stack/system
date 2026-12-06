// Monstros das dívidas e Missão da Reserva (etapa 2.5). Todos os valores aqui são fictícios.
import {
  rankDoMonstro, filaDeAtaque, diferencaAvalanche, atacar, comHp, criarMonstro, editarMonstro, lerJuros,
  dividasEmDia, monstrosAConferir, XP_CONQUISTAS_OURO,
} from "../js/nucleo/monstros.js";
import { custoEssencial, sobraMedia, metaReserva, prazoMeses, pctReserva, guardioes, msgRitmo, msgDaRetirada, quadroReserva } from "../js/nucleo/reserva.js";
import { PERFIS, andarAtual, encerrarGuerra, reabrirGuerra, acumulado, guerraNoMes } from "../js/nucleo/baus.js";
import { criarLancamento, criarMovimento } from "../js/nucleo/ouro.js";
import { LIMITE_XP_DIA } from "../js/nucleo/regras.js";
import { monstros as textos, reserva as textosReserva, guardioesReserva } from "../js/textos-v2.js";
import { mundoDungeon } from "./testes-dungeon.js";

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
    igual(r.mensagens[0], "[ANDAR CONCLUÍDO. CONTROLE DOMINADO.]");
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
