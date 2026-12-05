// Gravação dos Baús e da Dungeon do Ouro. As regras ficam em baus.js; aqui só se lê e grava.
// Store "baus": "config" (perfil e %), "dungeon" (andar e histórico), "virada" (sobra esperando destino)
// e "selado" (só no perfil jovem).
import { obter, salvar, listar, gravarJuntos } from "./db.js";
import { diaDoJogo, agora } from "./dia.js";
import { mesDoDia, somarMes, criarMovimento } from "./ouro.js";
import { validarPercentuais, temGuerra, mesesComSobra, andarAtual, fecharMes, destinosDaSobra, seladoPodeAbrir } from "./baus.js";
import { respostasDeFinancas } from "./espelho.js";

// As dependências entram por parâmetro para os testes rodarem sem banco.
export function criarServicoDungeon(banco) {
  let fila = Promise.resolve(); // gravações em ordem: abrir o app e abrir a tela não se atropelam
  const emOrdem = (f) => (fila = fila.then(f, f));
  const mesAtual = () => mesDoDia(banco.hoje());

  // Sobe os andares que o jogador já conquistou. Devolve { andar, meses, concluidos } ou null sem Baús.
  async function atualizarAndar() {
    if (!(await banco.lerBau("config"))) return null;
    const salvo = await banco.lerBau("dungeon");
    const respostasFinancas = respostasDeFinancas(await banco.listarDiagnosticos());
    const meses = mesesComSobra(await banco.listarOuro(), mesAtual());
    const inicio = salvo?.andar ?? andarAtual({ respostasFinancas });
    const andar = andarAtual({ andar: inicio, respostasFinancas, mesesComSobra: meses });
    const concluidos = [];
    for (let n = inicio; n < andar; n++) concluidos.push(n);
    if (!salvo || concluidos.length) {
      const historico = [...(salvo?.historico || []), ...concluidos.map((n) => ({ andar: n, dia: banco.hoje() }))];
      await banco.salvarBau({ id: "dungeon", andar, historico });
    }
    return { andar, meses, concluidos };
  }

  // Fecha os meses que viraram. Devolve a sobra que espera destino: { sobra, meses: [{mes, sobra}] } ou null.
  async function virada() {
    const config = await banco.lerBau("config");
    if (!config) return null;
    const atual = mesAtual();
    const salva = (await banco.lerBau("virada")) || { id: "virada", meses: [] };
    const fechar = [...salva.meses];
    for (let m = config.mesAberto; m < atual; m = somarMes(m, 1)) if (!fechar.includes(m)) fechar.push(m);
    if (!fechar.length) return null;
    // a conta é refeita a cada vez: um lançamento com data passada ainda corrige a sobra
    const lancamentos = await banco.listarOuro();
    const opcoes = { temGuerra: temGuerra(config.perfil) };
    const meses = fechar.map((mes) => ({ mes, sobra: fecharMes(mes, lancamentos, opcoes).sobra })).filter((x) => x.sobra > 0);
    await banco.gravarJuntos({
      baus: [{ ...config, mesAberto: config.mesAberto < atual ? atual : config.mesAberto }, { id: "virada", meses: meses.map((x) => x.mes) }],
    });
    return meses.length ? { sobra: meses.reduce((s, x) => s + x.sobra, 0), meses } : null;
  }

  return {
    // Tudo o que a tela precisa dos Baús.
    async estado() {
      return {
        config: (await banco.lerBau("config")) || null,
        selado: (await banco.lerBau("selado")) || null,
        lancamentos: await banco.listarOuro(),
      };
    },
    // Pergaminho dos Baús (ajuste 2.4.1): aparece sozinho até o jogador tocar no botão do fim.
    async pergaminhoVisto() {
      return !!(await banco.lerBau("pergaminho"));
    },
    marcarPergaminhoVisto() {
      return emOrdem(async () => {
        if (!(await banco.lerBau("pergaminho"))) await banco.salvarBau({ id: "pergaminho", vistoEm: banco.hoje() });
      });
    },
    // Confirma o perfil e as %. A primeira vez cria os Baús e a Dungeon.
    configurar({ perfil, percentuais }) {
      return emOrdem(async () => {
        if (!validarPercentuais(percentuais, perfil).ok) throw new Error("Porcentagens inválidas.");
        const antes = await banco.lerBau("config");
        const config = {
          id: "config", perfil, percentuais: { ...percentuais },
          criadoEm: antes?.criadoEm || banco.hoje(), mesAberto: antes?.mesAberto || mesAtual(),
        };
        await banco.salvarBau(config);
        const cacador = await banco.lerCacador();
        if (cacador && cacador.perfilSugerido !== perfil) await banco.salvarCacador({ ...cacador, perfilSugerido: perfil });
        return config;
      });
    },
    atualizarAndar: () => emOrdem(atualizarAndar),
    verificarVirada: () => emOrdem(virada),
    // Manda a sobra para um Baú que acumula.
    resolverVirada(destino) {
      return emOrdem(async () => {
        const pendente = await virada();
        if (!pendente) return null;
        const config = await banco.lerBau("config");
        if (!destinosDaSobra(config.perfil).includes(destino)) throw new Error("Destino inválido.");
        const ouro = pendente.meses.map((x) => criarMovimento({ tipo: "sobra", bau: destino, valorCentavos: x.sobra, mes: x.mes }, banco.hoje(), banco.quando()));
        await banco.gravarJuntos({ ouro, baus: [{ id: "virada", meses: [] }] });
        return pendente;
      });
    },
    // Baú Selado (Jovem Pé-de-Meia): valor guardado e data da formatura.
    salvarSelado({ depositoAnualCentavos, formatura }) {
      return emOrdem(async () => {
        if (!Number.isInteger(depositoAnualCentavos) || depositoAnualCentavos < 0) throw new Error("Valor inválido.");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(formatura || "")) throw new Error("Data inválida.");
        const antes = await banco.lerBau("selado");
        const abertoEm = antes?.formatura === formatura ? antes.abertoEm : undefined;
        await banco.salvarBau({ id: "selado", depositoAnualCentavos, formatura, ...(abertoEm ? { abertoEm } : {}) });
      });
    },
    // true só na primeira vez que o Baú Selado abre (na data da formatura).
    abrirSelado() {
      return emOrdem(async () => {
        const config = await banco.lerBau("config");
        const selado = await banco.lerBau("selado");
        if (config?.perfil !== "jovem" || selado?.abertoEm || !seladoPodeAbrir(selado, banco.hoje())) return false;
        await banco.salvarBau({ ...selado, abertoEm: banco.hoje() });
        return true;
      });
    },
  };
}

export const servicoDungeon = criarServicoDungeon({
  lerBau: (id) => obter("baus", id),
  salvarBau: (b) => salvar("baus", b),
  listarOuro: () => listar("ouro"),
  listarDiagnosticos: () => listar("diagnosticos"),
  lerCacador: () => obter("cacador", "eu"),
  salvarCacador: (c) => salvar("cacador", c),
  gravarJuntos,
  hoje: () => diaDoJogo(),
  quando: () => agora().getTime(),
});
