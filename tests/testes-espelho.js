// Espelho do Dinheiro (etapa 2.3). Respostas e dados aqui são fictícios.
import { CENAS_ESPELHO, ESCALA_ESPELHO, COMPROMISSOS, resultadoEspelho, perfilSugerido } from "../js/nucleo/espelho.js";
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
