// Inicia o app: rotas por hash, menu e service worker.
import { montarNovaVersao } from "./atualizacao.js";
import { aoAbrir } from "./abertura.js";
import { emModoTeste } from "./nucleo/db.js";
import { lerCacador } from "./nucleo/cacador.js";
import { abrirDia } from "./nucleo/diario.js";
import { mostrarViradaSePendente } from "./baus-ui.js";
import { mostrarAvisosDeVencimento } from "./vencimento-ui.js";
import { abrirRelatorioSePendente, irParaRelatorioPendente } from "./relatorio-ui.js";
import { textoFaixaTeste } from "./nucleo/dia.js";
import { migrarAparelho } from "./nucleo/migracoes.js";
import { servicoFofa } from "./nucleo/fofa.js";
import { iniciarInstalacao } from "./instalacao.js";

import { iniciarErros, mostrarErro } from "./erros.js";

iniciarErros(); // erros globais viram [ERRO DO SISTEMA: ...]
iniciarInstalacao(); // captura beforeinstallprompt cedo, antes de abrir Ajustes

const ROTAS = ["missoes", "status", "ouro", "corpo", "mente", "ajustes", "despertar", "teste", "espelho", "relatorio"];
const PADRAO = "missoes";
const tela = document.getElementById("tela");

// "#despertar/refazer" -> { rota: "despertar", arg: "refazer" }
function rotaAtual() {
  const [r, arg] = location.hash.replace("#", "").split("/");
  return { rota: ROTAS.includes(r) ? r : PADRAO, arg };
}

async function mostrar() {
  let { rota, arg } = rotaAtual();
  try {
    // Sem caçador: o app abre sempre no Despertar, com o menu escondido.
    const existe = !!(await lerCacador());
    if (!existe) {
      rota = "despertar";
      arg = undefined;
    } else if (rota === "despertar" && arg !== "refazer") {
      rota = PADRAO;
    }
    document.body.classList.toggle("sem-menu", rota === "despertar" || rota === "teste" || rota === "espelho");

    const aba = rota === "relatorio" ? "ouro" : rota; // o relatório mora no OURO
    document.querySelectorAll("[data-rota]").forEach((a) => a.classList.toggle("ativo", a.dataset.rota === aba));
    document.getElementById("engrenagem").classList.toggle("ativo", rota === "ajustes");

    const modulo = await import(`./telas/${rota}.js`);
    tela.style.animation = "none";
    void tela.offsetWidth; // reinicia a animação de entrada
    tela.style.animation = "";
    await modulo.montar(tela, arg);
    window.scrollTo(0, 0);
  } catch (erro) {
    tela.textContent = "[ERRO AO CARREGAR A TELA]";
    mostrarErro(erro, "tela " + rota);
  }
}

if (emModoTeste()) {
  document.body.classList.add("modo-teste");
  const faixa = document.createElement("div");
  faixa.className = "faixa-teste";
  faixa.textContent = textoFaixaTeste();
  document.body.prepend(faixa);
  // A data simulada pode mudar (AVANÇAR 1 DIA, ou outra aba): reescreve o banner.
  const atualizarFaixa = () => { faixa.textContent = textoFaixaTeste(); };
  window.addEventListener("hashchange", atualizarFaixa);
  document.addEventListener("visibilitychange", atualizarFaixa);
  window.addEventListener("focus", atualizarFaixa);
}

// Os dados do aparelho são migrados antes de qualquer tela ler o banco.
// Se falhar, nada muda no banco (transação única) e o erro aparece na tela.
await migrarAparelho().catch((erro) => mostrarErro(erro, "migração dos dados"));
await servicoFofa.atualizar().catch((erro) => mostrarErro(erro, "atualização da FOFA"));

const avisarVencimentos = () => mostrarAvisosDeVencimento().catch((erro) => mostrarErro(erro, "aviso de vencimento"));
const fecharOMes = () => abrirRelatorioSePendente().catch((erro) => mostrarErro(erro, "relatório do mês"));

// Uma tela por vez: se a rota muda enquanto outra ainda está montando, a nova espera.
let telas = Promise.resolve();
const navegar = () => (telas = telas.then(mostrar));

window.addEventListener("hashchange", navegar);
window.addEventListener("hashchange", avisarVencimentos); // saindo do Teste ou do Espelho
window.addEventListener("hashchange", () => irParaRelatorioPendente().catch(() => {})); // idem

// Ao voltar do segundo plano: avalia dias que viraram e redesenha as Missões.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) return;
  await abrirDia().catch(() => {});
  if (rotaAtual().rota === "missoes") await navegar();
  await mostrarViradaSePendente().catch((erro) => mostrarErro(erro, "virada do mês"));
  await fecharOMes();
  await avisarVencimentos();
});
// A primeira tela monta antes das tarefas da abertura (as duas mexem no XP).
navegar().then(aoAbrir).then(fecharOMes).then(avisarVencimentos);

if ("serviceWorker" in navigator) {
  montarNovaVersao();
}
