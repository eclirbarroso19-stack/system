// FOFA e vilão pessoal (etapa 2.2). Respostas e dados aqui são fictícios.
import { msgDerrota, msgRecusa, compararAreas, comparacaoDaFofa, deveLembrarVilao, VILOES, montarFofa, areaMaisFraca, vilaoPessoal, portalRecomendado, aplicarFofa, criarServicoFofa, vilaoComMissao } from "../js/nucleo/fofa.js";
import { notaDoPortal, criarServicoTeste, reavaliacaoDisponivel } from "../js/nucleo/teste.js";
import { AREAS, criarCacadorInicial, criarDiaVazio, avaliarDia, missoesPendentes, RECOMPENSAS } from "../js/nucleo/regras.js";
import { msgMissaoConcluida } from "../js/textos.js";
import { fofa as textosFofa, textosViloes } from "../js/textos-v2.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;
const seis = (v) => [v, v, v, v, v, v];

// Registro de teste concluído: todas as áreas com 2, menos as informadas.
export function registroFicticio(respostas = {}) {
  const portais = {};
  for (const a of AREAS) {
    const r = respostas[a] || seis(2);
    portais[a] = { respostas: r, concluidoEm: "2026-11-24", ...notaDoPortal(a, r) };
  }
  return { tipo: "completo", status: "concluido", portais };
}

const notas = (extra) => ({ ...Object.fromEntries(AREAS.map((a) => [a, 50])), ...extra });
const com = (indice, valor, resto = 3) => seis(resto).map((v, i) => (i === indice ? valor : v));

export const testesFofa = [
  { nome: "fofa: área mais fraca é a de menor nota; empate = ordem fixa", rodar() {
    igual(areaMaisFraca(notas({ mente: 10 })), "mente");
    igual(areaMaisFraca(notas({ espiritualidade: 10, corpo: 10 })), "corpo");
    igual(areaMaisFraca(notas({})), "financas");
  } },
  { nome: "fofa: armas e brechas pegam as 2 áreas de cada ponta, com empate na ordem fixa", rodar() {
    const f = montarFofa(registroFicticio({ corpo: seis(4), mente: seis(3), gestao: seis(3), relacionamentos: seis(0), espiritualidade: seis(1) }));
    igual(f.armas.areas.map((x) => x.area).join(), "corpo,mente");
    igual(f.brechas.areas.map((x) => x.area).join(), "relacionamentos,espiritualidade");
    igual(f.armas.areas[0].rank, "A");
    const empate = montarFofa(registroFicticio());
    igual(empate.brechas.areas.map((x) => x.area).join(), "financas,corpo");
    igual(empate.armas.areas.length, 0); // tudo rank C: nenhuma arma (ajuste 2.3.1)
  } },
  { nome: "fofa: até 3 desafios nota máxima; brechas com 0 antes de 1", rodar() {
    const f = montarFofa(registroFicticio({ financas: [1, 4, 4, 2, 2, 2], corpo: [4, 4, 2, 2, 1, 2], mente: [2, 2, 0, 2, 2, 2], gestao: [2, 0, 2, 2, 2, 2] }));
    igual(f.armas.desafios.map((d) => d.titulo).join(), "O imprevisto,As dívidas,O movimento da semana");
    igual(f.brechas.desafios.map((d) => `${d.area}:${d.titulo}`).join(), "mente:A calma,gestao:O canto da Iara,financas:As contas do fim do mês");
  } },
  { nome: "fofa: sem resposta 4 nem 0/1 as listas de desafios ficam vazias", rodar() {
    const f = montarFofa(registroFicticio());
    igual(f.armas.desafios.length, 0); igual(f.brechas.desafios.length, 0);
  } },
  { nome: "fofa: vilão de Finanças pela resposta mais baixa (empate = número menor)", rodar() {
    const id = (r) => vilaoPessoal("financas", r).id;
    igual(id(com(0, 0)), "mapinguari");
    igual(id(com(1, 0)), "mapinguari");
    igual(id(com(2, 0)), "curupira");
    igual(id(com(3, 0)), "mapinguari");
    igual(id(com(4, 0)), "boto");
    igual(id(com(5, 0)), "mapinguari");
    igual(id([3, 3, 1, 3, 1, 3]), "curupira");
    igual(vilaoPessoal("financas", com(4, 0)).brecha, "A tentação");
  } },
  { nome: "fofa: Corpo com p4 mais baixa = Matinta Pereira; o resto = Boiúna", rodar() {
    igual(vilaoPessoal("corpo", com(3, 0)).id, "matinta");
    igual(vilaoPessoal("corpo", com(3, 0)).brecha, "O sono");
    igual(vilaoPessoal("corpo", com(1, 0)).id, "boiuna");
    igual(vilaoPessoal("corpo", [0, 3, 3, 0, 3, 3]).id, "boiuna");
  } },
  { nome: "fofa: um vilão fixo para as outras 5 áreas", rodar() {
    const ids = ["mente", "gestao", "profissional", "relacionamentos", "espiritualidade"].map((a) => vilaoPessoal(a, seis(2)).id);
    igual(ids.join(), "anhanga,iara,lodo,banzeiro,eco");
    igual(Object.keys(VILOES).length, 10);
  } },
  { nome: "fofa: portal recomendado das 7 áreas, com cadeado", rodar() {
    igual(AREAS.map((a) => portalRecomendado(a).id).join(), "alquimista,guerreiro,silencio,silencio,fundador,corte,silencio");
    igual(AREAS.every((a) => !!portalRecomendado(a).cadeado), true);
  } },
  { nome: "fofa: vilão pessoal vem primeiro e os das outras brechas não se repetem", rodar() {
    const f = montarFofa(registroFicticio({ financas: [0, 0, 0, 0, 0, 0], corpo: com(3, 0, 1), mente: com(0, 0) }));
    igual(f.viloes[0].id, "mapinguari"); igual(f.portais.id, "alquimista");
    igual(f.viloes.map((v) => v.id).join(), "mapinguari,matinta");
  } },
  { nome: "fofa: textos iguais aos de docs (missões, o que representa, inimigo)", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const ler = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
    const etapa = ler("../docs/prompts/v2/2.2-fofa-vilao.md");
    const livro = ler("../docs/livro-de-regras.md");
    const textos = ler("../docs/textos-v2.md");
    for (const v of Object.values(textosViloes)) {
      if (!etapa.includes(`| ${v.nome} | ${v.missao} |`)) throw new Error("missão diferente: " + v.nome);
      if (!livro.includes(`| ${v.representa} |`)) throw new Error("representa diferente: " + v.nome);
    }
    for (const t of [textosFofa.inimigo, textosFofa.derrotado]) {
      if (!textos.includes(t)) throw new Error("não está no textos-v2.md: " + t);
    }
    for (const a of AREAS) if (!livro.includes(`| ${portalRecomendado(a).cadeado} |`)) throw new Error("cadeado diferente: " + a);
  } },
];

// Banco de mentira, na memória.
function bancoFofa(cacador, registros = []) {
  const mundo = { cacador, gravacoes: 0 };
  mundo.servico = criarServicoFofa({
    lerCacador: async () => structuredClone(mundo.cacador),
    salvarCacador: async (c) => { mundo.cacador = structuredClone(c); mundo.gravacoes++; },
    listar: async () => structuredClone(registros),
  });
  return mundo;
}

testesFofa.push(
  { nome: "fofa: concluir grava as cartas e o vilão (sem missão aceita)", rodar() {
    const c = aplicarFofa(criarCacadorInicial("Fictício"), registroFicticio({ gestao: seis(0) }), "2026-11-24");
    igual(c.vilao.id, "iara"); igual(c.vilao.area, "gestao"); igual(c.vilao.aceitouMissao, false); igual(c.vilao.desde, "2026-11-24");
    igual(Object.keys(c.fofa).join(), "armas,brechas,portais,viloes,notas,respostas,oportunidade,ameaca,quando");
    igual(c.fofa.oportunidade, ""); igual(c.fofa.ameaca, "");
  } },
  { nome: "fofa: os campos opcionais salvam, podem ficar vazios e não se atropelam com o ACEITAR", async rodar() {
    const m = bancoFofa(aplicarFofa(criarCacadorInicial("Fictício"), registroFicticio(), "2026-11-24"));
    await Promise.all([m.servico.salvarCampo("oportunidade", "  Curso fictício "), m.servico.salvarCampo("ameaca", "Cheia fictícia"), m.servico.aceitarMissao()]);
    igual(m.cacador.fofa.oportunidade, "Curso fictício"); igual(m.cacador.fofa.ameaca, "Cheia fictícia");
    igual(m.cacador.vilao.aceitouMissao, true);
    await m.servico.salvarCampo("ameaca", "");
    igual(m.cacador.fofa.ameaca, "");
  } },
  { nome: "fofa: quem concluiu o teste antes da 2.2 ganha a FOFA uma vez só", async rodar() {
    const antigo = { ...criarCacadorInicial("Fictício"), testeCompleto: "2026-11-24" };
    const m = bancoFofa(antigo, [registroFicticio({ corpo: seis(0) })]);
    igual(await m.servico.garantir(), true);
    igual(m.cacador.vilao.id, "boiuna"); igual(m.cacador.fofa.quando, "2026-11-24");
    igual(await m.servico.garantir(), false); igual(m.gravacoes, 1);
    const semTeste = bancoFofa(criarCacadorInicial("Fictício"));
    igual(await semTeste.servico.garantir(), false);
  } },
);

testesFofa.push(
  { nome: "fofa: missão do vilão só aparece aceita e fora da Zona", rodar() {
    const c = aplicarFofa(criarCacadorInicial("Fictício"), registroFicticio(), "2026-11-24");
    igual(vilaoComMissao(c), null);
    const aceito = { ...c, vilao: { ...c.vilao, aceitouMissao: true } };
    igual(vilaoComMissao(aceito).missao, "olhar o saldo e as contas da semana por 2 minutos");
    igual(vilaoComMissao({ ...aceito, zona: { ativa: true, diasCumpridos: 0 } }), null);
    igual(vilaoComMissao(criarCacadorInicial("Fictício")), null);
  } },
  { nome: "fofa: missão do vilão não conta nas 5 diárias nem na avaliação do dia", rodar() {
    const dia = { ...criarDiaVazio("2026-11-24"), vilaoFeito: true };
    igual(avaliarDia(dia).cumpridas, 0); igual(avaliarDia(dia).total, 5);
    igual(missoesPendentes(dia).length, 5);
    igual(RECOMPENSAS.secundaria.xp, 5); igual(RECOMPENSAS.secundaria.cristais, 0);
    igual(msgMissaoConcluida(5, 0), "[MISSÃO CONCLUÍDA: +5 XP]");
  } },
);

// Faz os 7 portais pelo serviço do teste: todas as áreas com 2, menos as informadas.
async function testeInteiro(mundo, respostas = {}) {
  let r;
  for (const a of AREAS) for (let i = 0; i < 6; i++) r = await mundo.servico.responder(a, i, (respostas[a] || seis(2))[i]);
  return r;
}

function mundoTeste() {
  const mundo = { hoje: "2026-11-24", registros: [], cacador: criarCacadorInicial("Fictício") };
  const guardar = (r) => { mundo.registros[r.id - 1] = structuredClone(r); };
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

testesFofa.push(
  { nome: "reavaliação: disponível com 90 dias, não com 89 nem sem teste", rodar() {
    const c = { ...criarCacadorInicial("Fictício"), testeCompleto: "2026-11-24" };
    igual(reavaliacaoDisponivel(c, "2027-02-21"), false); // 89 dias
    igual(reavaliacaoDisponivel(c, "2027-02-22"), true); // 90 dias
    igual(reavaliacaoDisponivel(criarCacadorInicial("Fictício"), "2027-06-01"), false);
  } },
  { nome: "reavaliação: antes dos 90 dias não começa outro teste", async rodar() {
    const m = mundoTeste();
    await testeInteiro(m);
    m.hoje = "2027-01-10";
    igual(await m.servico.responder("financas", 0, 4), null);
    igual(m.registros.length, 1);
  } },
  { nome: "reavaliação: área do vilão sobe de rank = vilão derrotado e outro assume", async rodar() {
    const m = mundoTeste();
    await testeInteiro(m, { financas: [0, 1, 1, 1, 1, 1] });
    igual(m.cacador.vilao.id, "mapinguari"); igual(m.cacador.fofa.antes, undefined);
    m.cacador.vilao.aceitouMissao = true;
    m.cacador.fofa.oportunidade = "Curso fictício";
    m.cacador.titulo = "Título fictício";
    m.hoje = "2027-02-22";
    await testeInteiro(m, { financas: seis(3), gestao: seis(1) });
    igual(m.registros.length, 2); igual(m.cacador.testeCompleto, "2027-02-22");
    igual(m.cacador.fofa.derrotado, "mapinguari");
    igual(m.cacador.viloesDerrotados.map((v) => v.id).join(), "mapinguari");
    igual(m.cacador.vilao.id, "iara"); igual(m.cacador.vilao.aceitouMissao, false); igual(m.cacador.vilao.desde, "2027-02-22");
    igual(m.cacador.fofa.antes.brechas.areas[0].area, "financas");
    igual(m.cacador.fofa.brechas.areas[0].area, "gestao");
    igual(m.cacador.fofa.oportunidade, "Curso fictício");
    igual(m.cacador.titulo, "Título fictício"); igual(m.cacador.titulos.filter((t) => t === "Desperto").length, 1);
  } },
  { nome: "reavaliação: sem subida de rank o vilão continua, mesmo com outra área mais fraca", async rodar() {
    const m = mundoTeste();
    await testeInteiro(m, { financas: [0, 1, 1, 1, 1, 1] });
    m.cacador.vilao.aceitouMissao = true;
    m.hoje = "2027-02-22";
    await testeInteiro(m, { financas: [1, 1, 0, 1, 1, 1], gestao: seis(0) }); // continua rank D
    igual(m.cacador.vilao.id, "mapinguari"); igual(m.cacador.vilao.aceitouMissao, true); igual(m.cacador.vilao.desde, "2026-11-24");
    igual(m.cacador.fofa.derrotado, null); igual(m.cacador.viloesDerrotados, undefined);
    igual(m.cacador.fofa.viloes[0].id, "mapinguari"); igual(m.cacador.fofa.viloes[0].brecha, "As dívidas");
    igual(m.cacador.fofa.brechas.areas[0].area, "gestao");
  } },
  { nome: "reavaliação: o vilão derrotado não volta mesmo se a área ainda é a mais fraca", async rodar() {
    const m = mundoTeste();
    await testeInteiro(m, { financas: seis(0) });
    m.hoje = "2027-02-22";
    await testeInteiro(m, { financas: seis(1) }); // E -> D, ainda a mais fraca
    igual(m.cacador.fofa.derrotado, "mapinguari");
    igual(m.cacador.vilao.id, "boiuna");
  } },
);

// ---- Ajuste 2.2.1 ----
const FEMININAS = ["iara", "matinta", "boiuna"];
const ranks = (extra = {}) => ({ ...Object.fromEntries(AREAS.map((a) => [a, "C"])), ...extra });
const comparar = (r1, r2, brechasAntes = [], brechas = [], armas = []) => compararAreas(
  { ranks: ranks(r1), brechas: brechasAntes }, { ranks: ranks(r2), brechas, armas },
);
const casos = (c) => c.linhas.map((l) => `${l.area}:${l.caso}`).join();

testesFofa.push(
  { nome: "2.2.1: DERROTADA e ELA só para Iara, Matinta Pereira e Boiúna", rodar() {
    for (const id of Object.keys(VILOES)) {
      const f = FEMININAS.includes(id);
      const nome = VILOES[id].nome.toUpperCase();
      igual(msgDerrota(id), `[${nome} FOI DERROTAD${f ? "A" : "O"}.]`);
      igual(msgRecusa(id), `[ESCOLHA REGISTRADA. O SISTEMA NÃO OBRIGA. MAS ${nome} NÃO ESPERA: CADA DIA SEM LUTA É UM DIA QUE ${f ? "ELA" : "ELE"} VENCE.]`);
    }
  } },
  { nome: "2.2.1: subiu das BRECHAS para as ARMAS = a brecha virou arma", rodar() {
    igual(casos(comparar({ mente: "E" }, { mente: "A" }, ["mente"], [], ["mente"])), "mente:virouArma");
  } },
  { nome: "2.2.1: saiu das BRECHAS subindo = brecha fechada", rodar() {
    igual(casos(comparar({ mente: "E" }, { mente: "C" }, ["mente"])), "mente:brechaFechada");
  } },
  { nome: "2.2.1: subiu sem mudar de carta = ganhou terreno (fora, nas brechas ou nas armas)", rodar() {
    igual(casos(comparar({ corpo: "D" }, { corpo: "C" })), "corpo:ganhouTerreno");
    igual(casos(comparar({ corpo: "E" }, { corpo: "D" }, ["corpo"], ["corpo"])), "corpo:ganhouTerreno");
    igual(casos(comparar({ corpo: "B" }, { corpo: "A" }, [], [], ["corpo"])), "corpo:ganhouTerreno");
  } },
  { nome: "2.2.1: caiu de rank = o inimigo avançou (mesmo entrando nas brechas)", rodar() {
    const c = comparar({ gestao: "B" }, { gestao: "D" }, [], ["gestao"]);
    igual(casos(c), "gestao:caiu"); igual(c.linhas[0].r1, "B"); igual(c.linhas[0].r2, "D");
  } },
  { nome: "2.2.1: entrou nas BRECHAS sem cair = virou brecha", rodar() {
    igual(casos(comparar({}, {}, [], ["financas"])), "financas:virouBrecha");
    igual(casos(comparar({ financas: "D" }, { financas: "C" }, [], ["financas"])), "financas:virouBrecha");
  } },
  { nome: "2.2.1: resumo conta subidas, quedas e iguais, com as linhas na ordem fixa", rodar() {
    const c = comparar({ espiritualidade: "D", corpo: "B" }, { espiritualidade: "C", corpo: "C" });
    igual(c.subiram, 1); igual(c.cairam, 1); igual(c.iguais, 5); igual(c.nenhumRank, false);
    igual(casos(c), "corpo:caiu,espiritualidade:ganhouTerreno");
  } },
  { nome: "2.2.1: nenhum rank mudou", rodar() {
    const c = comparar({}, {}, ["corpo"], ["corpo"]);
    igual(c.nenhumRank, true); igual(c.iguais, 7); igual(c.linhas.length, 0);
  } },
  { nome: "2.2.1: a reavaliação guarda os ranks de antes e de depois", async rodar() {
    const m = mundoTeste();
    await testeInteiro(m, { financas: seis(0) });
    igual(comparacaoDaFofa(m.cacador.fofa), null);
    m.hoje = "2027-02-22";
    await testeInteiro(m, { financas: seis(4) });
    const c = comparacaoDaFofa(m.cacador.fofa);
    igual(c.subiram, 1); igual(c.linhas.find((l) => l.area === "financas").caso, "virouArma");
  } },
  { nome: "2.2.1: lembrete da missão recusada só na sexta, no máximo 1 vez por semana", async rodar() {
    // 24/11/2026 é terça; 27/11 e 04/12 são sextas
    const m = bancoFofa(aplicarFofa(criarCacadorInicial("Fictício"), registroFicticio({ gestao: seis(0) }), "2026-11-24"));
    igual(await m.servico.lembrarVilao("2026-11-27"), null); // sem "não", sem lembrete
    await m.servico.recusarMissao("2026-11-24");
    for (const d of ["2026-11-25", "2026-11-26", "2026-11-28"]) igual(await m.servico.lembrarVilao(d), null);
    igual(await m.servico.lembrarVilao("2026-11-27"), msgRecusa("iara"));
    igual(await m.servico.lembrarVilao("2026-11-27"), null);
    for (const d of ["2026-11-30", "2026-12-03"]) igual(await m.servico.lembrarVilao(d), null);
    igual(await m.servico.lembrarVilao("2026-12-04"), msgRecusa("iara"));
    await m.servico.aceitarMissao();
    igual(await m.servico.lembrarVilao("2026-12-11"), null);
  } },
  { nome: "2.2.1: recusar numa sexta não repete no mesmo dia; na Zona não lembra", rodar() {
    const base = aplicarFofa(criarCacadorInicial("Fictício"), registroFicticio(), "2026-11-24");
    const c = { ...base, vilao: { ...base.vilao, recusadaEm: "2026-11-27" } };
    igual(deveLembrarVilao(c, "2026-11-27"), false);
    igual(deveLembrarVilao(c, "2026-12-04"), true);
    igual(deveLembrarVilao({ ...c, zona: { ativa: true, diasCumpridos: 0 } }, "2026-12-04"), false);
  } },
  { nome: "2.2.1: textos iguais, letra por letra, aos de docs/textos-v2.md", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const md = fs.readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");
    const t = textosFofa;
    for (const x of [t.analise, ...Object.values(t.legendas), t.desafioAceito, t.recusa, t.daquiA90, t.derrotada, t.resumo90, ...Object.values(t.mudancas), t.nenhumRank]) {
      if (!md.includes(x)) throw new Error("não está no textos-v2.md: " + x);
    }
  } },
);
