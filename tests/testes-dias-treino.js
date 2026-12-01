// Testes do ajuste 1.8.1, item 2: mudança nos dias de treino vale no dia seguinte.
import { criarDiaVazio } from "../js/nucleo/regras.js";
import { diasTreinoDoDia, fixarDiasTreino, podeDescansar, treinoDoDia, faltouTreinoPlanejado } from "../js/nucleo/treino.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

export const testesDiasTreino = [
  { nome: "Dias de treino: mudança no próprio dia não libera o descanso, vale no dia seguinte", rodar() {
    const segunda = "2026-11-30", proximaSegunda = "2026-12-07";
    const hoje = criarDiaVazio(segunda);
    igual(fixarDiasTreino(hoje, [1, 3, 5]), true);
    const novos = [2, 4]; // tirou a segunda durante o dia
    igual(fixarDiasTreino(hoje, novos), false); // não sobrescreve a regra do começo do dia
    igual(podeDescansar(diasTreinoDoDia(hoje, novos), segunda), false);
    igual(treinoDoDia(diasTreinoDoDia(hoje, novos), segunda), "treino");
    igual(faltouTreinoPlanejado(segunda, diasTreinoDoDia(hoje, novos), []), true);
    const depois = criarDiaVazio(proximaSegunda);
    fixarDiasTreino(depois, novos);
    igual(podeDescansar(diasTreinoDoDia(depois, novos), proximaSegunda), true);
  } },
  { nome: "Dias de treino: lista vazia fica guardada; registro antigo usa a escolha atual", rodar() {
    const d = criarDiaVazio("2026-11-30");
    igual(diasTreinoDoDia(d, [2]).join(","), "2");
    fixarDiasTreino(d, []); // padrão seg/qua/sex no começo do dia
    igual(podeDescansar(diasTreinoDoDia(d, [2]), "2026-11-30"), false);
  } },
];
