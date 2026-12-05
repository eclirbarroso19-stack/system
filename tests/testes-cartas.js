// Ajuste 2.3.1: cartas que dizem o que significam. Respostas e dados aqui são fictícios.
import {
  montarFofa, aplicarFofa, atualizarFofa, compararAreas, comparacaoDaFofa, msgResumo, dadosDaEvolucao, trocasDeLado,
  respostaCurta, textoDesafio, textoTroca, blocosArmas, blocosBrechas, cenaDoEspelho, descricaoVilao, VILOES,
} from "../js/nucleo/fofa.js";
import { AREAS, criarCacadorInicial } from "../js/nucleo/regras.js";
import { fofa as textos, espelho as textosEspelho } from "../js/textos-v2.js";
import { registroFicticio } from "./testes-fofa.js";
import { mundo } from "./testes-espelho.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;
const seis = (v) => [v, v, v, v, v, v];
const todas = (v) => Object.fromEntries(AREAS.map((a) => [a, seis(v)]));
const areas = (lista) => lista.map((x) => x.area).join();
const fofaDe = (respostas) => montarFofa(registroFicticio(respostas));
// reavaliação fictícia: do registro "antes" para o registro "depois"
function reavaliar(antes, depois) {
  const r1 = registroFicticio(antes);
  const primeiro = aplicarFofa(criarCacadorInicial("Fictício"), r1, "2026-11-24");
  return aplicarFofa(primeiro, registroFicticio(depois), "2027-02-22", r1);
}

export const testesCartas = [
  { nome: "2.3.1: resumo no singular (1 ÁREA SUBIU · 1 CAIU · 1 FICOU IGUAL)", rodar() {
    igual(msgResumo({ subiram: 1, cairam: 1, iguais: 5 }), "[EM 90 DIAS: 1 ÁREA SUBIU · 1 CAIU · 5 FICARAM IGUAIS.]");
    igual(msgResumo({ subiram: 6, cairam: 0, iguais: 1 }), "[EM 90 DIAS: 6 ÁREAS SUBIRAM · 0 CAÍRAM · 1 FICOU IGUAL.]");
    igual(msgResumo({ subiram: 2, cairam: 3, iguais: 2 }), "[EM 90 DIAS: 2 ÁREAS SUBIRAM · 3 CAÍRAM · 2 FICARAM IGUAIS.]");
  } },
  { nome: "2.3.1: brecha só com rank E, D ou C; arma só com rank B ou mais; no máximo 2", rodar() {
    // mente = 63 (B), gestão = 58 (C), o resto 50 (C)
    const f = fofaDe({ mente: [3, 3, 3, 2, 2, 2], gestao: [3, 3, 2, 2, 2, 2] });
    igual(areas(f.armas.areas), "mente"); igual(f.armas.areas[0].rank, "B");
    igual(areas(f.brechas.areas), "financas,corpo");
    const quase = fofaDe({ ...todas(4), gestao: [3, 3, 2, 2, 2, 2] });
    igual(areas(quase.brechas.areas), "gestao"); igual(quase.armas.areas.length, 2);
    igual(quase.armas.areas.every((x) => x.nota >= 60), true);
  } },
  { nome: "2.3.1: carta sem brecha mostra a mensagem; vilão e portal vêm da área mais baixa", rodar() {
    const f = fofaDe({ ...todas(4), financas: seis(3) });
    const b = blocosBrechas(f);
    igual(b.areas.length, 0); igual(b.pontos.length, 0);
    igual(b.vazia, "[NENHUMA BRECHA ABERTA. A MAIS BAIXA É FINANÇAS: MANTENHA A GUARDA.]");
    igual(f.portais.area, "financas"); igual(f.viloes[0].area, "financas"); igual(f.viloes.length, 1);
    igual(blocosArmas(f).vazia, null);
    // área alta com um ponto fraco: sem brecha, mas o ponto aparece
    const comPonto = fofaDe({ ...todas(4), mente: [0, 4, 4, 4, 4, 4] });
    igual(blocosBrechas(comPonto).areas.length, 0); igual(blocosBrechas(comPonto).pontos.length, 1);
  } },
  { nome: "2.3.1: carta sem arma mostra a mensagem (o Vigilante conta como arma)", rodar() {
    const f = fofaDe();
    igual(blocosArmas(f).vazia, "[NENHUMA ARMA FORJADA AINDA. TODA ARMA COMEÇA NUMA BRECHA FECHADA.]");
    igual(blocosBrechas(f).vazia, null);
    f.armas.vigilante = true;
    igual(blocosArmas(f).vazia, null);
  } },
  { nome: "2.3.1: cada desafio mostra a resposta, em minúscula e cortada se passar de 60", rodar() {
    const f = fofaDe({ financas: [2, 4, 0, 2, 2, 2] });
    igual(textoDesafio(f.brechas.desafios[0]), 'As dívidas: "estão atrasadas e crescendo"');
    igual(textoDesafio(f.armas.desafios[0]), 'O imprevisto: "tiro da reserva de emergência e reponho nos meses seguintes"');
    const longa = respostaCurta("Quase sempre comida de verdade (peixe, feijão, arroz, farinha, verdura), com alguns deslizes.");
    igual(longa, "quase sempre comida de verdade (peixe, feijão, arroz…");
    igual(textoDesafio({ titulo: "As dívidas" }), "As dívidas"); // FOFA antiga
  } },
  { nome: "2.3.1: respostas que trocaram de lado, nas 2 direções", rodar() {
    const t = trocasDeLado("financas", [0, 1, 3, 4, 2, 0], [3, 4, 0, 1, 4, 2]);
    igual(t.map((x) => `${x.desafio}:${x.tipo}`).join(), "0:fechou,1:fechou,2:abriu,3:abriu");
    igual(textoTroca(t[0]), '🩸→⚔️ As contas do fim do mês: "não tenho como pagar. vou atrasar ou pedir emprestado" → "pago tudo e ainda sobra um pouco"');
    igual(textoTroca(t[2]), '⚔️→🩸 As dívidas: "são poucas e estão sob controle" → "estão atrasadas e crescendo"');
    igual(trocasDeLado("financas", undefined, seis(4)).length, 0);
  } },
  { nome: "2.3.1: subiu e virou arma, mesmo sendo a mais baixa entre iguais", rodar() {
    const c = comparacaoDaFofa(reavaliar(todas(2), todas(3)).fofa);
    igual(c.subiram, 7); igual(c.linhas.every((l) => l.caso === "virouArma"), true);
    const ranks = (r) => ({ ...Object.fromEntries(AREAS.map((a) => [a, "C"])), corpo: r });
    const um = (r1, r2) => compararAreas({ ranks: ranks(r1), brechas: [] }, { ranks: ranks(r2), brechas: [] }).linhas[0].caso;
    igual(um("D", "B"), "virouArma"); // nem precisava estar nas BRECHAS
    igual(um("B", "A"), "ganhouTerreno"); // já era arma
    igual(um("E", "C"), "ganhouTerreno");
  } },
  { nome: "2.3.1: sem brecha aberta e vilão derrotado, assume o da próxima área mais baixa", rodar() {
    const c = reavaliar(todas(2), todas(3));
    igual(c.fofa.derrotado, "mapinguari"); igual(c.vilao.id, "boiuna"); igual(c.fofa.brechas.areas.length, 0);
  } },
  { nome: "2.3.1: trocas só nas áreas que mudaram de rank; gráfico com a tendência do rank", rodar() {
    const f = reavaliar(
      { financas: [0, 1, 1, 1, 1, 1], mente: [0, 4, 2, 2, 2, 2], corpo: seis(3) },
      { financas: seis(3), mente: [4, 0, 2, 2, 2, 2], corpo: seis(1) },
    ).fofa;
    const c = comparacaoDaFofa(f);
    igual(c.linhas.find((l) => l.area === "financas").trocas.length, 6);
    igual(c.linhas.some((l) => l.area === "mente" && l.trocas.length), false); // mesmo rank
    igual(c.linhas.find((l) => l.area === "corpo").trocas.every((x) => x.tipo === "abriu"), true);
    const g = dadosDaEvolucao(f);
    igual(g.length, 7);
    igual(g.map((p) => p.tendencia).join(), "subiu,caiu,igual,igual,igual,igual,igual");
    igual(g[0].antes, 21); igual(g[0].hoje, 75);
    igual(dadosDaEvolucao(fofaDe()), null);
  } },
  { nome: "2.3.1: cena do Espelho de maior nota do roteiro (empate: a primeira)", rodar() {
    igual(cenaDoEspelho([0, 0, 0, 0, 2, 4, 0, 0], "boto"), "A aparência");
    igual(cenaDoEspelho([0, 0, 0, 0, 3, 3, 0, 0], "boto"), "A vitrine");
    igual(cenaDoEspelho([1, 4, 0, 0, 0, 0, 0, 0], "mapinguari"), "O rico da cidade");
    igual(cenaDoEspelho([0, 0, 2, 3, 0, 0, 0, 0], "curupira"), "O nunca basta");
    igual(cenaDoEspelho(seis(0), null), null);
  } },
  { nome: "2.3.1: vilão do Espelho entra pela cena e continua assim na reavaliação", async rodar() {
    const m = mundo({ financas: seis(0) });
    for (const [i, v] of [0, 0, 0, 0, 2, 4, 0, 0].entries()) await m.servico.responder(i, v);
    await m.servico.concluir(false);
    igual(m.cacador.vilao.id, "boto"); igual(m.cacador.fofa.viloes[0].brecha, "A aparência");
    igual(m.cacador.fofa.viloes[0].doEspelho, true);
    const depois = aplicarFofa(m.cacador, registroFicticio({ financas: seis(0) }), "2027-02-22", m.registro);
    igual(depois.vilao.id, "boto"); igual(depois.fofa.viloes[0].brecha, "A aparência");
    igual(depois.fofa.viloes.filter((v) => v.area === "financas").length, 1);
  } },
  { nome: "2.3.1: a carta do vilão tem uma descrição só (a do Espelho quando veio de lá)", async rodar() {
    const m = mundo({ financas: seis(0) });
    igual(descricaoVilao(m.cacador.fofa.viloes[0]), VILOES.mapinguari.representa);
    await m.fazer({ evita: 6 });
    igual(descricaoVilao(m.cacador.fofa.viloes[0]), textosEspelho.viloes.mapinguari);
    if (!noNode) return;
    const fs = await import("node:fs");
    const ui = fs.readFileSync(new URL("../js/fofa-ui.js", import.meta.url), "utf8");
    igual(ui.includes("v.representa"), false); // as cartas só usam descricaoVilao()
  } },
  { nome: "2.3.1: FOFA antiga ganha respostas e a cena, sem trocar vilão nem campos", async rodar() {
    const m = mundo({ financas: seis(0) });
    for (const [i, v] of [0, 0, 0, 0, 2, 3, 0, 0].entries()) await m.servico.responder(i, v);
    await m.servico.concluir(false);
    // imita o que a versão 2.2.0 gravava
    const velho = structuredClone(m.cacador);
    delete velho.espelho.cena; delete velho.fofa.respostas; delete velho.fofa.notas;
    velho.fofa.viloes[0] = { id: "boto", area: "financas", desafio: 0, brecha: "As contas do fim do mês" };
    velho.fofa.oportunidade = "Curso fictício"; velho.vilao.aceitouMissao = true;
    const registros = m.registros.map((r) => (r.tipo === "espelho" ? { ...r, respostas: [0, 0, 0, 0, 3, 4, 0, 0] } : r));
    const novo = atualizarFofa(velho, registros);
    igual(novo.vilao.aceitouMissao, true); igual(novo.fofa.oportunidade, "Curso fictício");
    igual(novo.espelho.cena, "A aparência"); igual(novo.fofa.viloes[0].brecha, "A aparência");
    igual(novo.fofa.respostas.financas.join(), seis(0).join());
    igual(areas(novo.fofa.armas.areas), "");
    igual(atualizarFofa(novo, registros), null); // só uma vez
    igual(atualizarFofa(criarCacadorInicial("Fictício"), registros), null);
  } },
  { nome: "2.3.1: reavaliação antiga ganha o antes com notas e respostas", rodar() {
    const r1 = registroFicticio({ financas: seis(0) });
    const r2 = registroFicticio({ financas: seis(4) });
    const velho = reavaliar({ financas: seis(0) }, { financas: seis(4) });
    delete velho.fofa.respostas; delete velho.fofa.notas; delete velho.fofa.antes.respostas; delete velho.fofa.antes.notas;
    const novo = atualizarFofa(velho, [r1, r2]);
    igual(novo.fofa.antes.respostas.financas.join(), seis(0).join());
    igual(dadosDaEvolucao(novo.fofa)[0].tendencia, "subiu");
    igual(novo.fofa.derrotado, "mapinguari"); igual(novo.vilao.id, velho.vilao.id);
  } },
  { nome: "2.3.1: textos iguais, letra por letra, aos de docs/textos-v2.md", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const md = fs.readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");
    const parte = md.slice(md.indexOf("## Ajuste 2.3.1"), md.indexOf("# Etapa 2.3:"));
    const lista = [textos.blocoAreas, textos.pontosFortes, textos.pontosFracos, textos.semBrecha, textos.semArma,
      textos.legendas.evolucao, `⚡ ${textos.evolucao}`, textos.antes, textos.hoje, ...Object.values(textos.singular)];
    for (const x of lista) if (!parte.includes(x)) throw new Error("não está no textos-v2.md: " + x);
  } },
];
