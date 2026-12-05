// Teste do Despertar completo (etapa 2.1). Respostas e dados aqui são fictícios.
import { PORTAIS, TETO_TESTE_COMPLETO, notaDoPortal, precisaCuidado, portalExpirado, estadoDoTeste } from "../js/nucleo/teste.js";
import { AREAS } from "../js/nucleo/regras.js";
import { portaisTeste, testeCompleto } from "../js/textos-v2.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;
const seis = (v) => [v, v, v, v, v, v];

export const testesTeste = [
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
