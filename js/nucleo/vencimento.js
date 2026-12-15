// Vencimento dos monstros (ajuste 2.5.1). Regras puras, sem DOM e sem banco.
// monstro.vencimentoDia: 1 a 31, repete todo mês (mês curto vale o último dia). Sem ele não há aviso.
// monstro.vencimentoDesde: dia em que o vencimento foi informado (o que venceu antes disso não é cobrado).
// monstro.avisos: marcos que o jogador já viu ("AAAA-MM-DD:5", ":1" e ":atraso").
import { somarDias, diasEntre } from "./dia.js";
import { mesDoDia, somarMes } from "./ouro.js";
import { vivo } from "./monstros.js";
import { vencimento as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";
import { formatarReais } from "./formato.js";

export const DIAS_DO_PRIMEIRO_AVISO = 5;

const ultimoDiaDoMes = (ym) => Number(somarDias(`${somarMes(ym, 1)}-01`, -1).slice(8));
export const vencimentoNoMes = (ym, dia) => `${ym}-${String(Math.min(dia, ultimoDiaDoMes(ym))).padStart(2, "0")}`;

// O primeiro vencimento de hoje em diante.
export function proximoVencimento(dia, hoje) {
  const noMes = vencimentoNoMes(mesDoDia(hoje), dia);
  return noMes >= hoje ? noMes : vencimentoNoMes(somarMes(mesDoDia(hoje), 1), dia);
}

export const vencimentoAnterior = (venc, dia) => vencimentoNoMes(somarMes(mesDoDia(venc), -1), dia);

// Os vencimentos ao redor de um dia: o último até ele (inclusive) e o primeiro dele em diante.
const ladoDoDia = (vencimentoDia, d) => {
  const noMes = vencimentoNoMes(mesDoDia(d), vencimentoDia);
  return noMes <= d
    ? { ultimo: noMes, proximo: noMes === d ? noMes : vencimentoNoMes(somarMes(mesDoDia(d), 1), vencimentoDia) }
    : { ultimo: vencimentoNoMes(somarMes(mesDoDia(d), -1), vencimentoDia), proximo: noMes };
};

// Quais vencimentos os gastos em Dívidas e parcelas deste monstro quitaram.
// - O gasto lançado pelo botão JÁ PAGUEI diz qual vencimento pagou (l.vencimento).
// - Gasto lançado à mão: se passou um vencimento sem pagamento (e o campo já valia nele), o gasto cobre
//   ESSE vencimento atrasado; senão paga o próximo. Assim pagar hoje a parcela do mês passado não cala o aviso do mês que vem.
export function vencimentosPagos(monstro, lancamentos) {
  const gastos = lancamentos
    .filter((l) => l.tipo === "saida" && l.categoria === "dividas" && l.monstroId === monstro.id)
    .sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : (a.quando || 0) - (b.quando || 0)));
  const pagos = new Set();
  for (const l of gastos) if (l.vencimento) pagos.add(vencimentoNoMes(mesDoDia(l.vencimento), monstro.vencimentoDia));
  const piso = monstro.vencimentoDesde || "";
  for (const l of gastos) {
    if (l.vencimento) continue;
    const { ultimo, proximo } = ladoDoDia(monstro.vencimentoDia, l.dia);
    pagos.add(ultimo < l.dia && ultimo >= piso && !pagos.has(ultimo) ? ultimo : proximo);
  }
  return pagos;
}

export const parcelaPaga = (monstro, venc, lancamentos) => vencimentosPagos(monstro, lancamentos).has(venc);

// O que mostrar hoje, na ordem: prazos que passaram e depois os que estão mais perto.
// [{ id, tipo: "atraso" | "antes", venc, dias, chave }]. No próprio dia do vencimento (dias = 0) o aviso é o "ATACA HOJE".
export function avisosPendentes(monstros, lancamentos, hoje) {
  const lista = [];
  for (const m of monstros) {
    if (!vivo(m) || !m.vencimentoDia) continue;
    const venc = proximoVencimento(m.vencimentoDia, hoje);
    const passado = vencimentoAnterior(venc, m.vencimentoDia);
    const juntar = (tipo, data, marco) => {
      const chave = `${data}:${marco}`;
      if (!(m.avisos || []).includes(chave) && !parcelaPaga(m, data, lancamentos)) {
        lista.push({ id: m.id, tipo, venc: data, dias: diasEntre(hoje, data), chave });
      }
    };
    if (m.vencimentoDesde && passado >= m.vencimentoDesde) juntar("atraso", passado, "atraso");
    const dias = diasEntre(hoje, venc);
    // app fechado no dia do marco: aparece na próxima abertura, com os dias certos.
    // Cada dia mostra um marco só: abrindo no dia do vencimento, vale o "hoje" (os de antes já passaram).
    if (dias === 0) juntar("antes", venc, 0);
    else if (dias === 1) juntar("antes", venc, 1);
    else if (dias > 1 && dias <= DIAS_DO_PRIMEIRO_AVISO) juntar("antes", venc, DIAS_DO_PRIMEIRO_AVISO);
  }
  return lista.sort((a, b) => Number(b.tipo === "atraso") - Number(a.tipo === "atraso") || a.dias - b.dias || a.id - b.id);
}

export function textoDoAviso(monstro, aviso) {
  const nome = monstro.nome.toUpperCase();
  if (aviso.tipo === "atraso") return preencher(textos.passou, { NOME: nome });
  const parcela = monstro.parcelaCentavos || 0;
  const [, mes, dia] = aviso.venc.split("-");
  const modelo = aviso.dias === 0
    ? (parcela ? textos.hoje : textos.hojeSemParcela)
    : aviso.dias === 1
      ? (parcela ? textos.amanha : textos.amanhaSemParcela)
      : (parcela ? textos.emDias : textos.emDiasSemParcela);
  return preencher(modelo, { NOME: nome, N: aviso.dias, VALOR: formatarReais(parcela), "DD/MM": `${dia}/${mes}` });
}

// O que o JÁ PAGUEI entrega ao + GASTO: o monstro, o vencimento quitado e o valor da parcela já preenchido
// (a parcela, ou o que falta pagar se for menor). Sem parcela informada, o valor fica vazio. O campo continua editável.
export function pedidoDePagamento(monstro, aviso, aoFechar) {
  const parcela = monstro.parcelaCentavos || 0;
  return {
    monstroId: monstro.id,
    vencimento: aviso.venc,
    valorCentavos: parcela ? Math.min(parcela, monstro.hp) : 0,
    aoFechar,
  };
}

// Como o valor entra no campo do + GASTO ("150,00", sem o R$).
export const valorNoCampo = (centavos) => formatarReais(centavos).replace("R$ ", "");
