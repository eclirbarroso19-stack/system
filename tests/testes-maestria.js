// Testes da etapa 3.1, parte A: Maestria das 7 áreas. Dados fictícios.
import { maestriaDoRank, faltaParaProxima, textoDaMaestria, nomeDaMaestria, NOMES_MAESTRIA } from "../js/nucleo/maestria.js";
import { rankDaNota, ORDEM_RANKS, corDoRank, AREAS, areasMaisFracas } from "../js/nucleo/regras.js";
import { rankDoMonstro } from "../js/nucleo/monstros.js";
import { textoDoProximoExame } from "../js/nucleo/exame.js";
import { preencher, resultadoDespertar } from "../js/textos.js";
import { portaisTeste, testeCompleto, fofa, cadeadosPortais, proximosExames, corpoTreino, maestria as textosMaestria } from "../js/textos-v2.js";
import { montarBackup, validarBackup } from "../js/nucleo/backup.js";
import { migrarDados } from "../js/nucleo/migracoes.js";
import { NOMES_STORES } from "../js/nucleo/db.js";
import { portalRecomendado } from "../js/nucleo/fofa.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}
const json = (x) => JSON.stringify(x);
const noNode = typeof process !== "undefined" && !!process.versions?.node;
const fonte = async (caminho) => (await import("node:fs")).readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
const frase = (nota, provisorio = false) => faltaParaProxima({ nota, rank: rankDaNota(nota), provisorio });

export const testesMaestria = [
  { nome: "3.1-A Os 6 nomes e as estrelas", rodar() {
    const esperado = {
      E: ["NOVATO", 1, "★☆☆☆☆☆"], D: ["APRENDIZ", 2, "★★☆☆☆☆"], C: ["ADEPTO", 3, "★★★☆☆☆"],
      B: ["VETERANO", 4, "★★★★☆☆"], A: ["MESTRE", 5, "★★★★★☆"], S: ["LENDA", 6, "★★★★★★"],
    };
    for (const r of ORDEM_RANKS) {
      const m = maestriaDoRank(r);
      igual(m.nome, esperado[r][0]); igual(m.estrelas, esperado[r][1]); igual(m.texto, esperado[r][2]);
      igual(m.texto.length, 6);
    }
    igual(textoDaMaestria("B"), "VETERANO ★★★★☆☆");
    igual(nomeDaMaestria("C"), "ADEPTO");
    igual(json(NOMES_MAESTRIA), json({ E: "NOVATO", D: "APRENDIZ", C: "ADEPTO", B: "VETERANO", A: "MESTRE", S: "LENDA" }));
  } },
  { nome: "3.1-A Rank vazio ou estranho não tem Maestria", rodar() {
    for (const r of [null, undefined, "", "X", "e", 3, {}]) igual(maestriaDoRank(r), null);
    igual(textoDaMaestria(null), "");
    igual(nomeDaMaestria("Z"), "");
  } },
  { nome: "3.1-A A cor continua vindo só de corDoRank, e as faixas não mudaram", rodar() {
    igual(corDoRank("B"), "#B57BFF");
    igual(corDoRank("S"), "#FFD34D");
    const faixas = [[0, "E"], [19, "E"], [20, "D"], [39, "D"], [40, "C"], [59, "C"], [60, "B"], [74, "B"], [75, "A"], [89, "A"], [90, "S"], [100, "S"]];
    for (const [nota, rank] of faixas) igual(rankDaNota(nota), rank);
  } },
  { nome: "3.1-A Frase com vários pontos e com 1 ponto, nas bordas", rodar() {
    igual(frase(0), "faltam 20 pontos para APRENDIZ");
    igual(frase(19), "falta 1 ponto para APRENDIZ");
    igual(frase(20), "faltam 20 pontos para ADEPTO");
    igual(frase(39), "falta 1 ponto para ADEPTO");
    igual(frase(40), "faltam 20 pontos para VETERANO");
    igual(frase(59), "falta 1 ponto para VETERANO");
    igual(frase(60), "faltam 15 pontos para MESTRE");
    igual(frase(74), "falta 1 ponto para MESTRE");
  } },
  { nome: "3.1-A Frase arredonda para cima", rodar() {
    igual(frase(18.5), "faltam 2 pontos para APRENDIZ");
    igual(frase(19.2), "falta 1 ponto para APRENDIZ");
    igual(frase(57.01), "faltam 3 pontos para VETERANO");
  } },
  { nome: "3.1-A Em MESTRE a frase da LENDA; em LENDA e provisória, nenhuma", rodar() {
    igual(frase(75), "LENDA não se mede em teste. Se conquista com o tempo.");
    igual(frase(89), "LENDA não se mede em teste. Se conquista com o tempo.");
    igual(frase(90), null);
    igual(frase(100), null);
    igual(frase(74, true), null);
    igual(frase(10, true), null);
    igual(frase(80, true), null);
    igual(faltaParaProxima({ nota: 50, rank: "Z" }), null);
    igual(faltaParaProxima({ rank: "C" }), null);
    igual(faltaParaProxima(), null);
  } },
  { nome: "3.1-A Textos da Maestria batem com o aprovado", rodar() {
    igual(textosMaestria.faltam, "faltam {N} pontos para {PRÓXIMA}");
    igual(textosMaestria.falta1, "falta 1 ponto para {PRÓXIMA}");
    igual(textosMaestria.mestre, "LENDA não se mede em teste. Se conquista com o tempo.");
    igual(textosMaestria.ajustesRefazer, "Atualiza só as Maestrias provisórias. Não mexe em XP, HP nem Cristais.");
    igual(textosMaestria.aria.replace("{NOME}", "VETERANO").replace("{N}", "4"), "VETERANO, 4 de 6 estrelas");
  } },
  { nome: "3.1-A Despertar Rápido, fechamento dos 7 portais e lista do teste falam em Maestria", rodar() {
    igual(resultadoDespertar.area, "[{ÁREA}: {MAESTRIA} (PROVISÓRIO)]");
    igual(resultadoDespertar.rankCacador, "[RANK DO CAÇADOR: E · TÍTULO: O MAIS FRACO DE TODOS]");
    for (const a of AREAS) {
      const f = portaisTeste[a].fechamento;
      igual(f.includes("MAESTRIA: {MAESTRIA}."), true);
      igual(f.includes("RANK"), false);
    }
    igual(portaisTeste.corpo.fechamento, "[PORTAL DO CORPO CONCLUÍDO. FORÇA {F} · AGILIDADE {A} · VITALIDADE {V}. MAESTRIA: {MAESTRIA}.]");
    igual(portaisTeste.relacionamentos.abertura, "[PORTAL DOS RELACIONAMENTOS ABERTO. 6 DESAFIOS. NENHUM CAÇADOR SOBE DE RANK SOZINHO.]");
    igual(testeCompleto.rankArea, "[{ÁREA}: {MAESTRIA}]");
    igual(testeCompleto.concluido, "[TESTE DO DESPERTAR CONCLUÍDO. 7 PORTAIS ATRAVESSADOS. SUAS MAESTRIAS NÃO SÃO MAIS PROVISÓRIAS.]");
    igual(preencher(testeCompleto.rankArea, { "ÁREA": "CORPO", MAESTRIA: textoDaMaestria("C") }), "[CORPO: ADEPTO ★★★☆☆☆]");
  } },
  { nome: "3.1-A EVOLUÇÃO: frases de mudança e 90 dias sem mudança", rodar() {
    igual(preencher(fofa.mudancas.virouArma, { "ÁREA": "CORPO", R1: "ADEPTO", R2: "VETERANO" }), "CORPO: ADEPTO → VETERANO. A BRECHA VIROU ARMA.");
    igual(fofa.nenhumRank, "[NENHUMA MAESTRIA MUDOU EM 90 DIAS. O SISTEMA NÃO MENTE: SEM LUTA, NÃO HÁ EVOLUÇÃO. A PRÓXIMA MEDIÇÃO É SUA CHANCE.]");
  } },
  { nome: "3.1-A Próximos exames e cadeados dos portais com os nomes novos", rodar() {
    igual(proximosExames.D.condicoes, "4 áreas em APRENDIZ ou mais · 1º Soldado Sombra");
    igual(proximosExames.C.condicoes, "5 áreas em ADEPTO ou mais · Baú de Longo Prazo iniciado");
    igual(proximosExames.B.condicoes, "6 áreas em VETERANO ou mais · 1 Portal Oculto concluído");
    igual(proximosExames.A.condicoes, "7 áreas em MESTRE ou mais · Declaração de Propósito revisada");
    igual(textoDoProximoExame("D"), "PRÓXIMO EXAME: RANK C · nível 25 · 4 áreas em APRENDIZ ou mais · 1º Soldado Sombra");
    igual(cadeadosPortais.corte, "CARISMA em ADEPTO + MP médio ≥ 60 por 30 dias");
    igual(cadeadosPortais.fundador, "Alquimista concluído + 1ª Dungeon de carreira + INTELIGÊNCIA em ADEPTO");
    igual(cadeadosPortais.guerreiro, "Exame do Corpo em VETERANO");
    igual(portalRecomendado("relacionamentos").cadeado, cadeadosPortais.corte);
  } },
  { nome: "3.1-A Título do treino do CORPO usa só o nome da Maestria", rodar() {
    igual(preencher(corpoTreino.titulo, { MAESTRIA: nomeDaMaestria("B"), PARTE: corpoTreino.partes.superiores }), "TREINO DE VETERANO · SUPERIORES");
    igual(preencher(corpoTreino.titulo, { MAESTRIA: nomeDaMaestria("E"), PARTE: corpoTreino.partes.tronco }), "TREINO DE NOVATO · TRONCO");
  } },
  { nome: "3.1-A Backup da v2.6.0 (fictício) restaura e mostra a Maestria certa; o dado continua letra", rodar() {
    const stores = Object.fromEntries(NOMES_STORES.map((n) => [n, []]));
    const notas = { financas: 12, corpo: 45, mente: 60, gestao: 74, profissional: 75, relacionamentos: 89, espiritualidade: 95 };
    stores.cacador = [{ id: "eu", nome: "Teste", rankCacador: "D", ranksArea: Object.fromEntries(AREAS.map((a) => [a, { nota: notas[a], rank: rankDaNota(notas[a]), provisorio: false }])) }];
    const arquivo = { ...JSON.parse(json(montarBackup(stores))), versaoApp: "2.6.0", versaoDados: 2 };
    igual(validarBackup(arquivo).ok, true);
    const c = migrarDados(arquivo).stores.cacador[0];
    const textos = AREAS.map((a) => textoDaMaestria(c.ranksArea[a].rank));
    igual(textos.join(" | "), "NOVATO ★☆☆☆☆☆ | ADEPTO ★★★☆☆☆ | VETERANO ★★★★☆☆ | VETERANO ★★★★☆☆ | MESTRE ★★★★★☆ | MESTRE ★★★★★☆ | LENDA ★★★★★★");
    igual(c.ranksArea.corpo.rank, "C"); // por dentro continua a letra
    igual(c.rankCacador, "D");
    igual(json(areasMaisFracas(c.ranksArea)), json(["financas"]));
  } },
  { nome: "3.1-A Monstro e Caçador continuam com letra", rodar() {
    igual(rankDoMonstro(15000), "E");
    igual(rankDoMonstro(100000), "C");
    igual(rankDoMonstro(3000000), "S");
    igual(textosExameRankFinal(), "RANK DO CAÇADOR: D.");
  } },
  { nome: "3.1-A Nenhuma tela mostra letra de rank para uma área", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const status = await fonte("js/telas/status.js");
    igual(status.includes("letraRank(r.rank)"), false);
    igual(status.includes("seloMaestria(r.rank)"), true);
    igual(status.includes("faltaParaProxima("), true);
    const fofaUi = await fonte("js/fofa-ui.js");
    igual(fofaUi.includes("letraRank"), false);
    igual(fofaUi.includes("RANK "), false);
    const teste = await fonte("js/telas/teste.js");
    const despertar = await fonte("js/telas/despertar.js");
    igual(teste.includes("mensagemComRank"), false);
    igual(despertar.includes("RANK: \"\\u0001\""), false);
    const radar = await fonte("js/radar.js");
    igual(radar.includes("ctx.fillText(rank, 0"), false);
    igual(radar.includes("★"), true);
    const monstros = await fonte("js/monstros-ui.js");
    igual(monstros.includes("letraRank(rankDoMonstro(m.hp))"), true);
    const textos = await fonte("js/textos-v2.js");
    igual(/RANK: \{RANK\}|RANK \{RANK\}\]/.test(textos.replace(/proximo: "PRÓXIMO EXAME: RANK \{RANK\}[^"]*"/, "")), false);
  } },
  { nome: "3.1-A ui.js tem seloMaestria e mensagemComMaestria; mensagemComRank continua para o Caçador", async rodar() {
    if (!noNode) return;
    const ui = await fonte("js/ui.js");
    igual(ui.includes("export function seloMaestria(rank, { estrelas = true } = {})"), true);
    igual(ui.includes("export function mensagemComMaestria"), true);
    igual(ui.includes("export function mensagemComRank"), true);
    igual(ui.includes("role=\"img\"") || ui.includes("\"role\", \"img\""), true);
  } },
];

import { exame as textosExame } from "../js/textos-v2.js";
function textosExameRankFinal() { return textosExame.concluido.slice(textosExame.concluido.indexOf("RANK DO CAÇADOR"), -1); }
