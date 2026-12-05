// Ajuste 2.4.1: sobra do mês, aviso do Conselho, queda em Mente/Espiritualidade, Doação e Pergaminho.
// Todos os valores e respostas aqui são fictícios.
import { PERFIS, distribuir, fecharMes, bausDoPerfil } from "../js/nucleo/baus.js";
import { criarLancamento, criarMovimento, resumoPeriodo, tagsDoLancamento } from "../js/nucleo/ouro.js";
import { rotaAceitaAviso, avisoForaDasRotas } from "../js/nucleo/backup.js";
import { compararAreas, areaSensivel } from "../js/nucleo/fofa.js";
import { AREAS } from "../js/nucleo/regras.js";
import { preencher } from "../js/textos.js";
import { fofa as textosFofa, pergaminho, dungeon as textosDungeon, nomesBaus } from "../js/textos-v2.js";
import { mundoDungeon } from "./testes-dungeon.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const noNode = typeof process !== "undefined" && !!process.versions?.node;
const doc = async () => (await import("node:fs")).readFileSync(new URL("../docs/textos-v2.md", import.meta.url), "utf8");

const entrada = (dia, valorCentavos, percentuais) => criarLancamento(
  { tipo: "entrada", valorCentavos, categoria: "salario", ...(percentuais ? { distribuicao: distribuir(valorCentavos, percentuais) } : {}) }, dia, 1);
const gasto = (dia, valorCentavos, categoria, extra = {}) => criarLancamento({ tipo: "saida", valorCentavos, categoria, ...extra }, dia, 2);
const guardei = (dia, bau, valorCentavos) => criarMovimento({ tipo: "guardei", bau, valorCentavos }, dia, 3);

export const testesAjuste241 = [
  { nome: "2.4.1 a: o planejado e não guardado de Liberdade e Longo Prazo entra na sobra", rodar() {
    const l = [entrada("2026-11-01", 100000, PERFIS.organizado), gasto("2026-11-02", 30000, "mercado"), guardei("2026-11-03", "liberdade", 4000)];
    const f = fecharMes("2026-11", l);
    igual(f.naoGuardado, 6000 + 10000);
    igual(f.sobra, 100000 - 30000 - 4000); // nenhum centavo some
    // guardar mais que o planejado não vira conta negativa
    const demais = fecharMes("2026-11", [...l, guardei("2026-11-04", "liberdade", 50000), guardei("2026-11-04", "longoPrazo", 10000)]);
    igual(demais.naoGuardado, 0);
  } },
  { nome: "2.4.1 a: entrada sem distribuir entra na sobra e o estouro desconta de tudo", rodar() {
    const semDividir = [entrada("2026-11-01", 5001), gasto("2026-11-02", 1000, "lazer")];
    igual(fecharMes("2026-11", semDividir).sobra, 4001);
    const estouro = [entrada("2026-11-01", 100000, PERFIS.organizado), gasto("2026-11-02", 90000, "mercado")];
    igual(fecharMes("2026-11", estouro).sobra, 10000);
    // gasto antigo de "Outros", sem Baú, também saiu do bolso
    igual(fecharMes("2026-11", [...estouro, gasto("2026-11-03", 4000, "outros", { essencial: true })]).sobra, 6000);
  } },
  { nome: "2.4.1 b: o aviso do Conselho não aparece no teste nem no Espelho", rodar() {
    for (const h of ["#teste", "#teste/resultado", "#espelho", "#espelho/refazer"]) igual(rotaAceitaAviso(h), false);
    for (const h of ["", "#missoes", "#ouro", "#status", "#despertar"]) igual(rotaAceitaAviso(h), true);
  } },
  { nome: "2.4.1 b: o aviso espera a saída da rota e só conta como mostrado uma vez", rodar() {
    const passos = [];
    const atualizar = avisoForaDasRotas({ mostrar: () => passos.push("m"), esconder: () => passos.push("e"), aoMostrarPrimeira: () => passos.push("1") });
    atualizar("#teste"); igual(passos.join(""), "");
    atualizar("#status"); igual(passos.join(""), "m1");
    atualizar("#ouro"); igual(passos.join(""), "m1");
    atualizar("#espelho"); atualizar("#ouro"); igual(passos.join(""), "m1em");
  } },
  { nome: "2.4.1 c: queda em Mente ou Espiritualidade usa a frase de cuidado; as outras não", rodar() {
    const ranks = (r) => Object.fromEntries(AREAS.map((a) => [a, r]));
    const c = compararAreas({ ranks: ranks("B"), brechas: [] }, { ranks: ranks("D"), brechas: [] });
    for (const l of c.linhas) igual(l.caso, areaSensivel(l.area) ? "caiuSensivel" : "caiu");
    igual(c.linhas.filter((l) => l.caso === "caiuSensivel").map((l) => l.area).join(), "mente,espiritualidade");
    igual(preencher(textosFofa.mudancas.caiuSensivel, { "ÁREA": "MENTE", R1: "B", R2: "D" }), "MENTE: B → D. FASE PESADA. NÃO É FRAQUEZA: É HORA DE CUIDAR DE VOCÊ.");
    const sobe = compararAreas({ ranks: ranks("D"), brechas: [] }, { ranks: ranks("C"), brechas: [] });
    igual(sobe.linhas.some((l) => l.caso === "caiuSensivel"), false);
  } },
  { nome: "2.4.1 d: doação sai do dinheiro, mas fica fora de essencial e não essencial", rodar() {
    const doacao = gasto("2026-12-05", 2000, "doacao");
    const r = resumoPeriodo([gasto("2026-12-05", 5000, "mercado"), gasto("2026-12-05", 1000, "lazer"), doacao]);
    igual(r.saiu, 8000); igual(r.essencial, 5000); igual(r.naoEssencial, 1000); igual(r.doacao, 2000);
    igual(tagsDoLancamento(doacao).join(), "");
    igual(tagsDoLancamento(gasto("2026-12-05", 1, "lazer", { impulso: true })).join(), "impulso,naoEssencial");
    igual(tagsDoLancamento({ ...doacao, impulso: true }).join(), "impulso");
    igual(preencher(textosDungeon.linhaDoacao, { VALOR: "R$ 20,00" }), "Doação: R$ 20,00");
  } },
  { nome: "2.4.1 e: o Pergaminho tem todos os Baús; o de Guerra só no perfil que tem", rodar() {
    for (const perfil of Object.keys(PERFIS)) {
      for (const id of bausDoPerfil(perfil)) if (!pergaminho.baus[id]?.texto || !pergaminho.baus[id].lembrete) throw new Error("sem texto: " + id);
      igual(bausDoPerfil(perfil).includes("guerra"), perfil === "endividado");
    }
    igual(bausDoPerfil(undefined).length, 6);
  } },
  { nome: "2.4.1 e: o Pergaminho fica gravado como visto uma vez", async rodar() {
    const m = mundoDungeon();
    igual(await m.servico.pergaminhoVisto(), false);
    await m.servico.marcarPergaminhoVisto();
    igual(await m.servico.pergaminhoVisto(), true);
    m.hoje = "2026-12-20";
    await m.servico.marcarPergaminhoVisto();
    igual(m.baus.pergaminho.vistoEm, "2026-12-05");
  } },
  { nome: "2.4.1: textos iguais aos de docs/textos-v2.md (Pergaminho, Mente e Doação)", async rodar() {
    if (!noNode) return; // no navegador, este teste é pulado
    const md = await doc();
    const tem = (t) => { if (!md.includes(t)) throw new Error("não está em textos-v2.md: " + t); };
    tem(pergaminho.abertura); tem(`*${pergaminho.introducao}*`); tem(pergaminho.entendi);
    for (const [id, b] of Object.entries(pergaminho.baus)) {
      const nome = id === "guerra" ? "⚔️ Guerra" : `${nomesBaus[id].emoji} ${nomesBaus[id].nome}`;
      tem(`| ${nome} | ${b.texto} | ${b.lembrete} |`);
    }
    tem(textosFofa.mudancas.caiuSensivel); tem(textosDungeon.linhaDoacao);
  } },
];
