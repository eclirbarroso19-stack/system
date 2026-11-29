// Testes dos ajustes da etapa 1.8 (v1.1.0). Importado por tests/testes.js.
import { criarDiaVazio, missoesPendentes } from "../js/nucleo/regras.js";
import { msgAlerta } from "../js/textos.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

const nomes = (lista) => lista.map((m) => m.curto).join(", ");

export const testesAjustes = [
  { nome: "Alerta: sono respondido com NÃO e Ouro com impulso não são pendentes", rodar() {
    const d = criarDiaVazio("2026-11-29");
    d.missoes.treino = true;
    igual(nomes(missoesPendentes(d)), "ÁGUA, MISSÃO PRINCIPAL, REGISTRO DO OURO, SONO");
    d.sonoRespondido = "nao";
    igual(nomes(missoesPendentes(d, { ouroImpulso: true })), "ÁGUA, MISSÃO PRINCIPAL");
    igual(nomes(missoesPendentes(d, { zona: true })), "ÁGUA, CAMINHADA");
  } },
  { nome: "Alerta: mostra os nomes das missões pendentes", rodar() {
    igual(msgAlerta(3, ["ÁGUA", "MISSÃO PRINCIPAL"]), "[ALERTA: O DIA TERMINA EM 3 HORAS. PENDENTES: ÁGUA, MISSÃO PRINCIPAL]");
    igual(msgAlerta(1, ["SONO"]), "[ALERTA: O DIA TERMINA EM 1 HORA. PENDENTES: SONO]");
  } },
];
