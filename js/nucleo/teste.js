// Teste do Despertar completo (Livro 12): 7 portais de 6 desafios. Sem DOM.
// Em cima ficam as regras puras; no fim, a gravação em "diagnosticos".
// Os textos ficam em textos-v2.js. Respostas = índices de 0 a 4 (null = ainda sem resposta).
// Privacidade: nenhuma resposta vai para log ou console.
import { AREAS, rankDaNota, notaDaOpcao } from "./regras.js";
import { diasEntre, diaDoJogo, agora } from "./dia.js";
import { listar, adicionar, salvar, obter, gravarJuntos } from "./db.js";
import { aplicarFofa, ultimoConcluido } from "./fofa.js";

export const PORTAIS = AREAS; // um portal por área, na ordem fixa
export const DESAFIOS_POR_PORTAL = 6;
export const TETO_TESTE_COMPLETO = 89; // Livro 12: o teste completo dá no máximo Rank A
export const PRAZO_PORTAL_DIAS = 7;
export const PRAZO_REAVALIACAO_DIAS = 90; // Livro 4.3

// Atributo inicial de cada área. Corpo tem 3 próprios; Mente não tem (o MP vem dos check-ins).
export const ATRIBUTO_DA_AREA = {
  financas: "financas",
  gestao: "disciplina",
  profissional: "inteligencia",
  relacionamentos: "carisma",
  espiritualidade: "espirito",
};

const media = (lista) => lista.reduce((s, v) => s + v, 0) / lista.length;
const comTeto = (v) => Math.min(Math.round(v), TETO_TESTE_COMPLETO);

export function portalCompleto(respostas) {
  return Array.isArray(respostas) && respostas.length === DESAFIOS_POR_PORTAL
    && respostas.every((r) => Number.isInteger(r) && r >= 0 && r <= 4);
}

// Devolve { nota, rank, atributos } de um portal respondido por inteiro.
export function notaDoPortal(area, respostas) {
  if (!portalCompleto(respostas)) throw new Error("Portal incompleto.");
  const pontos = respostas.map(notaDaOpcao); // 0, 25, 50, 75, 100
  let nota;
  let atributos = {};
  if (area === "corpo") {
    const [p1, p2, p3, p4, p5, p6] = pontos;
    atributos = { forca: comTeto(p2), agilidade: comTeto(p3), vitalidade: comTeto(media([p1, p4, p5, p6])) };
    nota = comTeto(media([atributos.forca, atributos.agilidade, atributos.vitalidade]));
  } else {
    nota = comTeto(media(pontos));
    if (ATRIBUTO_DA_AREA[area]) atributos = { [ATRIBUTO_DA_AREA[area]]: nota };
  }
  return { nota, rank: rankDaNota(nota), atributos };
}

// Portais sensíveis: o fechamento mostra a mensagem calma e o CVV 188.
export function precisaCuidado(area, respostas) {
  if (area === "mente") return notaDoPortal(area, respostas).nota <= 25 || respostas[0] === 0 || respostas[1] === 0;
  if (area === "espiritualidade") return respostas[0] === 0 || respostas[5] === 0;
  return false;
}

// Portal aberto (sem concluidoEm) há mais de 7 dias recomeça: as cenas falam das últimas semanas.
export function portalExpirado(portal, hoje) {
  if (!portal || portal.concluidoEm || !portal.iniciadoEm) return false;
  return diasEntre(portal.iniciadoEm, hoje) > PRAZO_PORTAL_DIAS;
}

// 90 dias depois do último teste completo, ele pode ser refeito.
export function reavaliacaoDisponivel(cacador, hoje) {
  return !!cacador?.testeCompleto && diasEntre(cacador.testeCompleto, hoje) >= PRAZO_REAVALIACAO_DIAS;
}

// Onde o jogador está. portalAtual 0–6 e desafioAtual 0–5 (o primeiro sem resposta).
export function estadoDoTeste(registro, hoje) {
  const portais = registro?.portais || {};
  const indice = PORTAIS.findIndex((a) => !portais[a]?.concluidoEm);
  if (indice === -1) return { portalAtual: PORTAIS.length - 1, desafioAtual: DESAFIOS_POR_PORTAL - 1, concluido: true, expirou: false };
  const portal = portais[PORTAIS[indice]];
  const expirou = portalExpirado(portal, hoje);
  let desafio = 0;
  if (portal && !expirou) {
    desafio = portal.respostas.findIndex((r) => r === null);
    if (desafio === -1) desafio = DESAFIOS_POR_PORTAL - 1;
  }
  return { portalAtual: indice, desafioAtual: desafio, concluido: false, expirou };
}

export const TITULO_DESPERTO = "Desperto";

export function novoRegistro(hoje, quando) {
  return { tipo: "completo", status: "andamento", dia: hoje, quando, iniciadoEm: hoje, concluidoEm: null, portais: {} };
}

// Grava uma resposta no portal atual. A 6ª fecha o portal; o 7º portal fechado conclui o teste.
// Devolve { registro (cópia nova), fechou, concluiu } ou null se não é mais o portal atual.
export function responder(registro, area, desafio, valor, hoje) {
  if (registro.status !== "andamento" || PORTAIS[estadoDoTeste(registro, hoje).portalAtual] !== area) return null;
  if (!Number.isInteger(valor) || valor < 0 || valor > 4) throw new Error("Resposta inválida.");
  if (!Number.isInteger(desafio) || desafio < 0 || desafio >= DESAFIOS_POR_PORTAL) throw new Error("Desafio inválido.");
  const novo = structuredClone(registro);
  const portal = novo.portais[area]
    || { respostas: new Array(DESAFIOS_POR_PORTAL).fill(null), iniciadoEm: hoje, concluidoEm: null, nota: null, rank: null };
  portal.respostas[desafio] = valor;
  novo.portais[area] = portal;
  const fechou = portalCompleto(portal.respostas);
  if (fechou) {
    const { nota, rank } = notaDoPortal(area, portal.respostas);
    Object.assign(portal, { concluidoEm: hoje, nota, rank });
  }
  const concluiu = PORTAIS.every((a) => novo.portais[a]?.concluidoEm);
  if (concluiu) Object.assign(novo, { status: "concluido", concluidoEm: hoje });
  return { registro: novo, fechou, concluiu };
}

// Zera só um portal ainda aberto. Os fechados não mudam.
export function zerarPortal(registro, area) {
  const novo = structuredClone(registro);
  if (!novo.portais[area]?.concluidoEm) delete novo.portais[area];
  return novo;
}

// O portal fechado vale na hora: rank medido (não provisório) e atributos iniciais.
export function aplicarPortalNoCacador(cacador, area, respostas) {
  const { nota, rank, atributos } = notaDoPortal(area, respostas);
  return {
    ...cacador,
    ranksArea: { ...cacador.ranksArea, [area]: { nota, rank, provisorio: false } },
    atributos: { ...cacador.atributos, ...atributos },
  };
}

// Fim dos 7 portais: título Desperto. Sem XP extra (o Livro não prevê).
export function concluirNoCacador(cacador, hoje) {
  const titulos = cacador.titulos || [];
  if (titulos.includes(TITULO_DESPERTO)) return { ...cacador, testeCompleto: hoje }; // reavaliação não troca o título em uso
  return { ...cacador, testeCompleto: hoje, titulo: TITULO_DESPERTO, titulos: [...titulos, TITULO_DESPERTO] };
}

// ---- Gravação e retomada ----
// As dependências entram por parâmetro para os testes rodarem sem banco.
export function criarServicoTeste(banco) {
  async function emAndamento() {
    const lista = await banco.listar();
    return lista.filter((r) => r.tipo === "completo" && r.status === "andamento").pop() || null;
  }

  return {
    // Teste em andamento (ou null). Portal expirado volta zerado.
    async carregar() {
      let registro = await emAndamento();
      if (!registro) return { registro: null, estado: estadoDoTeste(null, banco.hoje()) };
      const estado = estadoDoTeste(registro, banco.hoje());
      if (estado.expirou) {
        registro = zerarPortal(registro, PORTAIS[estado.portalAtual]);
        await banco.salvar(registro);
      }
      return { registro, estado };
    },

    // Chamada a cada toque: grava na hora. O registro nasce na primeira resposta.
    // Ao fechar um portal, registro e caçador são gravados juntos (ou os dois, ou nenhum).
    async responder(area, desafio, valor) {
      const hoje = banco.hoje();
      let registro = await emAndamento();
      if (!registro) {
        // teste já feito: só começa outro quando a reavaliação estiver disponível
        const atual = await banco.lerCacador();
        if (atual.testeCompleto && !reavaliacaoDisponivel(atual, hoje)) return null;
        registro = novoRegistro(hoje, banco.quando());
      }
      if (registro.id !== undefined && estadoDoTeste(registro, hoje).expirou) registro = zerarPortal(registro, area);
      const r = responder(registro, area, desafio, valor, hoje);
      if (!r) return null;
      if (!r.fechou) {
        if (r.registro.id === undefined) r.registro.id = await banco.adicionar(r.registro);
        else await banco.salvar(r.registro);
        return { ...r, cacador: null };
      }
      let cacador = aplicarPortalNoCacador(await banco.lerCacador(), area, r.registro.portais[area].respostas);
      if (r.concluiu) {
        const anterior = ultimoConcluido(await banco.listar()); // o atual ainda está "andamento" no banco
        cacador = aplicarFofa(concluirNoCacador(cacador, hoje), r.registro, hoje, anterior);
      }
      await banco.salvarComCacador(r.registro, cacador);
      return { ...r, cacador };
    },

    // RECOMEÇAR ESTE PORTAL: zera só o portal atual.
    async recomecarPortal() {
      const registro = await emAndamento();
      if (!registro) return null;
      const novo = zerarPortal(registro, PORTAIS[estadoDoTeste(registro, banco.hoje()).portalAtual]);
      await banco.salvar(novo);
      return novo;
    },
  };
}

// O que o app usa, ligado ao IndexedDB.
export const servicoTeste = criarServicoTeste({
  listar: () => listar("diagnosticos"),
  adicionar: (r) => adicionar("diagnosticos", r),
  salvar: (r) => salvar("diagnosticos", r),
  lerCacador: () => obter("cacador", "eu"),
  salvarComCacador: (r, c) => gravarJuntos({ diagnosticos: [r], cacador: [c] }),
  hoje: () => diaDoJogo(),
  quando: () => agora().getTime(),
});
