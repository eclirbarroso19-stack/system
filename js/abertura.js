// Tarefas de toda abertura do app: persistência, meta e lembrete de backup.
import { lerMeta, gravarMeta } from "./nucleo/db.js";
import { dataLegivel, lerEstadoBackup, deveLembrarBackup, marcarLembreteMostrado, avisoForaDasRotas } from "./nucleo/backup.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { mensagens } from "./textos.js";
import { botao, el } from "./ui.js";
import { fazerBackup } from "./backup-ui.js";
import { mostrarViradaSePendente } from "./baus-ui.js";

// Some no Teste do Despertar e no Espelho e aparece ao sair deles.
function mostrarLembreteDeBackup(dia) {
  const fechar = () => { window.removeEventListener("hashchange", conferir); aviso.remove(); };
  const aviso = el("div", { class: "toast" }, [
    el("span", { class: "msg-sistema", texto: mensagens.sexta }),
    botao("FAZER BACKUP", "primario", async () => { fechar(); await fazerBackup(); }),
    botao("Depois", "fantasma", () => fechar()),
  ]);
  const atualizar = avisoForaDasRotas({
    mostrar: () => document.body.append(aviso),
    esconder: () => aviso.remove(),
    aoMostrarPrimeira: () => marcarLembreteMostrado(dia),
  });
  const conferir = () => atualizar(location.hash);
  window.addEventListener("hashchange", conferir);
  conferir();
}

export async function aoAbrir() {
  try {
    const primeira = (await lerMeta("instaladoEm")) === undefined;
    if (primeira) {
      if (navigator.storage && navigator.storage.persist) await navigator.storage.persist().catch(() => {});
      await gravarMeta("instaladoEm", dataLegivel());
    }
    await gravarMeta("ultimaAbertura", dataLegivel());

    await mostrarViradaSePendente(); // mês novo com sobra: para onde vai o tesouro?

    const dia = diaDoJogo();
    const estado = await lerEstadoBackup();
    if (deveLembrarBackup({ dia, ...estado })) {
      mostrarLembreteDeBackup(dia);
    }
  } catch (erro) {
    console.error("Erro na abertura:", erro);
  }
}
