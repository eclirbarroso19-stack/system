// A parte visual dos Contratos (etapa 3.1): seção na tela OURO, cadastro/edição e a tela dos avisos.
import { el, botao, mensagemSistema, modal, telaCheia } from "./ui.js";
import { contratos as t } from "./textos-v2.js";
import {
  CATEGORIAS_CONTRATO, validarContrato, ordenarContratos, marcaDoContrato, vencimentoEmAberto, linhasDoTopo, linhaDoContrato,
  pedidoDePagamento, servicoContratos,
} from "./nucleo/contratos.js";
import { categoriaPorId } from "./nucleo/ouro.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { formatarReais } from "./nucleo/formato.js";
import { rascunhos } from "./nucleo/rascunho.js";
import { criarLigador, avisoRascunho } from "./rascunho-ui.js";

const rotulo = (texto) => el("label", { class: "rotulo", texto });
const semCifrao = (centavos) => formatarReais(centavos).replace("R$ ", "");
const nomeDaCategoria = (id) => { const c = categoriaPorId("saida", id); return c ? `${c.emoji} ${c.nome}` : id; };

function tocavel(elemento, aoTocar) {
  elemento.addEventListener("click", aoTocar);
  elemento.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aoTocar(); } });
  return elemento;
}

function cartaContrato(c, marca, aoTocar) {
  const tags = marca === "atrasado" ? [el("span", { class: "tag perigo", texto: t.atrasado })]
    : marca === "pago" ? [el("span", { class: "tag alvo", texto: t.pago })] : [];
  return tocavel(el("div", { class: `cartao contrato${marca === "atrasado" ? " atrasado" : ""}`, role: "button", tabindex: "0", "data-contrato": String(c.id) }, [
    el("div", { class: "contrato-topo" }, [el("strong", { class: "contrato-nome", texto: `📜 ${c.nome}` }), ...tags]),
    el("p", { class: "desc contrato-linha", texto: `${nomeDaCategoria(c.categoria)} · ${linhaDoContrato(c)}` }),
  ]), aoTocar);
}

// Seção CONTRATOS, logo abaixo dos MONSTROS (ou no lugar deles, para quem ainda não criou os Baús).
// { contratos, lancamentos } vem de servicoContratos.estado(). aoMudar(): redesenha. aoPagar(pedido): abre o + GASTO.
export function secaoContratos({ contratos, lancamentos }, { aoMudar, aoPagar }) {
  const hoje = diaDoJogo();
  const lista = ordenarContratos(contratos);
  return [
    el("h2", { class: "subtitulo azul", texto: t.secao }),
    ...(lista.length ? linhasDoTopo(lista).map((x, i) => el("p", { class: i === 0 ? "carta-linha forte contratos-topo" : "desc contratos-topo", texto: x })) : [el("p", { class: "desc", texto: t.explicacao })]),
    ...lista.map((c) => cartaContrato(c, marcaDoContrato(c, lancamentos, hoje), () => fluxoContrato(c, { lancamentos, aoSalvar: aoMudar, aoPagar }))),
    el("div", { class: "grupo-botoes novo-monstro" }, [botao(t.novo, "fantasma", () => fluxoContrato(null, { lancamentos, aoSalvar: aoMudar, aoPagar }))]),
  ];
}

// Cadastro e edição numa tela só (no molde de fluxoMonstro), com rascunho automático no nome.
export async function fluxoContrato(contrato, { lancamentos = [], aoSalvar, aoPagar }) {
  const j = telaCheia(contrato ? t.editar : t.cadastrar);
  const chave = `contrato:nome:${contrato?.id ?? "novo"}`;
  const nome = el("input", { class: "campo", type: "text", maxlength: "40", placeholder: t.nomeExemplo, "aria-label": t.nome, value: contrato?.nome || "" });
  const recuperado = await criarLigador()(nome, chave);
  const categoria = el("select", { class: "campo", "aria-label": t.categoria }, CATEGORIAS_CONTRATO.map((c) => el("option", { value: c.id, texto: `${c.emoji} ${c.nome}` })));
  categoria.value = contrato?.categoria || CATEGORIAS_CONTRATO[0].id;
  const dia = el("input", { class: "campo", inputmode: "numeric", maxlength: "2", placeholder: "1 a 31", "aria-label": t.diaVencimento, value: contrato ? String(contrato.vencimentoDia) : "" });
  const valor = el("input", { class: "campo", inputmode: "decimal", placeholder: t.valorExemplo, "aria-label": t.valor, value: contrato?.valorCentavos ? semCifrao(contrato.valorCentavos) : "" });
  const erro = el("p", { class: "aviso", role: "status", texto: "" });

  let gravando = false;
  const terminar = async (acao) => {
    if (gravando) return;
    gravando = true;
    try {
      await acao();
      await rascunhos.descartar(chave);
      j.fechar();
      await aoSalvar();
    } catch (e) {
      erro.textContent = e.message;
      gravando = false;
    }
  };
  const salvar = () => {
    const v = validarContrato({ nome: nome.value, categoria: categoria.value, vencimentoDia: dia.value, valor: valor.value });
    if (!v.ok) { erro.textContent = v.erros.nome || v.erros.categoria || v.erros.dia || v.erros.valor; return; }
    terminar(() => servicoContratos.salvar(v.dados, contrato ? contrato.id : null));
  };
  const apagar = () => modal({
    titulo: t.apagarTitulo,
    conteudo: t.confirmaApagar,
    botoes: [
      { rotulo: t.nao, tipo: "fantasma" },
      { rotulo: t.sim, tipo: "perigo", aoClicar: () => terminar(() => servicoContratos.apagar(contrato.id)) },
    ],
  });

  // JÁ PAGUEI também na edição, quando há um vencimento em aberto (atrasado ou chegando).
  const aberto = contrato ? vencimentoEmAberto(contrato, lancamentos, diaDoJogo()) : null;
  const jaPaguei = aberto ? botao(t.jaPaguei, "primario", () => {
    j.fechar();
    aoPagar(pedidoDePagamento(contrato, aberto.venc, () => {}));
  }) : null;

  j.corpo.append(
    rotulo(t.nome), nome, ...(recuperado ? [avisoRascunho()] : []),
    rotulo(t.categoria), categoria,
    rotulo(t.diaVencimento), dia,
    rotulo(t.valor), valor,
    erro,
    ...(jaPaguei ? [el("div", { class: "grupo-botoes" }, [jaPaguei])] : []),
    el("div", { class: "grupo-botoes" }, [botao(t.salvar, "primario", salvar), ...(contrato ? [botao(t.apagar, "perigo", apagar)] : [])]),
  );
}

// A tela dos avisos: todos os contratos juntos, cada um com a frase e o JÁ PAGUEI, e um FECHAR no fim.
// avisos: [{ id, chave, ... }] de avisosPendentes(). aoPagar(contrato, aviso) e aoFechar() ficam com quem chama.
export function telaDosContratos(avisos, contratos, textoDe, { aoPagar, aoFechar }) {
  const linhas = avisos.map((a) => {
    const c = contratos.find((x) => x.id === a.id);
    if (!c) return null;
    return el("div", { class: "contrato-aviso" }, [
      mensagemSistema(textoDe(c, a)),
      botao(t.jaPaguei, "primario", () => aoPagar(c, a)),
    ]);
  }).filter(Boolean);
  return el("div", { class: "levelup aviso-venc aviso-contratos", role: "alertdialog", "aria-label": t.avisoTitulo }, [
    el("div", { class: "contratos-caixa" }, [
      el("div", { class: "conquista-icone", texto: "📜" }),
      el("h2", { class: "titulo-contratos", texto: t.avisoTitulo }),
      ...linhas,
      botao(t.fechar, "fantasma", aoFechar),
    ]),
  ]);
}

