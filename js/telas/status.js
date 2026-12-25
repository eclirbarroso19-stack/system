// Tela STATUS: ficha do caçador, radar, áreas e atributos.
import { el, barra, botao, letraRank, cerimoniaDeRank, seloMaestria } from "../ui.js";
import { faltaParaProxima } from "../nucleo/maestria.js";
import { lerCacador } from "../nucleo/cacador.js";
import { lerMP } from "../nucleo/saude.js";
import { nivelDe, AREAS, areasMaisFracas, aplicarTetoDiagnostico } from "../nucleo/regras.js";
import { perguntasDespertar } from "../textos.js";
import { testeCompleto, fofa as textosFofa, exame as textosExame } from "../textos-v2.js";
import { servicoTeste, reavaliacaoDisponivel } from "../nucleo/teste.js";
import { diaDoJogo } from "../nucleo/dia.js";
import { radar } from "../radar.js";
import { servicoFofa } from "../nucleo/fofa.js";
import { secaoFofa } from "../fofa-ui.js";
import { criarLigador } from "../rascunho-ui.js";
import { servicoExame, EXAME_D, textoDoProximoExame } from "../nucleo/exame.js";
import { preencher } from "../textos.js";

const NOMES_ATRIBUTO = {
  forca: "FORÇA", agilidade: "AGILIDADE", vitalidade: "VITALIDADE", financas: "FINANÇAS",
  disciplina: "DISCIPLINA", inteligencia: "INTELIGÊNCIA", carisma: "CARISMA", espirito: "ESPÍRITO",
};

function linhaBarra(rotulo, valorTexto, barraEl) {
  return el("div", { class: "linha-barra" }, [
    el("div", { class: "linha-ajuste" }, [el("span", { texto: rotulo }), el("strong", { texto: valorTexto })]),
    barraEl,
  ]);
}

// Exame de Promoção: as 3 condições com ✓/✗ e o botão quando todas estão cumpridas.
function cartaoExame({ condicoes, dias, liberado }, aoPromover) {
  const fazer = botao(textosExame.fazer, "primario", async () => {
    fazer.disabled = true;
    if (!(await servicoExame.fazer())) return;
    await aoPromover(); // o STATUS por baixo já mostra o novo rank
    cerimoniaDeRank(EXAME_D.para, {
      mensagem: textosExame.concluido, texto: textosExame.cerimonia, proximo: textoDoProximoExame(EXAME_D.para), botaoTexto: textosExame.continuar,
    });
  });
  return el("div", { class: "cartao destaque-noite exame" }, [
    el("h2", { class: "subtitulo-azul", texto: textosExame.titulo }),
    el("ul", { class: "condicoes" }, condicoes.map((c) => el("li", { class: c.ok ? "ok" : "" }, [
      el("span", { class: "marca", texto: c.ok ? "✓" : "✗" }),
      el("span", { texto: preencher(textosExame[c.id], { N: Math.min(dias, 14) }) }),
    ]))),
    ...(liberado ? [el("div", { class: "grupo-botoes" }, [fazer])] : []),
  ]);
}

export async function montar(elemento) {
  // teste concluído antes de a FOFA existir: mostra o mapa uma vez
  if (await servicoFofa.garantir()) { location.replace("#teste/resultado"); return; }
  const c = await lerCacador();
  const mp = await lerMP();
  if (!c) { elemento.textContent = ""; return; }
  const { nivel, xpNoNivel, xpParaProximo } = nivelDe(c.xpTotal);

  const ficha = el("div", { class: "cartao ficha" }, [
    el("div", { class: "ficha-topo" }, [
      letraRank(c.rankCacador, "gigante"),
      el("div", {}, [
        el("div", { class: "ficha-nome", texto: c.nome }),
        el("div", { class: "ficha-classe", texto: `${c.classe} · Nível ${nivel}` }),
        el("div", { class: "ficha-titulo", texto: c.titulo }),
      ]),
    ]),
    linhaBarra("XP", `${xpNoNivel}/${xpParaProximo}`, barra(xpNoNivel, xpParaProximo, "xp")),
    linhaBarra("HP", `${c.hp}/100`, barra(c.hp, 100, "hp")),
    linhaBarra("MP", mp === null ? "—" : `${mp}/100`, barra(mp ?? 0, 100, "mp")),
    el("div", { class: "linha-ajuste" }, [el("span", { texto: "💎 Cristais de Mana" }), el("strong", { texto: String(c.cristais) })]),
    el("div", { class: "linha-ajuste" }, [el("span", { texto: "Pontos de Foco" }), el("strong", { texto: String(c.pontosFoco) })]),
    el("p", { class: "aviso", texto: "A distribuição dos Pontos de Foco chega numa versão futura." }),
  ]);

  const ranksArea = aplicarTetoDiagnostico(c.ranksArea); // teto do diagnóstico (Livro 12)
  const notas = Object.fromEntries(AREAS.map((a) => [a, ranksArea[a]?.nota ?? 0]));
  // Ordem fixa (nunca por rank). A marca vai só nas áreas de rank mais baixo.
  const fracas = areasMaisFracas(ranksArea);
  const areas = el("div", { class: "cartao" }, AREAS.map((a) => {
    const p = perguntasDespertar.find((q) => q.area === a);
    const r = ranksArea[a];
    const nome = el("span", { class: "nome" }, [`${p.emoji} ${p.nome}`]);
    if (fracas.includes(a)) nome.append(el("span", { class: "mais-fraca", texto: "⚠ MAIS FRACA" }));
    // Maestria (nome + estrelas) e, embaixo, quanto falta para a próxima. A letra E–S não aparece (Livro 4.1).
    const selo = el("div", { class: "area-maestria" }, r
      ? [el("strong", {}, [seloMaestria(r.rank)]), ...(r.provisorio ? [el("span", { class: "tag", texto: "PROVISÓRIO" })] : [])]
      : [el("strong", { texto: "—" })]);
    const falta = r ? faltaParaProxima(r) : null;
    return el("div", { class: "area-linha" }, [nome, selo, ...(falta ? [el("div", { class: "area-falta", texto: falta })] : [])]);
  }));

  const atributos = el("div", { class: "cartao" }, Object.keys(NOMES_ATRIBUTO).map((k) => {
    const v = c.atributos[k];
    return el("div", { class: "linha-ajuste" }, [
      el("span", { texto: NOMES_ATRIBUTO[k] }),
      el("strong", { class: v === null || v === undefined ? "apagado" : "", texto: v === null || v === undefined ? "não medido" : String(v) }),
    ]);
  }));

  // Cartão do teste: antes do 1º teste completo, ou na reavaliação (90 dias depois).
  const aberto = !!(await servicoTeste.carregar()).registro;
  const mostrarTeste = !c.testeCompleto || aberto || reavaliacaoDisponivel(c, diaDoJogo());
  const teste = mostrarTeste ? el("div", { class: "cartao destaque-noite" }, [
    el("h2", { class: "subtitulo-azul", texto: c.testeCompleto ? textosFofa.reavaliacao : testeCompleto.cartao }),
    el("div", { class: "grupo-botoes" }, [
      botao(aberto ? testeCompleto.continuar : testeCompleto.comecar, "primario", () => { location.hash = "#teste"; }),
    ]),
  ]) : null;

  const doExame = await servicoExame.estado();

  elemento.replaceChildren(
    el("h1", { class: "titulo-tela", texto: "STATUS" }),
    ...(teste ? [teste] : []),
    ...(doExame ? [cartaoExame(doExame, () => montar(elemento))] : []),
    ficha,
    el("div", { class: "cartao" }, [radar(notas)]),
    el("h2", { class: "subtitulo azul", texto: "ÁREAS" }),
    areas,
    ...(c.fofa ? secaoFofa(c, criarLigador()) : []),
    el("h2", { class: "subtitulo azul", texto: "ATRIBUTOS" }),
    atributos,
  );
}
