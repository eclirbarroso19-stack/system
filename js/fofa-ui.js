// Cartas da FOFA e carta do vilão pessoal (usadas no resultado do teste e no STATUS).
import { el, botao, cartaNeon, seloMaestria, mensagemSistema } from "./ui.js";
import { botaoCvv } from "./cvv-ui.js";
import { avisos, perguntasDespertar, preencher } from "./textos.js";
import { fofa as t, espelho as textosEspelho } from "./textos-v2.js";
import {
  VILOES, servicoFofa, msgDerrota, msgRecusa, comparacaoDaFofa, msgResumo, dadosDaEvolucao,
  blocosArmas, blocosBrechas, textoDesafio, textoTroca, descricaoVilao,
} from "./nucleo/fofa.js";
import { graficoEvolucao } from "./radar.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { rascunhos } from "./nucleo/rascunho.js";
import { lerCacador } from "./nucleo/cacador.js";
import { avisoRascunho } from "./rascunho-ui.js";

export const dadosArea = (area) => perguntasDespertar.find((p) => p.area === area);
const nomeArea = (area) => `${dadosArea(area).emoji} ${dadosArea(area).nome}`;
const linha = (texto, classe = "") => el("p", { class: `carta-linha ${classe}`.trim(), texto });
// "{emoji} {Área} · VETERANO ★★★★☆☆": nome + estrelas descem juntos para a linha de baixo se faltar espaço (Livro 4.1).
const linhaArea = ({ area, rank }) => el("p", { class: "carta-linha forte" }, [`${nomeArea(area)} · `, seloMaestria(rank)]);

// Campo opcional: rascunho automático enquanto digita e grava ao sair do campo.
function campoFofa(nome, rotulo, exemplos, valor, ligar) {
  const campo = el("input", { type: "text", class: "campo", maxlength: "160", placeholder: exemplos });
  campo.value = valor || "";
  const chave = `fofa-${nome}`;
  const gravar = async () => {
    await servicoFofa.salvarCampo(nome, campo.value);
    await rascunhos.descartar(chave);
  };
  campo.addEventListener("change", gravar);
  const caixa = el("label", { class: "carta-campo" }, [el("span", { texto: rotulo }), campo]);
  ligar(campo, chave).then(async (recuperado) => {
    if (!recuperado) return;
    caixa.append(avisoRascunho());
    await gravar();
  });
  return caixa;
}

// Tela de emoções: aviso e CVV (Livro 13).
const apoio = () => el("div", { class: "apoio" }, [el("p", { class: "aviso", texto: avisos.emocoes }), botaoCvv({ calmo: true })]);

const bloco = (rotulo) => el("h4", { class: "carta-bloco", texto: rotulo });
const linhaDesafio = (d) => linha(`${dadosArea(d.area).emoji} ${textoDesafio(d)}`);

// Os 2 blocos com nome: ÁREAS e PONTOS FORTES / FRACOS. Sem área, entra a mensagem do Sistema.
function linhasDaCarta({ areas, pontos, vazia }, rotuloPontos, extras = []) {
  const listaPontos = [...pontos.map(linhaDesafio), ...extras];
  return [
    ...(areas.length ? [bloco(t.blocoAreas), ...areas.map(linhaArea)] : []),
    ...(vazia ? [mensagemSistema(vazia)] : []),
    ...(listaPontos.length ? [bloco(rotuloPontos), ...listaPontos] : []),
  ];
}

export function cartaArmas(f) {
  const b = blocosArmas(f);
  // Espelho do Dinheiro: o Vigilante é arma
  const extras = b.vigilante ? [linha(`💰 ${preencher(t.melhorArma, { "TÍTULO": textosEspelho.armaVigilante })}`)] : [];
  return cartaNeon({ icone: "⚔️", titulo: t.armas, legenda: t.legendas.armas, cor: "var(--azul)", linhas: linhasDaCarta(b, t.pontosFortes, extras) });
}

export function cartaBrechas(f) {
  return cartaNeon({ icone: "🩸", titulo: t.brechas, legenda: t.legendas.brechas, cor: "var(--roxo)", linhas: linhasDaCarta(blocosBrechas(f), t.pontosFracos) });
}

// O nome do Portal fica escondido (Livro 9). ligar: do criarLigador().
export function cartaPortais(f, ligar) {
  return cartaNeon({
    icone: "🌀", titulo: t.portais, legenda: t.legendas.portais, cor: "var(--roxo)",
    linhas: [
      linha(`🔒 ${t.portalOculto}`, "forte"),
      linha(nomeArea(f.portais.area)),
      linha(preencher(t.paraAbrir, { "CONDIÇÃO": f.portais.cadeado }), "secundaria"),
      campoFofa("oportunidade", t.oportunidade, t.oportunidadeExemplos, f.oportunidade, ligar),
    ],
  });
}

export function cartaViloes(f, ligar) {
  return cartaNeon({
    icone: "👹", titulo: t.viloes, legenda: t.legendas.viloes, cor: "var(--azul)",
    linhas: [
      ...f.viloes.flatMap((v) => [linha(`${VILOES[v.id].nome} · ${nomeArea(v.area)}`, "forte"), linha(descricaoVilao(v), "secundaria")]),
      campoFofa("ameaca", t.ameaca, t.ameacaExemplos, f.ameaca, ligar),
    ],
  });
}

export const mensagemDerrota = (id) => mensagemSistema(msgDerrota(id));

// "{ÁREA}: {R1} → {R2}. ..." com o nome de cada Maestria na cor dela (só o nome, sem estrelas).
function linhaMudanca({ area, caso, r1, r2 }) {
  const texto = preencher(t.mudancas[caso], { "ÁREA": dadosArea(area).nome.toUpperCase(), R1: "\u0001", R2: "\u0002" });
  const partes = texto.split(/([\u0001\u0002])/).map((p) => (p === "\u0001" ? seloMaestria(r1, { estrelas: false }) : p === "\u0002" ? seloMaestria(r2, { estrelas: false }) : p));
  return el("p", { class: "mudanca" }, partes);
}

const dadosGrafico = (f) => dadosDaEvolucao(f)?.map((d) => ({ ...d, emoji: dadosArea(d.area).emoji, nome: dadosArea(d.area).nome }));

// Reavaliação: uma carta só, com o gráfico, o resumo e o que mudou em cada área.
// Null numa reavaliação sem os ranks de antes.
export function cartaEvolucao(f) {
  const c = comparacaoDaFofa(f);
  if (!c) return null;
  const pontos = dadosGrafico(f);
  return cartaNeon({
    icone: "⚡", titulo: t.evolucao, legenda: t.legendas.evolucao, cor: "var(--azul)",
    linhas: [
      ...(pontos ? [graficoEvolucao(pontos)] : []),
      mensagemSistema(msgResumo(c)),
      ...(c.nenhumRank ? [mensagemSistema(t.nenhumRank)] : []),
      ...c.linhas.map((l) => el("div", { class: "mudanca-bloco" }, [linhaMudanca(l), ...l.trocas.map((x) => linha(textoTroca(x), "troca"))])),
      ...(c.linhas.some((l) => l.caso === "caiuSensivel") ? [apoio()] : []),
    ],
  });
}

// Carta do vilão pessoal, com ACEITAR / AGORA NÃO. Depois de um "não", fica só o ACEITAR.
export function cartaVilao(cacador) {
  const caixa = el("div");
  const desenhar = (c, resposta) => {
    const v = VILOES[c.vilao.id];
    const entrada = c.fofa.viloes.find((x) => x.id === v.id);
    const acoes = c.vilao.aceitouMissao
      ? linha(t.aceita, "forte")
      : el("div", { class: "grupo-botoes" }, [
        ...(c.vilao.recusadaEm ? [] : [botao(t.agoraNao, "fantasma", async () => desenhar(await servicoFofa.recusarMissao(diaDoJogo()), msgRecusa(v.id)))]),
        botao(t.aceitar, "primario", async () => desenhar(await servicoFofa.aceitarMissao(), t.desafioAceito)),
      ]);
    caixa.replaceChildren(
      cartaNeon({
        icone: "👹", titulo: t.seuVilao, cor: "var(--perigo)",
        linhas: [
          el("p", { class: "vilao-nome", texto: v.nome }),
          linha(descricaoVilao(entrada || { id: v.id }), "secundaria"), // uma descrição só
          ...(entrada ? [linha(preencher(t.brechaDeEntrada, { BRECHA: entrada.brecha }), "forte")] : []),
          linha(preencher(t.comoEnfraquecer, { "MISSÃO": v.missao }), "forte"),
          acoes,
        ],
      }),
      ...(resposta ? [mensagemSistema(resposta)] : []),
      // tela de emoções: aviso e CVV (Livro 13)
      ...(c.vilao.area === "mente" ? [apoio()] : []),
    );
  };
  desenhar(cacador);
  return caixa;
}

// Mostra os passos um por vez; um toque mostra todos. passos: [{ criar(), espera (ms depois dele) }].
export function emSequencia(passos) {
  const caixa = el("div", { class: "sequencia" });
  const semAnimacao = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let proximo = 0;
  let temporizador = null;
  const mostrarUm = () => { const p = passos[proximo++]; caixa.append(p.criar()); return p; };
  const mostrarTodos = () => { clearTimeout(temporizador); while (proximo < passos.length) mostrarUm(); };
  const andar = () => {
    const p = mostrarUm();
    if (proximo < passos.length) temporizador = setTimeout(() => { if (caixa.isConnected) andar(); }, p.espera ?? 900);
  };
  if (semAnimacao) mostrarTodos();
  else {
    caixa.addEventListener("click", () => { if (proximo < passos.length) mostrarTodos(); });
    andar();
  }
  return caixa;
}

// Mensagem do inimigo, digitando. O próximo passo espera a digitação acabar.
export const passoInimigo = () => ({ criar: () => mensagemSistema(t.inimigo, { digitar: true }), espera: t.inimigo.length * 18 + 700 });

// Seção do STATUS: as 4 cartas compactas (um toque abre a completa) e o vilão pessoal.
export function secaoFofa(cacador, ligar) {
  const dados = () => lerCacador().then((c) => c.fofa); // lê de novo: os campos podem ter mudado
  const nomes = (lista) => lista.map((x) => nomeArea(x.area)).join(" · ");
  const f = cacador.fofa;
  const armas = blocosArmas(f);
  const brechas = blocosBrechas(f);
  const resumoArmas = nomes(armas.areas) || armas.vazia || preencher(t.melhorArma, { "TÍTULO": textosEspelho.armaVigilante });
  const comparacao = comparacaoDaFofa(f);
  const cartas = [
    ...(comparacao ? [{ icone: "⚡", titulo: t.evolucao, legenda: t.legendas.evolucao, cor: "var(--azul)", resumo: msgResumo(comparacao), completa: (a) => cartaEvolucao(a) }] : []),
    { icone: "⚔️", titulo: t.armas, legenda: t.legendas.armas, cor: "var(--azul)", resumo: resumoArmas, completa: (a) => cartaArmas(a) },
    { icone: "🩸", titulo: t.brechas, legenda: t.legendas.brechas, cor: "var(--roxo)", resumo: nomes(brechas.areas) || brechas.vazia, completa: (a) => cartaBrechas(a) },
    { icone: "🌀", titulo: t.portais, legenda: t.legendas.portais, cor: "var(--roxo)", resumo: `🔒 ${t.portalOculto}`, completa: (a) => cartaPortais(a, ligar) },
    { icone: "👹", titulo: t.viloes, legenda: t.legendas.viloes, cor: "var(--azul)", resumo: f.viloes.map((v) => VILOES[v.id].nome).join(" · "), completa: (a) => cartaViloes(a, ligar) },
  ].map((c) => {
    const caixa = el("div");
    const fechada = () => {
      const carta = cartaNeon({ icone: c.icone, titulo: c.titulo, legenda: c.legenda, cor: c.cor, linhas: [linha(c.resumo, "secundaria")] });
      const b = el("div", { class: "carta-botao", role: "button", tabindex: "0", "aria-expanded": "false" }, [carta]);
      const abrir = async () => {
        caixa.replaceChildren(c.completa(await dados()), el("div", { class: "grupo-botoes carta-fechar" }, [botao(t.fechar, "fantasma", fechada)]));
      };
      b.addEventListener("click", abrir);
      b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
      caixa.replaceChildren(b);
    };
    fechada();
    return caixa;
  });
  return [
    el("h2", { class: "subtitulo azul", texto: t.secao }),
    ...cartas,
    ...(f.derrotado ? [mensagemDerrota(f.derrotado)] : []),
    cartaVilao(cacador),
  ];
}
