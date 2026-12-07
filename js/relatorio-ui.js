// Abre sozinho o relatório do mês e desenha os pedaços dele que ficam na tela OURO.
import { el, botao, barra, levelUp } from "./ui.js";
import { servicoRelatorio } from "./nucleo/relatorio-servico.js";
import { abrirDia } from "./nucleo/diario.js";
import { rotaAceitaAviso } from "./nucleo/backup.js";
import { categoriaPorId, nomeDoMes } from "./nucleo/ouro.js";
import { formatarReais } from "./nucleo/formato.js";
import { celebrar } from "./monstros-ui.js";
import { mensagens, preencher } from "./textos.js";
import { relatorio as t } from "./textos-v2.js";

export const nomeDaCategoria = (id) => categoriaPorId("saida", id)?.nome || id;
export const textoDaMissao = (m) => preencher(t.missao, { VALOR: formatarReais(m.limiteCentavos), CATEGORIA: nomeDaCategoria(m.categoria) });

// Leva ao relatório que ainda não foi visto (menos de dentro do Teste do Despertar e do Espelho).
export async function irParaRelatorioPendente() {
  const ym = await servicoRelatorio.paraAbrir();
  if (ym && rotaAceitaAviso(location.hash) && !location.hash.startsWith("#relatorio")) location.hash = `#relatorio/${ym}`;
}

// Na abertura: primeiro o dia é avaliado, depois o mês que acabou é fechado.
export async function abrirRelatorioSePendente() {
  await abrirDia();
  const r = await servicoRelatorio.gerarSePendente();
  await irParaRelatorioPendente();
  celebrar("🏆", r.mensagens);
  for (const n of r.subiuPara) levelUp(n, preencher(mensagens.levelUp, { N: n }));
}

// Cartão das missões de corte do mês (tela OURO). Null se não há nenhuma.
export function cartaoMissoesDeCorte(missoes) {
  if (!missoes.length) return null;
  return el("div", { class: "cartao" }, [
    el("h2", { class: "subtitulo-azul", texto: t.cartaoMissao }),
    ...missoes.map((m) => {
      const passou = m.gasto > m.limiteCentavos;
      const b = barra(Math.min(m.gasto, m.limiteCentavos), m.limiteCentavos, "xp");
      if (passou) b.classList.add("barra-vermelha");
      return el("div", { class: "missao-corte" }, [
        el("p", { class: "carta-linha forte", texto: textoDaMissao(m) }),
        b,
        el("p", { class: `desc${passou ? " negativo" : ""}`, texto: preencher(t.gastou, { USADO: formatarReais(m.gasto), LIMITE: formatarReais(m.limiteCentavos) }) }),
      ]);
    }),
  ]);
}

// Histórico [RELATÓRIOS] (tela OURO). Null antes do primeiro.
export function listaDeRelatorios(meses) {
  if (!meses.length) return null;
  return el("div", { class: "cartao" }, [
    el("h2", { class: "subtitulo-azul", texto: t.lista }),
    el("div", { class: "opcoes" }, meses.map((ym) => botao(nomeDoMes(ym), "fantasma", () => { location.hash = `#relatorio/${ym}`; }))),
  ]);
}
