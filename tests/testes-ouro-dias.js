// Testes do ajuste 1.8.1, item 1: agrupamento do Ouro por dia. Importado por tests/testes.js.
import { agruparPorDia, tituloDoDia, criarLancamento } from "../js/nucleo/ouro.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const lanc = (dia, tipo, valorCentavos, quando) =>
  criarLancamento({ tipo, valorCentavos, categoria: tipo === "saida" ? "lazer" : "salario" }, dia, quando);

export const testesOuroDias = [
  { nome: "Ouro por dia: hoje separado, anteriores do mais recente ao mais antigo, só dias com lançamento", rodar() {
    const g = agruparPorDia([
      lanc("2026-11-20", "saida", 1000, 1),
      lanc("2026-11-30", "saida", 500, 5),
      lanc("2026-11-28", "saida", 20000, 2),
      lanc("2026-11-28", "entrada", 5000, 4),
      lanc("2026-11-28", "saida", 3028, 3),
      lanc("2026-11-30", "saida", 700, 6),
    ], "2026-11-30");
    igual(g.hoje.map((l) => l.quando).join(","), "6,5"); // o mais novo primeiro
    igual(g.anteriores.map((d) => d.dia).join(","), "2026-11-28,2026-11-20");
    const sab = g.anteriores[0];
    igual(sab.lancamentos.map((l) => l.quando).join(","), "4,3,2");
    igual(sab.saiu, 23028);
    igual(sab.entrou, 5000);
  } },
  { nome: "Ouro por dia: em mês passado, todos os dias ficam em anteriores", rodar() {
    const g = agruparPorDia([lanc("2026-10-31", "saida", 100, 1), lanc("2026-10-01", "saida", 200, 2)], "2026-11-30");
    igual(g.hoje.length, 0);
    igual(g.anteriores.length, 2);
    igual(agruparPorDia([], "2026-11-30").anteriores.length, 0);
  } },
  { nome: "Ouro por dia: título da linha fechada e aberta", rodar() {
    const base = { dia: "2026-11-28", lancamentos: [1, 2, 3], saiu: 23028, entrou: 0 };
    igual(tituloDoDia(base), "▸ Sáb 28/11 · 3 lançamentos · −R$ 230,28");
    igual(tituloDoDia(base, true), "▾ Sáb 28/11 · 3 lançamentos · −R$ 230,28");
    igual(tituloDoDia({ ...base, entrou: 5000 }), "▸ Sáb 28/11 · 3 lançamentos · −R$ 230,28 · +R$ 50,00");
    igual(tituloDoDia({ ...base, lancamentos: [1], saiu: 0, entrou: 5000 }), "▸ Sáb 28/11 · 1 lançamento · +R$ 50,00");
  } },
];
