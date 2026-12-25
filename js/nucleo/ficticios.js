// Dados FICTÍCIOS para o modo de teste (?teste=1). Nunca roda no app real.
import { obter, salvar, adicionar, apagar, listar, listarPorDia, gravarJuntos, emModoTeste, lerMeta, gravarMeta } from "./db.js";
import { diaDoJogo, somarDias } from "./dia.js";
import { criarDiaVazio, avaliarDia, MISSOES_V1 } from "./regras.js";
import { criarLancamento, criarMovimento, ehMovimento, mesDoDia, somarMes, resumoPeriodo } from "./ouro.js";
import { PERFIS, distribuir, bauDaCategoria, temGuerraAtiva, saldoDoMes } from "./baus.js";
import { criarMonstro } from "./monstros.js";
import { criarContrato, CHAVE_CONTRATOS } from "./contratos.js";
import { podeDescansar } from "./treino.js";
import { AREAS, nivelDe, xpParaProximo } from "./regras.js";
import { novoRegistro, responder, aplicarPortalNoCacador, servicoTeste } from "./teste.js";
import { EXAME_D } from "./exame.js";

const GASTOS = ["mercado", "transporte", "contas", "comida-fora", "lazer", "compras", "saude", "educacao", "doacao"];
const MODALIDADES = ["Calistenia", "Academia", "Caminhada/Corrida", "Esporte"];
const EMOCOES = ["Alegria", "Confiança", "Medo", "Surpresa", "Tristeza", "Raiva", "Expectativa"];

// Hora local de um dia "AAAA-MM-DD", em milissegundos.
function horaDoDia(dia, hora) {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(a, m - 1, d, hora).getTime();
}

// Monta os registros de um dia passado, coerentes com as missões dele. Puro.
// indice = quantos dias atrás (1 a 30). Devolve { ouro, treinos, checkins }.
export function registrosFicticios(reg, { indice, diasTreino = [], aleatorio = Math.random }) {
  const sortear = (lista) => lista[Math.floor(aleatorio() * lista.length)];
  const entre = (min, max) => min + Math.floor(aleatorio() * (max - min + 1));
  const dia = reg.dia;

  // Gastos: missão 4 cumprida = sem impulso; não cumprida = há um gasto por impulso.
  const ouro = [];
  const gasto = (categoria, impulso, hora) => ouro.push(criarLancamento(
    { tipo: "saida", valorCentavos: entre(500, 8000), categoria, impulso, nota: "fictício" }, dia, horaDoDia(dia, hora),
  ));
  gasto(sortear(GASTOS), false, 12);
  if (!reg.missoes.ouro) gasto("lazer", true, 20);
  const entrada = (categoria, valorCentavos) => ouro.push(criarLancamento(
    { tipo: "entrada", valorCentavos, categoria, nota: "fictício" }, dia, horaDoDia(dia, 9),
  ));
  if (indice === 25) entrada("salario", 150000);
  if (indice % 7 === 3) entrada("renda-extra", entre(3000, 20000));

  // Treinos e descansos: o descanso só existe em dia que não é de treino.
  const treinos = [];
  if (reg.missoes.treino) {
    const descanso = podeDescansar(diasTreino, dia) && indice % 3 !== 0;
    treinos.push({
      dia, quando: horaDoDia(dia, 17), recuperacao: descanso, exercicios: [], nota: "fictício",
      modalidade: descanso ? "Descanso" : sortear(MODALIDADES),
      minutos: descanso ? 0 : entre(4, 12) * 5,
      esforco: descanso ? 0 : entre(3, 8),
    });
  }

  // Check-ins de humor: sempre o da noite; às vezes o da manhã.
  const humor = entre(1, 5);
  const checkins = [{
    dia, quando: horaDoDia(dia, 21), periodo: "noite", humor, emocao: sortear(EMOCOES), intensidade: entre(1, 10),
    coisasBoas: ["Coisa boa fictícia"], motivo: "",
  }];
  if (aleatorio() < 0.6) {
    checkins.push({
      dia, quando: horaDoDia(dia, 7), periodo: "manha", humor: entre(1, 5), emocao: null, intensidade: null,
      coisasBoas: [], motivo: "",
    });
  }
  return { ouro, treinos, checkins };
}

// Baús fictícios: divide as entradas, põe cada gasto no seu Baú, garante um salário no mês atual
// e um GUARDEI na Liberdade e no Longo Prazo. Puro: devolve { alterados, novos } só com o que falta.
export function bausFicticios(lancamentos, config, hoje) {
  const opcoes = { temGuerra: temGuerraAtiva(config) };
  const alterados = [];
  for (const l of lancamentos) {
    if (l.tipo === "entrada" && !l.distribuicao) alterados.push({ ...l, distribuicao: distribuir(l.valorCentavos, config.percentuais) });
    if (l.tipo === "saida" && !l.bau) alterados.push({ ...l, bau: bauDaCategoria(l.categoria, opcoes) || "diversao" });
  }
  const novos = [];
  if (!lancamentos.some((l) => l.categoria === "salario" && mesDoDia(l.dia) === mesDoDia(hoje))) {
    novos.push(criarLancamento(
      { tipo: "entrada", valorCentavos: 150000, categoria: "salario", nota: "fictício", distribuicao: distribuir(150000, config.percentuais) },
      hoje, horaDoDia(hoje, 8),
    ));
  }
  if (!lancamentos.some(ehMovimento)) {
    const ontem = somarDias(hoje, -1);
    novos.push(criarMovimento({ tipo: "guardei", bau: "liberdade", valorCentavos: 5000 }, ontem, horaDoDia(ontem, 19)));
    novos.push(criarMovimento({ tipo: "guardei", bau: "longoPrazo", valorCentavos: 8000 }, ontem, horaDoDia(ontem, 19)));
  }
  return { alterados, novos };
}

// Vencimentos para testar os avisos: o 1º monstro vence em 5 dias e o 2º amanhã.
export const VENCIMENTOS_FICTICIOS = [5, 1];
const comVencimento = (m, emDias, hoje) => ({
  ...m, vencimentoDia: Number(somarDias(hoje, emDias).slice(8)), vencimentoDesde: hoje, avisos: [],
});

// 3 monstros fictícios, um deles atrasado (FÚRIA). Puro: cadastrados há 30 dias e conferidos neste mês.
export function monstrosFicticios(hoje) {
  const dia = somarDias(hoje, -30);
  return [
    { nome: "Fiado da mercearia (fictício)", tipo: "fiado", hp: 18000, parcelaCentavos: 5000, juros: 0 },
    { nome: "Empréstimo (fictício)", tipo: "emprestimo", hp: 90000, parcelaCentavos: 10000, juros: 3.5 },
    { nome: "Cartão (fictício)", tipo: "cartao", hp: 360000, parcelaCentavos: 50000, juros: 12, atrasada: true },
  ].map((m, i) => ({ ...criarMonstro(m, dia, horaDoDia(dia, 10 + i)), conferidoMes: mesDoDia(hoje) }))
    .map((m, i) => (i < VENCIMENTOS_FICTICIOS.length ? comVencimento(m, VENCIMENTOS_FICTICIOS[i], hoje) : m));
}

// 3 contratos fictícios (etapa 3.1) para testar a seção CONTRATOS e os avisos: "Curso" (Educação, vence em 5 dias, R$ 250,00),
// "Internet" (Contas da casa, amanhã, R$ 100,00) e "Luz" (Contas da casa, amanhã, sem valor). Puro: nascem hoje.
export function contratosFicticios(hoje) {
  const dia = (emDias) => Number(somarDias(hoje, emDias).slice(8));
  return [
    { nome: "Curso", categoria: "educacao", vencimentoDia: dia(5), valorCentavos: 25000 },
    { nome: "Internet", categoria: "contas", vencimentoDia: dia(1), valorCentavos: 10000 },
    { nome: "Luz", categoria: "contas", vencimentoDia: dia(1), valorCentavos: 0 },
  ].map((c, i) => criarContrato(c, hoje, i + 1));
}

// Cria os contratos que faltam; os que já existem (mesmo nome) só têm o vencimento renovado e os avisos zerados.
async function gerarContratosFicticios(hoje) {
  const novos = contratosFicticios(hoje);
  const atuais = (await lerMeta(CHAVE_CONTRATOS)) || [];
  let proximo = atuais.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;
  let criados = 0;
  const lista = atuais.map((c) => {
    const f = novos.find((x) => x.nome === c.nome);
    return f ? { ...c, vencimentoDia: f.vencimentoDia, vencimentoDesde: hoje, avisos: [] } : c;
  });
  for (const f of novos) {
    if (atuais.some((c) => c.nome === f.nome)) continue;
    lista.push({ ...f, id: proximo++ });
    criados++;
  }
  await gravarMeta(CHAVE_CONTRATOS, lista);
  return criados;
}

// Garante gasto em Necessidades e sobra nos 3 meses fechados, para a Dungeon chegar à Reserva.
// Puro: devolve só os lançamentos que faltam.
export function mesesFechadosFicticios(lancamentos, config, hoje) {
  const opcoes = { temGuerra: temGuerraAtiva(config) };
  const novos = [];
  for (let i = 1; i <= 3; i++) {
    const ym = somarMes(mesDoDia(hoje), -i);
    const doMes = lancamentos.filter((l) => mesDoDia(l.dia) === ym);
    const criar = (dados, diaDoMes) => {
      const dia = `${ym}-${diaDoMes}`;
      const l = criarLancamento({ ...dados, nota: "fictício" }, dia, horaDoDia(dia, 10));
      novos.push(l);
      doMes.push(l);
    };
    if (!(saldoDoMes("necessidades", ym, doMes, opcoes).usado > 0)) {
      criar({ tipo: "saida", valorCentavos: 60000, categoria: "mercado", bau: "necessidades" }, "12");
    }
    const { sobrou } = resumoPeriodo(doMes);
    if (sobrou <= 0) {
      const valorCentavos = 150000 - sobrou;
      const categoria = doMes.some((l) => l.categoria === "salario") ? "renda-extra" : "salario";
      criar({ tipo: "entrada", valorCentavos, categoria, distribuicao: distribuir(valorCentavos, config.percentuais) }, "05");
    }
  }
  return novos;
}

async function gerarMonstrosFicticios(hoje) {
  const novos = monstrosFicticios(hoje);
  const atuais = await listar("dividas");
  if (atuais.length) {
    // já existiam: só renova os vencimentos dos fictícios, para os avisos aparecerem de novo
    for (const [i, emDias] of VENCIMENTOS_FICTICIOS.entries()) {
      const m = atuais.find((x) => x.nome === novos[i].nome);
      if (m) await salvar("dividas", comVencimento(m, emDias, hoje));
    }
    return 0;
  }
  for (const m of novos) await adicionar("dividas", m);
  return novos.length;
}

async function gerarBausFicticios(hoje) {
  let config = await obter("baus", "config");
  if (!config) {
    const perfil = (await obter("cacador", "eu"))?.perfilSugerido || "organizado";
    config = { id: "config", perfil, percentuais: { ...PERFIS[perfil] }, criadoEm: somarDias(hoje, -30), mesAberto: mesDoDia(hoje) };
    await salvar("baus", config);
  }
  const { alterados, novos } = bausFicticios(await listar("ouro"), config, hoje);
  for (const l of alterados) await salvar("ouro", l);
  for (const l of novos) await adicionar("ouro", l);
  for (const l of mesesFechadosFicticios(await listar("ouro"), config, hoje)) await adicionar("ouro", l);
}

// Teste do Despertar fictício pela metade: 3 portais fechados e 3 desafios do 4º. Puro.
const RESPOSTAS_FICTICIAS = {
  financas: [2, 1, 2, 3, 2, 2],
  corpo: [2, 3, 2, 2, 3, 2],
  mente: [3, 3, 2, 3, 2, 3],
  gestao: [2, 1, 3],
};

export function testeFicticio(cacador, hoje) {
  const dia = somarDias(hoje, -2);
  let registro = novoRegistro(dia, horaDoDia(dia, 20));
  let novo = cacador;
  for (const area of AREAS) {
    (RESPOSTAS_FICTICIAS[area] || []).forEach((valor, i) => {
      const r = responder(registro, area, i, valor, dia);
      registro = r.registro;
      if (r.fechou) novo = aplicarPortalNoCacador(novo, area, registro.portais[area].respostas);
    });
  }
  return { registro, cacador: novo };
}

// Só cria se ainda não existe teste completo (feito ou em andamento). Devolve true se criou.
async function gerarTesteFicticio(hoje) {
  const cacador = await obter("cacador", "eu");
  if (!cacador || cacador.testeCompleto) return false;
  if ((await listar("diagnosticos")).some((r) => r.tipo === "completo")) return false;
  const f = testeFicticio(cacador, hoje);
  await adicionar("diagnosticos", f.registro);
  await gravarJuntos({ cacador: [f.cacador] });
  return true;
}

// Para testar o Exame de Promoção: nível 10 e o Teste do Despertar fechado com respostas fictícias.
export async function prepararExameFicticio() {
  if (!emModoTeste()) throw new Error("Só no modo de teste.");
  let cacador = await obter("cacador", "eu");
  if (!cacador.testeCompleto) {
    for (const area of AREAS) for (let i = 0; i < 6; i++) await servicoTeste.responder(area, i, 2);
    cacador = await obter("cacador", "eu");
  }
  let minimo = 0;
  for (let n = 1; n < EXAME_D.nivel; n++) minimo += xpParaProximo(n);
  const xpTotal = Math.max(cacador.xpTotal, minimo);
  await salvar("cacador", { ...cacador, xpTotal, nivel: nivelDe(xpTotal).nivel });
}

// Preenche os 30 dias anteriores a hoje, os Baús, 3 monstros e um teste completo pela metade. Só acrescenta
// o que falta: tocar de novo não duplica. Devolve { dias, ouro, treinos, checkins, monstros, contratos, teste }.
export async function gerarDadosFicticios() {
  if (!emModoTeste()) throw new Error("Só no modo de teste.");
  const hoje = diaDoJogo();
  const diasTreino = (await obter("cacador", "eu"))?.diasTreino || [];
  const criados = { dias: 0, ouro: 0, treinos: 0, checkins: 0 };
  for (let i = 1; i <= 30; i++) {
    const d = somarDias(hoje, -i);
    let reg = await obter("dias", d);
    if (!reg) {
      reg = criarDiaVazio(d);
      for (const m of MISSOES_V1) reg.missoes[m.id] = Math.random() < 0.6;
      reg.avaliado = true;
      reg.resultado = { ...avaliarDia(reg), zona: false };
      await salvar("dias", reg);
      criados.dias++;
    }
    const novos = registrosFicticios(reg, { indice: i, diasTreino });
    for (const store of ["ouro", "treinos", "checkins"]) {
      if ((await listarPorDia(store, d)).length) continue;
      for (const registro of novos[store]) await adicionar(store, registro);
      criados[store] += novos[store].length;
      if (store === "treinos" && novos.treinos[0]?.recuperacao) await salvar("dias", { ...reg, recuperacao: true });
    }
  }
  await gerarBausFicticios(hoje);
  criados.monstros = await gerarMonstrosFicticios(hoje);
  criados.contratos = await gerarContratosFicticios(hoje);
  await apagar("meta", "avisosVencimentoDia"); // a fila de avisos vale de novo hoje
  await apagar("meta", "ultimoRelatorio"); // e o mês passado é fechado de novo, agora com dados
  criados.teste = await gerarTesteFicticio(hoje);
  return criados;
}
