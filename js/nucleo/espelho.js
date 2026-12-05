// Espelho do Dinheiro (Livro 7.1; roteiros de dinheiro de Klontz). Regras puras, sem DOM.
// Não muda o rank de Finanças. Privacidade: nenhuma resposta vai para log ou console.
import { cenasEspelho, escalaEspelho, compromissosOuro, perfisBaus } from "../textos-v2.js";
import { aplicarEspelho, cenaDoEspelho, VILAO_DO_ROTEIRO } from "./fofa.js";
import { diaDoJogo, agora } from "./dia.js";
import { listar, adicionar, salvar, obter, gravarJuntos } from "./db.js";

export const CENAS_ESPELHO = cenasEspelho;
export const ESCALA_ESPELHO = escalaEspelho; // o índice é o valor: 0 a 4
export const COMPROMISSOS = compromissosOuro;
export const PERFIS_BAUS = Object.keys(perfisBaus);

export const ROTEIROS = ["evita", "idolatra", "status", "vigilante"]; // a ordem desempata
export const SOMA_MINIMA = 5; // cada roteiro tem 2 cenas: máximo 8

export function espelhoCompleto(respostas) {
  return Array.isArray(respostas) && respostas.length === CENAS_ESPELHO.length
    && respostas.every((r) => Number.isInteger(r) && r >= 0 && r <= 4);
}

export function resultadoEspelho(respostas) {
  if (!espelhoCompleto(respostas)) throw new Error("Espelho incompleto.");
  const somas = Object.fromEntries(ROTEIROS.map((r) => [r, 0]));
  CENAS_ESPELHO.forEach((cena, i) => { somas[cena.roteiro] += respostas[i]; });
  const maior = Math.max(...ROTEIROS.map((r) => somas[r]));
  const roteiro = maior >= SOMA_MINIMA ? ROTEIROS.find((r) => somas[r] === maior) : "equilibrado";
  return {
    somas,
    roteiro,
    vilao: VILAO_DO_ROTEIRO[roteiro] || null,
    cena: cenaDoEspelho(respostas, VILAO_DO_ROTEIRO[roteiro]), // por onde o vilão entrou
    armaVigilante: somas.vigilante >= SOMA_MINIMA,
    avisoPrudencia: somas.vigilante === 8,
  };
}

// respostasFinancas: as 6 do portal de Finanças (p1 = índice 0).
export function perfilSugerido({ respostasFinancas, recebePeDeMeia }) {
  if (recebePeDeMeia) return "jovem";
  const r = respostasFinancas || [];
  if (r[2] <= 1) return "endividado"; // p3: dívidas
  if (r[0] === 0) return "renda-baixa"; // p1: contas (sem dívida grande, já visto acima)
  return "organizado";
}

// O Espelho abre depois que o Portal das Finanças foi concluído.
export function espelhoDisponivel(cacador) {
  return cacador?.ranksArea?.financas?.provisorio === false;
}

export function novoRegistroEspelho(hoje, quando) {
  return {
    tipo: "espelho", status: "andamento", dia: hoje, quando, concluidoEm: null,
    respostas: new Array(CENAS_ESPELHO.length).fill(null), recebePeDeMeia: null, resultado: null,
  };
}

// Primeira cena sem resposta; 8 = só falta a pergunta do Pé-de-Meia.
export function proximaCena(registro) {
  const i = (registro?.respostas || [null]).indexOf(null);
  return i === -1 ? CENAS_ESPELHO.length : i;
}

// Respostas do último Portal das Finanças concluído (ou null).
export function respostasDeFinancas(registros) {
  return registros.filter((r) => r.tipo === "completo" && r.portais?.financas?.concluidoEm).pop()?.portais.financas.respostas || null;
}

// Grava o resultado no caçador. O rank de Finanças não muda. Sem XP.
export function concluirEspelhoNoCacador(cacador, resultado, respostasFinancas, hoje) {
  const { roteiro, vilao, cena, armaVigilante, perfilSugerido: perfil } = resultado;
  return aplicarEspelho({
    ...cacador,
    espelho: { roteiro, vilao, cena, armaVigilante, feitoEm: hoje },
    compromissoOuro: COMPROMISSOS[roteiro],
    perfilSugerido: perfil,
  }, respostasFinancas, hoje);
}

// ---- Gravação e retomada ----
// As dependências entram por parâmetro para os testes rodarem sem banco.
export function criarServicoEspelho(banco) {
  let fila = Promise.resolve(); // gravações em ordem
  const emOrdem = (f) => (fila = fila.then(f, f));
  const emAndamento = async () => (await banco.listar()).filter((r) => r.tipo === "espelho" && r.status === "andamento").pop() || null;

  return {
    carregar: () => emOrdem(emAndamento),
    // Chamada a cada toque: grava na hora. O registro nasce na primeira resposta.
    responder(cena, valor) {
      return emOrdem(async () => {
        if (!Number.isInteger(cena) || cena < 0 || cena >= CENAS_ESPELHO.length) throw new Error("Cena inválida.");
        if (!Number.isInteger(valor) || valor < 0 || valor > 4) throw new Error("Resposta inválida.");
        if (!espelhoDisponivel(await banco.lerCacador())) return null;
        const registro = (await emAndamento()) || novoRegistroEspelho(banco.hoje(), banco.quando());
        registro.respostas[cena] = valor;
        if (registro.id === undefined) registro.id = await banco.adicionar(registro);
        else await banco.salvar(registro);
        return registro;
      });
    },
    // A pergunta do Pé-de-Meia fecha o Espelho. Devolve { registro, cacador } ou null.
    concluir(recebePeDeMeia) {
      return emOrdem(async () => {
        const atual = await emAndamento();
        if (!atual || !espelhoCompleto(atual.respostas)) return null;
        const hoje = banco.hoje();
        const respostasFinancas = respostasDeFinancas(await banco.listar());
        const resultado = {
          ...resultadoEspelho(atual.respostas),
          perfilSugerido: perfilSugerido({ respostasFinancas, recebePeDeMeia }),
        };
        const registro = { ...atual, status: "concluido", concluidoEm: hoje, recebePeDeMeia, resultado };
        const cacador = concluirEspelhoNoCacador(await banco.lerCacador(), resultado, respostasFinancas, hoje);
        await banco.salvarComCacador(registro, cacador);
        return { registro, cacador };
      });
    },
    // O jogador pode trocar o perfil sugerido (as % são confirmadas na etapa 2.4).
    escolherPerfil(perfil) {
      if (!PERFIS_BAUS.includes(perfil)) throw new Error("Perfil desconhecido.");
      return emOrdem(async () => {
        const novo = { ...(await banco.lerCacador()), perfilSugerido: perfil };
        await banco.salvarCacador(novo);
        return novo;
      });
    },
  };
}

export const servicoEspelho = criarServicoEspelho({
  listar: () => listar("diagnosticos"),
  adicionar: (r) => adicionar("diagnosticos", r),
  salvar: (r) => salvar("diagnosticos", r),
  lerCacador: () => obter("cacador", "eu"),
  salvarCacador: (c) => salvar("cacador", c),
  salvarComCacador: (r, c) => gravarJuntos({ diagnosticos: [r], cacador: [c] }),
  hoje: () => diaDoJogo(),
  quando: () => agora().getTime(),
});
