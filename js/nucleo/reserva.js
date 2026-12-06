// Missão da Reserva (Livro 7.1.1; textos-v2.md, etapa 2.5). Regras puras, sem DOM e sem banco.
import { guardioesReserva, reserva as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";
import { mesDoDia, somarMes, resumoPeriodo } from "./ouro.js";
import { saldoDoMes, acumulado } from "./baus.js";

export const ANDAR_DA_RESERVA = 3;
export const MESES_DO_CUSTO = 3;
export const GUARDIOES = guardioesReserva;

const mesesFechados = (hoje) => Array.from({ length: MESES_DO_CUSTO }, (_, i) => somarMes(mesDoDia(hoje), -(i + 1)));

// Média do usado em Necessidades nos 3 últimos meses fechados. Faltando gasto em algum, null.
export function custoEssencial(lancamentos, hoje, opcoes = {}) {
  const usados = mesesFechados(hoje).map((ym) => saldoDoMes("necessidades", ym, lancamentos, opcoes).usado);
  return usados.every((v) => v > 0) ? Math.round(usados.reduce((s, v) => s + v, 0) / usados.length) : null;
}

// Sobra real (entrou − saiu) média dos meses fechados que têm registro, entre os 3 últimos. Sem nenhum: null.
export function sobraMedia(lancamentos, hoje) {
  const sobras = mesesFechados(hoje)
    .map((ym) => lancamentos.filter((l) => mesDoDia(l.dia) === ym && (l.tipo === "entrada" || l.tipo === "saida")))
    .filter((l) => l.length)
    .map((l) => resumoPeriodo(l).sobrou);
  return sobras.length ? Math.round(sobras.reduce((s, v) => s + v, 0) / sobras.length) : null;
}

export const mesesDaMeta = (perfil) => (perfil === "organizado" ? 6 : 1); // os outros: mini-reserva
export const metaReserva = (perfil, custo) => custo * mesesDaMeta(perfil);

// Quantos meses faltam no ritmo atual (arredonda para cima). Sem sobra: null ("Administre o pouco").
export function prazoMeses(meta, guardado, sobraMediaMensal) {
  const falta = meta - guardado;
  if (falta <= 0) return 0;
  return sobraMediaMensal > 0 ? Math.ceil(falta / sobraMediaMensal) : null;
}

export const pctReserva = (guardado, meta) => (meta > 0 ? Math.max(0, Math.min(100, Math.floor((guardado * 100) / meta))) : 0);

// Os 4 guardiões do rio. Vencido fica vencido, mesmo se a reserva baixar.
export function guardioes(pct, vencidos = []) {
  return GUARDIOES.map((g) => ({ ...g, vencido: vencidos.includes(g.marca) || pct >= g.marca }));
}

export const reservaCompleta = (registro) => !!registro?.vencidos?.includes(100);

// Tudo o que o cartão mostra. O custo é a média real quando existe; antes disso, a estimativa.
export function quadroReserva(registro, perfil, lancamentos, hoje, opcoes = {}) {
  const media = custoEssencial(lancamentos, hoje, opcoes);
  const custo = media ?? registro?.estimativaCentavos ?? null;
  const guardado = acumulado("longoPrazo", lancamentos);
  const meta = custo ? metaReserva(perfil, custo) : null;
  const pct = meta ? pctReserva(guardado, meta) : 0;
  return {
    custo, estimado: media === null, meta, vezes: mesesDaMeta(perfil), guardado, pct,
    prazo: meta ? prazoMeses(meta, guardado, sobraMedia(lancamentos, hoje)) : null,
    guardioes: guardioes(pct, registro?.vencidos),
  };
}

export const msgRitmo = (n) => preencher(textos.ritmo, { N: n }).replace(": 1 MESES.", ": 1 MÊS.");
export const msgGuardiao = (g) => (g.marca === 100 ? textos.completa : preencher(textos.vencido, { NOME: g.nome.toUpperCase() }));
// Saque do Longo Prazo com a missão aceita: sem castigo.
export const msgDaRetirada = (registro, l) => (registro?.aceita && l?.tipo === "retirada" && l.bau === "longoPrazo" ? textos.cumpriu : null);
