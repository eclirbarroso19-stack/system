// Exame de Promoção para o Rank D (Livro 4.2). Regras puras, mais a gravação com o banco por parâmetro.
import { obter, salvar, listar } from "./db.js";
import { nivelDe, MISSOES_V1, MISSOES_ZONA } from "./regras.js";
import { ehRegistro } from "./ouro.js";
import { exame as textos, proximosExames } from "../textos-v2.js";
import { preencher } from "../textos.js";

export const EXAME_D = { de: "E", para: "D", nivel: 10, dias: 14 };

const MISSOES = [...new Set([...MISSOES_V1, ...MISSOES_ZONA].map((m) => m.id))];

// Dias com qualquer missão marcada, check-in ou registro do Ouro (o mesmo dia conta uma vez).
export function diasDeRegistro({ dias = [], checkins = [], ouro = [] }) {
  return new Set([
    ...dias.filter((d) => d.semGastos || MISSOES.some((id) => d.missoes?.[id])).map((d) => d.dia),
    ...checkins.map((c) => c.dia),
    ...ouro.filter(ehRegistro).map((l) => l.dia),
  ]).size;
}

// O cartão aparece no STATUS a partir do nível 10, enquanto o caçador é Rank E.
export const exameVisivel = (cacador) => cacador?.rankCacador === EXAME_D.de && nivelDe(cacador.xpTotal).nivel >= EXAME_D.nivel;

export function condicoesDoExame(cacador, registrados) {
  return [
    { id: "nivel", ok: nivelDe(cacador.xpTotal).nivel >= EXAME_D.nivel },
    { id: "teste", ok: !!cacador.testeCompleto },
    { id: "dias", ok: registrados >= EXAME_D.dias },
  ];
}

// Devolve o caçador promovido, ou null (já promovido ou falta alguma condição). Sem XP extra.
export function promover(cacador, registrados) {
  if (cacador?.rankCacador !== EXAME_D.de || !condicoesDoExame(cacador, registrados).every((c) => c.ok)) return null;
  return { ...cacador, rankCacador: EXAME_D.para };
}

// "PRÓXIMO EXAME: RANK C · nível 25 · ..." (tabela 4.2 do Livro). Null no rank mais alto.
export function textoDoProximoExame(rankAtual) {
  const p = proximosExames[rankAtual];
  return p ? preencher(textos.proximo, { RANK: p.rank, "NÍVEL": p.nivel, "CONDIÇÕES": p.condicoes }) : null;
}

export function criarServicoExame(banco) {
  const registrados = async () => diasDeRegistro({ dias: await banco.listarDias(), checkins: await banco.listarCheckins(), ouro: await banco.listarOuro() });
  return {
    // { condicoes, dias, liberado } ou null (o cartão não aparece).
    async estado() {
      const cacador = await banco.lerCacador();
      if (!exameVisivel(cacador)) return null;
      const dias = await registrados();
      const condicoes = condicoesDoExame(cacador, dias);
      return { condicoes, dias, liberado: condicoes.every((c) => c.ok) };
    },
    async fazer() {
      const novo = promover(await banco.lerCacador(), await registrados());
      if (!novo) return false;
      await banco.salvarCacador(novo);
      return true;
    },
  };
}

export const servicoExame = criarServicoExame({
  lerCacador: () => obter("cacador", "eu"),
  salvarCacador: (c) => salvar("cacador", c),
  listarDias: () => listar("dias"),
  listarCheckins: () => listar("checkins"),
  listarOuro: () => listar("ouro"),
});
