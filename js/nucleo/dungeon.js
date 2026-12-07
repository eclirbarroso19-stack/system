// Gravação da Dungeon do Ouro: Baús, monstros das dívidas, Missão da Reserva e andares.
// As regras ficam em baus.js, monstros.js e reserva.js; aqui só se lê e grava.
// Store "baus": "config" (perfil e %), "dungeon" (andar e histórico), "virada" (sobra esperando destino),
// "selado" (só no perfil jovem), "pergaminho" (já lido), "ataque" (ordem escolhida) e "reserva".
// Store "dividas": um registro por monstro.
import { obter, salvar, adicionar, apagar, listar, gravarJuntos } from "./db.js";
import { diaDoJogo, agora } from "./dia.js";
import { mesDoDia, somarMes, criarMovimento } from "./ouro.js";
import {
  ANDARES, validarPercentuais, temGuerraAtiva, temGuerraNoHistorico, encerrarGuerra, reabrirGuerra, guerraNoMes,
  mesesComSobra, andarAtual, fecharMes, destinosDaSobra, seladoPodeAbrir,
} from "./baus.js";
import {
  MODOS, XP_CONQUISTAS_OURO, idConquista, vivo, filaDeAtaque, atacar, comHp, criarMonstro, editarMonstro,
  atrasados, dividasEmDia, msgDerrotado, msgProximo, msgPremio,
} from "./monstros.js";
import { ANDAR_DA_RESERVA, custoEssencial, quadroReserva, reservaCompleta, msgGuardiao } from "./reserva.js";
import { dungeon as textos, monstros as textosMonstros } from "../textos-v2.js";
import { preencher, mensagens as textosSistema } from "../textos.js";
import { respostasDeFinancas } from "./espelho.js";
import { avisosPendentes } from "./vencimento.js";
import { ganhar } from "./cacador.js";

export const msgAndarConcluido = (numero) => preencher(textos.concluido, { N: numero, "NOME EM MAIÚSCULAS": ANDARES[numero - 1].nome.toUpperCase() });

// O que uma ação devolve para a tela: mensagens do Sistema e níveis subidos.
const resultadoVazio = () => ({ mensagens: [], subiuPara: [], derrotados: [] });

// As dependências entram por parâmetro para os testes rodarem sem banco.
export function criarServicoDungeon(banco) {
  let fila = Promise.resolve(); // gravações em ordem: abrir o app e abrir a tela não se atropelam
  const emOrdem = (f) => (fila = fila.then(f, f));
  const mesAtual = () => mesDoDia(banco.hoje());
  const opcoesDe = (config) => ({ temGuerra: temGuerraNoHistorico(config) });
  const lerModo = async () => (await banco.lerBau("ataque"))?.modo || MODOS[0];

  // Paga uma conquista do Ouro uma única vez, por fora do limite do dia.
  async function premiar(tipo, ref, descricao, r, antes = null) {
    const id = idConquista(tipo, ref);
    if ((await banco.listarEventos()).some((e) => e.tipo === id)) return false;
    const g = await banco.ganhar({ ...XP_CONQUISTAS_OURO[tipo], tipo: id, descricao, foraDoLimite: true });
    if (antes) r.mensagens.push(antes);
    r.mensagens.push(msgPremio(g.evento.xp, g.evento.cristais));
    r.subiuPara.push(...g.subiuPara);
    return true;
  }

  // Livro 10: Caçador de Dívidas na 1ª dívida quitada.
  async function darTitulo(r) {
    const c = await banco.lerCacador();
    const titulo = textosMonstros.titulo;
    if (!c || (c.titulos || []).includes(titulo)) return;
    await banco.salvarCacador({ ...c, titulo, titulos: [...(c.titulos || []), titulo] });
    r.mensagens.push(preencher(textosSistema.tituloNovo, { "TÍTULO": titulo.toUpperCase() }));
  }

  // Baú de Guerra: desfaz quando o último monstro cai, volta se surgir outro, e o que sobrar nele
  // depois de desfeito vai metade para a Liberdade e metade para o Longo Prazo. Devolve a config.
  async function cuidarDaGuerra(config, monstros, derrota) {
    let nova = config;
    if (monstros.some(vivo)) nova = reabrirGuerra(config);
    else if (derrota) nova = encerrarGuerra(config, banco.hoje());
    if (nova !== config) await banco.salvarBau(nova);
    if (!nova.guerraEncerrada || temGuerraAtiva(nova)) return nova;
    const { resta } = guerraNoMes(mesAtual(), await banco.listarOuro(), mesDoDia(nova.criadoEm));
    const metade = Math.floor(resta / 2);
    const ouro = [["liberdade", metade], ["longoPrazo", resta - metade]]
      .filter(([, v]) => v > 0)
      .map(([bau, valorCentavos]) => criarMovimento({ tipo: "conversao", bau, valorCentavos }, banco.hoje(), banco.quando()));
    if (ouro.length) await banco.gravarJuntos({ ouro });
    return nova;
  }

  // Guardiões vencidos ficam gravados. Devolve o registro da reserva (ou undefined).
  async function cuidarDaReserva(config) {
    const registro = await banco.lerBau("reserva");
    if (!registro?.aceita) return registro;
    const quadro = quadroReserva(registro, config.perfil, await banco.listarOuro(), banco.hoje(), opcoesDe(config));
    const novos = quadro.guardioes.filter((g) => g.vencido && !registro.vencidos.includes(g.marca)).map((g) => g.marca);
    if (!novos.length) return registro;
    const vencidos = [...registro.vencidos, ...novos];
    const novo = { ...registro, vencidos, ...(vencidos.includes(100) ? { completaEm: banco.hoje() } : {}) };
    await banco.salvarBau(novo);
    return novo;
  }

  // Confere tudo o que o Ouro conquistou: Baú de Guerra, guardiões e andares (e paga o que falta).
  // Devolve { andar, meses, concluidos, progresso, mensagens, subiuPara } ou null sem Baús.
  async function atualizar(r = resultadoVazio(), { derrota = false } = {}) {
    let config = await banco.lerBau("config");
    if (!config) return null;
    const monstros = await banco.listarMonstros();
    config = await cuidarDaGuerra(config, monstros, derrota);
    const reserva = await cuidarDaReserva(config);

    const salvo = await banco.lerBau("dungeon");
    const respostasFinancas = respostasDeFinancas(await banco.listarDiagnosticos());
    const lancamentos = await banco.listarOuro();
    const meses = mesesComSobra(lancamentos, mesAtual());
    const atrasadas = atrasados(monstros).length;
    const emDia = dividasEmDia(monstros, banco.hoje());
    // Ajuste 2.5.1: o Endividado começa no Andar 1; quem já estava no 2 sem ter passado pelo 1 volta a ele.
    const endividado = config.perfil === "endividado";
    const corrigir = endividado && salvo?.andar === 2 && !salvo.historico?.some((h) => h.andar === 1);
    const inicio = corrigir ? 1 : salvo?.andar ?? (endividado ? 1 : andarAtual({ respostasFinancas, atrasadas }));
    const andar = andarAtual({
      andar: inicio, atrasadas, dividasEmDia: emDia, mesesComSobra: meses, reservaCompleta: reservaCompleta(reserva),
    });
    const concluidos = [];
    for (let n = inicio; n < andar; n++) concluidos.push(n);
    const historico = [...(salvo?.historico || []), ...concluidos.map((n) => ({ andar: n, dia: banco.hoje() }))];
    if (!salvo || concluidos.length || corrigir) await banco.salvarBau({ id: "dungeon", andar, historico });

    // o que ainda não foi pago (inclui andares concluídos antes de existir o XP)
    for (const m of monstros.filter((x) => x.derrotadoEm)) await premiar("monstro", m.id, m.nome, r);
    for (const g of quadroReserva(reserva, config.perfil, [], banco.hoje()).guardioes) {
      if (reserva?.vencidos?.includes(g.marca)) await premiar(g.marca === 100 ? "cheia" : "guardiao", g.marca, g.nome, r, msgGuardiao(g));
    }
    for (const h of historico) await premiar("andar", h.andar, ANDARES[h.andar - 1].nome, r, msgAndarConcluido(h.andar));

    const quadro = reserva?.aceita ? quadroReserva(reserva, config.perfil, lancamentos, banco.hoje(), opcoesDe(config)) : null;
    const progresso = {
      meses,
      dividas: { feito: monstros.length - atrasadas, total: monstros.length },
      aguardando: andar === 1 && emDia === null && monstros.length > 0,
      reservaPct: quadro?.pct || 0,
    };
    return { andar, meses, concluidos, progresso, mensagens: r.mensagens, subiuPara: r.subiuPara };
  }

  // Derrotas (mensagens, XP e título) e depois a conferência geral.
  async function depoisDaLuta(derrotados) {
    const r = resultadoVazio();
    const monstros = await banco.listarMonstros();
    const modo = await lerModo();
    for (const m of derrotados) {
      r.derrotados.push(m.id);
      r.mensagens.push(msgDerrotado(m));
      const proximo = filaDeAtaque(monstros, modo)[0];
      if (proximo) r.mensagens.push(msgProximo(proximo));
      await premiar("monstro", m.id, m.nome, r);
      await darTitulo(r);
    }
    await atualizar(r, { derrota: derrotados.length > 0 });
    return r;
  }

  // Um gasto em "Dívidas e parcelas" foi criado, editado ou apagado: devolve o HP do golpe antigo
  // e aplica o novo. antes = como o lançamento era (ou null); id = o lançamento gravado (ou null).
  async function mexerAtaque(antes, id) {
    let depois = id ? await banco.obterOuro(id) : null;
    const a = antes?.monstroId;
    const d = depois?.monstroId;
    if (!a && !d) return null;
    if (a === d && antes.valorCentavos === depois.valorCentavos) return null; // o golpe não mudou
    const hoje = banco.hoje();
    const originais = new Map((await banco.listarMonstros()).map((m) => [m.id, m]));
    const novos = new Map();
    const pegar = (mid) => novos.get(mid) || originais.get(mid);
    if (a && originais.has(a)) novos.set(a, comHp(pegar(a), pegar(a).hp + (antes.dano || 0), hoje));
    let atacado = null;
    if (d) {
      const m = pegar(d);
      const golpe = m ? atacar(m, depois.valorCentavos) : null;
      depois = { ...depois, dano: m ? m.hp - golpe.hp : 0 };
      if (m) {
        novos.set(d, comHp(m, golpe.hp, hoje));
        atacado = { id: d, de: originais.get(d).hp, para: golpe.hp };
      }
    }
    const gravar = [...novos.values()].map((m) => {
      const o = originais.get(m.id);
      return !vivo(m) && o.derrotadoEm ? { ...m, derrotadoEm: o.derrotadoEm } : m; // continua derrotado: mesma data
    });
    await banco.gravarJuntos({ dividas: gravar, ouro: depois ? [depois] : [] });
    const r = await depoisDaLuta(gravar.filter((m) => !vivo(m) && vivo(originais.get(m.id))));
    return { ...r, atacado };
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
    const meses = fechar.map((mes) => ({ mes, sobra: fecharMes(mes, lancamentos, opcoesDe(config)).sobra })).filter((x) => x.sobra > 0);
    await banco.gravarJuntos({
      baus: [{ ...config, mesAberto: config.mesAberto < atual ? atual : config.mesAberto }, { id: "virada", meses: meses.map((x) => x.mes) }],
    });
    return meses.length ? { sobra: meses.reduce((s, x) => s + x.sobra, 0), meses } : null;
  }

  const obterMonstro = async (id) => (await banco.listarMonstros()).find((m) => m.id === id);

  return {
    // Tudo o que a tela precisa da Dungeon.
    async estado() {
      return {
        config: (await banco.lerBau("config")) || null,
        selado: (await banco.lerBau("selado")) || null,
        reserva: (await banco.lerBau("reserva")) || null,
        modo: await lerModo(),
        monstros: await banco.listarMonstros(),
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
        const antes = await banco.lerBau("config");
        // um Baú de Guerra desfeito continua desfeito se as % novas não o trazem de volta
        const encerrada = !("guerra" in (percentuais || {})) ? antes?.guerraEncerrada : undefined;
        if (!validarPercentuais(percentuais, perfil, { semGuerra: !!encerrada }).ok) throw new Error("Porcentagens inválidas.");
        const config = {
          id: "config", perfil, percentuais: { ...percentuais },
          criadoEm: antes?.criadoEm || banco.hoje(), mesAberto: antes?.mesAberto || mesAtual(),
          ...(encerrada ? { guerraEncerrada: encerrada } : {}),
        };
        await banco.salvarBau(config);
        const cacador = await banco.lerCacador();
        if (cacador && cacador.perfilSugerido !== perfil) await banco.salvarCacador({ ...cacador, perfilSugerido: perfil });
        return config;
      });
    },
    // Confere guardiões, Baú de Guerra e andares; paga as conquistas pendentes.
    atualizarAndar: () => emOrdem(() => atualizar()),

    // ---- Monstros ----
    novoMonstro(dados) {
      return emOrdem(async () => {
        await banco.adicionarMonstro(criarMonstro(dados, banco.hoje(), banco.quando()));
        return depoisDaLuta([]);
      });
    },
    editarMonstro(id, mudancas) {
      return emOrdem(async () => {
        const atual = await obterMonstro(id);
        if (!atual) return null;
        const novo = editarMonstro(atual, mudancas, banco.hoje());
        await banco.gravarJuntos({ dividas: [novo] });
        return depoisDaLuta(vivo(atual) && !vivo(novo) ? [novo] : []);
      });
    },
    apagarMonstro(id) {
      return emOrdem(async () => {
        await banco.apagarMonstro(id);
        return depoisDaLuta([]);
      });
    },
    // Dia 1º: o jogador confere o valor real. valores: [{id, hp}].
    conferirMonstros(valores) {
      return emOrdem(async () => {
        const todos = await banco.listarMonstros();
        const antes = valores.map((v) => [todos.find((m) => m.id === v.id), v.hp]).filter(([m]) => m);
        const novos = antes.map(([m, hp]) => editarMonstro(m, { hp }, banco.hoje()));
        await banco.gravarJuntos({ dividas: novos });
        return depoisDaLuta(novos.filter((m, i) => !vivo(m) && vivo(antes[i][0])));
      });
    },
    escolherModo(modo) {
      return emOrdem(async () => {
        if (!MODOS.includes(modo)) throw new Error("Ordem desconhecida.");
        await banco.salvarBau({ id: "ataque", modo });
      });
    },
    ataque: (antes, id) => emOrdem(() => mexerAtaque(antes, id)),

    // ---- Vencimentos (ajuste 2.5.1) ----
    avisosDeVencimento: () => emOrdem(async () => avisosPendentes(await banco.listarMonstros(), await banco.listarOuro(), banco.hoje())),
    avisoVisto(id, chave) {
      return emOrdem(async () => {
        const m = await obterMonstro(id);
        if (m) await banco.gravarJuntos({ dividas: [{ ...m, avisos: [...(m.avisos || []), chave].slice(-6) }] });
      });
    },
    // Só o jogador marca atraso (AINDA NÃO). Não conta como conferência do HP.
    naoPaguei(id) {
      return emOrdem(async () => {
        const m = await obterMonstro(id);
        if (!m || !vivo(m)) return null;
        const { emDiaEm, ...resto } = m;
        await banco.gravarJuntos({ dividas: [{ ...resto, atrasada: true }] });
        return depoisDaLuta([]);
      });
    },

    // ---- Missão da Reserva ----
    // estimativaCentavos só é preciso enquanto não há 3 meses de Necessidades.
    aceitarReserva({ estimativaCentavos } = {}) {
      return emOrdem(async () => {
        const config = await banco.lerBau("config");
        const andar = (await banco.lerBau("dungeon"))?.andar;
        if (!config || !(andar >= ANDAR_DA_RESERVA)) throw new Error("A Reserva abre no Andar 3.");
        const antes = await banco.lerBau("reserva");
        const estimativa = estimativaCentavos ?? antes?.estimativaCentavos;
        if (custoEssencial(await banco.listarOuro(), banco.hoje(), opcoesDe(config)) === null && !(Number.isInteger(estimativa) && estimativa > 0)) {
          throw new Error("Falta a estimativa do custo essencial.");
        }
        await banco.salvarBau({
          id: "reserva", aceita: true, aceitaEm: antes?.aceitaEm || banco.hoje(), vencidos: antes?.vencidos || [],
          ...(estimativa ? { estimativaCentavos: estimativa } : {}),
          ...(antes?.completaEm ? { completaEm: antes.completaEm } : {}),
        });
        const r = resultadoVazio();
        await atualizar(r);
        return r;
      });
    },
    recusarReserva() {
      return emOrdem(async () => {
        const antes = await banco.lerBau("reserva");
        await banco.salvarBau({ id: "reserva", vencidos: [], ...antes, aceita: false, recusadaEm: banco.hoje() });
      });
    },

    // ---- Virada do mês ----
    verificarVirada: () => emOrdem(virada),
    // Manda a sobra para um Baú que acumula.
    resolverVirada(destino) {
      return emOrdem(async () => {
        const pendente = await virada();
        if (!pendente) return null;
        const config = await banco.lerBau("config");
        if (!destinosDaSobra(config).includes(destino)) throw new Error("Destino inválido.");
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
  obterOuro: (id) => obter("ouro", id),
  listarMonstros: () => listar("dividas"),
  adicionarMonstro: (m) => adicionar("dividas", m),
  apagarMonstro: (id) => apagar("dividas", id),
  listarEventos: () => listar("eventos"),
  listarDiagnosticos: () => listar("diagnosticos"),
  lerCacador: () => obter("cacador", "eu"),
  salvarCacador: (c) => salvar("cacador", c),
  gravarJuntos,
  ganhar,
  hoje: () => diaDoJogo(),
  quando: () => agora().getTime(),
});
