// Contratos (etapa 3.1): contas fixas do mês que NÃO são dívida (faculdade, luz, internet).
// Regras puras, sem DOM e sem banco. Um contrato não tem HP, letra, FÚRIA nem XP próprio e não mexe
// na Dungeon, nos monstros nem na conferência do dia 1º. O pagamento é um gasto comum com 2 campos a mais.
// Fica na store "meta", chave "contratos": [{ id, nome, categoria, vencimentoDia, valorCentavos (0 = varia),
//   criadoEm, vencimentoDesde, avisos: [] }]. O gasto que paga ganha contratoId e contratoVencimento ("AAAA-MM-DD").
import { diasEntre, diaDoJogo } from "./dia.js";
import { lerMeta, gravarMeta, listar } from "./db.js";
import { mesDoDia, CATEGORIAS_SAIDA } from "./ouro.js";
import { vencimentoNoMes, proximoVencimento, vencimentoAnterior, DIAS_DO_PRIMEIRO_AVISO } from "./vencimento.js";
import { formatarReais, lerReais } from "./formato.js";
import { contratos as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";

export const CHAVE_CONTRATOS = "contratos";
export const NOME_MAX = 40;
// Com o vencimento chegando em até 10 dias, o gasto lançado à mão já pode ser o pagamento (B7).
export const DIAS_PARA_PERGUNTAR = 10;

// "Dívidas e parcelas" é monstro e "Outros" não tem Baú próprio: ficam de fora.
export const CATEGORIAS_CONTRATO = CATEGORIAS_SAIDA.filter((c) => c.id !== "dividas" && c.id !== "outros");
export const categoriaDoContrato = (id) => CATEGORIAS_CONTRATO.find((c) => c.id === id) || null;

// ---- Cadastro ----
// Aceita o dia e o valor como o jogador digitou. Devolve { ok, erros: { nome, categoria, dia, valor }, dados }.
// Valor vazio = "varia" (0). Valor escrito tem que ser maior que zero.
export function validarContrato({ nome = "", categoria = "", vencimentoDia = "", valor = "" } = {}) {
  const erros = {};
  const limpo = String(nome).replace(/\s+/g, " ").trim().slice(0, NOME_MAX);
  if (!limpo) erros.nome = textos.faltaNome;
  if (!categoriaDoContrato(categoria)) erros.categoria = textos.categoria;
  const textoDia = String(vencimentoDia).trim();
  const dia = /^\d{1,2}$/.test(textoDia) ? Number(textoDia) : NaN;
  if (!(dia >= 1 && dia <= 31)) erros.dia = textos.diaInvalido;
  const textoValor = String(valor).trim();
  let valorCentavos = 0;
  if (textoValor) {
    const v = lerReais(textoValor);
    if (v === null || !Number.isInteger(v) || v <= 0) erros.valor = textos.valorInvalido;
    else valorCentavos = v;
  }
  const ok = Object.keys(erros).length === 0;
  return { ok, erros, dados: ok ? { nome: limpo, categoria, vencimentoDia: dia, valorCentavos } : null };
}

export const proximoId = (contratos) => contratos.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;

export function criarContrato(dados, hoje, id) {
  return { id, nome: dados.nome, categoria: dados.categoria, vencimentoDia: dados.vencimentoDia, valorCentavos: dados.valorCentavos || 0, criadoEm: hoje, vencimentoDesde: hoje, avisos: [] };
}

// Mudou o dia do vencimento: o que venceu antes de hoje deixa de ser cobrado (vencimentoDesde = hoje).
export function editarContrato(atual, dados, hoje) {
  const mudouODia = dados.vencimentoDia !== atual.vencimentoDia;
  return {
    ...atual,
    nome: dados.nome, categoria: dados.categoria, vencimentoDia: dados.vencimentoDia, valorCentavos: dados.valorCentavos || 0,
    ...(mudouODia ? { vencimentoDesde: hoje } : {}),
  };
}

// Do dia 1 ao 31, e o mais antigo primeiro quando o dia é o mesmo.
export const ordenarContratos = (contratos) => [...contratos].sort((a, b) => a.vencimentoDia - b.vencimentoDia || (a.id || 0) - (b.id || 0));

// ---- Pagamentos ----
// Quais vencimentos os gastos ligados a este contrato quitaram (um por mês, no dia de vencimento de hoje do contrato).
export function vencimentosPagos(contrato, lancamentos = []) {
  const pagos = new Set();
  for (const l of lancamentos) {
    if (l.tipo !== "saida" || l.contratoId !== contrato.id || !l.contratoVencimento) continue;
    pagos.add(vencimentoNoMes(mesDoDia(l.contratoVencimento), contrato.vencimentoDia));
  }
  return pagos;
}

export const vencimentoPago = (contrato, venc, lancamentos) => vencimentosPagos(contrato, lancamentos).has(venc);

// O vencimento que passou (o último antes de hoje) sem pagamento, de vencimentoDesde em diante. Senão null.
export function vencimentoAtrasado(contrato, lancamentos, hoje) {
  const passado = vencimentoAnterior(proximoVencimento(contrato.vencimentoDia, hoje), contrato.vencimentoDia);
  if (passado >= hoje || !contrato.vencimentoDesde || passado < contrato.vencimentoDesde) return null;
  return vencimentoPago(contrato, passado, lancamentos) ? null : passado;
}

// A marca na lista: "atrasado" | "pago" | null. ATRASADO ganha de PAGO.
export function marcaDoContrato(contrato, lancamentos, hoje) {
  if (vencimentoAtrasado(contrato, lancamentos, hoje)) return "atrasado";
  return vencimentoPago(contrato, vencimentoNoMes(mesDoDia(hoje), contrato.vencimentoDia), lancamentos) ? "pago" : null;
}

// O vencimento que um pagamento quitaria agora: o atrasado, se houver; senão o próximo, se vence em até 10 dias.
// { venc, tipo: "atrasado" | "proximo", dias } ou null. Dar limite 0 em "ateDias" ignora o limite dos 10 dias.
export function vencimentoEmAberto(contrato, lancamentos, hoje, ateDias = DIAS_PARA_PERGUNTAR) {
  const atrasado = vencimentoAtrasado(contrato, lancamentos, hoje);
  if (atrasado) return { venc: atrasado, tipo: "atrasado", dias: diasEntre(hoje, atrasado) };
  const venc = proximoVencimento(contrato.vencimentoDia, hoje);
  const dias = diasEntre(hoje, venc);
  if ((ateDias && dias > ateDias) || vencimentoPago(contrato, venc, lancamentos)) return null;
  return { venc, tipo: "proximo", dias };
}

// B7: os contratos da categoria que têm um vencimento em aberto (para a pergunta do + GASTO).
export function contratosEmAberto(contratos, lancamentos, categoria, hoje) {
  return ordenarContratos(contratos)
    .filter((c) => c.categoria === categoria)
    .map((c) => ({ contrato: c, aberto: vencimentoEmAberto(c, lancamentos, hoje) }))
    .filter((x) => x.aberto);
}

// ---- Avisos (mesmos marcos e mesmas chaves dos monstros) ----
// [{ id, tipo: "atraso" | "antes", venc, dias, chave }]. Cada marco aparece uma vez por contrato.
export function avisosPendentes(contratos, lancamentos, hoje) {
  const lista = [];
  for (const c of contratos) {
    const venc = proximoVencimento(c.vencimentoDia, hoje);
    const passado = vencimentoAnterior(venc, c.vencimentoDia);
    const juntar = (tipo, data, marco) => {
      const chave = `${data}:${marco}`;
      if (!(c.avisos || []).includes(chave) && !vencimentoPago(c, data, lancamentos)) {
        lista.push({ id: c.id, tipo, venc: data, dias: diasEntre(hoje, data), chave });
      }
    };
    if (c.vencimentoDesde && passado >= c.vencimentoDesde) juntar("atraso", passado, "atraso");
    const dias = diasEntre(hoje, venc);
    if (dias === 0) juntar("antes", venc, 0);
    else if (dias === 1) juntar("antes", venc, 1);
    else if (dias > 1 && dias <= DIAS_DO_PRIMEIRO_AVISO) juntar("antes", venc, DIAS_DO_PRIMEIRO_AVISO);
  }
  return lista.sort((a, b) => Number(b.tipo === "atraso") - Number(a.tipo === "atraso") || a.dias - b.dias || a.id - b.id);
}

export function textoDoAviso(contrato, aviso) {
  const nome = contrato.nome.toUpperCase();
  const [, mes, dia] = aviso.venc.split("-");
  if (aviso.tipo === "atraso") return preencher(textos.passou, { NOME: nome, "DD/MM": `${dia}/${mes}` });
  const valor = contrato.valorCentavos || 0;
  const modelo = aviso.dias === 0
    ? (valor ? textos.hoje : textos.hojeSemValor)
    : aviso.dias === 1
      ? (valor ? textos.amanha : textos.amanhaSemValor)
      : (valor ? textos.emDias : textos.emDiasSemValor);
  return preencher(modelo, { NOME: nome, N: aviso.dias, VALOR: formatarReais(valor), "DD/MM": `${dia}/${mes}` });
}

// ---- Texto da seção CONTRATOS ----
// { totalCentavos, variam }: a soma de quem tem valor e quantos variam.
export function totalDosContratos(contratos) {
  let totalCentavos = 0, variam = 0;
  for (const c of contratos) { if (c.valorCentavos > 0) totalCentavos += c.valorCentavos; else variam++; }
  return { totalCentavos, variam };
}

// As linhas do topo: "SEUS CONTRATOS: R$ 350,00 POR MÊS" e, embaixo, "+ 1 com valor que varia".
// Se nenhum tem valor, só "2 com valor que varia". Sem contratos: [].
export function linhasDoTopo(contratos) {
  if (!contratos.length) return [];
  const { totalCentavos, variam } = totalDosContratos(contratos);
  if (totalCentavos === 0) return [preencher(textos.soVariam, { N: variam })];
  return [preencher(textos.topo, { VALOR: formatarReais(totalCentavos) }), ...(variam ? [preencher(textos.maisVariam, { N: variam })] : [])];
}

// "vence dia 05 · R$ 250,00" ou "vence dia 05 · valor varia".
export function linhaDoContrato(contrato) {
  return [
    preencher(textos.vence, { DD: String(contrato.vencimentoDia).padStart(2, "0") }),
    contrato.valorCentavos > 0 ? formatarReais(contrato.valorCentavos) : textos.valorVaria,
  ].join(" · ");
}

// O que o JÁ PAGUEI entrega ao + GASTO: o contrato, o vencimento que ele quita e o valor já preenchido (vazio se varia).
export function pedidoDePagamento(contrato, venc, aoFechar) {
  return { contratoId: contrato.id, contratoVencimento: venc, categoria: contrato.categoria, nome: contrato.nome, valorCentavos: contrato.valorCentavos || 0, aoFechar };
}

// ---- Serviço com o banco por parâmetro (os testes rodam sem banco) ----
export function criarServicoContratos(banco) {
  let fila = Promise.resolve(); // gravações em ordem
  const emOrdem = (f) => (fila = fila.then(f, f));
  const ler = async () => (await banco.lerContratos()) || [];
  return {
    ler,
    // { contratos (por dia de vencimento), lancamentos }
    async estado() { return { contratos: ordenarContratos(await ler()), lancamentos: await banco.listarOuro() }; },
    salvar(dados, id = null) {
      return emOrdem(async () => {
        const lista = await ler();
        const hoje = banco.hoje();
        const atual = id === null ? null : lista.find((c) => c.id === id);
        const novo = atual ? editarContrato(atual, dados, hoje) : criarContrato(dados, hoje, proximoId(lista));
        await banco.gravarContratos(atual ? lista.map((c) => (c.id === id ? novo : c)) : [...lista, novo]);
        return novo;
      });
    },
    apagar(id) {
      return emOrdem(async () => { await banco.gravarContratos((await ler()).filter((c) => c.id !== id)); });
    },
    async avisosPendentes() { return avisosPendentes(await ler(), await banco.listarOuro(), banco.hoje()); },
    // Marca como vistos os marcos que estavam na tela: [{ id, chave }].
    avisosVistos(vistos) {
      return emOrdem(async () => {
        const lista = await ler();
        const novos = lista.map((c) => {
          const chaves = vistos.filter((v) => v.id === c.id).map((v) => v.chave);
          return chaves.length ? { ...c, avisos: [...new Set([...(c.avisos || []), ...chaves])].slice(-8) } : c;
        });
        await banco.gravarContratos(novos);
      });
    },
  };
}

export const servicoContratos = criarServicoContratos({
  lerContratos: () => lerMeta(CHAVE_CONTRATOS),
  gravarContratos: (lista) => gravarMeta(CHAVE_CONTRATOS, lista),
  listarOuro: () => listar("ouro"),
  hoje: () => diaDoJogo(),
});
