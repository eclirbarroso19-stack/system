// Aviso de vencimento dos monstros (ajuste 2.5.1): tela cheia, um de cada vez. Depois deles, os Contratos (etapa 3.1):
// todos juntos numa tela só, cada um com a frase e o JÁ PAGUEI, e um FECHAR no fim.
// Só existe com o app aberto (sem notificação do celular, decisão da v1).
import { el, botao, mensagemSistema, levelUp } from "./ui.js";
import { lerMeta, gravarMeta } from "./nucleo/db.js";
import { lerCacador } from "./nucleo/cacador.js";
import { servicoDungeon } from "./nucleo/dungeon.js";
import { textoDoAviso, pedidoDePagamento } from "./nucleo/vencimento.js";
import { servicoContratos, textoDoAviso as textoDoAvisoContrato, pedidoDePagamento as pedidoDeContrato } from "./nucleo/contratos.js";
import { telaDosContratos } from "./contratos-ui.js";
import { rotaAceitaAviso } from "./nucleo/backup.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { celebrar } from "./monstros-ui.js";
import { mensagens, preencher } from "./textos.js";
import { vencimento as textos } from "./textos-v2.js";

export const CHAVE_DIA_DOS_AVISOS = "avisosVencimentoDia"; // dia em que a fila foi até o fim

let ocupado = false; // há um aviso na tela (ou o + GASTO aberto por ele)
let tela = null;
let pagamentoPedido = null;

// O JÁ PAGUEI pede o + GASTO; a tela OURO atende. Vale para monstros ({ monstroId, vencimento }) e contratos ({ contratoId, contratoVencimento }).
export function pegarPagamento() {
  const pedido = pagamentoPedido;
  pagamentoPedido = null;
  return pedido;
}

const redesenharTela = () => window.dispatchEvent(new Event("hashchange"));

function abrirTela(monstro, aviso, proximo) {
  const sair = async (depois) => {
    tela.remove();
    tela = null;
    await servicoDungeon.avisoVisto(monstro.id, aviso.chave);
    await depois();
  };
  const jaPaguei = botao(textos.jaPaguei, "primario", () => sair(() => {
    pagamentoPedido = pedidoDePagamento(monstro, aviso, proximo);
    if (location.hash.startsWith("#ouro")) redesenharTela();
    else location.hash = "#ouro";
  }));
  const outro = aviso.tipo === "atraso"
    ? botao(textos.aindaNao, "perigo", () => sair(async () => {
      const r = await servicoDungeon.naoPaguei(monstro.id);
      if (location.hash.startsWith("#ouro")) redesenharTela();
      proximo();
      if (r) { // a conquista (se houver) fica por cima do próximo aviso
        celebrar("🏆", r.mensagens);
        for (const n of r.subiuPara) levelUp(n, preencher(mensagens.levelUp, { N: n }));
      }
    }))
    : botao(textos.fechar, "fantasma", () => sair(proximo));
  tela = el("div", { class: "levelup aviso-venc", role: "alertdialog" }, [
    el("div", { class: "conquista-icone", texto: "👹" }),
    mensagemSistema(textoDoAviso(monstro, aviso)),
    el("div", { class: "aviso-venc-botoes" }, [jaPaguei, outro]),
  ]);
  document.body.append(tela);
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

async function terminarFila() {
  await gravarMeta(CHAVE_DIA_DOS_AVISOS, diaDoJogo());
  ocupado = false;
}

// Os contratos que faltam, todos juntos. Sem nenhum, a fila termina. FECHAR marca como vistos os que estavam na tela.
async function telaDeContratos() {
  const avisos = await servicoContratos.avisosPendentes();
  const { contratos } = avisos.length ? await servicoContratos.estado() : { contratos: [] };
  if (!avisos.length || !avisos.some((a) => contratos.some((c) => c.id === a.id))) return terminarFila();
  const sair = async (depois) => {
    tela.remove();
    tela = null;
    await depois();
  };
  tela = telaDosContratos(avisos, contratos, textoDoAvisoContrato, {
    aoPagar: (contrato, aviso) => sair(async () => {
      pagamentoPedido = pedidoDeContrato(contrato, aviso.venc, telaDeContratos); // depois do + GASTO a tela volta com os que faltam
      if (location.hash.startsWith("#ouro")) redesenharTela();
      else location.hash = "#ouro";
    }),
    aoFechar: () => sair(async () => {
      await servicoContratos.avisosVistos(avisos.map(({ id, chave }) => ({ id, chave })));
      await terminarFila();
    }),
  });
  tela.hidden = !rotaAceitaAviso(location.hash);
  document.body.append(tela);
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

async function proximoDaFila() {
  const [aviso] = await servicoDungeon.avisosDeVencimento();
  const monstro = aviso && (await servicoDungeon.estado()).monstros.find((m) => m.id === aviso.id);
  if (!monstro) return telaDeContratos(); // primeiro os monstros, um por um; depois os contratos
  abrirTela(monstro, aviso, proximoDaFila);
}

// Chamada na abertura, ao voltar do segundo plano e ao trocar de tela. Depois que a fila do dia
// termina, só volta no dia do jogo seguinte. Fica de fora do Teste do Despertar e do Espelho.
export async function mostrarAvisosDeVencimento() {
  if (tela) { tela.hidden = !rotaAceitaAviso(location.hash); return; }
  if (ocupado || !rotaAceitaAviso(location.hash)) return;
  ocupado = true;
  try {
    if (!(await lerCacador()) || (await lerMeta(CHAVE_DIA_DOS_AVISOS)) === diaDoJogo()) {
      ocupado = false;
      return;
    }
    await proximoDaFila();
  } catch (erro) {
    ocupado = false;
    throw erro;
  }
}
