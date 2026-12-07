// A parte visual dos monstros das dívidas (fica na tela OURO, abaixo dos Baús).
import { el, botao, mensagemSistema, cartaNeon, letraRank, telaCheia } from "./ui.js";
import { avisos, preencher } from "./textos.js";
import { monstros as t, tiposMonstro } from "./textos-v2.js";
import {
  TIPOS_MONSTRO, MODOS, rankDoMonstro, vivo, filaDeAtaque, diferencaAvalanche, todosComJuros, somaDasParcelas, lerJuros, lerDiaVencimento, monstrosAConferir,
} from "./nucleo/monstros.js";
import { saldoDoMes } from "./nucleo/baus.js";
import { servicoDungeon } from "./nucleo/dungeon.js";
import { mesDoDia } from "./nucleo/ouro.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { formatarReais, lerReais, formatarData } from "./nucleo/formato.js";
import { rascunhos } from "./nucleo/rascunho.js";
import { criarLigador, avisoRascunho } from "./rascunho-ui.js";

const semCifrao = (centavos) => formatarReais(centavos).replace("R$ ", "");
const rotulo = (texto) => el("label", { class: "rotulo", texto });
const linha = (texto, classe = "") => el("p", { class: `carta-linha ${classe}`.trim(), texto });
const jurosEmTexto = (j) => (j === null || j === undefined ? t.jurosNaoSei : preencher(t.linhaJuros, { N: String(j).replace(".", ",") }));

// Barra vermelha do HP. golpe: { de, para } faz o HP descer na frente do jogador.
function barraHp(m, golpe) {
  const maximo = Math.max(m.hpMaximo || 0, m.hp, 1);
  const pct = (v) => `${Math.max(0, Math.min(100, (v / maximo) * 100))}%`;
  const i = el("i");
  const caixa = el("div", { class: "barra barra-golpe", role: "progressbar", "aria-valuenow": String(m.hp), "aria-valuemax": String(maximo) }, [i]);
  i.style.width = pct(golpe ? golpe.de : m.hp);
  if (golpe) setTimeout(() => { i.style.width = pct(golpe.para); }, 450);
  return caixa;
}

// Um toque no elemento abre algo (cartas e linhas).
function tocavel(elemento, aoTocar) {
  elemento.addEventListener("click", aoTocar);
  elemento.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aoTocar(); } });
  return elemento;
}

function cartaMonstro(m, { alvo, golpe, aoTocar }) {
  const marcas = el("p", { class: "carta-linha forte monstro-marcas" }, [
    el("span", { class: "sem-quebra" }, ["RANK ", letraRank(rankDoMonstro(m.hp))]),
    el("span", { texto: tiposMonstro[m.tipo] || m.tipo }),
    ...(alvo ? [el("span", { class: "tag alvo", texto: t.alvo })] : []),
    ...(m.atrasada ? [el("span", { class: "tag perigo", texto: t.furia })] : []),
  ]);
  const carta = cartaNeon({
    icone: "👹", titulo: m.nome, cor: m.atrasada ? "var(--perigo)" : "var(--roxo)",
    linhas: [
      marcas,
      barraHp(m, golpe),
      linha(preencher(t.hp, { HP: formatarReais(m.hp), MAXIMO: formatarReais(Math.max(m.hpMaximo || 0, m.hp)) }), "forte"),
      linha(`${preencher(t.linhaParcela, { VALOR: formatarReais(m.parcelaCentavos || 0) })} · ${jurosEmTexto(m.juros)}`, "secundaria"),
      ...(alvo ? [] : [linha(t.minima, "secundaria")]),
    ],
  });
  const classes = `carta-botao monstro${m.atrasada ? " furia" : ""}${golpe ? " atacado" : ""}`;
  return tocavel(el("div", { class: classes, role: "button", tabindex: "0", "data-monstro": String(m.id) }, [carta]), aoTocar);
}

// ---- Cadastro e edição (1 tela) ----
function escolha(opcoes, marcado, aoMudar) {
  const botoes = opcoes.map(([valor, texto]) => {
    const b = botao(texto, "", () => { marcar(valor); aoMudar(valor); });
    b.classList.add("escolha");
    return [valor, b];
  });
  const marcar = (v) => {
    for (const [valor, b] of botoes) {
      b.classList.toggle("primario", valor === v);
      b.setAttribute("aria-pressed", String(valor === v));
    }
  };
  marcar(marcado);
  return el("div", { class: "grupo-botoes escolhas" }, botoes.map(([, b]) => b));
}

export async function fluxoMonstro(monstro, aoSalvar) {
  const j = telaCheia(monstro ? t.editar : t.cadastrar);
  const chave = `monstro:nome:${monstro?.id ?? "novo"}`;
  const nome = el("input", { class: "campo", type: "text", maxlength: "60", placeholder: t.nomeExemplos, "aria-label": t.nome, value: monstro?.nome || "" });
  const recuperado = await criarLigador()(nome, chave);
  const tipo = el("select", { class: "campo", "aria-label": t.tipo }, TIPOS_MONSTRO.map((id) => el("option", { value: id, texto: tiposMonstro[id] })));
  tipo.value = monstro?.tipo || TIPOS_MONSTRO[0];
  const dinheiro = (texto, valor) => el("input", { class: "campo", inputmode: "decimal", placeholder: "0,00", "aria-label": texto, value: valor });
  const falta = dinheiro(t.falta, monstro ? semCifrao(monstro.hp) : "");
  const parcela = dinheiro(t.parcela, monstro?.parcelaCentavos ? semCifrao(monstro.parcelaCentavos) : "");
  const venc = el("input", { class: "campo", inputmode: "numeric", maxlength: "2", placeholder: t.diaVencimentoExemplo, "aria-label": t.diaVencimento, value: monstro?.vencimentoDia ? String(monstro.vencimentoDia) : "" });
  const temJuros = typeof monstro?.juros === "number";
  const juros = el("input", { class: "campo", inputmode: "decimal", placeholder: "%", "aria-label": t.juros, value: temJuros ? String(monstro.juros).replace(".", ",") : "" });
  const naoSei = botao(t.naoSei, "", () => { juros.value = ""; marcarNaoSei(); });
  const marcarNaoSei = () => {
    const sim = !juros.value.trim();
    naoSei.classList.toggle("primario", sim);
    naoSei.setAttribute("aria-pressed", String(sim));
  };
  juros.addEventListener("input", marcarNaoSei);
  marcarNaoSei();
  let atrasada = !!monstro?.atrasada;
  const situacao = escolha([[false, t.emDia], [true, t.atrasada]], atrasada, (v) => { atrasada = v; });
  const erro = el("p", { class: "aviso", role: "status", texto: "" });

  let gravando = false;
  const terminar = async (acao) => {
    if (gravando) return;
    gravando = true;
    try {
      const r = await acao();
      await rascunhos.descartar(chave);
      j.fechar();
      await aoSalvar(r);
    } catch (e) {
      erro.textContent = e.message;
      gravando = false;
    }
  };
  const salvar = () => {
    const hp = lerReais(falta.value);
    const valorParcela = parcela.value.trim() ? lerReais(parcela.value) : 0;
    const taxa = lerJuros(juros.value);
    const vencimentoDia = lerDiaVencimento(venc.value);
    const problema = !nome.value.trim() ? t.faltaNome
      : hp === null || hp < (monstro ? 0 : 1) ? t.valorInvalido
        : valorParcela === null || valorParcela < 0 ? t.parcelaInvalida
          : taxa === undefined ? t.jurosInvalidos
            : vencimentoDia === undefined ? t.diaVencimentoInvalido : "";
    if (problema) { erro.textContent = problema; return; }
    const dados = { nome: nome.value, tipo: tipo.value, hp, parcelaCentavos: valorParcela, juros: taxa, atrasada, vencimentoDia };
    terminar(() => (monstro ? servicoDungeon.editarMonstro(monstro.id, dados) : servicoDungeon.novoMonstro(dados)));
  };
  const apagar = () => {
    if (!confirm(t.confirmaApagar)) return;
    terminar(() => servicoDungeon.apagarMonstro(monstro.id));
  };

  j.corpo.append(
    rotulo(t.nome), nome, ...(recuperado ? [avisoRascunho()] : []),
    rotulo(t.tipo), tipo,
    rotulo(t.falta), falta,
    rotulo(t.parcela), parcela,
    rotulo(t.diaVencimento), venc,
    rotulo(t.juros), el("div", { class: "linha-juros" }, [juros, naoSei]),
    rotulo(t.situacao), situacao,
    erro,
    el("div", { class: "grupo-botoes" }, [botao(t.salvar, "primario", salvar), ...(monstro ? [botao(t.apagar, "perigo", apagar)] : [])]),
    el("p", { class: "aviso", texto: avisos.financas }),
  );
}

// Quanto de juros muda entre as duas ordens. O pagamento mensal é o maior entre as parcelas e o planejado na Guerra.
function textosDaOrdem(vivos, lancamentos) {
  if (!todosComJuros(vivos)) return [t.informeJuros];
  const pagamento = Math.max(somaDasParcelas(vivos), saldoDoMes("guerra", mesDoDia(diaDoJogo()), lancamentos, { temGuerra: true }).planejado);
  if (!pagamento) return [];
  const d = diferencaAvalanche(vivos, pagamento);
  if (!d) return [preencher(t.naoTermina, { VALOR: formatarReais(pagamento) })];
  return [d.economia > 0 ? preencher(t.economia, { VALOR: formatarReais(d.economia) }) : t.mesmoJuro, preencher(t.pagamento, { VALOR: formatarReais(pagamento) })];
}

function cartaoOrdem(vivos, modo, lancamentos, aoMudar) {
  const nomes = { bolaDeNeve: t.bolaDeNeve, avalanche: t.avalanche };
  return el("div", { class: "cartao ordem" }, [
    el("p", { class: "rotulo", texto: t.ordem }),
    escolha(MODOS.map((m) => [m, nomes[m]]), modo, async (m) => { await servicoDungeon.escolherModo(m); await aoMudar(); }),
    ...textosDaOrdem(vivos, lancamentos).map((x) => el("p", { class: "desc", texto: x })),
  ]);
}

// Seção MONSTROS. golpe: { id, de, para } para animar o último ataque. aoMudar(resultado) redesenha.
export function secaoMonstros({ monstros, modo, lancamentos }, { aoMudar, golpe }) {
  const fila = filaDeAtaque(monstros, modo);
  const caidos = monstros.filter((m) => !vivo(m));
  return [
    el("h2", { class: "subtitulo azul", texto: t.secao }),
    ...(fila.length ? [] : [el("p", { class: "desc", texto: t.explicacao })]),
    ...(fila.length > 1 ? [cartaoOrdem(fila, modo, lancamentos, aoMudar)] : []),
    ...fila.map((m, i) => cartaMonstro(m, { alvo: i === 0, golpe: golpe?.id === m.id ? golpe : null, aoTocar: () => fluxoMonstro(m, aoMudar) })),
    el("div", { class: "grupo-botoes novo-monstro" }, [botao(t.novo, "fantasma", () => fluxoMonstro(null, aoMudar))]),
    ...(caidos.length ? [el("div", { class: "cartao" }, [
      el("p", { class: "rotulo", texto: t.derrotados }),
      ...caidos.map((m) => tocavel(el("div", { class: "linha-hist derrotado", role: "button", tabindex: "0" }, [
        el("span", { texto: `✓ ${m.nome}` }),
        el("span", { texto: m.derrotadoEm ? preencher(t.derrotadoEm, { DATA: formatarData(m.derrotadoEm) }) : "" }),
      ]), () => fluxoMonstro(m, aoMudar))),
    ])] : []),
  ];
}

// Dia 1º: conferir o valor real de cada monstro (o app não vê o banco). Null se não há o que conferir.
export function cartaoConferencia(monstros, aoMudar) {
  const faltam = monstrosAConferir(monstros, mesDoDia(diaDoJogo()));
  if (!faltam.length) return null;
  const campos = faltam.map((m) => [m, el("input", { class: "campo", inputmode: "decimal", "aria-label": m.nome, value: semCifrao(m.hp) })]);
  const erro = el("p", { class: "aviso", role: "status", texto: "" });
  const ok = botao(t.confirmar, "primario", async () => {
    const valores = campos.map(([m, c]) => ({ id: m.id, hp: lerReais(c.value) }));
    if (valores.some((v) => v.hp === null || v.hp < 0)) { erro.textContent = t.valorInvalido; return; }
    ok.disabled = true;
    await aoMudar(await servicoDungeon.conferirMonstros(valores));
  });
  return el("div", { class: "cartao destaque-noite conferencia" }, [
    mensagemSistema(t.atualize),
    el("p", { class: "desc", texto: t.atualizeAjuda }),
    ...campos.flatMap(([m, c]) => [rotulo(m.nome), c]),
    erro,
    el("div", { class: "grupo-botoes" }, [ok]),
  ]);
}

// [QUAL MONSTRO VOCÊ ATACOU?]: a fila (alvo primeiro) e "nenhum".
export function perguntaMonstro(monstros, modo, aoEscolher) {
  const opcoes = filaDeAtaque(monstros, modo).map((m, i) => {
    const b = botao(`👹 ${m.nome} · ${formatarReais(m.hp)}${i === 0 ? ` · ${t.alvo}` : ""}`, "", () => aoEscolher(m.id));
    b.classList.add("opcao");
    return b;
  });
  const nenhum = botao(t.nenhum, "fantasma", () => aoEscolher(null));
  nenhum.classList.add("opcao");
  return [mensagemSistema(t.qualAtacou), el("div", { class: "opcoes" }, [...opcoes, nenhum])];
}

// Animação curta da conquista (monstro derrotado, guardião vencido, andar concluído).
export function celebrar(icone, mensagens) {
  if (!mensagens.length) return;
  const fundo = el("div", { class: `conquista${icone === "👹" ? " derrota" : ""}`, role: "alertdialog" });
  fundo.append(
    el("div", { class: "conquista-icone", texto: icone }),
    el("div", { class: "conquista-msgs" }, mensagens.map((m) => mensagemSistema(m))),
    botao(t.continuar, "primario", () => fundo.remove()),
  );
  document.body.append(fundo);
  if (navigator.vibrate) navigator.vibrate(120);
}
