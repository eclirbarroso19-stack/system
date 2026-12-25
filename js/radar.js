// Radar das 7 áreas (Chart.js local, carregado só quando preciso).
import { AREAS, corDoRank } from "./nucleo/regras.js";
import { maestriaDoRank } from "./nucleo/maestria.js";
import { fofa as textosFofa } from "./textos-v2.js";
import { el } from "./ui.js";

export const ROTULOS_AREA = {
  financas: "Finanças", corpo: "Corpo", mente: "Mente", gestao: "Gestão",
  profissional: "Profis.", relacionamentos: "Relac.", espiritualidade: "Espírito",
};

let _carregando = null;
export function carregarChart() {
  if (window.Chart) return Promise.resolve();
  if (_carregando) return _carregando;
  _carregando = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "./lib/chart.umd.min.js";
    s.onload = () => resolve();
    s.onerror = () => { _carregando = null; reject(new Error("Chart.js não carregou")); };
    document.head.append(s);
  });
  return _carregando;
}

// notas: { area: 0-100 } (faltando = 0). Devolve o elemento que contém o gráfico.
export function radar(notas) {
  const caixa = el("div", { class: "radar" });
  const canvas = el("canvas", { "aria-label": "Radar das 7 áreas" });
  caixa.append(canvas);
  carregarChart().then(() => {
    const css = getComputedStyle(document.documentElement);
    const azul = css.getPropertyValue("--azul").trim() || "#00D4FF";
    const roxo = css.getPropertyValue("--roxo").trim() || "#7B2FF7";
    const texto2 = css.getPropertyValue("--texto2").trim() || "#8A9BB0";
    new window.Chart(canvas, {
      type: "radar",
      data: {
        labels: AREAS.map((a) => ROTULOS_AREA[a]),
        datasets: [{
          data: AREAS.map((a) => notas[a] ?? 0),
          borderColor: azul, borderWidth: 2,
          backgroundColor: roxo + "66",
          pointBackgroundColor: azul, pointRadius: 3,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        animation: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? false : { duration: 600 },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          r: {
            min: 0, max: 100,
            ticks: { display: false, stepSize: 25 },
            grid: { color: "#2a2a44" },
            angleLines: { color: "#2a2a44" },
            pointLabels: { color: texto2, font: { family: "Rajdhani", size: 13, weight: "700" } },
          },
        },
      },
    });
  }).catch((e) => { console.error(e); caixa.textContent = "[RADAR INDISPONÍVEL]"; });
  return caixa;
}

// Linha de humor dos últimos dias. pontos: [{dia: "AAAA-MM-DD", humor: 1-5 ou null}].
// Privacidade: nada de console aqui.
export function graficoHumor(pontos) {
  const caixa = el("div", { class: "grafico-humor" });
  const canvas = el("canvas", { "aria-label": "Humor dos últimos 7 dias" });
  caixa.append(canvas);
  carregarChart().then(() => {
    const css = getComputedStyle(document.documentElement);
    const azul = css.getPropertyValue("--azul").trim() || "#00D4FF";
    const texto2 = css.getPropertyValue("--texto2").trim() || "#8A9BB0";
    new window.Chart(canvas, {
      type: "line",
      data: {
        labels: pontos.map((p) => p.dia.slice(8) + "/" + p.dia.slice(5, 7)),
        datasets: [{ data: pontos.map((p) => p.humor), borderColor: azul, backgroundColor: azul, borderWidth: 2, pointRadius: 4, spanGaps: true, tension: 0.3 }],
      },
      options: {
        responsive: true,
        animation: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? false : { duration: 500 },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          y: { min: 1, max: 5, ticks: { stepSize: 1, color: texto2 }, grid: { color: "#2a2a44" } },
          x: { ticks: { color: texto2 }, grid: { display: false } },
        },
      },
    });
  }).catch(() => { caixa.textContent = "[GRÁFICO INDISPONÍVEL]"; });
  return caixa;
}

// ---- Carta EVOLUÇÃO (ajuste 2.3.1): linhas luminosas do ANTES ao HOJE ----
// No eixo vai a Maestria em estrelas ("1★" a "6★"), na cor da faixa; a letra E–S fica só por dentro.
const RANKS_NO_EIXO = [["E", 0, 20], ["D", 20, 40], ["C", 40, 60], ["B", 60, 75], ["A", 75, 90], ["S", 90, 100]];
const SETAS = { subiu: "▲", caiu: "▼", igual: "" };

// pontos: [{ area, emoji, nome, antes (0–100), hoje (0–100), tendencia: "subiu"|"caiu"|"igual" }].
export function graficoEvolucao(pontos) {
  const caixa = el("div", { class: "grafico-evolucao" });
  const descricao = pontos.map((p) => `${p.nome}: ${p.antes} para ${p.hoje}`).join("; ");
  const canvas = el("canvas", { role: "img", "aria-label": `Evolução das 7 áreas, de ${textosFofa.antes} para ${textosFofa.hoje}. ${descricao}` });
  caixa.append(canvas);
  carregarChart().then(() => {
    const css = getComputedStyle(document.documentElement);
    const cor = (nome, padrao) => css.getPropertyValue(nome).trim() || padrao;
    const cores = { subiu: cor("--azul", "#00D4FF"), caiu: cor("--perigo", "#FF3B5C"), igual: cor("--texto2", "#8A9BB0") };
    const texto = cor("--texto", "#E8F7FF");
    const texto2 = cor("--texto2", "#8A9BB0");
    const semAnimacao = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let progresso = semAnimacao ? 1 : 0; // quanto das linhas já foi desenhado, da esquerda para a direita

    // Eixo Y: as faixas das Maestrias, com as estrelas (1★ a 6★) na cor da faixa e a nota onde cada faixa começa.
    function eixoDosRanks({ ctx, chartArea: a, scales: { y } }) {
      ctx.save();
      ctx.textBaseline = "middle";
      for (const [rank, de, ate] of RANKS_NO_EIXO) {
        ctx.strokeStyle = "#2a2a44";
        ctx.beginPath();
        ctx.moveTo(a.left, y.getPixelForValue(de));
        ctx.lineTo(a.right, y.getPixelForValue(de));
        ctx.stroke();
        ctx.font = "12px Audiowide, sans-serif";
        ctx.textAlign = "left";
        ctx.fillStyle = corDoRank(rank);
        ctx.fillText(`${maestriaDoRank(rank).estrelas}★`, 0, y.getPixelForValue((de + ate) / 2));
        ctx.font = "10px Rajdhani, sans-serif";
        ctx.textAlign = "right";
        ctx.fillStyle = texto2;
        ctx.fillText(String(de), a.left - 8, y.getPixelForValue(de));
      }
      ctx.restore();
    }

    // Emoji e ▲/▼ no ponto final, afastados uns dos outros quando as notas encostam.
    function rotulosFinais(chart) {
      const { ctx, chartArea: a, scales: { y } } = chart;
      const passo = 17;
      const lista = pontos.map((p) => ({ p, real: y.getPixelForValue(p.hoje) })).sort((x, z) => x.real - z.real);
      let anterior = -Infinity;
      for (const r of lista) anterior = r.y = Math.max(r.real, anterior + passo);
      let limite = chart.height - passo / 2;
      for (let i = lista.length - 1; i >= 0; i--) { lista[i].y = Math.min(lista[i].y, limite); limite = lista[i].y - passo; }
      ctx.save();
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      for (const r of lista) {
        ctx.strokeStyle = cores[r.p.tendencia];
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.right + 3, r.real);
        ctx.lineTo(a.right + 9, r.y);
        ctx.stroke();
        ctx.font = "13px sans-serif";
        ctx.fillStyle = texto;
        ctx.fillText(r.p.emoji, a.right + 11, r.y);
        ctx.font = "11px sans-serif";
        ctx.fillStyle = cores[r.p.tendencia];
        ctx.fillText(SETAS[r.p.tendencia], a.right + 30, r.y);
      }
      ctx.restore();
    }

    const neon = {
      id: "neon",
      beforeDatasetsDraw: eixoDosRanks,
      beforeDatasetDraw(chart, { index }) {
        const { ctx, chartArea: a } = chart;
        ctx.save();
        ctx.beginPath();
        ctx.rect(a.left - 8, 0, (a.right - a.left + 16) * progresso, chart.height);
        ctx.clip();
        const { tendencia } = pontos[index];
        if (tendencia !== "igual") { ctx.shadowColor = cores[tendencia]; ctx.shadowBlur = 12; }
      },
      afterDatasetDraw(chart) { chart.ctx.restore(); },
      afterDatasetsDraw(chart) { if (progresso >= 1) rotulosFinais(chart); },
    };

    // as que mudaram ficam por cima das iguais
    const grafico = new window.Chart(canvas, {
      type: "line",
      data: {
        labels: [textosFofa.antes, textosFofa.hoje],
        datasets: pontos.map((p) => ({
          data: [p.antes, p.hoje], borderColor: cores[p.tendencia], backgroundColor: cores[p.tendencia],
          borderWidth: p.tendencia === "igual" ? 1.5 : 2.5, borderDash: p.tendencia === "igual" ? [5, 5] : [],
          pointRadius: 3, clip: false, order: p.tendencia === "igual" ? 2 : 1,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        events: [],
        layout: { padding: { left: 50, right: 44, top: 10 } },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          y: { min: 0, max: 100, display: false },
          x: { offset: false, grid: { display: false }, border: { display: false }, ticks: { color: texto2, font: { family: "Rajdhani", size: 13, weight: "700" }, maxRotation: 0, align: "inner" } },
        },
      },
      plugins: [neon],
    });
    if (semAnimacao) return;
    const inicio = performance.now();
    const desenhar = (agora) => {
      if (!canvas.isConnected) return;
      progresso = Math.min(1, (agora - inicio) / 1200);
      grafico.draw();
      if (progresso < 1) requestAnimationFrame(desenhar);
    };
    requestAnimationFrame(desenhar);
  }).catch(() => { caixa.textContent = "[GRÁFICO INDISPONÍVEL]"; });
  return caixa;
}
