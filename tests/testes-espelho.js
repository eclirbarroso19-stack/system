// Espelho do Dinheiro (etapa 2.3). Respostas e dados aqui são fictícios.
import { CENAS_ESPELHO, ESCALA_ESPELHO, COMPROMISSOS, resultadoEspelho, perfilSugerido, criarServicoEspelho, proximaCena } from "../js/nucleo/espelho.js";
import { aplicarFofa } from "../js/nucleo/fofa.js";
import { aplicarPortalNoCacador } from "../js/nucleo/teste.js";
import { AREAS, criarCacadorInicial } from "../js/nucleo/regras.js";
import { registroFicticio } from "./testes-fofa.js";
import { espelho as textos, cenasEspelho, perfisBaus } from "../js/textos-v2.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;

// Somas por roteiro -> 8 respostas (cada roteiro tem 2 cenas seguidas).
const respostas = ({ evita = 0, idolatra = 0, status = 0, vigilante = 0 }) =>
  [evita, idolatra, status, vigilante].flatMap((s) => [Math.ceil(s / 2), Math.floor(s / 2)]);
const r = (somas) => resultadoEspelho(respostas(somas));

export const testesEspelho = [
  { nome: "espelho: 8 cenas, 2 por roteiro, e escala de 5 rótulos", rodar() {
    igual(CENAS_ESPELHO.length, 8); igual(ESCALA_ESPELHO.length, 5);
    igual(CENAS_ESPELHO.map((c) => c.roteiro).join(), "evita,evita,idolatra,idolatra,status,status,vigilante,vigilante");
  } },
  { nome: "espelho: cada roteiro dominante e o seu vilão", rodar() {
    for (const [roteiro, vilao] of [["evita", "mapinguari"], ["idolatra", "curupira"], ["status", "boto"], ["vigilante", null]]) {
      const x = r({ [roteiro]: 6 });
      igual(x.roteiro, roteiro); igual(x.vilao, vilao); igual(x.somas[roteiro], 6);
    }
  } },
  { nome: "espelho: soma 4 em todos = equilibrado; 5 já conta", rodar() {
    const x = r({ evita: 4, idolatra: 4, status: 4, vigilante: 4 });
    igual(x.roteiro, "equilibrado"); igual(x.vilao, null); igual(x.armaVigilante, false);
    igual(r({ status: 5 }).roteiro, "status");
  } },
  { nome: "espelho: empate segue a ordem evita, idolatra, status, vigilante", rodar() {
    igual(r({ idolatra: 6, status: 6 }).roteiro, "idolatra");
    igual(r({ evita: 5, vigilante: 5 }).roteiro, "evita");
    igual(r({ status: 7, vigilante: 7 }).roteiro, "status");
    igual(r({ evita: 5, status: 7 }).roteiro, "status");
  } },
  { nome: "espelho: Vigilante é arma (>= 5); com 8 vem o aviso de prudência", rodar() {
    const sete = r({ vigilante: 7 });
    igual(sete.armaVigilante, true); igual(sete.avisoPrudencia, false);
    const oito = r({ vigilante: 8 });
    igual(oito.armaVigilante, true); igual(oito.avisoPrudencia, true); igual(oito.vilao, null);
    const misto = r({ evita: 8, vigilante: 5 });
    igual(misto.vilao, "mapinguari"); igual(misto.armaVigilante, true);
  } },
  { nome: "espelho: incompleto não tem resultado", rodar() {
    let erro = false;
    try { resultadoEspelho([4, 4, 4, null, 4, 4, 4, 4]); } catch { erro = true; }
    igual(erro, true);
  } },
  { nome: "espelho: perfil dos Baús (as 4 regras, na ordem)", rodar() {
    const p = (f, pe = false) => perfilSugerido({ respostasFinancas: f, recebePeDeMeia: pe });
    igual(p([0, 4, 0, 4, 4, 4], true), "jovem");
    igual(p([4, 4, 1, 4, 4, 4]), "endividado");
    igual(p([0, 4, 0, 4, 4, 4]), "endividado");
    igual(p([0, 4, 2, 4, 4, 4]), "renda-baixa");
    igual(p([1, 0, 2, 0, 0, 0]), "organizado");
  } },
  { nome: "espelho: textos iguais, letra por letra, aos dos docs", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const fs = await import("node:fs");
    const ler = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
    const md = ler("../docs/textos-v2.md");
    const etapa = ler("../docs/prompts/v2/2.3-espelho-dinheiro.md");
    const tem = (doc, t) => { if (!doc.includes(t)) throw new Error("não está nos docs: " + t); };
    for (const c of cenasEspelho) tem(md, `| ${c.titulo} | "${c.frase}" |`);
    tem(md, ESCALA_ESPELHO.map((t, i) => `${i} ${t}`).join(" · "));
    for (const t of [textos.abertura, textos.fechamento, textos.perguntaPeDeMeia, textos.avisoPrudencia, ...Object.values(textos.viloes)]) tem(md, t);
    for (const t of Object.values(perfisBaus)) tem(md, t);
    for (const t of Object.values(COMPROMISSOS)) tem(etapa, `"${t}"`);
  } },
];

const seis = (v) => [v, v, v, v, v, v];

// Caçador fictício com o teste completo feito (ou só com o Portal das Finanças).
export function mundo(areas = {}, { soFinancas = false } = {}) {
  const registro = { id: 1, ...registroFicticio(areas) };
  if (soFinancas) { registro.status = "andamento"; registro.portais = { financas: registro.portais.financas }; }
  let cacador = criarCacadorInicial("Fictício");
  for (const a of Object.keys(registro.portais)) cacador = aplicarPortalNoCacador(cacador, a, registro.portais[a].respostas);
  if (!soFinancas) cacador = aplicarFofa(cacador, registro, "2026-11-24");
  const m = { cacador, registros: [registro], registro };
  const guardar = (r) => { m.registros[r.id - 1] = structuredClone(r); };
  m.servico = criarServicoEspelho({
    listar: async () => structuredClone(m.registros),
    adicionar: async (r) => { const id = m.registros.length + 1; guardar({ ...r, id }); return id; },
    salvar: async (r) => guardar(r),
    lerCacador: async () => structuredClone(m.cacador),
    salvarCacador: async (c) => { m.cacador = structuredClone(c); },
    salvarComCacador: async (r, c) => { guardar(r); m.cacador = structuredClone(c); },
    hoje: () => "2026-12-05",
    quando: () => 1,
  });
  m.fazer = async (somas, peDeMeia = false) => {
    for (const [i, v] of respostas(somas).entries()) await m.servico.responder(i, v);
    return m.servico.concluir(peDeMeia);
  };
  return m;
}

testesEspelho.push(
  { nome: "espelho: não abre antes do Portal das Finanças", async rodar() {
    const m = mundo();
    m.cacador = criarCacadorInicial("Fictício");
    igual(await m.servico.responder(0, 4), null);
    igual(m.registros.length, 1);
  } },
  { nome: "espelho: grava a cada toque, retoma e só conclui com as 8", async rodar() {
    const m = mundo();
    await m.servico.responder(0, 3);
    await m.servico.responder(1, 2);
    const parado = await m.servico.carregar();
    igual(proximaCena(parado), 2); igual(parado.tipo, "espelho"); igual(m.registros.length, 2);
    igual(await m.servico.concluir(false), null);
    igual(m.cacador.espelho, undefined);
  } },
  { nome: "espelho: não muda o rank de Finanças, não dá XP e grava compromisso e perfil", async rodar() {
    const m = mundo({ financas: seis(1) });
    const antes = JSON.stringify([m.cacador.ranksArea, m.cacador.atributos, m.cacador.xpTotal]);
    const x = await m.fazer({ status: 7 });
    igual(JSON.stringify([m.cacador.ranksArea, m.cacador.atributos, m.cacador.xpTotal]), antes);
    igual(x.registro.status, "concluido"); igual(x.registro.resultado.roteiro, "status"); igual(x.registro.recebePeDeMeia, false);
    igual(m.cacador.compromissoOuro, COMPROMISSOS.status); igual(m.cacador.perfilSugerido, "endividado");
    await m.servico.escolherPerfil("organizado");
    igual(m.cacador.perfilSugerido, "organizado");
  } },
  { nome: "espelho: com Finanças mais fraca, o vilão pessoal passa a ser o do Espelho", async rodar() {
    const m = mundo({ financas: seis(0) });
    igual(m.cacador.vilao.id, "mapinguari");
    m.cacador.vilao.aceitouMissao = true;
    await m.fazer({ status: 8 });
    igual(m.cacador.vilao.id, "boto"); igual(m.cacador.vilao.aceitouMissao, false); igual(m.cacador.vilao.desde, "2026-12-05");
    igual(m.cacador.fofa.viloes[0].id, "boto");
    igual(m.cacador.fofa.viloes.filter((v) => v.area === "financas").length, 1);
  } },
  { nome: "espelho: mesmo vilão de antes mantém a missão aceita", async rodar() {
    const m = mundo({ financas: seis(0) });
    m.cacador.vilao.aceitouMissao = true;
    await m.fazer({ evita: 8 });
    igual(m.cacador.vilao.id, "mapinguari"); igual(m.cacador.vilao.aceitouMissao, true);
  } },
  { nome: "espelho: sem Finanças mais fraca o vilão pessoal não muda", async rodar() {
    const m = mundo({ gestao: seis(0) });
    await m.fazer({ status: 8 });
    igual(m.cacador.vilao.id, "iara"); igual(m.cacador.espelho.vilao, "boto");
  } },
  { nome: "espelho: Vigilante vira arma na carta ARMAS e não troca o vilão", async rodar() {
    const m = mundo({ financas: seis(0) });
    await m.fazer({ vigilante: 8 });
    igual(m.cacador.fofa.armas.vigilante, true); igual(m.cacador.vilao.id, "mapinguari");
    await m.fazer({ evita: 6 }); // refazer sem Vigilante tira a arma
    igual(m.cacador.fofa.armas.vigilante, false);
  } },
  { nome: "espelho: feito no meio do teste, vale quando a FOFA nascer", async rodar() {
    const m = mundo({ financas: seis(0) }, { soFinancas: true });
    await m.fazer({ idolatra: 6, vigilante: 5 });
    igual(m.cacador.vilao, null); igual(m.cacador.fofa, null);
    let c = m.cacador;
    const inteiro = registroFicticio({ financas: seis(0) });
    for (const a of AREAS) c = aplicarPortalNoCacador(c, a, inteiro.portais[a].respostas);
    c = aplicarFofa(c, inteiro, "2026-12-06");
    igual(c.vilao.id, "curupira"); igual(c.fofa.viloes[0].id, "curupira"); igual(c.fofa.armas.vigilante, true);
  } },
  { nome: "espelho: vilão derrotado na reavaliação não volta por causa do Espelho", async rodar() {
    const m = mundo({ financas: seis(0) });
    await m.fazer({ status: 8 });
    const c = aplicarFofa(m.cacador, registroFicticio({ financas: seis(1) }), "2027-02-22", m.registro);
    igual(c.fofa.derrotado, "boto"); igual(c.vilao.id === "boto", false);
  } },
);
