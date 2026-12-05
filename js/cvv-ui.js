// Botão do CVV 188 e a explicação que ele abre. Usado na tela MENTE e no Teste do Despertar.
import { el, modal } from "./ui.js";
import { avisos, cvv } from "./textos.js";

export function abrirCvv({ calmo = false } = {}) {
  modal({
    titulo: cvv.titulo,
    conteudo: cvv.texto,
    botoes: [
      { rotulo: cvv.fechar, tipo: "fantasma" },
      { rotulo: cvv.ligar, tipo: calmo ? "primario" : "perigo", href: avisos.cvvTel },
    ],
  });
}

// calmo: dentro do teste, sem vermelho e parado no fluxo da tela (na MENTE ele flutua).
export function botaoCvv({ calmo = false } = {}) {
  const b = el("button", { class: calmo ? "cvv-calmo" : "cvv", type: "button", "aria-haspopup": "dialog", texto: cvv.botao });
  b.addEventListener("click", () => abrirCvv({ calmo }));
  return b;
}
