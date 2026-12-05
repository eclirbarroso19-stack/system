// Cartas da FOFA e carta do vilão pessoal (usadas no resultado do teste e no STATUS).
import { el, botao, cartaNeon, letraRank, mensagemSistema } from "./ui.js";
import { botaoCvv } from "./cvv-ui.js";
import { avisos, perguntasDespertar, preencher } from "./textos.js";
import { fofa as t } from "./textos-v2.js";
import { VILOES, servicoFofa } from "./nucleo/fofa.js";
import { rascunhos } from "./nucleo/rascunho.js";
import { lerCacador } from "./nucleo/cacador.js";
import { avisoRascunho } from "./rascunho-ui.js";

export const dadosArea = (area) => perguntasDespertar.find((p) => p.area === area);
const nomeArea = (area) => `${dadosArea(area).emoji} ${dadosArea(area).nome}`;
const linha = (texto, classe = "") => el("p", { class: `carta-linha ${classe}`.trim(), texto });
const linhaArea = ({ area, rank }) => el("p", { class: "carta-linha forte" }, [`${nomeArea(area)} · `, el("span", { class: "sem-quebra" }, ["RANK ", letraRank(rank)])]);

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

export function cartaArmas(f) {
  return cartaNeon({
    icone: "⚔️", titulo: t.armas, cor: "var(--azul)",
    linhas: [
      ...f.armas.areas.map(linhaArea),
      ...f.armas.desafios.map((d) => linha(`${dadosArea(d.area).emoji} ${preencher(t.melhorArma, { "TÍTULO": d.titulo })}`)),
    ],
  });
}

export function cartaBrechas(f, titulo = t.brechas) {
  return cartaNeon({
    icone: "🩸", titulo, cor: "var(--roxo)",
    linhas: [...f.brechas.areas.map(linhaArea), ...f.brechas.desafios.map((d) => linha(`${dadosArea(d.area).emoji} ${d.titulo}`))],
  });
}

// O nome do Portal fica escondido (Livro 9). ligar: do criarLigador().
export function cartaPortais(f, ligar) {
  return cartaNeon({
    icone: "🌀", titulo: t.portais, cor: "var(--roxo)",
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
    icone: "👹", titulo: t.viloes, cor: "var(--azul)",
    linhas: [
      ...f.viloes.flatMap((v) => [linha(`${VILOES[v.id].nome} · ${nomeArea(v.area)}`, "forte"), linha(VILOES[v.id].representa, "secundaria")]),
      campoFofa("ameaca", t.ameaca, t.ameacaExemplos, f.ameaca, ligar),
    ],
  });
}

export const mensagemDerrota = (id) => mensagemSistema(preencher(t.derrotado, { "VILÃO": VILOES[id].nome.toUpperCase() }));

// As duas cartas BRECHAS lado a lado.
export function antesDepois(f) {
  return el("div", { class: "antes-depois" }, [cartaBrechas(f.antes, t.antes), cartaBrechas(f, t.depois)]);
}

// Carta do vilão pessoal, com ACEITAR / AGORA NÃO. "AGORA NÃO" não grava nada.
export function cartaVilao(cacador) {
  const caixa = el("div");
  const desenhar = (c) => {
    const v = VILOES[c.vilao.id];
    const entrada = c.fofa.viloes.find((x) => x.id === v.id);
    const acoes = c.vilao.aceitouMissao
      ? linha(t.aceita, "forte")
      : el("div", { class: "grupo-botoes" }, [
        botao(t.agoraNao, "fantasma", () => acoes.remove()),
        botao(t.aceitar, "primario", async () => desenhar(await servicoFofa.aceitarMissao())),
      ]);
    caixa.replaceChildren(
      cartaNeon({
        icone: "👹", titulo: t.seuVilao, cor: "var(--perigo)",
        linhas: [
          el("p", { class: "vilao-nome", texto: v.nome }),
          linha(v.representa, "secundaria"),
          ...(entrada ? [linha(preencher(t.brechaDeEntrada, { BRECHA: entrada.brecha }), "forte")] : []),
          linha(preencher(t.comoEnfraquecer, { "MISSÃO": v.missao }), "forte"),
          acoes,
        ],
      }),
      // tela de emoções: aviso e CVV (Livro 13)
      ...(c.vilao.area === "mente" ? [el("div", { class: "apoio" }, [el("p", { class: "aviso", texto: avisos.emocoes }), botaoCvv({ calmo: true })])] : []),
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
  const cartas = [
    { icone: "⚔️", titulo: t.armas, cor: "var(--azul)", resumo: nomes(f.armas.areas), completa: (a) => cartaArmas(a) },
    { icone: "🩸", titulo: t.brechas, cor: "var(--roxo)", resumo: nomes(f.brechas.areas), completa: (a) => (a.antes ? el("div", {}, [antesDepois(a), cartaBrechas(a)]) : cartaBrechas(a)) },
    { icone: "🌀", titulo: t.portais, cor: "var(--roxo)", resumo: `🔒 ${t.portalOculto}`, completa: (a) => cartaPortais(a, ligar) },
    { icone: "👹", titulo: t.viloes, cor: "var(--azul)", resumo: f.viloes.map((v) => VILOES[v.id].nome).join(" · "), completa: (a) => cartaViloes(a, ligar) },
  ].map((c) => {
    const caixa = el("div");
    const fechada = () => {
      const carta = cartaNeon({ icone: c.icone, titulo: c.titulo, cor: c.cor, linhas: [linha(c.resumo, "secundaria")] });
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
