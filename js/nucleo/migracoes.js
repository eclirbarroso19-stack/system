// Migração de dados por VERSAO_DADOS.
// REGRA: MIGRAÇÃO NUNCA APAGA NEM RENOMEIA CAMPO. Só acrescenta.
// Cada item: { de, para, transformar(dadosExportados) } e devolve os dados novos.
import { VERSAO_DADOS } from "../config.js";
import { exportarTudo, gravarJuntos, gravarMeta, lerMeta, obter } from "./db.js";
import { bauDaCategoria } from "./baus.js";

const TITULO_INICIAL = "O Mais Fraco de Todos";

// Acrescenta o campo só se ele ainda não existe.
function completar(registro, campo, valor) {
  if (registro[campo] === undefined) registro[campo] = valor;
}

export const MIGRACOES = [
  {
    de: 1,
    para: 2,
    transformar(dados) {
      for (const c of dados.stores.cacador || []) {
        completar(c, "vilao", null);
        completar(c, "fofa", null);
        completar(c, "titulos", [TITULO_INICIAL]);
        completar(c, "testeCompleto", null);
      }
      // Ainda não há perfil de Baús, então não há Baú de Guerra: dívidas vão para Necessidades.
      for (const r of dados.stores.ouro || []) {
        if (r.tipo === "saida") completar(r, "bau", bauDaCategoria(r.categoria));
      }
      return dados;
    },
  },
];

// Aplica, em ordem, as migrações que faltam até a versão atual.
// `dados` é um backup { versaoDados, stores, ... }. Devolve uma cópia atualizada.
export function migrarDados(dados, migracoes = MIGRACOES, alvo = VERSAO_DADOS) {
  let atual = structuredClone(dados);
  let v = atual.versaoDados;
  while (v < alvo) {
    const m = migracoes.find((x) => x.de === v);
    if (!m) throw new Error(`Sem migração de ${v} para ${v + 1}`);
    atual = m.transformar(atual);
    atual.versaoDados = m.para;
    v = m.para;
  }
  return atual;
}

// Migra os dados que já estão no aparelho. Roda em toda abertura, antes das telas.
// Sem meta.versaoDados: se já há caçador, os dados são da v1; se não, o app é novo.
// Grava tudo numa transação só (se falhar, nada muda) e nunca apaga registros.
export async function migrarAparelho() {
  const salva = await lerMeta("versaoDados");
  const versao = salva ?? ((await obter("cacador", "eu")) ? 1 : VERSAO_DADOS);
  if (versao >= VERSAO_DADOS) {
    if (salva === undefined) await gravarMeta("versaoDados", VERSAO_DADOS);
    return false;
  }
  const novos = migrarDados({ versaoDados: versao, stores: await exportarTudo() });
  await gravarJuntos({
    cacador: novos.stores.cacador,
    ouro: novos.stores.ouro,
    meta: [{ chave: "versaoDados", valor: novos.versaoDados }],
  });
  return true;
}
