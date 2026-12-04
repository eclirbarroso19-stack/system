// Testes do ajuste 1.8.2, item 2: rascunho automático. Banco e relógio de mentira, textos fictícios.
import { criarRascunhos, PAUSA_MS } from "../js/nucleo/rascunho.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

function montar() {
  const banco = new Map();
  const timers = new Map();
  const estado = { dia: "2026-12-04", n: 0, ultimaPausa: null };
  const novo = () => criarRascunhos({
    ler: async (c) => banco.get(c),
    gravar: async (c, v) => { banco.set(c, v); },
    apagar: async (c) => { banco.delete(c); },
    listarChaves: async () => [...banco.keys()],
    hoje: () => estado.dia,
    agendar: (f, ms) => { estado.ultimaPausa = ms; timers.set(++estado.n, f); return estado.n; },
    cancelar: (t) => { timers.delete(t); },
  });
  // passa 1 s sem digitar
  const pausa = async () => {
    const fs = [...timers.values()];
    timers.clear();
    for (const f of fs) await f();
  };
  return { banco, estado, novo, r: novo(), pausa };
}

export const testesRascunho = [
  { nome: "Rascunho: grava só depois de 1 s de pausa, com o dia do jogo", async rodar() {
    const t = montar();
    t.r.digitar("principal", "Estu");
    t.r.digitar("principal", "Estudar");
    igual(t.estado.ultimaPausa, PAUSA_MS);
    igual(PAUSA_MS, 1000);
    igual(t.banco.size, 0);
    await t.pausa();
    igual(t.banco.get("principal").texto, "Estudar");
    igual(t.banco.get("principal").dia, "2026-12-04");
  } },
  { nome: "Rascunho: volta ao reabrir o app", async rodar() {
    const t = montar();
    t.r.digitar("ritual:motivo", "texto fictício");
    await t.pausa();
    igual(await t.novo().recuperar("ritual:motivo"), "texto fictício");
    igual(await t.r.recuperar("ritual:boa1"), null);
  } },
  { nome: "Rascunho: redesenhar antes da pausa não perde o que foi digitado", async rodar() {
    const t = montar();
    t.r.digitar("principal", "quase");
    igual(await t.r.recuperar("principal"), "quase");
  } },
  { nome: "Rascunho: apagado ao salvar, mesmo com a pausa ainda correndo", async rodar() {
    const t = montar();
    t.r.digitar("ouro:nota:1", "pão");
    await t.pausa();
    t.r.digitar("ouro:nota:1", "pão e leite");
    await t.r.descartar("ouro:nota:1");
    await t.pausa();
    igual(t.banco.size, 0);
    igual(await t.r.recuperar("ouro:nota:1"), null);
  } },
  { nome: "Rascunho: apagado quando o dia do jogo vira", async rodar() {
    const t = montar();
    t.r.digitar("principal", "ontem");
    t.r.digitar("ritual:boa1", "ontem também");
    await t.r.gravarTudo();
    t.estado.dia = "2026-12-05";
    igual(await t.r.recuperar("principal"), null);
    t.r.digitar("ritual:boa2", "de hoje");
    await t.pausa();
    await t.r.limparVelhos();
    igual([...t.banco.keys()].join(","), "ritual:boa2");
  } },
  { nome: "Rascunho: texto igual ao já salvo não vira rascunho; apagar o texto salvo vira", async rodar() {
    const t = montar();
    t.r.digitar("ouro:nota:2", "novo", "salvo");
    await t.pausa();
    t.r.digitar("ouro:nota:2", "salvo", "salvo");
    await t.pausa();
    igual(t.banco.size, 0);
    t.r.digitar("ouro:nota:2", "", "salvo");
    await t.pausa();
    igual(await t.r.recuperar("ouro:nota:2"), "");
    t.r.digitar("principal", "");
    await t.pausa();
    igual(t.banco.has("principal"), false);
  } },
];
