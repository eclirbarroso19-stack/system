// Espelho do Dinheiro: 8 cenas, a pergunta do Pé-de-Meia e o resultado.
// Privacidade: nenhuma resposta vai para console ou log; só IndexedDB e backup.
import { el, botao, barra, mensagemSistema, cartaNeon } from "../ui.js";
import { avisos, preencher } from "../textos.js";
import { espelho as t, fofa as textosFofa, roteirosDinheiro, perfisBaus } from "../textos-v2.js";
import { CENAS_ESPELHO, ESCALA_ESPELHO, PERFIS_BAUS, espelhoDisponivel, proximaCena, servicoEspelho } from "../nucleo/espelho.js";
import { VILOES } from "../nucleo/fofa.js";
import { cartaVilao } from "../fofa-ui.js";
import { lerCacador } from "../nucleo/cacador.js";

const titulo = () => el("h2", { class: "pergunta-area", texto: `💰 ${t.cartao}` });
const aviso = () => el("p", { class: "aviso", texto: avisos.financas });
const linha = (texto, classe = "") => el("p", { class: `carta-linha ${classe}`.trim(), texto });

// Vilão financeiro que não é o pessoal (Finanças não é a área mais fraca): carta sem missão.
function cartaVilaoFinanceiro(id) {
  const v = VILOES[id];
  return cartaNeon({
    icone: "👹", titulo: t.vilaoFinanceiro, legenda: textosFofa.legendas.viloes, cor: "var(--perigo)",
    linhas: [
      el("p", { class: "vilao-nome", texto: v.nome }),
      linha(t.viloes[id], "secundaria"),
      linha(preencher(textosFofa.comoEnfraquecer, { "MISSÃO": v.missao }), "forte"),
    ],
  });
}

const cartaArmaVigilante = () => cartaNeon({
  icone: "⚔️", titulo: textosFofa.armas, legenda: textosFofa.legendas.armas, cor: "var(--azul)",
  linhas: [linha(`💰 ${preencher(textosFofa.melhorArma, { "TÍTULO": t.armaVigilante })}`, "forte")],
});

// O perfil sugerido e os outros 3, para trocar. aoTrocar(perfil) atualiza a mensagem do topo.
function escolhaDePerfil(sugerido, aoTrocar) {
  const caixa = el("div", { class: "cartao" });
  const desenhar = (marcado) => caixa.replaceChildren(
    el("h2", { class: "subtitulo-azul", texto: t.perfil }),
    el("div", { class: "opcoes" }, PERFIS_BAUS.map((id) => {
      const rotulo = id === sugerido ? `${perfisBaus[id]} (${t.sugerido})` : perfisBaus[id];
      const b = botao(rotulo, id === marcado ? "primario" : "", async () => {
        await servicoEspelho.escolherPerfil(id);
        desenhar(id);
        aoTrocar(id);
      });
      b.classList.add("opcao");
      b.setAttribute("aria-pressed", String(id === marcado));
      return b;
    })),
  );
  desenhar(sugerido);
  return caixa;
}

export function telaResultado({ registro, cacador }) {
  const r = registro.resultado;
  const textoFinal = (perfil) => preencher(t.fechamento, {
    ROTEIRO: roteirosDinheiro[r.roteiro].toUpperCase(), PERFIL: perfisBaus[perfil].toUpperCase(),
  });
  const fechamento = el("div", {}, [mensagemSistema(textoFinal(r.perfilSugerido), { digitar: true })]);
  const vilao = !r.vilao ? []
    : cacador.vilao?.id === r.vilao ? [cartaVilao(cacador, { extra: t.viloes[r.vilao] })] : [cartaVilaoFinanceiro(r.vilao)];
  return [
    titulo(),
    fechamento,
    ...vilao,
    ...(r.armaVigilante ? [cartaArmaVigilante()] : []),
    ...(r.avisoPrudencia ? [el("p", { class: "aviso", texto: `⚠ ${t.avisoPrudencia}` })] : []),
    el("div", { class: "cartao destaque-noite" }, [
      el("h2", { class: "subtitulo-azul", texto: t.compromisso }),
      el("p", { class: "compromisso", texto: cacador.compromissoOuro }),
    ]),
    escolhaDePerfil(r.perfilSugerido, (id) => fechamento.replaceChildren(mensagemSistema(textoFinal(id)))),
    aviso(),
    el("div", { class: "grupo-botoes" }, [botao(t.entrar, "primario", () => { location.hash = "#ouro"; })]),
  ];
}

export async function montar(elemento, arg) {
  const cacador = await lerCacador();
  const inicial = await servicoEspelho.carregar();
  if (!espelhoDisponivel(cacador) || (!inicial && cacador.espelho && arg !== "refazer")) { location.replace("#ouro"); return; }

  const mostrar = (...filhos) => { elemento.replaceChildren(...filhos); window.scrollTo(0, 0); };
  const pausar = () => botao(t.pausar, "fantasma", () => { location.hash = "#ouro"; });

  function abertura(registro) {
    mostrar(
      titulo(),
      mensagemSistema(t.abertura, { digitar: true }),
      el("div", { class: "grupo-botoes" }, [pausar(), botao(registro ? t.continuar : t.comecar, "primario", () => cena(0, registro))]),
      aviso(),
    );
  }

  function cena(i, registro) {
    const dados = CENAS_ESPELHO[i];
    let gravando = false;
    const opcoes = ESCALA_ESPELHO.map((texto, valor) => {
      const b = botao(texto, registro?.respostas[i] === valor ? "primario" : "", async () => {
        if (gravando) return; // toque duplo não responde duas vezes
        gravando = true;
        try {
          const novo = await servicoEspelho.responder(i, valor); // gravado na hora
          if (!novo) location.replace("#ouro");
          else if (i + 1 < CENAS_ESPELHO.length) cena(i + 1, novo);
          else pergunta(novo);
        } finally {
          gravando = false;
        }
      });
      b.classList.add("opcao");
      return b;
    });
    mostrar(
      titulo(),
      el("div", { class: "progresso" }, [el("span", { texto: `${i + 1}/${CENAS_ESPELHO.length}` }), barra(i + 1, CENAS_ESPELHO.length, "xp")]),
      el("h3", { class: "desafio-titulo", texto: dados.titulo }),
      el("p", { class: "pergunta", texto: `"${dados.frase}"` }),
      el("div", { class: "opcoes" }, opcoes),
      el("div", { class: "grupo-botoes" }, [
        botao(t.voltar, "fantasma", () => (i === 0 ? abertura(registro) : cena(i - 1, registro))),
        pausar(),
      ]),
      aviso(),
    );
  }

  function pergunta(registro) {
    let gravando = false;
    const responder = (recebe) => async () => {
      if (gravando) return;
      gravando = true;
      try {
        const r = await servicoEspelho.concluir(recebe);
        if (!r) location.replace("#ouro");
        else mostrar(...telaResultado(r));
      } finally {
        gravando = false;
      }
    };
    mostrar(
      titulo(),
      el("p", { class: "pergunta", texto: t.perguntaPeDeMeia }),
      el("div", { class: "grupo-botoes" }, [botao(t.sim, "", responder(true)), botao(t.nao, "", responder(false))]),
      el("div", { class: "grupo-botoes" }, [botao(t.voltar, "fantasma", () => cena(CENAS_ESPELHO.length - 1, registro)), pausar()]),
      aviso(),
    );
  }

  if (!inicial) abertura(null);
  else if (proximaCena(inicial) < CENAS_ESPELHO.length) cena(proximaCena(inicial), inicial);
  else pergunta(inicial);
}
