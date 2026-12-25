// Teste do Despertar completo: 7 portais, 1 desafio por tela, com pausa e retomada.
// Privacidade: nenhuma resposta vai para console ou log; só IndexedDB e backup.
import { el, botao, barra, mensagemSistema, mensagemComMaestria } from "../ui.js";
import { botaoCvv } from "../cvv-ui.js";
import { avisos, mensagens, perguntasDespertar, preencher } from "../textos.js";
import { portaisTeste, testeCompleto as t, fofa as textosFofa } from "../textos-v2.js";
import { PORTAIS, DESAFIOS_POR_PORTAL, servicoTeste, estadoDoTeste, notaDoPortal, precisaCuidado, reavaliacaoDisponivel } from "../nucleo/teste.js";
import { AREAS } from "../nucleo/regras.js";
import { diaDoJogo } from "../nucleo/dia.js";
import { lerCacador } from "../nucleo/cacador.js";
import { radar } from "../radar.js";
import { criarLigador } from "../rascunho-ui.js";
import { cartaArmas, cartaBrechas, cartaPortais, cartaViloes, cartaVilao, cartaEvolucao, mensagemDerrota, emSequencia, passoInimigo } from "../fofa-ui.js";
import { servicoFofa } from "../nucleo/fofa.js";

const dadosArea = (area) => perguntasDespertar.find((p) => p.area === area);

const tituloArea = (area) => el("h2", { class: "pergunta-area", texto: `${dadosArea(area).emoji} ${dadosArea(area).nome}` });

// Avisos obrigatórios das telas de emoções (Livro 13).
const apoio = () => el("div", { class: "apoio" }, [el("p", { class: "aviso", texto: avisos.emocoes }), botaoCvv({ calmo: true })]);

const apoioSe = (area) => (area === "mente" ? [apoio()] : []);

export async function montar(elemento, arg) {
  // "#teste/resultado": o mapa de quem concluiu o teste antes da FOFA existir.
  if (arg === "resultado") {
    await servicoFofa.garantir();
    const c = await lerCacador();
    if (!c.fofa) { location.replace("#status"); return; }
    elemento.replaceChildren(...montarResultado({ cacador: c }));
    return;
  }
  const cacador = await lerCacador();
  const inicial = await servicoTeste.carregar();
  if (!inicial.registro && cacador.testeCompleto && !reavaliacaoDisponivel(cacador, diaDoJogo())) { location.replace("#status"); return; }

  const mostrar = (...filhos) => { elemento.replaceChildren(...filhos); window.scrollTo(0, 0); };
  const pausar = () => botao(t.pausar, "fantasma", () => { location.hash = "#status"; });

  function retomada({ registro, estado }) {
    const area = PORTAIS[estado.portalAtual];
    mostrar(
      mensagemSistema(preencher(t.emAndamento, { N: estado.portalAtual + 1, D: estado.desafioAtual + 1 })),
      el("div", { class: "opcoes" }, [
        botao(t.continuarDeOndeParei, "primario", () => {
          if (registro.portais[area]) desafio(estado.portalAtual, estado.desafioAtual, registro);
          else abertura(estado.portalAtual, registro);
        }),
        botao(t.recomecarPortal, "", async () => abertura(estado.portalAtual, await servicoTeste.recomecarPortal())),
        pausar(),
      ]),
      ...apoioSe(area),
    );
  }

  function abertura(i, registro) {
    const area = PORTAIS[i];
    mostrar(
      tituloArea(area),
      mensagemSistema(portaisTeste[area].abertura, { digitar: true }),
      el("div", { class: "grupo-botoes" }, [pausar(), botao(t.comecar, "primario", () => desafio(i, 0, registro))]),
      ...apoioSe(area),
    );
  }

  function desafio(i, d, registro) {
    const area = PORTAIS[i];
    const dados = portaisTeste[area].desafios[d];
    const marcada = registro?.portais[area]?.respostas[d];
    let gravando = false;
    const opcoes = dados.opcoes.map((texto, valor) => {
      const b = botao(texto, marcada === valor ? "primario" : "", async () => {
        if (gravando) return; // toque duplo não responde duas vezes
        gravando = true;
        try {
          const r = await servicoTeste.responder(area, d, valor); // gravado na hora
          if (!r) await montar(elemento); // o teste mudou em outra aba: volta à retomada
          else if (r.fechou) fechamento(i, r.registro);
          else desafio(i, d + 1, r.registro);
        } finally {
          gravando = false;
        }
      });
      b.classList.add("opcao");
      return b;
    });
    mostrar(
      tituloArea(area),
      el("div", { class: "progresso" }, [el("span", { texto: `${d + 1}/${DESAFIOS_POR_PORTAL}` }), barra(d + 1, DESAFIOS_POR_PORTAL, "xp")]),
      el("h3", { class: "desafio-titulo", texto: dados.titulo }),
      el("p", { class: "pergunta", texto: dados.cena }),
      el("div", { class: "opcoes" }, opcoes),
      el("div", { class: "grupo-botoes" }, [
        botao(t.voltar, "fantasma", () => (d === 0 ? abertura(i, registro) : desafio(i, d - 1, registro))),
        pausar(),
      ]),
      ...apoioSe(area),
    );
  }

  // Portal fechado. Nos portais sensíveis, a mensagem calma vem antes do rank.
  function fechamento(i, registro) {
    const area = PORTAIS[i];
    if (!precisaCuidado(area, registro.portais[area].respostas)) return rankDoPortal(i, registro);
    mostrar(
      tituloArea(area),
      mensagemSistema(t.cuidado),
      apoio(),
      el("div", { class: "grupo-botoes" }, [botao(t.continuar, "primario", () => rankDoPortal(i, registro))]),
    );
  }

  function rankDoPortal(i, registro) {
    const area = PORTAIS[i];
    const { rank, atributos: a } = notaDoPortal(area, registro.portais[area].respostas);
    const texto = preencher(portaisTeste[area].fechamento, {
      MAESTRIA: "\u0001",
      F: a.forca, A: a.agilidade, V: a.vitalidade,
      D: a.disciplina, I: a.inteligencia, C: a.carisma, E: a.espirito,
    });
    const ultimo = i === PORTAIS.length - 1;
    mostrar(
      tituloArea(area),
      mensagemComMaestria(texto, rank),
      el("div", { class: "grupo-botoes" }, ultimo
        ? [botao(t.continuar, "primario", () => fim(registro))]
        : [pausar(), botao(t.proximoPortal, "primario", () => abertura(i + 1, registro))]),
      ...apoioSe(area),
    );
  }

  // Fim do teste: as 7 Maestrias uma por uma (um toque pula) e depois o resultado.
  async function fim(registro) {
    const atual = await lerCacador();
    const lista = el("div", { class: "revelacao" });
    const final = el("div", { class: "final", hidden: "" });
    const caixa = el("div", { class: "fim-teste" }, [mensagemSistema(t.concluido, { digitar: true }), lista, final]);
    mostrar(caixa);

    const espera = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 300 : 1200;
    let temporizador = null;

    function revelarProxima() {
      const area = AREAS[lista.children.length];
      const texto = preencher(t.rankArea, { "ÁREA": dadosArea(area).nome.toUpperCase(), MAESTRIA: "\u0001" });
      lista.append(mensagemComMaestria(texto, atual.ranksArea[area].rank));
    }

    function revelarFinal() {
      clearTimeout(temporizador);
      caixa.removeEventListener("click", revelarFinal);
      while (lista.children.length < AREAS.length) revelarProxima();
      final.replaceChildren(...montarResultado({ cacador: atual, registro }));
      final.hidden = false;
    }

    function passo() {
      if (!caixa.isConnected) return; // saiu da tela
      if (lista.children.length === AREAS.length) { revelarFinal(); return; }
      revelarProxima();
      temporizador = setTimeout(passo, espera);
    }

    caixa.addEventListener("click", revelarFinal);
    temporizador = setTimeout(passo, espera);
  }

  if (inicial.registro) retomada(inicial);
  else abertura(estadoDoTeste(null, diaDoJogo()).portalAtual, null);
}

// Parte final do resultado, depois dos ranks: radar, 4 cartas (uma por vez), o inimigo e o vilão.
// Na reavaliação (existe f.antes): derrota do vilão e a carta EVOLUÇÃO.
export function montarResultado({ cacador }) {
  const ligar = criarLigador();
  const f = cacador.fofa;
  return [emSequencia([
    { criar: () => radar(Object.fromEntries(AREAS.map((a) => [a, cacador.ranksArea[a].nota]))) },
    ...(f.antes
      ? [...(f.derrotado ? [{ criar: () => mensagemDerrota(f.derrotado), espera: 1500 }] : []), ...(f.antes.ranks ? [{ criar: () => cartaEvolucao(f), espera: 2000 }] : [])]
      : [{ criar: () => mensagemSistema(preencher(mensagens.tituloNovo, { "TÍTULO": t.titulo.toUpperCase() })) }]),
    { criar: () => mensagemSistema(textosFofa.analise), espera: 1500 },
    { criar: () => cartaArmas(f) },
    { criar: () => cartaBrechas(f) },
    { criar: () => cartaPortais(f, ligar) },
    { criar: () => cartaViloes(f, ligar) },
    ...(!f.antes || f.derrotado ? [passoInimigo()] : []), // o inimigo só se apresenta quando é novo
    { criar: () => cartaVilao(cacador), espera: 900 },
    { criar: () => mensagemSistema(textosFofa.daquiA90), espera: 900 },
    { criar: () => el("div", { class: "grupo-botoes" }, [botao(t.entrar, "primario", () => { location.hash = "#status"; })]) },
  ])];
}
