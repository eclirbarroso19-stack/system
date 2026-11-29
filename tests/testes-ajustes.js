// Testes dos ajustes da etapa 1.8 (v1.1.0). Importado por tests/testes.js.
import { criarDiaVazio, missoesPendentes } from "../js/nucleo/regras.js";
import { msgAlerta } from "../js/textos.js";
import { registrosFicticios } from "../js/nucleo/ficticios.js";
import { somarDias } from "../js/nucleo/dia.js";
import { podeDescansar, treinoDoDia } from "../js/nucleo/treino.js";
import { dataDoLancamentoValida, limitesDaData, mexeNoDia, criarLancamento, resumoPeriodo, statusMissaoOuro } from "../js/nucleo/ouro.js";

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
  { nome: "Data do lançamento: de 60 dias atrás até hoje, nunca no futuro", rodar() {
    const hoje = "2026-11-29";
    igual(limitesDaData(hoje).min, "2026-09-30");
    igual(dataDoLancamentoValida(hoje, hoje), true);
    igual(dataDoLancamentoValida("2026-09-30", hoje), true);
    igual(dataDoLancamentoValida("2026-09-29", hoje), false); // 61 dias
    igual(dataDoLancamentoValida("2026-11-30", hoje), false); // futuro
    igual(dataDoLancamentoValida("2026-11-31", "2026-12-05"), false); // data que não existe
    igual(dataDoLancamentoValida("", hoje), false);
  } },
  { nome: "Data passada: entra no mês certo, guarda a hora real e não mexe no dia de hoje", rodar() {
    const hoje = "2026-11-29";
    const quando = new Date(2026, 10, 29, 15, 0).getTime();
    const l = criarLancamento({ tipo: "saida", valorCentavos: 1500, categoria: "lazer", impulso: true }, "2026-10-15", quando);
    igual(l.dia, "2026-10-15");
    igual(l.quando, quando);
    igual(mexeNoDia(l, hoje), false);
    igual(mexeNoDia({ ...l, dia: hoje }, hoje), true);
    igual(resumoPeriodo([l]).saiu, 1500);
    // a missão 4 de hoje só olha os lançamentos de hoje
    igual(statusMissaoOuro([l].filter((x) => x.dia === hoje), true).cumprida, true);
  } },
  { nome: "Descanso planejado só em dia que não é de treino; caminhada leve continua", rodar() {
    const segunda = "2026-11-30", terca = "2026-12-01";
    igual(podeDescansar([1, 3, 5], segunda), false);
    igual(podeDescansar([1, 3, 5], terca), true);
    igual(podeDescansar([], segunda), false); // padrão seg/qua/sex
    igual(podeDescansar([2], terca), false);
    const risco = { respondido: true, temRisco: true, liberadoMedico: false };
    igual(treinoDoDia([1, 3, 5], segunda, risco), "caminhadaLeve");
  } },
  { nome: "Dados fictícios: 30 dias com gastos, entradas, treinos, descansos e humor", rodar() {
    const tudo = { ouro: [], treinos: [], checkins: [] };
    for (let i = 1; i <= 30; i++) {
      const reg = criarDiaVazio(somarDias("2026-11-29", -i));
      reg.missoes.treino = true;
      reg.missoes.ouro = i % 2 === 0;
      const r = registrosFicticios(reg, { indice: i, diasTreino: [1, 3, 5], aleatorio: () => 0.5 });
      // missão 4 coerente com os gastos do dia
      igual(statusMissaoOuro(r.ouro, false).cumprida, reg.missoes.ouro);
      for (const k of Object.keys(tudo)) tudo[k].push(...r[k]);
    }
    igual(tudo.ouro.some((l) => l.tipo === "saida"), true);
    igual(tudo.ouro.some((l) => l.tipo === "entrada"), true);
    igual(tudo.treinos.some((t) => !t.recuperacao), true);
    igual(tudo.treinos.some((t) => t.recuperacao), true);
    igual(tudo.treinos.filter((t) => t.recuperacao).every((t) => podeDescansar([1, 3, 5], t.dia)), true);
    igual(new Set(tudo.checkins.map((c) => c.dia)).size, 30);
    igual(tudo.checkins.every((c) => c.humor >= 1 && c.humor <= 5), true);
  } },
];
