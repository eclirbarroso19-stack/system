// Aviso de vencimento dos monstros (ajuste 2.5.1): tela cheia, um de cada vez.
// Só existe com o app aberto (sem notificação do celular, decisão da v1).
import { el, botao, mensagemSistema, levelUp } from "./ui.js";
import { lerMeta, gravarMeta } from "./nucleo/db.js";
import { lerCacador } from "./nucleo/cacador.js";
import { servicoDungeon } from "./nucleo/dungeon.js";
import { textoDoAviso } from "./nucleo/vencimento.js";
import { rotaAceitaAviso } from "./nucleo/backup.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { celebrar } from "./monstros-ui.js";
import { mensagens, preencher } from "./textos.js";
import { vencimento as textos } from "./textos-v2.js";

export const CHAVE_DIA_DOS_AVISOS = "avisosVencimentoDia"; // dia em que a fila foi até o fim

let ocupado = false; // há um aviso na tela (ou o + GASTO aberto por ele)
let tela = null;
let pagamentoPedido = null;

// O JÁ PAGUEI pede o + GASTO; a tela OURO atende.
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
    pagamentoPedido = {
      monstroId: monstro.id, vencimento: aviso.venc,
      valorCentavos: Math.min(monstro.parcelaCentavos || 0, monstro.hp), aoFechar: proximo,
    };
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

async function proximoDaFila() {
  const [aviso] = await servicoDungeon.avisosDeVencimento();
  const monstro = aviso && (await servicoDungeon.estado()).monstros.find((m) => m.id === aviso.id);
  if (!monstro) {
    await gravarMeta(CHAVE_DIA_DOS_AVISOS, diaDoJogo());
    ocupado = false;
    return;
  }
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
