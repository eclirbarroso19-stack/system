// A parte visual dos Baús e da Dungeon do Ouro (fica dentro da tela OURO).
import { el, botao, barra, mensagemSistema, cartaNeon, telaCheia, modal } from "./ui.js";
import { avisos, preencher } from "./textos.js";
import { dungeon as t, perfisBaus, espelho as textosEspelho, pergaminho, monstros as textosMonstros } from "./textos-v2.js";
import {
  BAUS, PERFIS, ANDARES, PERFIS_SIMBOLICOS, SIMBOLICO_CENTAVOS, PASSO_PERCENTUAL, BAUS_DE_GUARDAR,
  bausDoPerfil, bausDaConfig, temGuerraNoHistorico, validarPercentuais, distribuir, distribuicaoValida, semDistribuir,
  saldoDoMes, acumulado, guerraNoMes, destinosDaSobra, progressoDoAndar, degrausDaEscada, textoDaEscada,
} from "./nucleo/baus.js";
import { servicoDungeon } from "./nucleo/dungeon.js";
import { registrarMovimento, distribuirEntrada } from "./nucleo/diario.js";
import { mesDoDia } from "./nucleo/ouro.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { formatarReais, lerReais, formatarData } from "./nucleo/formato.js";
import { lerCacador } from "./nucleo/cacador.js";
import { rascunhos } from "./nucleo/rascunho.js";
import { criarLigador, avisoRascunho } from "./rascunho-ui.js";

export const nomeBau = (id) => `${BAUS[id].emoji} ${BAUS[id].nome}`;
const aviso = () => el("p", { class: "aviso", texto: avisos.financas });
const linha = (texto, classe = "") => el("p", { class: `carta-linha ${classe}`.trim(), texto });
const rotulo = (texto) => el("label", { class: "rotulo", texto });
const campoValor = (valor = "") => el("input", { class: "campo campo-valor", inputmode: "decimal", placeholder: "0,00", "aria-label": "Valor em reais", value: valor });
const semCifrao = (centavos) => formatarReais(centavos).replace("R$ ", "");

function barraBau(pct, cor) {
  const b = barra(Math.min(pct, 100), 100, "xp");
  b.classList.add(`barra-${cor}`);
  return b;
}

// ---- Dungeon ----
export const tituloDungeon = (andar) => preencher(t.andar, { N: andar, NOME: ANDARES[andar - 1].nome.toUpperCase() });

// Barra até o próximo andar, a condição e os 5 andares (4 e 5 com cadeado).
export function cartaoAndar({ andar, progresso }) {
  const p = progressoDoAndar(andar, progresso);
  const comContagem = andar === 2 || (andar === 1 && progresso.dividas.total > 0);
  const contagem = comContagem ? ` (${p.feito}/${p.total})` : andar === 3 ? ` (${p.feito}%)` : "";
  const escada = el("ol", { class: "escada", role: "img", "aria-label": textoDaEscada(andar) }, degrausDaEscada(andar).map((d) => {
    const degrau = el("div", { class: "degrau-bloco" }, [
      el("span", { class: "degrau-marca", texto: d.marca }),
      el("span", { class: "degrau-numero", texto: String(d.numero) }),
    ]);
    degrau.style.setProperty("--cor", d.cor);
    degrau.style.height = `${36 + d.numero * 14}px`; // sobe da esquerda para a direita
    const item = el("li", { class: `degrau ${d.estado}` }, [degrau, el("span", { class: "degrau-nome", texto: d.curto })]);
    item.style.setProperty("--cor", d.cor);
    return item;
  }));
  const aberto = !ANDARES[andar - 1].cadeado;
  return el("div", { class: "cartao andar" }, [
    ...(aberto ? [
      barra(p.feito, p.total, "xp"),
      el("p", { class: "desc", texto: preencher(t.paraPassar, { "CONDIÇÃO": ANDARES[andar - 1].passa }) + contagem }),
    ] : []),
    ...(progresso.aguardando ? [el("p", { class: "aviso", texto: textosMonstros.aguardando })] : []),
    escada,
    el("p", { class: "aviso", texto: `${t.bloqueado} ${t.abreCom}` }),
  ]);
}

// ---- Pergaminho dos Baús (ajuste 2.4.1) ----
// Tela que rola, com a explicação de cada Baú. ids: os do perfil confirmado ou sugerido (Guerra só se existir).
// botaoFinal: { rotulo, aoTocar } (o toque também grava que o Pergaminho foi visto).
export function abrirPergaminho(ids, { rotulo, aoTocar } = {}) {
  if (document.querySelector(".pergaminho")) return;
  const aoSair = () => fechar();
  const fechar = () => { window.removeEventListener("hashchange", aoSair); j.fechar(); };
  const j = telaCheia(pergaminho.titulo, () => window.removeEventListener("hashchange", aoSair));
  j.corpo.parentElement.classList.add("pergaminho");
  window.addEventListener("hashchange", aoSair); // o "voltar" do celular não deixa o Pergaminho por cima
  const final = botao(rotulo || pergaminho.fechar, "primario", async () => {
    final.disabled = true;
    await servicoDungeon.marcarPergaminhoVisto();
    fechar();
    await aoTocar?.();
  });
  j.corpo.append(
    mensagemSistema(pergaminho.abertura),
    el("p", { class: "pergaminho-intro", texto: pergaminho.introducao }),
    ...ids.map((id, i) => cartaNeon({
      icone: BAUS[id].emoji, titulo: BAUS[id].nome, cor: i % 2 ? "var(--azul)" : "var(--roxo)",
      linhas: [pergaminho.baus[id].texto],
    })),
    final,
    aviso(),
  );
}

// Antes do CONFIGURAR OS BAÚS vem o Pergaminho; quem já leu vai direto.
export async function comecarBaus(aoSalvar) {
  if (await servicoDungeon.pergaminhoVisto()) return fluxoConfigurar(null, aoSalvar);
  const cacador = await lerCacador();
  abrirPergaminho(bausDoPerfil(cacador?.perfilSugerido), { rotulo: pergaminho.entendi, aoTocar: () => fluxoConfigurar(null, aoSalvar) });
}

// Primeira vez no OURO. Quem já tinha os Baús lê e só fecha.
export async function pergaminhoNaPrimeiraVez(config, aoSalvar) {
  if (await servicoDungeon.pergaminhoVisto()) return;
  if (!location.hash.startsWith("#ouro")) return;
  if (config) return abrirPergaminho(bausDaConfig(config));
  await comecarBaus(aoSalvar);
}

// O ⓘ do topo da Dungeon.
export function botaoPergaminho(lerConfig, aoSalvar) {
  const b = botao("ⓘ", "fantasma", async () => {
    const config = lerConfig();
    if (config) return abrirPergaminho(bausDaConfig(config));
    const cacador = await lerCacador();
    abrirPergaminho(bausDoPerfil(cacador?.perfilSugerido), { rotulo: pergaminho.entendi, aoTocar: () => fluxoConfigurar(null, aoSalvar) });
  });
  b.classList.add("botao-pergaminho");
  b.setAttribute("aria-label", pergaminho.abrir);
  return b;
}

// ---- Perfil e porcentagens ----
export async function fluxoConfigurar(config, aoSalvar) {
  const cacador = await lerCacador();
  const sugerido = cacador?.perfilSugerido || "organizado"; // vem do Espelho
  const semGuerra = (p) => !!config?.guerraEncerrada && !("guerra" in percentuais) && p === config.perfil;
  let perfil = config?.perfil || sugerido;
  const iniciais = (p) => ({ ...(config?.perfil === p ? config.percentuais : PERFIS[p]) });
  let percentuais = iniciais(perfil);
  const j = telaCheia(config ? t.mudarBaus : t.configurar);

  function desenhar() {
    const v = validarPercentuais(percentuais, perfil, { semGuerra: semGuerra(perfil) });
    const perfis = el("div", { class: "opcoes" }, Object.keys(PERFIS).map((id) => {
      const b = botao(id === sugerido ? `${perfisBaus[id]} (${textosEspelho.sugerido})` : perfisBaus[id], id === perfil ? "primario" : "", () => {
        perfil = id;
        percentuais = iniciais(id);
        desenhar();
      });
      b.classList.add("opcao");
      b.setAttribute("aria-pressed", String(id === perfil));
      return b;
    }));
    const passos = bausDoPerfil(perfil).filter((id) => id in percentuais).map((id) => {
      const mudar = (n) => () => { percentuais[id] = Math.max(0, Math.min(100, percentuais[id] + n)); desenhar(); };
      const menos = botao("−", "fantasma", mudar(-PASSO_PERCENTUAL));
      const mais = botao("+", "fantasma", mudar(PASSO_PERCENTUAL));
      menos.setAttribute("aria-label", `Menos em ${BAUS[id].nome}`);
      mais.setAttribute("aria-label", `Mais em ${BAUS[id].nome}`);
      menos.disabled = percentuais[id] <= 0;
      mais.disabled = percentuais[id] >= 100;
      return el("div", { class: "passo" }, [el("span", { class: "passo-nome", texto: nomeBau(id) }), menos, el("strong", { texto: `${percentuais[id]}%` }), mais]);
    });
    const confirmar = botao(t.confirmar, "primario", async () => {
      confirmar.disabled = true;
      await servicoDungeon.configurar({ perfil, percentuais });
      j.fechar();
      await aoSalvar();
    });
    confirmar.disabled = !v.ok;
    const erro = v.erro === "diversao" ? t.diversaoMinima : v.ok ? "" : t.precisaCem;
    const rolagem = j.corpo.parentElement.scrollTop; // redesenhar não pula para o topo
    j.corpo.replaceChildren(
      el("p", { class: "rotulo", texto: t.escolhaPerfil }), perfis,
      el("p", { class: "rotulo", texto: t.porcentagens }), ...passos,
      el("p", { class: `total-pct${v.ok ? "" : " errado"}`, role: "status", texto: preencher(t.total, { N: v.total }) }),
      ...(erro ? [el("p", { class: "aviso", texto: erro })] : []),
      confirmar, aviso(),
    );
    j.corpo.parentElement.scrollTop = rolagem;
  }
  desenhar();
}

// ---- Distribuir uma entrada ----
const listaDeValores = (partes, ids) => el("div", { class: "cartao" }, ids.map((id) => el("div", { class: "linha-ajuste" }, [
  el("span", { texto: nomeBau(id) }), el("strong", { texto: formatarReais(partes[id] || 0) }),
])));

export function fluxoDistribuir(entrada, config, aoTerminar) {
  const j = telaCheia(formatarReais(entrada.valorCentavos), aoTerminar);
  const ids = bausDaConfig(config);
  const sugestao = distribuir(entrada.valorCentavos, config.percentuais);
  const gravar = async (partes) => {
    await distribuirEntrada(entrada.id, partes);
    j.fechar();
    await aoTerminar();
  };

  function ajustar() {
    const campos = ids.map((id) => {
      const c = el("input", { class: "campo", inputmode: "decimal", "aria-label": BAUS[id].nome, value: semCifrao(sugestao[id] || 0) });
      return [id, c];
    });
    const lidos = () => Object.fromEntries(campos.map(([id, c]) => [id, c.value.trim() === "" ? 0 : lerReais(c.value)]));
    const total = el("p", { class: "total-pct", role: "status" });
    const confirmar = botao(t.confirmar, "primario", () => { confirmar.disabled = true; gravar(lidos()); });
    const conferir = () => {
      const partes = lidos();
      const soma = Object.values(partes).reduce((s, v) => s + (v || 0), 0);
      const ok = distribuicaoValida(partes, entrada.valorCentavos);
      total.textContent = preencher(t.distribuido, { VALOR: formatarReais(soma), TOTAL: formatarReais(entrada.valorCentavos) });
      total.classList.toggle("errado", !ok);
      confirmar.disabled = !ok;
    };
    for (const [, c] of campos) c.addEventListener("input", conferir);
    j.corpo.replaceChildren(...campos.flatMap(([id, c]) => [rotulo(nomeBau(id)), c]), total, confirmar, aviso());
    conferir();
  }

  j.corpo.replaceChildren(
    mensagemSistema(t.distribuir),
    listaDeValores(sugestao, ids.filter((id) => sugestao[id] > 0)),
    botao(t.sim, "primario", () => gravar(sugestao)),
    botao(t.ajustar, "fantasma", ajustar),
    botao(t.agoraNao, "fantasma", async () => { j.fechar(); await aoTerminar(); }),
    aviso(),
  );
}

// Lembrete das entradas do mês que ficaram sem distribuir.
function lembrete(config, lancamentos, ym, aoMudar) {
  const faltam = semDistribuir(lancamentos, ym);
  if (!faltam.length) return null;
  return el("div", { class: "cartao destaque-noite" }, faltam.map((e) => el("div", { class: "lembrete-entrada" }, [
    el("span", { texto: `${preencher(t.semDistribuir, { VALOR: formatarReais(e.valorCentavos) })} · ${formatarData(e.dia)}` }),
    botao(t.distribuirBotao, "primario", () => fluxoDistribuir(e, config, aoMudar)),
  ])));
}

// ---- GUARDEI e TIRAR ----
export function fluxoGuardar(bau, config, aoTerminar, sugerido = null) {
  const j = telaCheia(`${nomeBau(bau)}`);
  const simbolico = bau === "liberdade" && PERFIS_SIMBOLICOS.includes(config.perfil);
  const inicial = sugerido ?? (simbolico ? SIMBOLICO_CENTAVOS : null);
  const campo = campoValor(inicial ? semCifrao(inicial) : "");
  const erro = el("p", { class: "aviso", texto: "" });
  let gravando = false;
  const ok = async () => {
    const v = lerReais(campo.value);
    if (!v || v <= 0) { erro.textContent = t.valorInvalido; return; }
    if (gravando) return;
    gravando = true;
    const r = await registrarMovimento({ tipo: "guardei", bau, valorCentavos: v });
    j.fechar();
    await aoTerminar(r);
  };
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
  j.corpo.append(rotulo(t.quantoGuardou), campo, erro, botao(t.guardei, "primario", ok), aviso());
  setTimeout(() => campo.focus(), 50);
}

function liberdadeSoRecebe() {
  modal({
    titulo: nomeBau("liberdade"),
    conteudo: el("div", {}, [mensagemSistema(t.liberdadeSoRecebe), el("p", { class: "desc", texto: t.corrigir })]),
    botoes: [{ rotulo: "OK", tipo: "primario" }],
  });
}

async function fluxoTirar(bau, aoTerminar) {
  const chave = "ouro:motivo-retirada";
  const j = telaCheia(`${nomeBau(bau)}`);
  const campo = campoValor();
  const motivo = el("input", { class: "campo", type: "text", maxlength: "120", placeholder: t.motivoExemplos, "aria-label": t.motivo });
  const recuperado = await criarLigador()(motivo, chave);
  const erro = el("p", { class: "aviso", texto: "" });
  let gravando = false;
  const ok = async () => {
    const v = lerReais(campo.value);
    if (!v || v <= 0) { erro.textContent = t.valorInvalido; return; }
    if (!motivo.value.trim()) { erro.textContent = t.faltaMotivo; return; }
    if (gravando) return;
    gravando = true;
    try {
      const r = await registrarMovimento({ tipo: "retirada", bau, valorCentavos: v, motivo: motivo.value });
      await rascunhos.descartar(chave);
      j.fechar();
      await aoTerminar(r);
    } catch (e) {
      erro.textContent = e.message;
      gravando = false;
    }
  };
  j.corpo.append(rotulo(t.quantoTirou), campo, rotulo(t.motivo), motivo, ...(recuperado ? [avisoRascunho()] : []), erro, botao(t.tirar, "perigo", ok), aviso());
}

// ---- As cartas dos Baús ----
function cartaBau(id, config, lancamentos, ym, acoes) {
  const pct = config.percentuais[id];
  const titulo = `${BAUS[id].nome} · ${pct}%`;
  let linhas;
  if (BAUS_DE_GUARDAR.includes(id)) {
    const m = saldoDoMes(id, ym, lancamentos);
    const simbolico = id === "liberdade" && PERFIS_SIMBOLICOS.includes(config.perfil);
    linhas = [
      el("p", { class: "bau-valor", texto: `${t.acumulado}: ${formatarReais(acumulado(id, lancamentos))}` }),
      barraBau(m.planejado > 0 ? m.pct : m.usado > 0 ? 100 : 0, "guardar"),
      linha(preencher(t.planejadoMes, { USADO: formatarReais(m.usado), PLANEJADO: formatarReais(m.planejado) }), "secundaria"),
      ...(simbolico ? [linha(t.simbolico, "secundaria")] : []),
      el("div", { class: "grupo-botoes" }, [
        botao(t.tirar, "fantasma", () => (id === "liberdade" ? liberdadeSoRecebe() : fluxoTirar(id, acoes.movimento))),
        botao(t.guardei, "primario", () => fluxoGuardar(id, config, acoes.movimento)),
      ]),
    ];
  } else {
    const guerra = id === "guerra";
    const s = guerra ? guerraNoMes(ym, lancamentos, mesDoDia(config.criadoEm))
      : saldoDoMes(id, ym, lancamentos, { temGuerra: temGuerraNoHistorico(config) });
    const resta = s.planejado - s.usado;
    linhas = [
      el("p", { class: `bau-valor${resta < 0 ? " negativo" : ""}`, texto: preencher(resta < 0 ? t.estourou : t.sobra, { VALOR: formatarReais(Math.abs(resta)) }) }),
      barraBau(s.pct, s.cor),
      linha(preencher(guerra ? t.disponivel : t.usado, { USADO: formatarReais(s.usado), PLANEJADO: formatarReais(s.planejado) }), "secundaria"),
    ];
  }
  const carta = cartaNeon({ icone: BAUS[id].emoji, titulo, legenda: pergaminho.baus[id].lembrete, linhas, cor: BAUS_DE_GUARDAR.includes(id) ? "var(--azul)" : "var(--roxo)" });
  carta.dataset.bau = id;
  return carta;
}

// ---- Baú Selado (Jovem Pé-de-Meia) ----
function fluxoSelado(selado, aoTerminar) {
  const j = telaCheia(nomeBau("selado"));
  const campo = campoValor(selado ? semCifrao(selado.depositoAnualCentavos) : "");
  const data = el("input", { class: "campo campo-data", type: "date", "aria-label": t.seladoData, value: selado?.formatura || "" });
  const erro = el("p", { class: "aviso", texto: "" });
  const ok = async () => {
    const v = lerReais(campo.value);
    if (v === null || v < 0) { erro.textContent = t.valorInvalido; return; }
    if (!data.value) { erro.textContent = t.faltaData; return; }
    await servicoDungeon.salvarSelado({ depositoAnualCentavos: v, formatura: data.value });
    j.fechar();
    await aoTerminar();
  };
  j.corpo.append(rotulo(t.seladoValor), campo, rotulo(t.seladoData), data, erro, botao(t.confirmar, "primario", ok), aviso());
}

function cartaSelado(selado, aoMudar) {
  const aberto = !!selado?.abertoEm;
  return cartaNeon({
    icone: aberto ? "🔓" : "🔒", titulo: BAUS.selado.nome, cor: "var(--azul)",
    linhas: [
      ...(selado ? [
        el("p", { class: "bau-valor", texto: formatarReais(selado.depositoAnualCentavos) }),
        linha(preencher(t.seladoAbre, { DATA: formatarData(selado.formatura) }), "secundaria"),
      ] : []),
      ...(aberto ? [mensagemSistema(t.seladoAberto)] : []),
      el("div", { class: "grupo-botoes" }, [botao(selado ? t.seladoEditar : t.seladoPreencher, "fantasma", () => fluxoSelado(selado, aoMudar))]),
    ],
  });
}

// Lembrete de entradas + as cartas do perfil + o Baú Selado + o botão de ajustar.
// acoes: { mudou() redesenha a tela, movimento(resultado) depois de GUARDEI / TIRAR }.
export function secaoBaus({ config, selado, lancamentos }, acoes) {
  const ym = mesDoDia(diaDoJogo());
  const pendente = lembrete(config, lancamentos, ym, acoes.mudou);
  return [
    ...(pendente ? [pendente] : []),
    ...bausDaConfig(config).map((id) => cartaBau(id, config, lancamentos, ym, acoes)),
    ...(config.perfil === "jovem" ? [cartaSelado(selado, acoes.mudou)] : []),
    el("div", { class: "grupo-botoes ajustar-baus" }, [botao(t.mudarBaus, "fantasma", () => fluxoConfigurar(config, acoes.mudou))]),
  ];
}

export function cartaoComecar(aoSalvar) {
  return el("div", { class: "cartao destaque-noite" }, [
    el("p", { class: "desc", texto: t.envelopes }),
    el("div", { class: "grupo-botoes" }, [botao(t.configurar, "primario", () => comecarBaus(aoSalvar))]),
  ]);
}

// ---- Virada do mês ----
const msgSobra = (centavos) => preencher(t.sobraram, { X: semCifrao(centavos) });

// Cartão fixo na tela OURO enquanto a sobra espera um destino.
export function cartaoVirada(virada, config, aoMudar) {
  return el("div", { class: "cartao destaque-noite virada" }, [
    mensagemSistema(msgSobra(virada.sobra)),
    el("div", { class: "opcoes" }, destinosDaSobra(config).map((id) => botao(nomeBau(id), "primario", async () => {
      await servicoDungeon.resolverVirada(id);
      await aoMudar();
    }))),
  ]);
}

let janelaVirada = null;
// Ao abrir o app no mês novo: pergunta o destino da sobra (a tela OURO já mostra o cartão).
export async function mostrarViradaSePendente() {
  const virada = await servicoDungeon.verificarVirada();
  if (!virada || location.hash.startsWith("#ouro") || janelaVirada?.isConnected) return;
  const { config } = await servicoDungeon.estado();
  const conteudo = mensagemSistema(msgSobra(virada.sobra));
  modal({
    conteudo,
    botoes: [
      ...destinosDaSobra(config).map((id) => ({ rotulo: nomeBau(id), tipo: "primario", aoClicar: () => servicoDungeon.resolverVirada(id) })),
      { rotulo: t.depois, tipo: "fantasma" },
    ],
  });
  conteudo.closest(".modal").classList.add("modal-virada");
  janelaVirada = conteudo;
}
