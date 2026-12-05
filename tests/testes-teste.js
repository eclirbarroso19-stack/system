// Teste do Despertar completo (etapa 2.1). Respostas e dados aqui são fictícios.
import { PORTAIS, TETO_TESTE_COMPLETO, notaDoPortal, precisaCuidado, portalExpirado, estadoDoTeste, criarServicoTeste } from "../js/nucleo/teste.js";
import { AREAS, criarCacadorInicial } from "../js/nucleo/regras.js";
import { portaisTeste, testeCompleto } from "../js/textos-v2.js";
import { testeFicticio } from "../js/nucleo/ficticios.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;
const seis = (v) => [v, v, v, v, v, v];

// Banco de mentira, na memória. Guarda cópias, como o IndexedDB.
function bancoFalso() {
  const mundo = { hoje: "2026-11-24", registros: [], cacador: criarCacadorInicial("Fictício"), gravacoes: 0 };
  for (const a of AREAS) mundo.cacador.ranksArea[a] = { nota: 50, rank: "C", provisorio: true };
  const guardar = (r) => { mundo.registros[r.id - 1] = structuredClone(r); mundo.gravacoes++; };
  mundo.servico = criarServicoTeste({
    listar: async () => structuredClone(mundo.registros),
    adicionar: async (r) => { const id = mundo.registros.length + 1; guardar({ ...r, id }); return id; },
    salvar: async (r) => guardar(r),
    lerCacador: async () => structuredClone(mundo.cacador),
    salvarComCacador: async (r, c) => { guardar(r); mundo.cacador = structuredClone(c); },
    hoje: () => mundo.hoje,
    quando: () => 1,
  });
  return mundo;
}

async function fazerPortal(mundo, area, valor, de = 0, ate = 6) {
  let r;
  for (let i = de; i < ate; i++) r = await mundo.servico.responder(area, i, valor);
  return r;
}

export const testesTeste = [
  { nome: "teste: dados fictícios deixam 3 portais fechados e a retomada no 4º, desafio 4", rodar() {
    const c = criarCacadorInicial("Fictício");
    for (const a of AREAS) c.ranksArea[a] = { nota: 50, rank: "C", provisorio: true };
    const f = testeFicticio(c, "2026-11-24");
    const e = estadoDoTeste(f.registro, "2026-11-24");
    igual(e.portalAtual, 3); igual(e.desafioAtual, 3); igual(e.expirou, false); igual(f.registro.status, "andamento");
    igual(AREAS.filter((a) => !f.cacador.ranksArea[a].provisorio).join(), "financas,corpo,mente");
    igual(f.cacador.atributos.forca, 75); igual(f.cacador.testeCompleto, null);
  } },
  { nome: "teste: cada toque grava na hora e a retomada volta no mesmo desafio", async rodar() {
    const m = bancoFalso();
    igual((await m.servico.carregar()).registro, null);
    await fazerPortal(m, "financas", 2, 0, 3);
    igual(m.registros.length, 1); igual(m.gravacoes, 3);
    const { registro, estado } = await m.servico.carregar();
    igual(registro.status, "andamento"); igual(registro.tipo, "completo");
    igual(estado.portalAtual, 0); igual(estado.desafioAtual, 3);
    // voltar e trocar uma resposta não cria outra
    await m.servico.responder("financas", 0, 4);
    igual(m.registros[0].portais.financas.respostas.join(), "4,2,2,,,");
    igual(m.cacador.ranksArea.financas.provisorio, true);
  } },
  { nome: "teste: portal fechado atualiza o rank e o atributo na hora", async rodar() {
    const m = bancoFalso();
    const r = await fazerPortal(m, "financas", 3);
    igual(r.fechou, true); igual(r.concluiu, false);
    igual(m.cacador.ranksArea.financas.nota, 75); igual(m.cacador.ranksArea.financas.rank, "A");
    igual(m.cacador.ranksArea.financas.provisorio, false);
    igual(m.cacador.ranksArea.corpo.provisorio, true);
    igual(m.cacador.atributos.financas, 75);
    igual(m.cacador.testeCompleto, null);
    // um toque atrasado num portal já fechado é ignorado
    igual(await m.servico.responder("financas", 5, 0), null);
    igual(m.cacador.ranksArea.financas.nota, 75);
  } },
  { nome: "teste: o 7º portal conclui, dá o título Desperto uma vez e não dá XP", async rodar() {
    const m = bancoFalso();
    let r;
    for (const a of AREAS) r = await fazerPortal(m, a, 4);
    igual(r.concluiu, true);
    igual(m.registros.length, 1); igual(m.registros[0].status, "concluido"); igual(m.registros[0].concluidoEm, "2026-11-24");
    igual(m.cacador.testeCompleto, "2026-11-24"); igual(m.cacador.titulo, "Desperto");
    igual(m.cacador.titulos.join(), "O Mais Fraco de Todos,Desperto");
    igual(m.cacador.xpTotal, 0); igual(m.cacador.rankCacador, "E");
    igual(Object.values(m.cacador.ranksArea).every((v) => v.rank === "A" && !v.provisorio), true);
    igual(m.cacador.atributos.forca, 89); igual(m.cacador.atributos.espirito, 89);
    igual((await m.servico.carregar()).registro, null);
  } },
  { nome: "teste: RECOMEÇAR ESTE PORTAL zera só o portal atual", async rodar() {
    const m = bancoFalso();
    await fazerPortal(m, "financas", 2);
    await fazerPortal(m, "corpo", 2, 0, 4);
    await m.servico.recomecarPortal();
    const { registro, estado } = await m.servico.carregar();
    igual(registro.portais.corpo, undefined); igual(registro.portais.financas.nota, 50);
    igual(estado.portalAtual, 1); igual(estado.desafioAtual, 0);
  } },
  { nome: "teste: portal parado há 8 dias recomeça só ele", async rodar() {
    const m = bancoFalso();
    await fazerPortal(m, "financas", 2);
    await fazerPortal(m, "corpo", 2, 0, 4);
    m.hoje = "2026-12-02";
    const { registro, estado } = await m.servico.carregar();
    igual(estado.expirou, true); igual(estado.desafioAtual, 0);
    igual(registro.portais.corpo, undefined); igual(m.registros[0].portais.corpo, undefined);
    igual(registro.portais.financas.nota, 50);
    await m.servico.responder("corpo", 0, 1);
    igual(m.registros[0].portais.corpo.iniciadoEm, "2026-12-02");
  } },
  { nome: "teste: 7 portais na ordem das áreas, 6 desafios com 5 opções (42)", rodar() {
    igual(PORTAIS.join(), AREAS.join());
    igual(Object.keys(portaisTeste).join(), AREAS.join());
    const desafios = AREAS.flatMap((a) => portaisTeste[a].desafios);
    igual(desafios.length, 42);
    igual(desafios.every((d) => d.titulo && d.cena && d.opcoes.length === 5), true);
  } },
  { nome: "teste: textos iguais, letra por letra, aos de docs/textos-v2.md", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const md = fs.readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    const tem = (t) => { if (!md.includes(t)) throw new Error("não está no textos-v2.md: " + t); };
    for (const a of AREAS) {
      const p = portaisTeste[a];
      tem("`" + p.abertura + "`");
      tem("`" + p.fechamento + "`");
      p.desafios.forEach((d, i) => {
        tem(`**${i + 1}. ${d.titulo}.** ${d.cena}`);
        d.opcoes.forEach((o, k) => tem(`- ${k}: ${o}\n`));
      });
    }
    tem(testeCompleto.cuidado);
    tem(testeCompleto.concluido);
    tem(testeCompleto.emAndamento);
  } },
  { nome: "teste: tudo 0 = nota 0 (E); tudo 4 = nota 89 (A), nunca S", rodar() {
    igual(TETO_TESTE_COMPLETO, 89);
    for (const a of AREAS) {
      const zero = notaDoPortal(a, seis(0));
      igual(zero.nota, 0); igual(zero.rank, "E");
      const max = notaDoPortal(a, seis(4));
      igual(max.nota, 89); igual(max.rank, "A");
      igual(Object.values(max.atributos).every((v) => v === 89), true);
    }
  } },
  { nome: "teste: Corpo calcula força, agilidade e vitalidade", rodar() {
    const r = notaDoPortal("corpo", [2, 4, 0, 2, 2, 2]);
    igual(r.atributos.forca, 89); igual(r.atributos.agilidade, 0); igual(r.atributos.vitalidade, 50);
    igual(r.nota, 46); igual(r.rank, "C");
  } },
  { nome: "teste: atributo de cada área (Mente não tem)", rodar() {
    const r = [4, 3, 2, 3, 2, 3]; // média 2,83 -> 71
    igual(notaDoPortal("financas", r).atributos.financas, 71);
    igual(notaDoPortal("gestao", r).atributos.disciplina, 71);
    igual(notaDoPortal("profissional", r).atributos.inteligencia, 71);
    igual(notaDoPortal("relacionamentos", r).atributos.carisma, 71);
    igual(notaDoPortal("espiritualidade", r).atributos.espirito, 71);
    igual(Object.keys(notaDoPortal("mente", r).atributos).length, 0);
  } },
  { nome: "teste: portal incompleto não tem nota", rodar() {
    let erro = false;
    try { notaDoPortal("financas", [1, 2, 3, null, null, null]); } catch { erro = true; }
    igual(erro, true);
  } },
  { nome: "teste: cuidado na Mente (nota <= 25, p1 = 0 ou p2 = 0)", rodar() {
    igual(precisaCuidado("mente", seis(1)), true); // nota 25
    igual(precisaCuidado("mente", [0, 4, 4, 4, 4, 4]), true);
    igual(precisaCuidado("mente", [4, 0, 4, 4, 4, 4]), true);
    igual(precisaCuidado("mente", [1, 1, 1, 1, 1, 2]), false); // nota 29
    igual(precisaCuidado("mente", [4, 4, 0, 4, 4, 4]), false);
  } },
  { nome: "teste: cuidado no Espírito (p1 = 0 ou p6 = 0) e em mais nenhum portal", rodar() {
    igual(precisaCuidado("espiritualidade", [0, 4, 4, 4, 4, 4]), true);
    igual(precisaCuidado("espiritualidade", [4, 4, 4, 4, 4, 0]), true);
    igual(precisaCuidado("espiritualidade", [1, 0, 0, 0, 0, 1]), false);
    for (const a of ["financas", "corpo", "gestao", "profissional", "relacionamentos"]) igual(precisaCuidado(a, seis(0)), false);
  } },
  { nome: "teste: portal aberto expira com 8 dias, não com 7; fechado nunca expira", rodar() {
    const aberto = { respostas: [1, null, null, null, null, null], iniciadoEm: "2026-11-24" };
    igual(portalExpirado(aberto, "2026-12-01"), false); // 7 dias
    igual(portalExpirado(aberto, "2026-12-02"), true); // 8 dias
    igual(portalExpirado({ ...aberto, concluidoEm: "2026-11-24" }, "2027-06-01"), false);
    igual(portalExpirado(undefined, "2026-12-02"), false);
  } },
  { nome: "teste: estadoDoTeste acha o portal e o desafio atuais", rodar() {
    let e = estadoDoTeste(null, "2026-11-24");
    igual(e.portalAtual, 0); igual(e.desafioAtual, 0); igual(e.concluido, false);
    const fechado = { respostas: seis(2), iniciadoEm: "2026-11-01", concluidoEm: "2026-11-01" };
    const reg = { portais: { financas: fechado, corpo: { respostas: [1, 2, 3, null, null, null], iniciadoEm: "2026-11-20" } } };
    e = estadoDoTeste(reg, "2026-11-24");
    igual(e.portalAtual, 1); igual(e.desafioAtual, 3); igual(e.expirou, false);
    e = estadoDoTeste(reg, "2026-11-28");
    igual(e.portalAtual, 1); igual(e.desafioAtual, 0); igual(e.expirou, true);
    e = estadoDoTeste({ portais: Object.fromEntries(AREAS.map((a) => [a, fechado])) }, "2026-11-24");
    igual(e.concluido, true); igual(e.portalAtual, 6);
  } },
];
