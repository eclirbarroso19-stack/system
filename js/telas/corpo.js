// Tela CORPO: Checagem de Segurança, dias de treino, treino do dia, registro e histórico.
import { el, botao, barra, mensagemSistema, modal, levelUp } from "../ui.js";
import { lerCacador, lerDia } from "../nucleo/cacador.js";
import { diaDoJogo } from "../nucleo/dia.js";
import { formatarData, formatarNumero } from "../nucleo/formato.js";
import { treinoDoDia, diasTreinoEfetivos, cargaDaSemana, podeDescansar, diasTreinoDoDia, agruparPorMes, tituloDoMes, detalheDoTreino } from "../nucleo/treino.js";
import {
  PARTES, NOME_MAX, rankDoCorpo, exerciciosDaParte, padroesDoExtra, sugerirParte, alternarParte, lerExtras, textoDoExtra,
  chaveTabela, chaveExtra, exerciciosMarcados, escolhasDoTreino,
} from "../nucleo/exercicios.js";
import { rascunhos } from "../nucleo/rascunho.js";
import { criarLigador } from "../rascunho-ui.js";
import { corpoTreino } from "../textos-v2.js";
import { mesDoDia } from "../nucleo/ouro.js";
import {
  salvarParq, salvarDiasTreino, registrarTreino, registrarDescanso, fadigaAtual, criarExercicio, tirarExercicio,
} from "../nucleo/saude.js";
import { listar } from "../nucleo/db.js";
import { nomeDaMaestria } from "../nucleo/maestria.js";
import { checagemSeguranca, mensagens, avisos, preencher, msgMissaoConcluida, diaDeTreino, mudancaAmanha } from "../textos.js";

const MODALIDADES = ["Calistenia", "Academia", "Caminhada/Corrida", "Esporte", "Outro"];
const CHAVE_ESCOLHAS = "corpo:escolhas"; // partes ligadas, exercícios marcados e janela aberta (rascunho do dia)
const CHAVES_JANELA = ["corpo:extra:nome", "corpo:extra:series", "corpo:extra:valor", "corpo:extra:kg"];
// Segunda a domingo (0 = domingo no JavaScript)
const SEMANA = [{ r: "S", d: 1, n: "segunda" }, { r: "T", d: 2, n: "terça" }, { r: "Q", d: 3, n: "quarta" }, { r: "Q", d: 4, n: "quinta" }, { r: "S", d: 5, n: "sexta" }, { r: "S", d: 6, n: "sábado" }, { r: "D", d: 0, n: "domingo" }];

export async function montar(elemento) {
  let mensagensTela = [];
  let escolhas = null; // { partes, marcados: Set, janela } do dia; vem do rascunho na primeira vez
  let janelaRestaurada = false;
  const salvarEscolhas = () => rascunhos.guardar(CHAVE_ESCOLHAS, { partes: escolhas.partes, marcados: [...escolhas.marcados], janela: escolhas.janela });
  async function carregarEscolhas() {
    if (escolhas) return;
    const e = escolhasDoTreino(await rascunhos.recuperarEscolhas(CHAVE_ESCOLHAS));
    escolhas = { partes: e.partes, marcados: new Set(e.marcados), janela: e.janela };
  }
  const mesesAbertos = new Map(); // mês -> aberto? (o que a pessoa tocou vale até sair da tela; sem toque, só o mês atual abre)

  function passoParq() {
    const respostas = [];
    function pergunta(i) {
      elemento.replaceChildren(
        el("h1", { class: "titulo-tela", texto: "CHECAGEM DE SEGURANÇA" }),
        el("p", { class: "aviso", texto: `Pergunta ${i + 1} de ${checagemSeguranca.perguntas.length}` }),
        el("p", { class: "pergunta-area", texto: checagemSeguranca.perguntas[i] }),
        el("div", { class: "grupo-botoes" }, [
          botao("SIM", "perigo", () => proxima(i, true)),
          botao("NÃO", "primario", () => proxima(i, false)),
        ]),
        el("p", { class: "aviso", texto: avisos.treino }),
      );
    }
    async function proxima(i, sim) {
      respostas[i] = sim;
      if (i + 1 < checagemSeguranca.perguntas.length) return pergunta(i + 1);
      const parq = await salvarParq(respostas);
      elemento.replaceChildren(
        el("h1", { class: "titulo-tela", texto: "CHECAGEM DE SEGURANÇA" }),
        mensagemSistema(parq.temRisco ? checagemSeguranca.atencao : checagemSeguranca.liberado),
        ...(parq.temRisco ? [el("p", { class: "desc", texto: `Enquanto isso, a missão de treino vira: ${checagemSeguranca.caminhadaLeve}. Em Ajustes você marca "${checagemSeguranca.liberadoMedico}" quando o médico liberar.` })] : []),
        botao("CONTINUAR", "primario", () => desenhar()),
      );
    }
    pergunta(0);
  }

  function abrirRegistro(minutosPadrao, modalidadePadrao, { partes = [], exercicios = [] } = {}) {
    let minutos = minutosPadrao;
    const mostrador = el("strong", { class: "minutos", texto: `${minutos} min` });
    const ajustar = (d) => () => { minutos = Math.max(5, Math.min(300, minutos + d)); mostrador.textContent = `${minutos} min`; };
    const modalidade = el("select", { class: "campo" }, MODALIDADES.map((m) => {
      const o = el("option", { value: m, texto: m });
      if (m === modalidadePadrao) o.selected = true;
      return o;
    }));
    const valorEsforco = el("strong", { class: "minutos", texto: "5" });
    const esforco = el("input", { type: "range", min: "1", max: "10", value: "5", class: "slider", "aria-label": "Esforço de 1 a 10" });
    esforco.addEventListener("input", () => { valorEsforco.textContent = esforco.value; });
    const corpo = el("div", { class: "fluxo-corpo" }, [
      el("label", { class: "rotulo", texto: "Modalidade" }), modalidade,
      el("label", { class: "rotulo", texto: "Minutos" }),
      el("div", { class: "linha-minutos" }, [botao("−5", "fantasma", ajustar(-5)), mostrador, botao("+5", "fantasma", ajustar(5))]),
      el("label", { class: "rotulo", texto: "Esforço (1 leve – 10 máximo)" }),
      el("div", { class: "linha-minutos" }, [esforco, valorEsforco]),
    ]);
    modal({
      titulo: "REGISTRAR TREINO",
      conteudo: corpo,
      botoes: [
        { rotulo: "Cancelar", tipo: "fantasma" },
        { rotulo: "SALVAR", tipo: "primario", aoClicar: async () => {
          const { concluida } = await registrarTreino({
            modalidade: modalidade.value, minutos, esforco: Number(esforco.value), exercicios, partes,
          });
          escolhas = null;
          await rascunhos.descartar(CHAVE_ESCOLHAS, ...CHAVES_JANELA);
          if (concluida) {
            mensagensTela = [msgMissaoConcluida(concluida.xpGanho, concluida.cristais)];
            if (concluida.todas) mensagensTela.push(mensagens.todasConcluidas);
          } else mensagensTela = ["[TREINO REGISTRADO.]"];
          await desenhar();
          for (const n of concluida?.subiuPara || []) levelUp(n, preencher(mensagens.levelUp, { N: n }));
        } },
      ],
    });
  }

  // Linha de exercício com o toque de marcar (✓/○). Com aoTirar, ganha o ✕ (só para os exercícios criados).
  function linhaExercicio(chave, texto, aoTirar) {
    const pintar = (b) => {
      const feito = escolhas.marcados.has(chave);
      b.className = `exercicio${feito ? " feito" : ""}`;
      b.textContent = `${feito ? "✓" : "○"} ${texto}`;
    };
    const b = el("button", { type: "button" });
    pintar(b);
    b.addEventListener("click", () => {
      if (escolhas.marcados.has(chave)) escolhas.marcados.delete(chave); else escolhas.marcados.add(chave);
      pintar(b);
      salvarEscolhas();
    });
    if (!aoTirar) return b;
    const x = el("button", { class: "tirar-exercicio", type: "button", texto: "✕", "aria-label": "Tirar da lista" });
    x.addEventListener("click", aoTirar);
    return el("div", { class: "linha-exercicio" }, [b, x]);
  }

  function perguntarTirar(parte, ex) {
    const t = corpoTreino.tirar;
    modal({
      titulo: t.titulo,
      conteudo: preencher(t.pergunta, { NOME: ex.nome }),
      botoes: [
        { rotulo: t.nao, tipo: "fantasma" },
        { rotulo: t.sim, tipo: "perigo", aoClicar: async () => {
          await tirarExercicio(parte, ex.id); // só sai da lista guardada; treinos antigos não mudam
          escolhas.marcados.delete(chaveExtra(parte, ex.id));
          salvarEscolhas();
          await desenhar();
        } },
      ],
    });
  }

  // Janela do "+ OUTRO EXERCÍCIO". Os campos e a janela aberta entram no rascunho do dia.
  async function abrirJanelaExtra(parte, rank, unidadeInicial = "repeticoes") {
    const j = corpoTreino.janela;
    const padrao = padroesDoExtra(rank);
    let unidade = unidadeInicial;
    escolhas.janela = { parte, unidade };
    salvarEscolhas();

    const nome = el("input", { class: "campo", type: "text", maxlength: String(NOME_MAX), placeholder: j.nomeDica, autocomplete: "off", "aria-label": j.nome });
    const series = el("input", { class: "campo", type: "number", inputmode: "numeric", min: "1", step: "1", value: String(padrao.series), "aria-label": j.series });
    const valor = el("input", { class: "campo", type: "number", inputmode: "numeric", min: "1", step: "1", value: String(padrao.valor) });
    const kg = el("input", { class: "campo", type: "text", inputmode: "decimal", placeholder: "ex.: 12,5", autocomplete: "off", "aria-label": j.kg });
    const ligar = criarLigador();
    await Promise.all([[nome, 0], [series, 1], [valor, 2], [kg, 3]].map(([campo, i]) => ligar(campo, CHAVES_JANELA[i])));

    const rotuloValor = el("p", { class: "rotulo" });
    const botaoRep = botao(j.repeticoesBotao, "", () => trocar("repeticoes"));
    const botaoSeg = botao(j.segundosBotao, "", () => trocar("segundos"));
    const trocar = (u) => {
      unidade = u;
      rotuloValor.textContent = u === "segundos" ? j.segundos : j.repeticoes;
      valor.setAttribute("aria-label", rotuloValor.textContent);
      botaoRep.className = `botao ${u === "repeticoes" ? "primario ligado" : "fantasma"}`;
      botaoSeg.className = `botao ${u === "segundos" ? "primario ligado" : "fantasma"}`;
      if (escolhas.janela) { escolhas.janela = { parte, unidade: u }; salvarEscolhas(); }
    };
    const erro = el("p", { class: "aviso", role: "alert", texto: "" });

    const fundo = el("div", { class: "modal-fundo" });
    const fechar = () => { fundo.remove(); window.removeEventListener("hashchange", sairDaTela); };
    const sairDaTela = () => fechar(); // trocou de tela: a janela some, mas o rascunho (e a janela aberta) ficam
    window.addEventListener("hashchange", sairDaTela);
    const encerrar = async () => { // ADICIONAR ou Cancelar: o rascunho não é mais necessário
      fechar();
      escolhas.janela = null;
      await rascunhos.descartar(...CHAVES_JANELA);
      salvarEscolhas();
    };
    const adicionar = botao(j.adicionar, "primario", async () => {
      const r = await criarExercicio(parte, { nome: nome.value, series: series.value, valor: valor.value, unidade, kg: kg.value });
      if (!r.ok) { erro.textContent = j.erros[r.erro] || j.erros.nome; return; }
      await encerrar();
      await desenhar();
    });
    const caixa = el("div", { class: "modal janela-extra", role: "dialog", "aria-modal": "true" }, [
      el("h2", { texto: j.titulo }),
      el("p", { class: "rotulo", texto: j.nome }), nome,
      el("p", { class: "rotulo", texto: j.series }), series,
      el("div", { class: "grupo-botoes" }, [botaoRep, botaoSeg]),
      rotuloValor, valor,
      el("p", { class: "rotulo", texto: j.kg }), kg,
      erro,
      el("div", { class: "botoes" }, [botao(j.cancelar, "fantasma", encerrar), adicionar]),
    ]);
    trocar(unidade);
    fundo.append(caixa);
    document.body.append(fundo);
    nome.focus();
  }

  async function desenhar() {
    const cacador = await lerCacador();
    if (!cacador.parq?.respondido) return passoParq();
    const hoje = diaDoJogo();
    const dia = await lerDia();
    await carregarEscolhas();
    const regraHoje = diasTreinoDoDia(dia, cacador.diasTreino);
    const tipo = treinoDoDia(regraHoje, hoje, cacador.parq);
    const partes = [];
    for (const t of mensagensTela) partes.push(mensagemSistema(t));

    // Dias de treino
    const efetivos = new Set(diasTreinoEfetivos(cacador.diasTreino));
    const bolinhas = SEMANA.map((s) => {
      const b = el("button", { class: `bolinha${efetivos.has(s.d) ? " ligada" : ""}`, type: "button", "aria-label": s.n, "aria-pressed": String(efetivos.has(s.d)), texto: s.r });
      b.addEventListener("click", async () => {
        const novo = new Set(efetivos);
        if (novo.has(s.d)) novo.delete(s.d); else novo.add(s.d);
        if (novo.size === 0) return; // pelo menos 1 dia de treino
        await salvarDiasTreino([...novo]);
        mensagensTela = [];
        await desenhar();
      });
      return b;
    });
    partes.push(el("div", { class: "cartao" }, [
      el("h2", { class: "subtitulo-azul", texto: "DIAS DE TREINO" }),
      el("div", { class: "bolinhas" }, bolinhas),
      ...(String(diasTreinoEfetivos(regraHoje)) !== String([...efetivos]) ? [el("p", { class: "aviso", texto: mudancaAmanha })] : []),
    ]));

    // Cartão de hoje
    const hojeCartao = el("div", { class: "cartao" }, [el("h2", { class: "subtitulo-azul", texto: "HOJE" })]);
    if (dia.missoes.treino) {
      hojeCartao.append(el("p", { class: "desc", texto: dia.recuperacao ? "✓ Descanso planejado registrado." : "✓ Treino registrado hoje." }));
      hojeCartao.append(botao("REGISTRAR OUTRO TREINO", "fantasma", () => abrirRegistro(30, "Calistenia")));
    } else if (tipo === "treino") {
      hojeCartao.append(el("p", { class: "aviso", texto: diaDeTreino }));
      const rank = rankDoCorpo(cacador.ranksArea);
      const extras = lerExtras(cacador);
      const sugerida = sugerirParte(await listar("treinos"), hoje);
      const ligadas = escolhas.partes.length ? escolhas.partes : [sugerida];
      escolhas.partes = ligadas;
      hojeCartao.append(el("p", { class: "desc", texto: corpoTreino.escolher }));
      hojeCartao.append(el("div", { class: "partes-treino" }, PARTES.map((p) => {
        const ligada = ligadas.includes(p);
        const b = botao(corpoTreino.partes[p], ligada ? "primario" : "fantasma", async () => {
          escolhas.partes = alternarParte(ligadas, p);
          salvarEscolhas();
          await desenhar();
        });
        b.setAttribute("aria-pressed", String(ligada));
        if (ligada) b.classList.add("ligado");
        return b;
      })));
      hojeCartao.append(el("p", { class: "aviso", texto: preencher(corpoTreino.sugestao, { PARTE: corpoTreino.partes[sugerida] }) }));
      hojeCartao.append(el("p", { class: "desc", texto: corpoTreino.marcar }));
      for (const parte of ligadas) {
        hojeCartao.append(el("h3", { class: "titulo-parte", texto: preencher(corpoTreino.titulo, { MAESTRIA: nomeDaMaestria(rank), PARTE: corpoTreino.partes[parte] }) }));
        for (const texto of exerciciosDaParte(rank, parte)) hojeCartao.append(linhaExercicio(chaveTabela(parte, texto), texto));
        for (const ex of extras[parte]) hojeCartao.append(linhaExercicio(chaveExtra(parte, ex.id), textoDoExtra(ex), () => perguntarTirar(parte, ex)));
        const outro = botao(corpoTreino.outro, "fantasma", () => abrirJanelaExtra(parte, rank));
        outro.classList.add("outro-exercicio");
        hojeCartao.append(outro);
      }
      hojeCartao.append(botao("REGISTRAR TREINO", "primario", () => abrirRegistro(30, "Calistenia", {
        partes: ligadas, exercicios: exerciciosMarcados({ marcados: [...escolhas.marcados], partes: ligadas, rank, extras }),
      })));
      if (escolhas.janela && !janelaRestaurada) { // o celular fechou o app com a janela aberta
        janelaRestaurada = true;
        if (ligadas.includes(escolhas.janela.parte)) abrirJanelaExtra(escolhas.janela.parte, rank, escolhas.janela.unidade);
        else { escolhas.janela = null; salvarEscolhas(); }
      }
    } else if (tipo === "caminhadaLeve") {
      hojeCartao.append(
        el("p", { class: "desc", texto: `${checagemSeguranca.caminhadaLeve}. Converse com um médico antes de treinar pesado.` }),
        botao("REGISTRAR CAMINHADA", "primario", () => abrirRegistro(15, "Caminhada/Corrida")),
        podeDescansar(regraHoje, hoje)
          ? botao("DESCANSO PLANEJADO", "fantasma", () => descansar())
          : el("p", { class: "aviso", texto: diaDeTreino }),
      );
    } else {
      hojeCartao.append(
        el("p", { class: "desc", texto: "Hoje é dia de descanso. O descanso também é treino." }),
        botao("DESCANSO PLANEJADO", "primario", () => descansar()),
        botao("REGISTRAR TREINO", "fantasma", () => abrirRegistro(30, "Calistenia")),
      );
    }
    partes.push(hojeCartao);

    // Histórico, carga da semana e Fadiga
    const todos = (await listar("treinos")).filter((t) => !t.recuperacao);
    const fadiga = await fadigaAtual();
    const meses = agruparPorMes(await listar("treinos"));
    const hist = el("div", { class: "cartao" }, [
      el("h2", { class: "subtitulo-azul", texto: "HISTÓRICO" }),
      el("div", { class: "linha-ajuste" }, [el("span", { texto: "Carga da semana" }), el("strong", { texto: formatarNumero(cargaDaSemana(todos, hoje)) })]),
      el("div", { class: "linha-ajuste" }, [el("span", { texto: "Fadiga" }), el("strong", { texto: fadiga === null ? "calibrando" : `${fadiga}/100` })]),
    ]);
    if (fadiga !== null) hist.append(barra(fadiga, 100, "xp"));
    if (fadiga !== null && fadiga > 80) hist.append(mensagemSistema(mensagens.fadigaAlta));
    if (!meses.length) hist.append(el("p", { class: "desc", texto: "Nenhum treino registrado ainda." }));
    const mesAtual = mesDoDia(hoje);
    for (const g of meses) {
      // blocos que abrem e fecham no toque: o mês atual começa aberto e os outros, fechados
      const bloco = el("details", { class: "mes-hist" }, [
        el("summary", { class: "mes-hist-titulo", texto: tituloDoMes(g) }),
        ...g.itens.map((t) => {
          return el("div", { class: "linha-hist" }, [el("span", { texto: formatarData(t.dia) }), el("span", { texto: detalheDoTreino(t) })]);
        }),
      ]);
      bloco.open = mesesAbertos.get(g.ym) ?? g.ym === mesAtual;
      bloco.addEventListener("toggle", () => mesesAbertos.set(g.ym, bloco.open));
      hist.append(bloco);
    }
    partes.push(hist);

    partes.push(el("p", { class: "aviso", texto: avisos.treino }));
    elemento.replaceChildren(el("h1", { class: "titulo-tela", texto: "CORPO" }), ...partes);
  }

  async function descansar() {
    const r = await registrarDescanso();
    mensagensTela = r ? [mensagens.descanso] : [];
    await desenhar();
    for (const n of r?.subiuPara || []) levelUp(n, preencher(mensagens.levelUp, { N: n }));
  }

  await desenhar();
}
