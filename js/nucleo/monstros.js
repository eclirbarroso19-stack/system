// Monstros das dívidas (Livro 7.1; textos-v2.md, etapa 2.5). Regras puras, sem DOM e sem banco.
// Cada dívida é um monstro: HP = quanto falta pagar, em centavos. Juros = % ao mês (null = não sei).
import { tiposMonstro, monstros as textos } from "../textos-v2.js";
import { preencher } from "../textos.js";
import { mesDoDia } from "./ouro.js";

export const TIPOS_MONSTRO = Object.keys(tiposMonstro);
export const MODOS = ["bolaDeNeve", "avalanche"];

// Livro 3.1: conquistas do Ouro. Eventos únicos, fora do limite de 300 XP por dia.
export const XP_CONQUISTAS_OURO = {
  monstro: { xp: 50, cristais: 5 },
  guardiao: { xp: 50, cristais: 5 },
  cheia: { xp: 150, cristais: 15 },
  andar: { xp: 200, cristais: 20 },
};
// Fica gravado em eventos.tipo: é o que impede pagar a mesma conquista duas vezes.
export const idConquista = (tipo, ref) => `conquista:${tipo}:${ref}`;

// O rank vem do tamanho: E até R$ 200 · D até 500 · C até 2.000 · B até 5.000 · A até 20.000 · S acima.
export function rankDoMonstro(centavos) {
  if (centavos <= 20000) return "E";
  if (centavos <= 50000) return "D";
  if (centavos <= 200000) return "C";
  if (centavos <= 500000) return "B";
  if (centavos <= 2000000) return "A";
  return "S";
}

export const vivo = (m) => m.hp > 0;
const sabeJuros = (m) => typeof m.juros === "number";
const empate = (a, b) => Number(b.atrasada) - Number(a.atrasada) || (a.id || 0) - (b.id || 0);

// Só os vivos. O primeiro é o ALVO.
// bolaDeNeve: menor HP primeiro. avalanche: maior juro primeiro ("não sei" vai para o fim).
export function filaDeAtaque(monstros, modo = "bolaDeNeve") {
  const porHp = (a, b) => a.hp - b.hp || empate(a, b);
  const porJuros = (a, b) => (sabeJuros(b) ? b.juros : -1) - (sabeJuros(a) ? a.juros : -1) || porHp(a, b);
  return monstros.filter(vivo).sort(modo === "avalanche" ? porJuros : porHp);
}

// Mês a mês: juros sobre cada dívida, a parcela mínima em todas e o resto no alvo.
// Devolve { juros, meses } ou null se as dívidas não terminam em 50 anos.
function simular(monstros, pagamentoMensal, modo) {
  let lista = monstros.filter(vivo).map((m) => ({ ...m }));
  let juros = 0;
  for (let mes = 1; mes <= 600; mes++) {
    for (const m of lista) {
      const j = Math.round((m.hp * m.juros) / 100);
      m.hp += j;
      juros += j;
    }
    let sobra = pagamentoMensal;
    const pagar = (m, ate) => {
      const v = Math.min(ate, m.hp, sobra);
      m.hp -= v;
      sobra -= v;
    };
    const fila = filaDeAtaque(lista, modo);
    for (const m of fila) pagar(m, m.parcelaCentavos || 0);
    for (const m of fila) pagar(m, m.hp);
    lista = lista.filter(vivo);
    if (!lista.length) return { juros, meses: mes };
    if (!Number.isSafeInteger(juros)) return null;
  }
  return null;
}

// Quanto de juros cada ordem paga. null se algum juro é "não sei" ou se a conta não termina.
export function diferencaAvalanche(monstros, pagamentoMensal) {
  const vivos = monstros.filter(vivo);
  if (!vivos.length || !vivos.every(sabeJuros) || !(pagamentoMensal > 0)) return null;
  const neve = simular(vivos, pagamentoMensal, "bolaDeNeve");
  const avalanche = simular(vivos, pagamentoMensal, "avalanche");
  if (!neve || !avalanche) return null;
  return { bolaDeNeve: neve.juros, avalanche: avalanche.juros, economia: neve.juros - avalanche.juros };
}

export const todosComJuros = (monstros) => monstros.filter(vivo).every(sabeJuros);
export const somaDasParcelas = (monstros) => monstros.filter(vivo).reduce((s, m) => s + (m.parcelaCentavos || 0), 0);

// Um golpe. O HP nunca fica negativo.
export function atacar(monstro, centavos) {
  const hp = Math.max(0, monstro.hp - Math.max(0, centavos));
  return { hp, derrotado: monstro.hp > 0 && hp === 0 };
}

// Muda o HP e cuida da data da derrota (o monstro pode voltar se um lançamento for apagado).
export function comHp(monstro, hp, hoje) {
  const novo = Math.max(0, hp);
  return { ...monstro, hp: novo, hpMaximo: Math.max(monstro.hpMaximo || 0, novo), derrotadoEm: novo ? null : monstro.derrotadoEm || hoje };
}

// "12,5" -> 12.5 · vazio -> null (não sei) · inválido -> undefined
export function lerJuros(texto) {
  const t = String(texto ?? "").replace("%", "").trim();
  if (!t) return null;
  return /^\d{1,3}([.,]\d{1,2})?$/.test(t) ? Number(t.replace(",", ".")) : undefined;
}

// "10" -> 10 · vazio -> null (sem aviso) · fora de 1 a 31 -> undefined
export function lerDiaVencimento(texto) {
  const t = String(texto ?? "").trim();
  if (!t) return null;
  return /^\d{1,2}$/.test(t) && Number(t) >= 1 && Number(t) <= 31 ? Number(t) : undefined;
}

function validar({ nome, tipo, hp, parcelaCentavos, juros, vencimentoDia = null }, { aceitaZero = false } = {}) {
  if (!String(nome || "").trim()) throw new Error(textos.faltaNome);
  if (!TIPOS_MONSTRO.includes(tipo)) throw new Error("Tipo inválido.");
  if (!Number.isInteger(hp) || hp < (aceitaZero ? 0 : 1)) throw new Error(textos.valorInvalido);
  if (!Number.isInteger(parcelaCentavos) || parcelaCentavos < 0) throw new Error(textos.parcelaInvalida);
  if (juros !== null && !(typeof juros === "number" && juros >= 0)) throw new Error(textos.jurosInvalidos);
  if (vencimentoDia !== null && !(Number.isInteger(vencimentoDia) && vencimentoDia >= 1 && vencimentoDia <= 31)) throw new Error(textos.diaVencimentoInvalido);
}

export function criarMonstro({ nome, tipo, hp, parcelaCentavos = 0, juros = null, atrasada = false, vencimentoDia = null }, dia, quando) {
  validar({ nome, tipo, hp, parcelaCentavos, juros, vencimentoDia });
  return {
    nome: nome.trim(), tipo, hp, hpMaximo: hp, parcelaCentavos, juros, atrasada: !!atrasada,
    criadoEm: dia, quando, conferidoMes: mesDoDia(dia), derrotadoEm: null,
    ...(vencimentoDia ? { vencimentoDia, vencimentoDesde: dia } : {}),
  };
}

// Edição pela tela. HP 0 derrota. Marcar em dia fica registrado (emDiaEm).
export function editarMonstro(atual, mudancas, hoje) {
  const dados = { ...atual, ...mudancas };
  validar(dados, { aceitaZero: true });
  // correção de cadastro (nunca apanhou): o máximo acompanha o valor certo
  const intacto = atual.hpMaximo === atual.hp && dados.hp > 0;
  const novo = comHp({ ...dados, nome: dados.nome.trim(), atrasada: !!dados.atrasada, hpMaximo: intacto ? dados.hp : atual.hpMaximo }, dados.hp, hoje);
  if (atual.atrasada && !novo.atrasada) novo.emDiaEm = hoje;
  if (novo.atrasada) delete novo.emDiaEm;
  if ("vencimentoDia" in mudancas && mudancas.vencimentoDia !== (atual.vencimentoDia ?? null)) {
    if (mudancas.vencimentoDia) novo.vencimentoDesde = hoje; // o que venceu antes não é cobrado
    else { delete novo.vencimentoDia; delete novo.vencimentoDesde; }
  }
  novo.conferidoMes = mesDoDia(hoje);
  return novo;
}

export const atrasados = (monstros) => monstros.filter((m) => vivo(m) && m.atrasada);

// Condição do Andar 1: true, false ou null (não dá para saber). No dia do cadastro o andar espera,
// para a primeira dívida lançada não concluir o andar antes de as outras entrarem.
export function dividasEmDia(monstros, hoje) {
  if (!monstros.length) return null;
  if (atrasados(monstros).length) return false;
  if (!monstros.some(vivo)) return true;
  return monstros.some((m) => m.criadoEm < hoje || m.emDiaEm) ? true : null;
}

// No dia 1º (e até conferir): os vivos que ainda não tiveram o HP conferido neste mês.
export const monstrosAConferir = (monstros, ym) => monstros.filter((m) => vivo(m) && (m.conferidoMes || mesDoDia(m.criadoEm)) < ym);

export const msgDerrotado = (m) => preencher(textos.derrotado, { NOME: m.nome.toUpperCase() });
export const msgProximo = (m) => preencher(textos.proximo, { "PRÓXIMO": m.nome.toUpperCase() });
export const msgPremio = (xp, cristais) => preencher(textos.premio, { XP: xp, CRISTAIS: cristais });
