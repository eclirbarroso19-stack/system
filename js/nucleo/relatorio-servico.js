// Gravação do Relatório do Mês e das missões de corte. As regras ficam em relatorio.js.
// meta: "relatorio:AAAA-MM" (o relatório montado), "ultimoRelatorio" (último mês fechado)
// e "relatorioParaAbrir" (gerado e ainda não visto). Store "missoesExtras": missões de corte.
import { obter, salvar, adicionar, listar, lerMeta, gravarMeta } from "./db.js";
import { diaDoJogo, agora } from "./dia.js";
import { ganhar } from "./cacador.js";
import { mesDoDia, somarMes } from "./ouro.js";
import { RECOMPENSAS } from "./regras.js";
import { servicoDungeon } from "./dungeon.js";
import { montarRelatorio, temDadosNoMes, xpMetaBaus, corteCumprido, gastoDoCorte, idMetaBaus, idCorte } from "./relatorio.js";

const PREFIXO = "relatorio:";

// As dependências entram por parâmetro para os testes rodarem sem banco.
export function criarServicoRelatorio(banco) {
  let fila = Promise.resolve(); // gravações em ordem: nada paga duas vezes
  const emOrdem = (f) => (fila = fila.then(f, f));
  const mesAtual = () => mesDoDia(banco.hoje());
  const cortes = async () => (await banco.listarExtras()).filter((m) => m.tipo === "corte");

  // Fim do mês: gastou até o limite = missão secundária cumprida (+5 XP).
  async function avaliarCortes(subiuPara) {
    const abertas = (await cortes()).filter((m) => m.ym < mesAtual() && !m.avaliadaEm);
    if (!abertas.length) return;
    const lancamentos = await banco.listarOuro();
    for (const m of abertas) {
      const cumprida = corteCumprido(m, lancamentos);
      const id = idCorte(m.ym, m.categoria);
      if (cumprida && !(await banco.listarEventos()).some((e) => e.tipo === id)) {
        const g = await banco.ganhar({ ...RECOMPENSAS.secundaria, tipo: id, descricao: "Missão de corte cumprida" });
        subiuPara.push(...g.subiuPara);
      }
      await banco.salvarExtra({ ...m, cumprida, avaliadaEm: banco.hoje() });
    }
  }

  // Na primeira abertura do mês novo monta o relatório do mês que acabou e paga a meta dos Baús.
  // Devolve { ym (ou null), mensagens, subiuPara }.
  async function gerar() {
    const r = { ym: null, mensagens: [], subiuPara: [] };
    if (!(await banco.lerCacador())) return r;
    await avaliarCortes(r.subiuPara);
    const ym = somarMes(mesAtual(), -1);
    if ((await banco.lerMeta("ultimoRelatorio")) >= ym) return r;
    if (!temDadosNoMes(ym, { lancamentos: await banco.listarOuro(), dias: await banco.listarDias() })) {
      await banco.gravarMeta("ultimoRelatorio", ym); // app novo: não há mês para fechar
      return r;
    }
    const dungeon = await banco.atualizarDungeon();
    if (dungeon) {
      r.mensagens.push(...dungeon.mensagens);
      r.subiuPara.push(...dungeon.subiuPara);
    }
    const eventos = await banco.listarEventos();
    const relatorio = montarRelatorio(ym, {
      lancamentos: await banco.listarOuro(), dias: await banco.listarDias(), eventos,
      treinos: await banco.listarTreinos(), checkins: await banco.listarCheckins(), cacador: await banco.lerCacador(),
      config: await banco.lerBau("config"), monstros: await banco.listarMonstros(), reserva: await banco.lerBau("reserva"),
      andar: dungeon?.andar, progresso: dungeon?.progresso, missoes: await cortes(), hoje: banco.hoje(),
    });
    // a meta paga uma vez por mês, por fora do limite do dia
    let premio = eventos.find((e) => e.tipo === idMetaBaus(ym));
    if (!premio && relatorio.baus.cumpridos > 0) {
      const g = await banco.ganhar({ ...xpMetaBaus(relatorio.baus.cumpridos), tipo: idMetaBaus(ym), descricao: "Meta mensal dos Baús", foraDoLimite: true });
      premio = g.evento;
      r.subiuPara.push(...g.subiuPara);
    }
    relatorio.baus.premio = { xp: premio?.xp || 0, cristais: premio?.cristais || 0 };
    relatorio.geradoEm = banco.hoje();
    await banco.gravarMeta(PREFIXO + ym, relatorio);
    await banco.gravarMeta("ultimoRelatorio", ym);
    await banco.gravarMeta("relatorioParaAbrir", ym);
    r.ym = ym;
    return r;
  }

  return {
    gerarSePendente: () => emOrdem(gerar),
    paraAbrir: () => banco.lerMeta("relatorioParaAbrir"),
    marcarVisto: () => banco.gravarMeta("relatorioParaAbrir", null),
    ler: (ym) => banco.lerMeta(PREFIXO + ym),
    // Meses guardados, do mais novo ao mais antigo.
    meses: async () => (await banco.listarMeta()).map((m) => m.chave).filter((c) => c.startsWith(PREFIXO))
      .map((c) => c.slice(PREFIXO.length)).sort().reverse(),
    // Categorias já aceitas como missão a partir do relatório de um mês.
    aceitas: async (ymRelatorio) => (await cortes()).filter((m) => m.ym === somarMes(ymRelatorio, 1)).map((m) => m.categoria),
    // Só o relatório do mês passado vira missão (a missão vale no mês em curso).
    aceitarCorte(ymRelatorio, categoria) {
      return emOrdem(async () => {
        const ym = somarMes(ymRelatorio, 1);
        const corte = (await banco.lerMeta(PREFIXO + ymRelatorio))?.cortes.find((c) => c.categoria === categoria);
        if (!corte || ym !== mesAtual()) return false;
        if (!(await cortes()).some((m) => m.ym === ym && m.categoria === categoria)) {
          await banco.adicionarExtra({ tipo: "corte", ym, categoria, limiteCentavos: corte.limite, criadaEm: banco.hoje(), quando: banco.quando() });
        }
        return true;
      });
    },
    // As missões de corte do mês em curso, com o quanto já foi gasto.
    async missoesDoMes() {
      const lista = (await cortes()).filter((m) => m.ym === mesAtual());
      if (!lista.length) return [];
      const doMes = (await banco.listarOuro()).filter((l) => mesDoDia(l.dia) === mesAtual());
      return lista.map((m) => ({ ...m, gasto: gastoDoCorte(m.categoria, doMes) }));
    },
  };
}

export const servicoRelatorio = criarServicoRelatorio({
  lerCacador: () => obter("cacador", "eu"),
  lerBau: (id) => obter("baus", id),
  listarOuro: () => listar("ouro"),
  listarDias: () => listar("dias"),
  listarEventos: () => listar("eventos"),
  listarTreinos: () => listar("treinos"),
  listarCheckins: () => listar("checkins"),
  listarMonstros: () => listar("dividas"),
  listarExtras: () => listar("missoesExtras"),
  adicionarExtra: (m) => adicionar("missoesExtras", m),
  salvarExtra: (m) => salvar("missoesExtras", m),
  listarMeta: () => listar("meta"),
  lerMeta,
  gravarMeta,
  atualizarDungeon: () => servicoDungeon.atualizarAndar(),
  ganhar,
  hoje: () => diaDoJogo(),
  quando: () => agora().getTime(),
});
