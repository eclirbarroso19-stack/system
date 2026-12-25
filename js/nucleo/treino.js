// Regras de treino, Fadiga, MP e Checagem de Segurança (Livro 2.2, 6.1, 7.2). Lógica pura, sem DOM e sem banco.
import { somarDias, diaDaSemana } from "./dia.js";
import { mesDoDia, nomeDoMes } from "./ouro.js";
import { corpoHistorico as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";
import { formatarNumero } from "./formato.js";
import { textoDasPartes } from "./exercicios.js";

// Dias padrão de treino: segunda, quarta e sexta (0 = domingo ... 6 = sábado).
export const DIAS_TREINO_PADRAO = [1, 3, 5];

// Lista vazia = ainda não escolheu = padrão.
export function diasTreinoEfetivos(diasTreino) {
  return Array.isArray(diasTreino) && diasTreino.length ? diasTreino : DIAS_TREINO_PADRAO;
}

// Livro 5.2: mudar os dias de treino só vale a partir do dia seguinte. Cada registro do dia
// guarda a escolha que valia quando o dia começou (registro antigo, sem ela, usa a atual).
export function diasTreinoDoDia(registroDoDia, diasTreinoAtuais) {
  return Array.isArray(registroDoDia?.diasTreino) ? registroDoDia.diasTreino : diasTreinoAtuais;
}

// Guarda a escolha no registro do dia, se ainda não houver. Devolve true se precisa salvar.
export function fixarDiasTreino(registroDoDia, diasTreinoAtuais) {
  if (Array.isArray(registroDoDia.diasTreino)) return false;
  registroDoDia.diasTreino = [...(diasTreinoAtuais || [])];
  return true;
}

// Checagem de Segurança: respostas = array de booleans (true = SIM). Qualquer SIM = risco.
export function avaliarParq(respostas) {
  return { temRisco: respostas.some(Boolean) };
}

// MP = média dos 3 últimos humores (1–5) × 20, +10 se dormiu antes das 23h, máximo 100.
// checkins: [{humor, quando}] em qualquer ordem. Sem check-ins -> null.
export function calcularMP(checkins, dormiuAntes23 = false) {
  const validos = (checkins || []).filter((c) => Number.isFinite(c?.humor));
  if (!validos.length) return null;
  const ultimos = [...validos].sort((a, b) => (b.quando || 0) - (a.quando || 0)).slice(0, 3);
  const media = ultimos.reduce((s, c) => s + c.humor, 0) / ultimos.length;
  return Math.min(100, Math.round(media * 20 + (dormiuAntes23 ? 10 : 0)));
}

export function cargaTreino(esforco, minutos) {
  return esforco * minutos;
}

// Fadiga 0–100: carga dos últimos 7 dias ÷ média semanal das 4 semanas anteriores.
// Razão 1,0 = 50; razão >= 1,6 = 100; razão 0 = 0 (linear entre os pontos).
// Sem 4 semanas de histórico (nenhum treino com 28 dias ou mais) -> null ("calibrando").
// treinos: [{dia, esforco, minutos}]
export function calcularFadiga(treinos, hoje) {
  const lista = treinos || [];
  if (!lista.length) return null;
  const maisAntigo = lista.reduce((m, t) => (t.dia < m ? t.dia : m), lista[0].dia);
  if (maisAntigo > somarDias(hoje, -28)) return null;

  const inicioRecente = somarDias(hoje, -6);
  const inicioBase = somarDias(hoje, -34);
  let recente = 0, base = 0;
  for (const t of lista) {
    const c = cargaTreino(t.esforco, t.minutos);
    if (t.dia >= inicioRecente && t.dia <= hoje) recente += c;
    else if (t.dia >= inicioBase && t.dia < inicioRecente) base += c;
  }
  const mediaSemanal = base / 4;
  if (mediaSemanal === 0) return recente > 0 ? 100 : 0;
  const razao = recente / mediaSemanal;
  const valor = razao <= 1 ? razao * 50 : 50 + ((razao - 1) / 0.6) * 50;
  return Math.max(0, Math.min(100, Math.round(valor)));
}

// Carga total dos últimos 7 dias (incluindo hoje).
export function cargaDaSemana(treinos, hoje) {
  const inicio = somarDias(hoje, -6);
  return (treinos || []).filter((t) => t.dia >= inicio && t.dia <= hoje).reduce((s, t) => s + cargaTreino(t.esforco, t.minutos), 0);
}

// O que mostrar hoje: "treino" | "descanso" | "caminhadaLeve".
export function treinoDoDia(diasTreino, dia, parq) {
  if (parq?.temRisco && !parq?.liberadoMedico) return "caminhadaLeve";
  return diasTreinoEfetivos(diasTreino).includes(diaDaSemana(dia)) ? "treino" : "descanso";
}

export function ehDiaDeTreino(diasTreino, dia) {
  return diasTreinoEfetivos(diasTreino).includes(diaDaSemana(dia));
}

// Livro 5.2: Descanso planejado só vale em dia que NÃO é de treino (mesmo com risco no PAR-Q,
// em que o dia de treino se cumpre com a caminhada leve).
export function podeDescansar(diasTreino, dia) {
  return !ehDiaDeTreino(diasTreino, dia);
}

// Dia de treino planejado em que não houve treino registrado nem descanso.
export function faltouTreinoPlanejado(dia, diasTreino, treinosDoDia, teveDescanso = false) {
  const planejado = diasTreinoEfetivos(diasTreino).includes(diaDaSemana(dia));
  return planejado && (treinosDoDia || []).length === 0 && !teveDescanso;
}

// ---- Histórico por mês (ajuste 2.6.1) ----
// Agrupa os registros (treinos e descansos) por mês, do mais novo ao mais antigo; dentro do mês, o mais recente primeiro.
// Devolve [{ ym, itens, treinos, descansos, carga }]. Meses sem registro não aparecem.
export function agruparPorMes(registros) {
  const meses = new Map();
  for (const t of registros || []) {
    const ym = mesDoDia(t.dia);
    const g = meses.get(ym) || { ym, itens: [], treinos: 0, descansos: 0, carga: 0 };
    g.itens.push(t);
    if (t.recuperacao) g.descansos++;
    else { g.treinos++; g.carga += cargaTreino(t.esforco, t.minutos); }
    meses.set(ym, g);
  }
  for (const g of meses.values()) g.itens.sort((a, b) => (b.dia < a.dia ? -1 : b.dia > a.dia ? 1 : (b.quando || 0) - (a.quando || 0)));
  return [...meses.values()].sort((a, b) => (a.ym < b.ym ? 1 : -1));
}

// "Dezembro 2026 · 8 treinos · 2 descansos · carga 1.240" (com 1: "1 treino", "1 descanso")
export function tituloDoMes(g) {
  const [mes, , ano] = nomeDoMes(g.ym).split(" ");
  return preencher(textos.mes, {
    "MÊS": mes, ANO: ano,
    TREINOS: preencher(g.treinos === 1 ? textos.treino : textos.treinos, { N: g.treinos }),
    DESCANSOS: preencher(g.descansos === 1 ? textos.descanso : textos.descansos, { N: g.descansos }),
    TOTAL: formatarNumero(g.carga),
  });
}

// Linha do histórico do CORPO (ajuste 2.7): "Inferiores + Superiores · Calistenia · 45 min · esforço 7 · carga 315".
// Treino antigo, sem "partes", continua válido e aparece sem elas.
export function detalheDoTreino(t) {
  if (t.recuperacao) return "Descanso planejado";
  const partes = textoDasPartes(t.partes);
  return `${partes ? `${partes} · ` : ""}${t.modalidade} · ${t.minutos} min · esforço ${t.esforco} · carga ${formatarNumero(cargaTreino(t.esforco, t.minutos))}`;
}

// Ritual da Noite (ajuste 2.7): confere as escolhas que voltam do rascunho do dia antes de usar.
// Humor 1–5, emoção da lista, intensidade 1–10, sono só se a pergunta aparece. Qualquer coisa estranha vira "sem escolha".
export function escolhasDoRitual(salvo, { emocoes = [], perguntarSono = false } = {}) {
  const e = salvo && typeof salvo === "object" ? salvo : {};
  const inteiro = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  return {
    humor: inteiro(e.humor, 1, 5),
    emocao: emocoes.includes(e.emocao) ? e.emocao : null,
    intensidade: inteiro(e.intensidade, 1, 10) ?? 5,
    dormiu: perguntarSono && typeof e.dormiu === "boolean" ? e.dormiu : null,
  };
}
