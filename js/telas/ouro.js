// Tela OURO: Dungeon do Ouro. Andar, Baús, registro rápido, lista do dia e resumo do mês.
import { el, botao, barra, mensagemSistema, toast, levelUp, telaCheia } from "../ui.js";
import { listarEntreDias } from "../nucleo/db.js";
import { lerDia, lerCacador } from "../nucleo/cacador.js";
import { espelhoDisponivel, servicoEspelho } from "../nucleo/espelho.js";
import { espelho as textosEspelho, dungeon as textosDungeon, monstros as textosMonstros, contratos as textosContratos } from "../textos-v2.js";
import { vivo } from "../nucleo/monstros.js";
import { msgDaRetirada } from "../nucleo/reserva.js";
import { cartaoReserva } from "../reserva-ui.js";
import { secaoContratos } from "../contratos-ui.js";
import { servicoContratos, contratosEmAberto } from "../nucleo/contratos.js";
import { secaoMonstros, cartaoConferencia, perguntaMonstro, celebrar } from "../monstros-ui.js";
import { BAUS, bausDeGastoDaConfig, destinosDaSobra, bauDaCategoria, bauDoLancamento, temGuerraAtiva, temGuerraNoHistorico } from "../nucleo/baus.js";
import { servicoDungeon } from "../nucleo/dungeon.js";
import { nomeBau, tituloDungeon, cartaoAndar, cartaoComecar, cartaoVirada, secaoBaus, fluxoDistribuir, botaoPergaminho, pergaminhoNaPrimeiraVez } from "../baus-ui.js";
import { marcarSemGastos, registrarLancamento, editarLancamento, apagarLancamento } from "../nucleo/diario.js";
import {
  CATEGORIAS_SAIDA, CATEGORIAS_ENTRADA, categoriaPorId, resumoPeriodo, mesDoDia, limitesDoMes, somarMes, nomeDoMes,
  limitesDaData, dataDoLancamentoValida, agruparPorDia, tituloDoDia, ehMovimento, tagsDoLancamento, foraDoEssencial,
  SEM_PERGUNTA_DE_IMPULSO,
} from "../nucleo/ouro.js";
import { diaDoJogo } from "../nucleo/dia.js";
import { formatarReais, lerReais, formatarData } from "../nucleo/formato.js";
import { mensagens, avisos, preencher } from "../textos.js";
import { rascunhos } from "../nucleo/rascunho.js";
import { criarLigador, avisoRascunho } from "../rascunho-ui.js";
import { pegarPagamento } from "../vencimento-ui.js";
import { valorNoCampo } from "../nucleo/vencimento.js";
import { servicoRelatorio } from "../nucleo/relatorio-servico.js";
import { cartaoMissoesDeCorte, listaDeRelatorios } from "../relatorio-ui.js";

// Seletor com as opções [valor, texto] e o valor marcado.
function seletor(opcoes, marcado) {
  const s = el("select", { class: "campo" }, opcoes.map(([value, texto]) => el("option", { value, texto })));
  s.value = marcado;
  return s;
}

// "Guardei", "Retirada", "Sobra de novembro"
function nomeMovimento(l) {
  const mes = l.mes ? nomeDoMes(l.mes).split(" ")[0].toLowerCase() : "";
  return preencher(textosDungeon.movimentos[l.tipo], { "MÊS": mes });
}

export async function montar(elemento) {
  const hoje = diaDoJogo();
  const mesAtual = mesDoDia(hoje);
  let mes = mesAtual;
  let mensagensTela = [];
  const diasAbertos = new Set(); // dias anteriores que o jogador abriu
  const conquistas = []; // andar concluído e Baú Selado aberto: ficam enquanto a tela estiver aberta
  let config = null; // os Baús (null antes de configurar)
  let monstros = [];
  let modo; // ordem de ataque
  let golpe = null; // último ataque: o HP desce animado no próximo desenho
  let reserva = null;
  let contratos = { contratos: [], lancamentos: [] }; // os Contratos e os gastos (para saber o que já foi pago)

  // Mensagens do Sistema depois de salvar/editar/apagar.
  function mostrarResultado(r, lancamento) {
    const msgs = [];
    if (r.sync.pagouRegistro) msgs.push(mensagens.ouroConcluido);
    if (lancamento?.impulso && lancamento.tipo === "saida") msgs.push(mensagens.impulso);
    mensagensTela = msgs;
    for (const n of r.sync.subiuPara || []) levelUp(n, preencher(mensagens.levelUp, { N: n }));
    mostrarLuta(r.luta);
  }

  // Golpe num monstro, derrota, guardião ou andar: mensagens, animação e level up.
  function mostrarLuta(luta) {
    if (!luta) return;
    conquistas.push(...luta.mensagens);
    const derrota = !!luta.derrotados?.length;
    celebrar(derrota ? "👹" : "🏆", luta.mensagens);
    for (const n of luta.subiuPara) levelUp(n, preencher(mensagens.levelUp, { N: n }));
    if (luta.atacado && !luta.derrotados.includes(luta.atacado.id)) golpe = luta.atacado;
  }

  const aposMonstro = async (luta) => { mostrarLuta(luta); await desenhar(); };

  // Depois de GUARDEI ou TIRAR. Usar a reserva numa hora de aperto não tem castigo.
  async function aposMovimento(r) {
    mostrarResultado(r, r.lancamento);
    const aviso = msgDaRetirada(reserva, r.lancamento);
    if (aviso) { mensagensTela = [...mensagensTela, aviso]; celebrar("🌊", [aviso]); }
    mes = mesAtual;
    await desenhar();
  }

  const depoisDeApagar = async (id, j) => {
    if (!confirm("Apagar este lançamento?")) return false;
    const r = await apagarLancamento(id);
    j.fechar();
    mostrarResultado(r, null);
    await desenhar();
    return true;
  };

  // GUARDEI, retirada e sobra: dá para corrigir o valor (e o motivo ou o destino) ou apagar.
  function editarMovimento(l) {
    const j = telaCheia("EDITAR LANÇAMENTO");
    const valor = el("input", { class: "campo", inputmode: "decimal", value: formatarReais(l.valorCentavos).replace("R$ ", "") });
    const destino = l.tipo === "sobra" && config ? seletor([...new Set([l.bau, ...destinosDaSobra(config)])].map((b) => [b, nomeBau(b)]), l.bau) : null;
    const motivo = l.tipo === "retirada" ? el("input", { class: "campo", type: "text", maxlength: "120", value: l.motivo || "" }) : null;
    const erro = el("p", { class: "aviso", texto: "" });
    j.corpo.append(
      el("p", { class: "pergunta-area", texto: `${nomeMovimento(l)} · ${nomeBau(l.bau)}` }),
      el("label", { class: "rotulo", texto: "Valor" }), valor,
      ...(destino ? [el("label", { class: "rotulo", texto: textosDungeon.bau }), destino] : []),
      ...(motivo ? [el("label", { class: "rotulo", texto: textosDungeon.motivo }), motivo] : []),
      erro,
      el("div", { class: "acoes" }, [
        botao("SALVAR", "primario", async () => {
          const v = lerReais(valor.value);
          if (!v || v <= 0) { erro.textContent = textosDungeon.valorInvalido; return; }
          if (motivo && !motivo.value.trim()) { erro.textContent = textosDungeon.faltaMotivo; return; }
          const r = await editarLancamento(l.id, { valorCentavos: v, ...(destino ? { bau: destino.value } : {}), ...(motivo ? { motivo: motivo.value } : {}) });
          j.fechar();
          if (r) mostrarResultado(r, r.lancamento);
          await desenhar();
        }),
        botao("APAGAR", "perigo", () => depoisDeApagar(l.id, j)),
      ]),
    );
  }

  async function abrirEdicao(l) {
    if (ehMovimento(l)) return editarMovimento(l);
    const j = telaCheia("EDITAR LANÇAMENTO");
    const ehSaida = l.tipo === "saida";
    const valor = el("input", { class: "campo", inputmode: "decimal", value: formatarReais(l.valorCentavos).replace("R$ ", "") });
    const cat = el("select", { class: "campo" }, (ehSaida ? CATEGORIAS_SAIDA : CATEGORIAS_ENTRADA).map((c) => {
      const o = el("option", { value: c.id, texto: `${c.emoji} ${c.nome}` });
      if (c.id === l.categoria) o.selected = true;
      return o;
    }));
    const ess = el("select", { class: "campo" }, [
      el("option", { value: "1", texto: "Essencial" }),
      el("option", { value: "0", texto: "Não essencial" }),
    ]);
    ess.value = l.essencial ? "1" : "0";
    const rotuloEss = el("label", { class: "rotulo", texto: "Essencial?" });
    // Doação não é essencial nem não essencial: a pergunta some.
    const mostrarEss = () => { ess.hidden = rotuloEss.hidden = foraDoEssencial({ categoria: cat.value }); };
    cat.addEventListener("change", mostrarEss);
    mostrarEss();
    const imp = el("select", { class: "campo" }, [
      el("option", { value: "0", texto: "Não foi por impulso" }),
      el("option", { value: "1", texto: "Foi por impulso" }),
    ]);
    imp.value = l.impulso ? "1" : "0";
    const rotuloImp = el("label", { class: "rotulo", texto: "Impulso?" });
    const mostrarImp = () => { imp.hidden = rotuloImp.hidden = cat.value === "dividas"; };
    cat.addEventListener("change", mostrarImp);
    mostrarImp();
    const nota = el("input", { class: "campo", type: "text", maxlength: "120", placeholder: "Nota (opcional)", value: l.nota || "" });
    // Com os Baús criados, dá para mudar de onde o gasto saiu.
    let bau = null;
    if (ehSaida && config) {
      const atual = bauDoLancamento(l, { temGuerra: temGuerraNoHistorico(config) }) || "";
      const opcoes = [...new Set([...(atual ? [atual] : []), ...bausDeGastoDaConfig(config)])]; // gasto antigo da Guerra desfeita continua dela
      bau = seletor([...(atual ? [] : [["", "—"]]), ...opcoes.map((b) => [b, nomeBau(b)])], atual);
      cat.addEventListener("change", () => { const b = bauDaCategoria(cat.value, { temGuerra: temGuerraAtiva(config) }); if (b) bau.value = b; });
    }
    // Em "Dívidas e parcelas", dá para trocar o monstro atacado (o HP volta e bate de novo).
    let alvo = null;
    let linhasAlvo = [];
    const escolhiveis = monstros.filter((m) => vivo(m) || m.id === l.monstroId);
    if (ehSaida && config && escolhiveis.length) {
      alvo = seletor([["", textosMonstros.nenhum], ...escolhiveis.map((m) => [String(m.id), m.nome])], escolhiveis.some((m) => m.id === l.monstroId) ? String(l.monstroId) : "");
      const rotuloAlvo = el("label", { class: "rotulo", texto: textosMonstros.atacado });
      const mostrarAlvo = () => { alvo.hidden = rotuloAlvo.hidden = cat.value !== "dividas"; };
      cat.addEventListener("change", mostrarAlvo);
      mostrarAlvo();
      linhasAlvo = [rotuloAlvo, alvo];
    }
    const erro = el("p", { class: "aviso", texto: "" });
    const chaveNota = `ouro:nota:${l.id}`;
    const recuperado = await criarLigador()(nota, chaveNota);

    j.corpo.append(
      el("label", { class: "rotulo", texto: "Valor" }), valor,
      el("label", { class: "rotulo", texto: "Categoria" }), cat,
      ...(ehSaida ? [rotuloEss, ess, rotuloImp, imp] : []),
      ...(bau ? [el("label", { class: "rotulo", texto: textosDungeon.bau }), bau] : []),
      ...linhasAlvo,
      el("label", { class: "rotulo", texto: "Nota" }), nota,
      ...(recuperado ? [avisoRascunho()] : []),
      erro,
      el("div", { class: "acoes" }, [
        botao("SALVAR", "primario", async () => {
          const v = lerReais(valor.value);
          if (!v || v <= 0) { erro.textContent = "Digite um valor maior que zero."; return; }
          const r = await editarLancamento(l.id, {
            valorCentavos: v, categoria: cat.value, nota: nota.value.trim(),
            ...(ehSaida ? { essencial: ess.value === "1", impulso: imp.value === "1" } : {}),
            ...(bau ? { bau: bau.value || null } : {}),
            ...(alvo ? { monstroId: cat.value === "dividas" && alvo.value ? Number(alvo.value) : null } : {}),
          });
          await rascunhos.descartar(chaveNota);
          j.fechar();
          if (r) mostrarResultado(r, r.lancamento);
          await desenhar();
          // o valor da entrada mudou: a divisão antiga não vale mais
          if (r && config && !ehSaida && l.distribuicao && !r.lancamento.distribuicao) fluxoDistribuir(r.lancamento, config, desenhar);
        }),
        botao("APAGAR", "perigo", async () => {
          if (await depoisDeApagar(l.id, j)) await rascunhos.descartar(chaveNota);
        }),
      ]),
    );
  }

  // Fluxo rápido: valor -> categoria -> (essencial e Baú se "Outros") -> impulso (só gasto).
  // pagamento (JÁ PAGUEI do aviso de vencimento): já é Dívidas e parcelas naquele monstro, ou o gasto de um Contrato, só falta o valor.
  function novoLancamento(tipo, pagamento = null) {
    const ehSaida = tipo === "saida";
    const j = telaCheia(ehSaida ? "NOVO GASTO" : "NOVA ENTRADA", pagamento?.aoFechar);
    let valorCentavos = 0;
    let dataEscolhida = null; // null = hoje

    function passoValor() {
      const hojeAgora = diaDoJogo();
      const { min, max } = limitesDaData(hojeAgora);
      const data = el("input", { class: "campo campo-data", type: "date", min, max, value: hojeAgora, "aria-label": "Data" });
      const campo = el("input", { class: "campo campo-valor", inputmode: "decimal", placeholder: "0,00", "aria-label": "Valor em reais" });
      const erro = el("p", { class: "aviso", texto: "" });
      const ok = () => {
        const v = lerReais(campo.value);
        if (!v || v <= 0) { erro.textContent = "Digite um valor maior que zero."; return; }
        if (!dataDoLancamentoValida(data.value, hojeAgora)) {
          erro.textContent = `Escolha uma data de ${formatarData(min)} até ${formatarData(max)}.`;
          return;
        }
        valorCentavos = v;
        dataEscolhida = data.value === hojeAgora ? null : data.value;
        if (pagamento?.contratoId) salvar({ categoria: pagamento.categoria, impulso: false, contratoId: pagamento.contratoId, contratoVencimento: pagamento.contratoVencimento });
        else if (pagamento) salvar({ categoria: "dividas", monstroId: pagamento.monstroId, vencimento: pagamento.vencimento });
        else passoCategoria();
      };
      campo.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
      const alvo = pagamento && !pagamento.contratoId && monstros.find((m) => m.id === pagamento.monstroId);
      if (pagamento?.valorCentavos) campo.value = valorNoCampo(pagamento.valorCentavos);
      j.corpo.replaceChildren(
        ...(alvo ? [el("p", { class: "pergunta-area", texto: `👹 ${alvo.nome} · ${categoriaPorId("saida", "dividas").nome}` })] : []),
        ...(pagamento?.contratoId ? [el("p", { class: "pergunta-area", texto: preencher(textosContratos.pagamento, { NOME: pagamento.nome, CATEGORIA: categoriaPorId("saida", pagamento.categoria).nome }) })] : []),
        el("label", { class: "rotulo", texto: "Quanto foi? (R$)" }), campo,
        el("label", { class: "rotulo", texto: "Data" }), data,
        erro, botao("OK", "primario", ok),
      );
      setTimeout(() => { campo.focus(); campo.select(); }, 50);
    }

    function passoCategoria() {
      const lista = ehSaida ? CATEGORIAS_SAIDA : CATEGORIAS_ENTRADA;
      const grade = el("div", { class: "grade-cat" }, lista.map((c) =>
        el("button", { class: "botao cat", type: "button" }, [
          el("span", { class: "emoji", texto: c.emoji }),
          el("span", { texto: c.nome }),
        ])
      ));
      grade.querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => escolheu(lista[i])));
      j.corpo.replaceChildren(el("p", { class: "valor-grande", texto: formatarReais(valorCentavos) }), el("p", { class: "rotulo", texto: "Categoria" }), grade);
    }

    // B7: contrato dessa categoria com vencimento em aberto? Pergunta antes do impulso.
    function escolheu(cat) {
      if (!ehSaida) return salvar({ categoria: cat.id });
      const abertos = contratosEmAberto(contratos.contratos, contratos.lancamentos, cat.id, diaDoJogo());
      if (abertos.length) return passoContrato(cat, abertos);
      seguir(cat);
    }

    // [É O PAGAMENTO DE UM CONTRATO?]: um botão por contrato e "NÃO, É OUTRO GASTO" (o caminho normal).
    // Escolheu um: grava como o JÁ PAGUEI, sem perguntar de impulso, no vencimento atrasado (se houver) ou no próximo.
    function passoContrato(cat, abertos) {
      const opcoes = abertos.map(({ contrato, aberto }) => {
        const b = botao(preencher(textosContratos.contrato, { NOME: contrato.nome }), "", () => salvar({ categoria: cat.id, impulso: false, contratoId: contrato.id, contratoVencimento: aberto.venc }));
        b.classList.add("opcao");
        return b;
      });
      const outro = botao(textosContratos.outroGasto, "fantasma", () => seguir(cat));
      outro.classList.add("opcao");
      j.corpo.replaceChildren(mensagemSistema(textosContratos.pergunta), el("div", { class: "opcoes" }, [...opcoes, outro]));
    }

    function seguir(cat) {
      if (cat.essencialPadrao === null) return passoEssencial(cat);
      if (cat.id === "dividas" && config && monstros.some(vivo)) return passoMonstro(cat);
      if (SEM_PERGUNTA_DE_IMPULSO.includes(cat.id)) return salvar({ categoria: cat.id, impulso: false });
      passoImpulso(cat, cat.essencialPadrao);
    }

    // Um toque a mais nos gastos de dívida.
    function passoMonstro(cat) {
      j.corpo.replaceChildren(...perguntaMonstro(monstros, modo, (monstroId) => salvar({ categoria: cat.id, impulso: false, monstroId })));
    }

    // "Outros" não tem Baú próprio: um toque escolhe.
    function passoBau(cat, essencial) {
      if (!config) return passoImpulso(cat, essencial);
      j.corpo.replaceChildren(
        el("p", { class: "pergunta-area", texto: textosDungeon.qualBau }),
        el("div", { class: "grade-cat" }, bausDeGastoDaConfig(config).map((id) => {
          const b = el("button", { class: "botao cat", type: "button" }, [el("span", { class: "emoji", texto: BAUS[id].emoji }), el("span", { texto: BAUS[id].nome })]);
          b.addEventListener("click", () => passoImpulso(cat, essencial, id));
          return b;
        })),
      );
    }

    function passoEssencial(cat) {
      j.corpo.replaceChildren(
        el("p", { class: "pergunta-area", texto: "Esse gasto foi essencial?" }),
        el("div", { class: "acoes" }, [
          botao("ESSENCIAL", "primario", () => passoBau(cat, true)),
          botao("NÃO ESSENCIAL", "fantasma", () => passoBau(cat, false)),
        ]),
      );
    }

    function passoImpulso(cat, essencial, bau) {
      j.corpo.replaceChildren(
        el("p", { class: "pergunta-area", texto: "Foi por impulso?" }),
        el("div", { class: "acoes" }, [
          botao("NÃO", "primario", () => salvar({ categoria: cat.id, essencial, impulso: false, bau })),
          botao("SIM", "perigo", () => salvar({ categoria: cat.id, essencial, impulso: true, bau })),
        ]),
      );
    }

    let gravando = false;
    async function salvar(extra) {
      if (gravando) return;
      gravando = true;
      const r = await registrarLancamento({ tipo, valorCentavos, ...extra }, dataEscolhida);
      j.fechar();
      pagamento?.aoFechar();
      mostrarResultado(r, r.lancamento);
      mes = mesDoDia(r.lancamento.dia); // mostra o mês em que o lançamento entrou
      diasAbertos.add(r.lancamento.dia); // e deixa o dia dele aberto
      await desenhar();
      const aviso = dataEscolhida ? `Lançamento salvo em ${formatarData(r.lancamento.dia)}.` : "Lançamento salvo.";
      const avisar = (lancamento) => toast(aviso, { duracao: 6000, acao: { rotulo: "ADICIONAR NOTA", aoClicar: () => abrirEdicao(lancamento) } });
      if (ehSaida || !config) return avisar(r.lancamento);
      // entrada: [DISTRIBUIR NOS BAÚS?]
      fluxoDistribuir(r.lancamento, config, async () => {
        await desenhar();
        const { lancamentos } = await servicoDungeon.estado();
        avisar(lancamentos.find((x) => x.id === r.lancamento.id) || r.lancamento);
      });
    }

    passoValor();
  }

  // Uma linha de lançamento; tocar abre a edição.
  function linhaLancamento(l) {
    if (ehMovimento(l)) {
      const movimento = el("button", { class: "lancamento", type: "button" }, [
        el("span", { class: "emoji", texto: BAUS[l.bau]?.emoji || "•" }),
        el("span", { class: "l-nome" }, [el("span", { texto: `${nomeMovimento(l)} · ${BAUS[l.bau]?.nome || l.bau}` }), ...(l.motivo ? [el("span", { class: "tag", texto: l.motivo })] : [])]),
        el("strong", { class: "movimento-valor", texto: formatarReais(l.valorCentavos) }),
      ]);
      movimento.addEventListener("click", () => abrirEdicao(l));
      return movimento;
    }
    const c = categoriaPorId(l.tipo, l.categoria);
    const tags = tagsDoLancamento(l).map((t) => (t === "impulso"
      ? el("span", { class: "tag perigo", texto: "IMPULSO" })
      : el("span", { class: "tag", texto: "NÃO ESSENCIAL" })));
    const linha = el("button", { class: "lancamento", type: "button" }, [
      el("span", { class: "emoji", texto: c?.emoji || "•" }),
      el("span", { class: "l-nome" }, [el("span", { texto: c?.nome || l.categoria }), ...tags]),
      el("strong", { class: l.tipo === "entrada" ? "entrada-valor" : "", texto: `${l.tipo === "entrada" ? "+" : "−"}${formatarReais(l.valorCentavos)}` }),
    ]);
    linha.addEventListener("click", () => abrirEdicao(l));
    return linha;
  }

  // Dia anterior: cabeçalho que abre e fecha a lista (sem redesenhar a tela).
  function blocoDoDia(grupo) {
    const itens = el("div", { class: "dia-itens" }, grupo.lancamentos.map(linhaLancamento));
    const cabecalho = el("button", { class: "dia-cabecalho", type: "button" });
    const atualizar = () => {
      const aberto = diasAbertos.has(grupo.dia);
      cabecalho.textContent = tituloDoDia(grupo, aberto);
      cabecalho.setAttribute("aria-expanded", String(aberto));
      itens.hidden = !aberto;
    };
    cabecalho.addEventListener("click", () => {
      if (!diasAbertos.delete(grupo.dia)) diasAbertos.add(grupo.dia);
      atualizar();
    });
    atualizar();
    return el("div", {}, [cabecalho, itens]);
  }

  // Espelho do Dinheiro: convite, retomada ou, depois de feito, o compromisso com o "refazer".
  async function cartaoEspelho() {
    const cacador = await lerCacador();
    if (!espelhoDisponivel(cacador)) return null;
    const andamento = await servicoEspelho.carregar();
    const filhos = [el("h2", { class: "subtitulo-azul", texto: `💰 ${textosEspelho.cartao}` })];
    if (cacador.compromissoOuro) {
      filhos.push(el("p", { class: "rotulo", texto: textosEspelho.compromisso }), el("p", { class: "compromisso", texto: cacador.compromissoOuro }));
    }
    if (andamento || !cacador.espelho) {
      filhos.push(el("div", { class: "grupo-botoes" }, [
        botao(andamento ? textosEspelho.continuar : textosEspelho.comecar, "primario", () => { location.hash = "#espelho"; }),
      ]));
    } else {
      filhos.push(el("a", { class: "link-discreto", href: "#espelho/refazer", texto: textosEspelho.refazer }));
    }
    return el("div", { class: "cartao destaque-noite" }, filhos);
  }

  // Conta a virada do mês, confere guardiões e andares e abre o Baú Selado na data.
  async function lerDungeon() {
    const virada = await servicoDungeon.verificarVirada();
    const andar = await servicoDungeon.atualizarAndar();
    mostrarLuta(andar);
    if (await servicoDungeon.abrirSelado()) conquistas.push(textosDungeon.seladoAberto);
    const estado = await servicoDungeon.estado();
    ({ config, monstros, modo, reserva } = estado);
    contratos = await servicoContratos.estado();
    return { virada, andar, estado };
  }

  const doContrato = () => secaoContratos(contratos, { aoMudar: desenhar, aoPagar: (pedido) => novoLancamento("saida", pedido) });

  async function desenhar() {
    const { virada, andar, estado } = await lerDungeon();
    const lim = limitesDoMes(mes);
    const doMes = await listarEntreDias("ouro", lim.inicio, lim.fim);
    const r = resumoPeriodo(doMes);
    const { hoje: doDia, anteriores } = agruparPorDia(doMes, hoje);
    const dia = await lerDia();

    const numero = (rotulo, valor, negativo) => el("div", { class: "num" }, [
      el("span", { class: "num-rotulo", texto: rotulo }),
      el("strong", { class: negativo ? "negativo" : "", texto: formatarReais(valor) }),
    ]);

    const partes = [];
    for (const t of [...conquistas, ...mensagensTela]) partes.push(mensagemSistema(t));
    if (virada) partes.push(cartaoVirada(virada, config, desenhar));
    const conferir = config && cartaoConferencia(monstros, aposMonstro);
    if (conferir) partes.push(conferir);
    partes.push(andar ? cartaoAndar(andar) : cartaoComecar(desenhar));

    partes.push(el("div", { class: "botoes-ouro" }, [
      botao("+ GASTO", "gasto", () => novoLancamento("saida")),
      botao("+ ENTRADA", "entrada", () => novoLancamento("entrada")),
    ]));

    const doCorte = cartaoMissoesDeCorte(await servicoRelatorio.missoesDoMes());
    if (doCorte) partes.push(doCorte);

    if (config) {
      partes.push(...secaoBaus(estado, { mudou: desenhar, movimento: aposMovimento }));
      partes.push(...secaoMonstros(estado, { aoMudar: aposMonstro, golpe }));
      partes.push(...doContrato());
      const daReserva = cartaoReserva(estado, andar?.andar, { aoMudar: aposMonstro, movimento: aposMovimento });
      if (daReserva) partes.push(daReserva);
    }
    if (!config) partes.push(...doContrato()); // sem os Baús não há Monstros: os Contratos ficam no mesmo lugar da tela
    const doEspelho = await cartaoEspelho();
    if (doEspelho) partes.push(doEspelho);

    // Resumo do mês, com seletor
    partes.push(el("div", { class: "cartao" }, [
      el("div", { class: "seletor-mes" }, [
        botao("◀", "fantasma", () => { mes = somarMes(mes, -1); mensagensTela = []; desenhar(); }),
        el("strong", { texto: nomeDoMes(mes) }),
        botao("▶", "fantasma", () => { if (mes < mesAtual) { mes = somarMes(mes, 1); mensagensTela = []; desenhar(); } }),
      ]),
      el("div", { class: "numeros" }, [numero("ENTROU", r.entrou), numero("SAIU", r.saiu), numero("SOBROU", r.sobrou, r.sobrou < 0)]),
    ]));

    // HOJE (só no mês atual): sempre aberto
    if (mes === mesAtual) {
      const cartaoHoje = el("div", { class: "cartao" }, [el("h2", { class: "subtitulo-azul", texto: "HOJE" })]);
      if (!doDia.length) cartaoHoje.append(el("p", { class: "desc", texto: dia.semGastos ? "Hoje: nenhum gasto registrado." : "Nenhum lançamento hoje." }));
      cartaoHoje.append(...doDia.map(linhaLancamento));
      if (!dia.semGastos && !doDia.some((l) => l.tipo === "saida")) {
        cartaoHoje.append(botao("HOJE NÃO GASTEI NADA", "primario", async () => {
          const s = await marcarSemGastos();
          mostrarResultado({ sync: s }, null);
          await desenhar();
        }));
      }
      partes.push(cartaoHoje);
    }

    // DIAS ANTERIORES do mês escolhido: um por linha, fechados
    if (anteriores.length) {
      partes.push(el("div", { class: "cartao" }, [
        el("h2", { class: "subtitulo-azul", texto: "DIAS ANTERIORES" }),
        ...anteriores.map(blocoDoDia),
      ]));
    } else if (mes !== mesAtual) {
      partes.push(el("div", { class: "cartao" }, [el("p", { class: "desc", texto: "Nenhum lançamento neste mês." })]));
    }

    // Resumo do mês: essencial × não essencial, impulsos e top 3
    const mesCartao = el("div", { class: "cartao" }, [el("h2", { class: "subtitulo-azul", texto: "O MÊS" })]);
    const doConsumo = r.essencial + r.naoEssencial; // a doação não entra nessa divisão
    if (doConsumo > 0) {
      const pctEss = Math.round((r.essencial / doConsumo) * 100);
      mesCartao.append(
        el("div", { class: "resumo-topo" }, [el("span", { texto: `Essencial ${formatarReais(r.essencial)}` }), el("span", { texto: `Não essencial ${formatarReais(r.naoEssencial)}` })]),
        barra(pctEss, 100, "xp"),
        el("p", { class: "desc", texto: `${pctEss}% essencial · ${100 - pctEss}% não essencial` }),
      );
    } else if (!r.saiu) {
      mesCartao.append(el("p", { class: "desc", texto: "Nenhum gasto neste mês." }));
    }
    if (r.doacao > 0) mesCartao.append(el("p", { class: "desc linha-doacao", texto: preencher(textosDungeon.linhaDoacao, { VALOR: formatarReais(r.doacao) }) }));
    mesCartao.append(el("p", { class: "desc", texto: `Impulsos: ${r.qtdImpulsos} (${formatarReais(r.impulsos)})` }));
    if (r.porCategoria.length) {
      mesCartao.append(el("p", { class: "rotulo", texto: "Onde mais saiu" }));
      r.porCategoria.slice(0, 3).forEach((p, i) => {
        const c = categoriaPorId("saida", p.categoria);
        mesCartao.append(el("div", { class: "resumo-topo" }, [el("span", { texto: `${i + 1}. ${c?.emoji || ""} ${c?.nome || p.categoria}` }), el("strong", { texto: formatarReais(p.total) })]));
      });
    }
    partes.push(mesCartao);
    const historico = listaDeRelatorios(await servicoRelatorio.meses());
    if (historico) partes.push(historico);

    partes.push(el("p", { class: "aviso", texto: avisos.financas }));
    const rolagem = window.scrollY; // redesenhar não tira o jogador do lugar
    const topo = el("div", { class: "topo-dungeon" }, [
      el("h1", { class: "titulo-tela", texto: andar ? tituloDungeon(andar.andar) : textosDungeon.titulo }),
      botaoPergaminho(() => config, desenhar),
    ]);
    elemento.replaceChildren(topo, ...partes);
    window.scrollTo(0, rolagem);
    if (golpe) {
      elemento.querySelector(`[data-monstro="${golpe.id}"]`)?.scrollIntoView({ block: "center" });
      golpe = null;
    }
  }

  await desenhar();
  const pagamento = pegarPagamento();
  if (pagamento) return novoLancamento("saida", pagamento);
  // depois de a tela aparecer (o app ainda está terminando a troca de rota)
  setTimeout(() => pergaminhoNaPrimeiraVez(config, desenhar), 0);
}
