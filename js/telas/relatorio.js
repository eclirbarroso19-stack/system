// Relatório do Mês (rota #relatorio/AAAA-MM): 5 cartões que rolam para baixo.
import { el, botao, barra, mensagemSistema } from "../ui.js";
import { servicoRelatorio } from "../nucleo/relatorio-servico.js";
import { BAUS, ANDARES, corDaBarra, BAUS_DE_GUARDAR } from "../nucleo/baus.js";
import { nomeDoMes, somarMes, mesDoDia, categoriaPorId } from "../nucleo/ouro.js";
import { diaDoJogo } from "../nucleo/dia.js";
import { formatarReais } from "../nucleo/formato.js";
import { avisos, preencher } from "../textos.js";
import { relatorio as t, dungeon as textosDungeon } from "../textos-v2.js";
import { nomeDaCategoria, textoDaMissao } from "../relatorio-ui.js";
import { linhaDoCorte, textoDaAvaliacao } from "../nucleo/relatorio.js";
import { botaoCvv } from "../cvv-ui.js";
import { carregarChart } from "../radar.js";

const nomeCurto = (ym) => nomeDoMes(ym).split(" ")[0].toLowerCase();
const desc = (texto, classe = "") => el("p", { class: `desc ${classe}`.trim(), texto });
const linha = (rotulo, valor) => el("div", { class: "linha-ajuste" }, [el("span", { texto: rotulo }), el("strong", { texto: valor })]);
const cartao = (titulo, filhos) => el("section", { class: "cartao relatorio" }, [el("h2", { class: "subtitulo-azul", texto: titulo }), ...filhos]);

// Entrou, saiu e sobrou, cada um com a seta contra o mês anterior.
function numeros(o) {
  const item = (rotulo, valor, antes, subirEhBom, classe) => {
    const filhos = [el("span", { class: "num-rotulo", texto: rotulo.toUpperCase() }), el("strong", { class: classe, texto: formatarReais(valor) })];
    if (antes !== undefined) {
      const diferenca = valor - antes;
      const bom = diferenca === 0 ? "" : (diferenca > 0) === subirEhBom ? "bom" : "ruim";
      filhos.push(el("span", { class: `seta ${bom}`.trim(), texto: diferenca === 0 ? "=" : `${diferenca > 0 ? "▲" : "▼"} ${formatarReais(Math.abs(diferenca))}` }));
    }
    return el("div", { class: "linha-numero" }, filhos);
  };
  const a = o.anterior || {};
  return el("div", {}, [
    item(t.entrou, o.entrou, a.entrou, true, ""),
    item(t.saiu, o.saiu, a.saiu, false, ""),
    item(t.sobrou, o.sobrou, a.sobrou, true, o.sobrou < 0 ? "ruim" : "bom"),
  ]);
}

// Barras deitadas: os nomes das categorias cabem no celular. Uma cor só (é uma medida só).
function graficoCategorias(porCategoria) {
  const caixa = el("div", { class: "grafico-categorias" });
  caixa.style.height = `${porCategoria.length * 44 + 8}px`;
  const rotulos = porCategoria.map((p) => `${categoriaPorId("saida", p.categoria)?.emoji || ""} ${nomeDaCategoria(p.categoria).split(" ")[0]}`);
  const canvas = el("canvas", {
    role: "img",
    "aria-label": porCategoria.map((p) => `${nomeDaCategoria(p.categoria)}: ${formatarReais(p.total)}`).join(", "),
  });
  caixa.append(canvas);
  carregarChart().then(() => {
    const css = getComputedStyle(document.documentElement);
    const cor = (nome) => css.getPropertyValue(nome).trim();
    const fonte = { family: "Rajdhani", size: 14, weight: "700" };
    // o valor vai escrito na ponta de cada barra
    const valores = {
      id: "valores",
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.font = "700 13px Rajdhani";
        ctx.fillStyle = cor("--texto");
        ctx.textBaseline = "middle";
        chart.getDatasetMeta(0).data.forEach((b, i) => ctx.fillText(formatarReais(porCategoria[i].total), b.x + 6, b.y));
        ctx.restore();
      },
    };
    new window.Chart(canvas, {
      type: "bar",
      data: {
        labels: rotulos,
        datasets: [{ data: porCategoria.map((p) => p.total / 100), backgroundColor: cor("--azul"), borderRadius: 4, barThickness: 18 }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? false : { duration: 600 },
        layout: { padding: { right: 84 } },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false, beginAtZero: true },
          y: { grid: { display: false }, border: { color: "#2a2a44" }, ticks: { color: cor("--texto2"), font: fonte } },
        },
      },
      plugins: [valores],
    });
  }).catch(() => { caixa.textContent = "[GRÁFICO INDISPONÍVEL]"; });
  return caixa;
}

function secaoOuro(r) {
  const o = r.ouro;
  return cartao(t.secoes.ouro, [
    numeros(o),
    desc(o.anterior ? preencher(t.comparado, { "MÊS": nomeCurto(somarMes(r.ym, -1)) }) : t.semAnterior),
    el("p", { class: "carta-linha forte", texto: preencher(t.impulsos, { N: o.impulsos.qtd, VALOR: formatarReais(o.impulsos.valor), PCT: o.impulsos.pct }) }),
    ...(o.porCategoria.length
      ? [el("p", { class: "rotulo", texto: t.porCategoria }), graficoCategorias(o.porCategoria)]
      : [desc(t.semGasto)]),
  ]);
}

function secaoBaus(b) {
  if (!b.existiam) return cartao(t.secoes.baus, [desc(t.semBaus)]);
  const itens = b.itens.map((i) => {
    const guardar = BAUS_DE_GUARDAR.includes(i.id);
    const barraDoBau = barra(Math.min(i.planejado > 0 ? i.pct : i.usado > 0 ? 100 : 0, 100), 100, "xp");
    barraDoBau.classList.add(`barra-${guardar ? "guardar" : corDaBarra(i.usado, i.planejado)}`);
    return el("div", { class: "bau-relatorio" }, [
      el("div", { class: "linha-ajuste" }, [
        el("span", { texto: `${BAUS[i.id].emoji} ${BAUS[i.id].nome}` }),
        // Baú com 0% não entra na conta da meta: fica sem selo (ajuste 2.6.1)
        ...(i.conta === false ? [] : [el("span", { class: `selo-bau ${i.cumprido ? "bom" : "ruim"}`, texto: i.cumprido ? t.cumprido : t.naoCumprido })]),
      ]),
      barraDoBau,
      desc(preencher(t.usado, { USADO: formatarReais(i.usado), PLANEJADO: formatarReais(i.planejado) })),
    ]);
  });
  const semPlano = b.itens.every((i) => !i.planejado);
  return cartao(t.secoes.baus, [
    ...itens,
    ...(semPlano ? [desc(t.semPlano)] : []),
    b.liberada
      ? el("p", { class: "carta-linha forte", texto: preencher(t.premio, { XP: b.premio.xp, CRISTAIS: b.premio.cristais }) })
      : mensagemSistema(preencher(t.bloqueada, { N: b.diasRegistrados })),
  ]);
}

// podeAceitar: só o relatório do mês passado vira missão.
function secaoCortes(r, aceitas, podeAceitar) {
  const resultados = r.missoes.map((m) => desc(
    preencher(m.cumprida ? t.missaoCumprida : t.missaoNaoCumprida, { "MISSÃO": textoDaMissao(m) }), m.cumprida ? "bom" : "ruim",
  ));
  const cortes = r.cortes.map((c) => {
    const bloco = el("div", { class: "corte" }, [
      el("p", { class: "carta-linha", texto: linhaDoCorte(c, nomeDaCategoria(c.categoria), r.perfil) }),
    ]);
    const aceito = () => el("p", { class: "desc bom", texto: `${t.aceita}: ${textoDaMissao({ categoria: c.categoria, limiteCentavos: c.limite })}` });
    if (aceitas.includes(c.categoria)) bloco.append(aceito());
    else if (podeAceitar) {
      const b = botao(t.aceitar, "primario", async () => {
        b.disabled = true;
        if (await servicoRelatorio.aceitarCorte(r.ym, c.categoria)) b.replaceWith(aceito());
      });
      bloco.append(b);
    }
    return bloco;
  });
  return cartao(t.secoes.cortes, [...resultados, ...(cortes.length ? cortes : [desc(t.semCortes)])]);
}

function secaoDungeon(d) {
  if (!d) return cartao(t.secoes.dungeon, [desc(t.semDungeon)]);
  const andar = ANDARES[d.andar - 1];
  return cartao(t.secoes.dungeon, [
    el("p", { class: "carta-linha forte", texto: preencher(t.andar, { N: d.andar, NOME: andar.nome }) }),
    ...(andar.cadeado ? [] : [
      barra(d.feito, d.total, "xp"),
      desc(preencher(textosDungeon.paraPassar, { "CONDIÇÃO": andar.passa }) + (d.andar === 3 ? ` (${d.feito}%)` : ` (${d.feito}/${d.total})`)),
    ]),
    ...(d.monstros ? [
      linha(t.hpCaiu, formatarReais(d.hpCaido)),
      linha(t.derrotados, d.derrotados.join(", ") || t.nenhum),
    ] : []),
    ...(d.reserva ? [
      linha(preencher(t.reserva, { PCT: d.reserva.pct }), ""),
      linha(t.guardioes, d.reserva.guardioes.join(", ") || t.nenhum),
    ] : []),
  ]);
}

function secaoEvolucao(e) {
  return cartao(t.secoes.evolucao, [
    linha(t.xp, String(e.xp)),
    linha(t.niveis, String(e.niveis)),
    linha(t.cristais, String(e.cristais)),
    linha(t.diasCompletos, `${e.pctDiasCompletos}% (${e.diasCompletos}/${e.diasContados})`),
    linha(t.treinos, String(e.treinos)),
    linha(t.humor, e.humor === null ? "—" : `${String(e.humor).replace(".", ",")} de 5`),
    linha(t.sequencia, preencher(t.sequenciaDias, { N: e.sequencia }).replace(/^1 dias/, "1 dia")),
    // o humor aparece aqui: vai junto o aviso de psicólogo e o CVV 188
    ...(e.humor === null ? [] : [el("div", { class: "apoio" }, [el("p", { class: "aviso", texto: avisos.emocoes }), botaoCvv({ calmo: true })])]),
  ]);
}

export async function montar(elemento, ym) {
  // marca como visto antes de tudo: um relatório que sumiu não pode ficar chamando a tela
  if ((await servicoRelatorio.paraAbrir()) === ym) await servicoRelatorio.marcarVisto();
  const r = ym ? await servicoRelatorio.ler(ym) : null;
  if (!r) { location.replace("#ouro"); return; }
  const podeAceitar = somarMes(ym, 1) === mesDoDia(diaDoJogo());
  const aceitas = await servicoRelatorio.aceitas(ym);
  elemento.replaceChildren(
    mensagemSistema(preencher(t.abertura, { "MÊS": nomeDoMes(ym).toUpperCase() })),
    ...(r.avaliacao ? [mensagemSistema(textoDaAvaliacao(r.avaliacao))] : []), // relatório antigo (2.6) não guardou os dados
    secaoOuro(r),
    secaoBaus(r.baus),
    secaoCortes(r, aceitas, podeAceitar),
    secaoDungeon(r.dungeon),
    secaoEvolucao(r.evolucao),
    mensagemSistema(preencher(t.fechamento, { X: r.baus.cumpridos, N: r.baus.total ?? 6, XP: r.baus.premio.xp })),
    el("div", { class: "grupo-botoes" }, [botao(t.voltar, "primario", () => { location.hash = "#ouro"; })]),
    el("p", { class: "aviso", texto: avisos.financas }),
  );
}
