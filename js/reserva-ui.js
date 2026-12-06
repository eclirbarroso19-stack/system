// O cartão MISSÃO DA RESERVA (tela OURO, a partir do Andar 3). Opcional.
import { el, botao, barra, mensagemSistema, telaCheia } from "./ui.js";
import { avisos, preencher } from "./textos.js";
import { reserva as t, dungeon as textosDungeon } from "./textos-v2.js";
import { ANDAR_DA_RESERVA, quadroReserva, reservaCompleta, msgRitmo } from "./nucleo/reserva.js";
import { temGuerraNoHistorico, SIMBOLICO_CENTAVOS } from "./nucleo/baus.js";
import { servicoDungeon } from "./nucleo/dungeon.js";
import { diaDoJogo } from "./nucleo/dia.js";
import { formatarReais, lerReais } from "./nucleo/formato.js";
import { fluxoGuardar } from "./baus-ui.js";

const linha = (texto, classe = "desc") => el("p", { class: classe, texto });

// Pede o custo essencial de um mês (enquanto não há 3 meses de Necessidades).
function pedirEstimativa(valor, aoConfirmar) {
  const j = telaCheia(t.cartao);
  const campo = el("input", { class: "campo campo-valor", inputmode: "decimal", placeholder: "0,00", "aria-label": t.estimativa, value: valor ? formatarReais(valor).replace("R$ ", "") : "" });
  const erro = el("p", { class: "aviso", role: "status", texto: "" });
  let gravando = false;
  const ok = async () => {
    const v = lerReais(campo.value);
    if (!v || v <= 0) { erro.textContent = textosDungeon.valorInvalido; return; }
    if (gravando) return;
    gravando = true;
    const r = await servicoDungeon.aceitarReserva({ estimativaCentavos: v });
    j.fechar();
    await aoConfirmar(r);
  };
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
  j.corpo.append(el("label", { class: "rotulo", texto: t.estimativa }), campo, erro, botao(t.confirmar, "primario", ok), el("p", { class: "aviso", texto: avisos.financas }));
  setTimeout(() => campo.focus(), 50);
}

// Barra com os 4 guardiões marcados em 25, 50, 75 e 100%.
function barraDosGuardioes(quadro) {
  const marcas = quadro.guardioes.map((g) => {
    const m = el("span", { class: `marca${g.vencido ? " vencida" : ""}` });
    m.style.left = `${g.marca}%`;
    return m;
  });
  return el("div", {}, [
    el("div", { class: "barra-reserva" }, [barra(quadro.pct, 100, "xp"), ...marcas]),
    el("ul", { class: "guardioes" }, quadro.guardioes.map((g) => el("li", { class: g.vencido ? "vencido" : "" }, [
      el("span", { texto: `${g.emoji} ${g.nome}` }),
      el("span", { texto: `${g.vencido ? "✓ " : ""}${g.marca}%` }),
    ]))),
  ]);
}

// Null antes do Andar 3. acoes: { aoMudar(resultado), movimento(resultado do GUARDEI) }.
export function cartaoReserva({ config, reserva, lancamentos }, andar, acoes) {
  if (!config || !(andar >= ANDAR_DA_RESERVA)) return null;
  const quadro = quadroReserva(reserva, config.perfil, lancamentos, diaDoJogo(), { temGuerra: temGuerraNoHistorico(config) });
  const caixa = (filhos) => el("div", { class: "cartao destaque-noite reserva" }, [el("h2", { class: "subtitulo-azul", texto: `🌊 ${t.cartao}` }), ...filhos]);

  const aceitar = async () => {
    if (quadro.custo === null) return pedirEstimativa(null, acoes.aoMudar);
    await acoes.aoMudar(await servicoDungeon.aceitarReserva());
  };

  if (!reserva?.aceita) {
    return caixa([
      linha(t.convite),
      el("div", { class: "grupo-botoes" }, [
        ...(reserva?.recusadaEm ? [] : [botao(t.agoraNao, "fantasma", async () => { await servicoDungeon.recusarReserva(); await acoes.aoMudar(); })]),
        botao(t.aceitar, "primario", aceitar),
      ]),
    ]);
  }

  if (quadro.meta === null) {
    return caixa([el("div", { class: "grupo-botoes" }, [botao(t.mudarEstimativa, "primario", () => pedirEstimativa(null, acoes.aoMudar))])]);
  }

  const completa = reservaCompleta(reserva);
  const ritmo = completa || quadro.pct >= 100 ? []
    : quadro.prazo === null
      ? [mensagemSistema(t.pouco), el("div", { class: "grupo-botoes" }, [botao(t.guardei, "primario", () => fluxoGuardar("longoPrazo", config, acoes.movimento, SIMBOLICO_CENTAVOS))])]
      : [mensagemSistema(msgRitmo(quadro.prazo))];

  return caixa([
    linha(preencher(t.custo, { VALOR: formatarReais(quadro.custo) }), "bau-valor"),
    linha(quadro.estimado ? t.suaEstimativa : t.media),
    linha(preencher(t.meta, { VALOR: formatarReais(quadro.meta), N: quadro.vezes })),
    linha(preencher(t.guardado, { VALOR: formatarReais(quadro.guardado), PCT: quadro.pct }), "reserva-guardado"),
    barraDosGuardioes(quadro),
    ...(completa ? [mensagemSistema(t.completa)] : []),
    ...ritmo,
    ...(quadro.estimado ? [el("div", { class: "grupo-botoes" }, [botao(t.mudarEstimativa, "fantasma", () => pedirEstimativa(reserva.estimativaCentavos, acoes.aoMudar))])] : []),
  ]);
}
