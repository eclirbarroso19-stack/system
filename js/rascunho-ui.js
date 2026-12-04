// Liga um campo de texto ao rascunho automático.
import { el } from "./ui.js";
import { rascunhos } from "./nucleo/rascunho.js";
import { rascunhoRecuperado } from "./textos.js";

// Ao sair do app ou minimizar, grava sem esperar a pausa.
document.addEventListener("visibilitychange", () => { if (document.hidden) rascunhos.gravarTudo(); });
window.addEventListener("pagehide", () => { rascunhos.gravarTudo(); });

export function avisoRascunho() {
  return el("p", { class: "aviso", role: "status", texto: rascunhoRecuperado });
}

// Um ligador por abertura de tela (ou de janela). ligar(campo, chave) põe o texto de volta no campo
// e devolve true se ele veio de um rascunho que já existia quando a tela foi aberta.
export function criarLigador() {
  const jaExistia = new Map(); // redesenhar a tela enquanto se digita não conta como "recuperado"
  return async function ligar(campo, chave) {
    const base = campo.value;
    const texto = await rascunhos.recuperar(chave);
    if (!jaExistia.has(chave)) jaExistia.set(chave, texto !== null);
    if (texto !== null) campo.value = texto;
    campo.addEventListener("input", () => rascunhos.digitar(chave, campo.value, base));
    return texto !== null && jaExistia.get(chave);
  };
}
