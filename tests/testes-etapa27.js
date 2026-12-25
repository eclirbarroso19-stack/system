// Testes da etapa 2.7: Ritual da Noite com escolhas no rascunho, treino do CORPO em 3 partes por rank,
// "+ OUTRO EXERCÍCIO" e número com ponto de milhar. Dados fictícios; banco e relógio de mentira.
import { criarRascunhos } from "../js/nucleo/rascunho.js";
import {
  PARTES, RANKS_TREINO, TREINO_POR_RANK, SERIES_POR_RANK, rankDoCorpo, exerciciosDaParte, padroesDoExtra, sugerirParte, alternarParte,
  validarExtra, textoDoExtra, lerExtras, incluirExtra, retirarExtra, chaveTabela, chaveExtra, exerciciosMarcados,
  montarRegistroTreino, textoDasPartes, escolhasDoTreino,
} from "../js/nucleo/exercicios.js";
import { detalheDoTreino, escolhasDoRitual, tituloDoMes, treinoDoDia, agruparPorMes } from "../js/nucleo/treino.js";
import { formatarNumero } from "../js/nucleo/formato.js";
import { montarBackup, validarBackup } from "../js/nucleo/backup.js";
import { migrarDados } from "../js/nucleo/migracoes.js";
import { NOMES_STORES } from "../js/nucleo/db.js";
import { corpoTreino } from "../js/textos-v2.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}
const json = (x) => JSON.stringify(x);

function montarRascunhos() {
  const banco = new Map();
  const estado = { dia: "2026-12-20" };
  const novo = () => criarRascunhos({
    ler: async (c) => banco.get(c),
    gravar: async (c, v) => { banco.set(c, v); },
    apagar: async (c) => { banco.delete(c); },
    listarChaves: async () => [...banco.keys()],
    hoje: () => estado.dia,
    agendar: () => 1, cancelar: () => {},
  });
  return { banco, estado, novo, r: novo() };
}

const EMOCOES = ["Alegria", "Confiança", "Medo", "Surpresa", "Tristeza", "Aversão", "Raiva", "Expectativa"];
const treino = (dia, partes, extra = {}) => ({ dia, quando: Number(dia.replace(/-/g, "")), modalidade: "Calistenia", minutos: 30, esforco: 5, recuperacao: false, partes, ...extra });

export const testesEtapa27 = [
  // ---- 1. Ritual da Noite ----
  { nome: "2.7-1 Ritual: as 4 escolhas são gravadas a cada toque, sem esperar a pausa", async rodar() {
    const t = montarRascunhos();
    await t.r.guardar("ritual:escolhas", { humor: 4, emocao: null, intensidade: 5, dormiu: null });
    igual(t.banco.has("ritual:escolhas"), true); // gravado na hora
    await t.r.guardar("ritual:escolhas", { humor: 4, emocao: "Alegria", intensidade: 7, dormiu: true });
    igual(t.banco.get("ritual:escolhas").dia, "2026-12-20");
    igual(json(await t.r.recuperarEscolhas("ritual:escolhas")), json({ humor: 4, emocao: "Alegria", intensidade: 7, dormiu: true }));
  } },
  { nome: "2.7-1 Ritual: as escolhas voltam no mesmo dia do jogo, mesmo reabrindo o app", async rodar() {
    const t = montarRascunhos();
    await t.r.guardar("ritual:escolhas", { humor: 2, emocao: "Tristeza", intensidade: 3, dormiu: false });
    const volta = await t.novo().recuperarEscolhas("ritual:escolhas");
    const e = escolhasDoRitual(volta, { emocoes: EMOCOES, perguntarSono: true });
    igual(e.humor, 2); igual(e.emocao, "Tristeza"); igual(e.intensidade, 3); igual(e.dormiu, false);
  } },
  { nome: "2.7-1 Ritual: as escolhas são descartadas em outro dia e depois de concluir", async rodar() {
    const t = montarRascunhos();
    await t.r.guardar("ritual:escolhas", { humor: 5, emocao: "Alegria", intensidade: 8, dormiu: true });
    t.estado.dia = "2026-12-21";
    igual(await t.r.recuperarEscolhas("ritual:escolhas"), null);
    igual(t.banco.has("ritual:escolhas"), false);
    await t.r.guardar("ritual:escolhas", { humor: 3, emocao: null, intensidade: 5, dormiu: null });
    await t.r.descartar("ritual:boa1", "ritual:escolhas"); // CONCLUIR RITUAL
    igual(await t.r.recuperarEscolhas("ritual:escolhas"), null);
    // a virada do dia também limpa
    await t.r.guardar("ritual:escolhas", { humor: 1 });
    t.estado.dia = "2026-12-22";
    await t.r.limparVelhos();
    igual(t.banco.size, 0);
  } },
  { nome: "2.7-1 Ritual: JSON estragado ou valor estranho não quebra a tela", async rodar() {
    const t = montarRascunhos();
    t.banco.set("ritual:escolhas", { texto: "{isso não é json", dia: "2026-12-20" });
    igual(await t.r.recuperarEscolhas("ritual:escolhas"), null);
    t.banco.set("ritual:escolhas", { texto: "[1,2]", dia: "2026-12-20" });
    igual(await t.r.recuperarEscolhas("ritual:escolhas"), null);
    const e = escolhasDoRitual({ humor: 9, emocao: "Nada", intensidade: 0, dormiu: "sim" }, { emocoes: EMOCOES, perguntarSono: true });
    igual(e.humor, null); igual(e.emocao, null); igual(e.intensidade, 5); igual(e.dormiu, null);
    igual(escolhasDoRitual({ dormiu: true }, { emocoes: EMOCOES, perguntarSono: false }).dormiu, null); // sem pergunta, sem resposta
    igual(escolhasDoRitual(null).humor, null);
  } },

  // ---- 2. Treino por rank em 3 partes ----
  { nome: "2.7-2 Tabela: 6 ranks × 3 partes, todas com exercícios", rodar() {
    igual(json(RANKS_TREINO), json(["E", "D", "C", "B", "A", "S"]));
    igual(json(PARTES), json(["superiores", "tronco", "inferiores"]));
    for (const r of RANKS_TREINO) for (const p of PARTES) igual(exerciciosDaParte(r, p).length >= 3, true);
    igual(exerciciosDaParte("E", "superiores").length, 3);
    igual(exerciciosDaParte("C", "superiores").length, 4);
    igual(exerciciosDaParte("B", "tronco").length, 5);
    igual(exerciciosDaParte("S", "inferiores").length, 4);
    igual(exerciciosDaParte("A", "inferiores").length, 5);
  } },
  { nome: "2.7-2 Tabela: textos de cada rank conforme aprovado", rodar() {
    igual(TREINO_POR_RANK.E.superiores[0], "2×8 flexões (pode apoiar os joelhos)");
    igual(TREINO_POR_RANK.E.inferiores.at(-1), "15 min caminhada");
    igual(TREINO_POR_RANK.D.tronco[3], "3×12 abdominais curtos");
    igual(TREINO_POR_RANK.C.inferiores.at(-1), "20 min caminhada ou trote");
    igual(TREINO_POR_RANK.B.superiores[2], "3×15 mergulhos no banco (ou 3×8 nas paralelas)");
    igual(TREINO_POR_RANK.B.inferiores.at(-1), "20 min corrida leve");
    igual(TREINO_POR_RANK.A.superiores[4], "3×8 flexões pike");
    igual(TREINO_POR_RANK.A.tronco[0], "3×60s prancha");
    igual(TREINO_POR_RANK.S.tronco[3], "3×20s L-sit");
    igual(TREINO_POR_RANK.S.inferiores[0], "5×6 agachamentos numa perna (com apoio) por perna");
    igual(TREINO_POR_RANK.S.inferiores.at(-1), "30 min corrida");
    // o cardio fica no fim das INFERIORES de todos os ranks
    for (const r of RANKS_TREINO) igual(/min (caminhada|corrida)/.test(exerciciosDaParte(r, "inferiores").at(-1)), true);
  } },
  { nome: "2.7-2 Rank do treino é o do CORPO (com o teto do diagnóstico); sem rank = E", rodar() {
    igual(rankDoCorpo({ corpo: { nota: 45, rank: "C", provisorio: false } }), "C");
    igual(rankDoCorpo({}), "E");
    igual(rankDoCorpo(undefined), "E");
    igual(rankDoCorpo({ corpo: { nota: 50, rank: "Z" } }), "E");
    // Despertar Rápido (provisório) nunca passa de nota 74 → rank B, mesmo que o dado antigo diga A
    igual(rankDoCorpo({ corpo: { nota: 100, rank: "S", provisorio: true } }), "B");
    igual(rankDoCorpo({ corpo: { nota: 100, rank: "S", provisorio: false } }), "S");
    igual(exerciciosDaParte("?", "tronco").join(), exerciciosDaParte("E", "tronco").join());
  } },
  { nome: "2.7-2 Sugestão: a parte treinada há mais tempo; nunca treinada vem primeiro", rodar() {
    const hoje = "2026-12-20";
    igual(sugerirParte([], hoje), "superiores"); // empate geral: SUPERIORES → TRONCO → INFERIORES
    const lista = [treino("2026-12-10", ["superiores"]), treino("2026-12-12", ["tronco"])];
    igual(sugerirParte(lista, hoje), "inferiores"); // nunca treinada
    const todas = [treino("2026-12-10", ["inferiores"]), treino("2026-12-12", ["superiores"]), treino("2026-12-14", ["tronco"])];
    igual(sugerirParte(todas, hoje), "inferiores"); // a mais antiga
    igual(sugerirParte([treino("2026-12-16", ["superiores", "tronco"]), treino("2026-12-12", ["inferiores"])], hoje), "inferiores");
  } },
  { nome: "2.7-2 Sugestão: nunca a que foi treinada no dia do jogo anterior", rodar() {
    const hoje = "2026-12-20";
    // inferiores é a mais antiga, mas foi treinada ontem junto com a mais recente das outras
    const lista = [treino("2026-12-19", ["inferiores"]), treino("2026-12-10", ["superiores"]), treino("2026-12-12", ["tronco"])];
    igual(sugerirParte(lista, hoje), "superiores");
    // só uma treinada ontem e as outras nunca treinadas: empate → ordem
    igual(sugerirParte([treino("2026-12-19", ["superiores"])], hoje), "tronco");
    // ontem treinou 2 partes: sobra a terceira
    igual(sugerirParte([treino("2026-12-19", ["superiores", "tronco"])], hoje), "inferiores");
    // a virada das 4h: o "ontem" é o dia do jogo anterior, não o do calendário
    igual(sugerirParte([treino("2026-12-19", ["tronco"])], "2026-12-20"), "superiores");
  } },
  { nome: "2.7-2 Sugestão: treino antigo (sem partes) e descanso não contam", rodar() {
    const hoje = "2026-12-20";
    const antigo = { dia: "2026-12-19", quando: 1, modalidade: "Calistenia", minutos: 30, esforco: 5, recuperacao: false, exercicios: [], nota: "" };
    igual(sugerirParte([antigo], hoje), "superiores");
    igual(sugerirParte([treino("2026-12-19", ["superiores"], { recuperacao: true })], hoje), "superiores");
    igual(sugerirParte(undefined, hoje), "superiores");
  } },
  { nome: "2.7-2 Partes ligadas: sempre 1 ou 2; a terceira troca a mais antiga", rodar() {
    igual(json(alternarParte(["superiores"], "tronco")), json(["superiores", "tronco"]));
    igual(json(alternarParte(["superiores", "tronco"], "tronco")), json(["superiores"]));
    igual(json(alternarParte(["superiores"], "superiores")), json(["superiores"])); // não desliga a última
    igual(json(alternarParte(["superiores", "tronco"], "inferiores")), json(["tronco", "inferiores"]));
    igual(json(alternarParte([], "tronco")), json(["tronco"]));
  } },
  { nome: "2.7-2 Registro do treino guarda as partes; treino antigo sem o campo continua válido", rodar() {
    const r = montarRegistroTreino({ dia: "2026-12-20", quando: 5, modalidade: "Calistenia", minutos: 45, esforco: 7, exercicios: ["2×12 agachamentos"], partes: ["inferiores", "superiores"] });
    igual(json(r.partes), json(["inferiores", "superiores"]));
    igual(r.recuperacao, false);
    igual(r.exercicios.length, 1);
    igual("partes" in montarRegistroTreino({ dia: "2026-12-20", quando: 5, modalidade: "Caminhada/Corrida", minutos: 15, esforco: 3 }), false);
    igual(json(montarRegistroTreino({ dia: "d", quando: 1, modalidade: "m", minutos: 1, esforco: 1, partes: ["pernas", "tronco"] }).partes), json(["tronco"]));
  } },
  { nome: "2.7-2 Histórico do CORPO mostra as partes no detalhe", rodar() {
    const novo = treino("2026-12-20", ["inferiores", "superiores"], { minutos: 45, esforco: 7 });
    igual(detalheDoTreino(novo), "Inferiores + Superiores · Calistenia · 45 min · esforço 7 · carga 315");
    igual(detalheDoTreino(treino("2026-12-20", ["tronco"])), "Tronco · Calistenia · 30 min · esforço 5 · carga 150");
    const antigo = { dia: "2026-11-23", quando: 1, modalidade: "Calistenia", minutos: 30, esforco: 5, recuperacao: false, exercicios: ["10 flexões"], nota: "" };
    igual(detalheDoTreino(antigo), "Calistenia · 30 min · esforço 5 · carga 150");
    igual(detalheDoTreino({ ...antigo, recuperacao: true }), "Descanso planejado");
    igual(textoDasPartes(undefined), "");
    igual(textoDasPartes(["superiores", "tronco", "inferiores"]), "Superiores + Tronco + Inferiores");
  } },
  { nome: "2.7-2 Checagem de Segurança com SIM (sem liberação) continua só com a caminhada leve", rodar() {
    const risco = { respondido: true, temRisco: true, liberadoMedico: false };
    igual(treinoDoDia([1, 3, 5], "2026-12-21", risco), "caminhadaLeve"); // segunda, dia de treino
    igual(treinoDoDia([1, 3, 5], "2026-12-22", risco), "caminhadaLeve"); // terça: o descanso não muda
    igual(treinoDoDia([1, 3, 5], "2026-12-21", { ...risco, liberadoMedico: true }), "treino");
    igual(treinoDoDia([1, 3, 5], "2026-12-22", { respondido: true, temRisco: false, liberadoMedico: false }), "descanso");
  } },
  { nome: "2.7-2f As partes ligadas, os marcados e a janela entram no rascunho do dia", async rodar() {
    const t = montarRascunhos();
    await t.r.guardar("corpo:escolhas", { partes: ["tronco", "inferiores"], marcados: ["tronco:2×20s prancha", "inferiores:extra:x1"], janela: { parte: "tronco", unidade: "segundos" } });
    const e = escolhasDoTreino(await t.novo().recuperarEscolhas("corpo:escolhas"));
    igual(json(e.partes), json(["tronco", "inferiores"]));
    igual(e.marcados.length, 2);
    igual(json(e.janela), json({ parte: "tronco", unidade: "segundos" }));
    t.estado.dia = "2026-12-21";
    igual(await t.r.recuperarEscolhas("corpo:escolhas"), null); // outro dia: nada volta
    const lixo = escolhasDoTreino({ partes: ["pernas", "tronco", "tronco", "superiores", "inferiores"], marcados: [1, "a"], janela: { parte: "x" } });
    igual(json(lixo.partes), json(["superiores", "inferiores"])); // sem repetidas, no máximo 2, as últimas
    igual(json(lixo.marcados), json(["a"]));
    igual(lixo.janela, null);
    igual(escolhasDoTreino(null).partes.length, 0);
  } },

  // ---- 3. + OUTRO EXERCÍCIO ----
  { nome: "2.7-3 Janela: séries pelo rank (E 2, D 3, C 3, B 4, A 4, S 5) e 12 repetições", rodar() {
    const esperado = { E: 2, D: 3, C: 3, B: 4, A: 4, S: 5 };
    for (const [r, n] of Object.entries(esperado)) {
      igual(padroesDoExtra(r).series, n);
      igual(SERIES_POR_RANK[r], n);
      igual(padroesDoExtra(r).valor, 12);
      igual(padroesDoExtra(r).unidade, "repeticoes");
    }
    igual(padroesDoExtra("?").series, 2);
  } },
  { nome: "2.7-3 Validação: nome até 40, inteiros > 0, kg opcional e decimal", rodar() {
    const ok = validarExtra({ nome: "  Remada   com mochila ", series: "3", valor: "12", unidade: "repeticoes", kg: "" });
    igual(ok.ok, true);
    igual(ok.exercicio.nome, "Remada com mochila");
    igual(ok.exercicio.series, 3); igual(ok.exercicio.repeticoes, 12); igual(ok.exercicio.segundos, null); igual(ok.exercicio.kg, null);
    const seg = validarExtra({ nome: "Prancha", series: 2, valor: 30, unidade: "segundos", kg: "12,5" });
    igual(seg.exercicio.segundos, 30); igual(seg.exercicio.repeticoes, null); igual(seg.exercicio.kg, 12.5);
    igual(validarExtra({ nome: "A".repeat(40), series: 1, valor: 1, unidade: "repeticoes" }).ok, true);
    igual(validarExtra({ nome: "A".repeat(41), series: 1, valor: 1, unidade: "repeticoes" }).erro, "nome");
    igual(validarExtra({ nome: "   ", series: 1, valor: 1, unidade: "repeticoes" }).erro, "nome");
    for (const ruim of ["0", "-2", "2,5", "abc", "", "1e3"]) {
      igual(validarExtra({ nome: "x", series: ruim, valor: 10, unidade: "repeticoes" }).erro, "series");
      igual(validarExtra({ nome: "x", series: 3, valor: ruim, unidade: "repeticoes" }).erro, "valor");
    }
    igual(validarExtra({ nome: "x", series: 3, valor: 10, unidade: "repeticoes", kg: "0" }).erro, "kg");
    igual(validarExtra({ nome: "x", series: 3, valor: 10, unidade: "repeticoes", kg: "-5" }).erro, "kg");
    igual(validarExtra({ nome: "x", series: 3, valor: 10, unidade: "repeticoes", kg: "pesado" }).erro, "kg");
    igual(validarExtra({ nome: "x", series: 3, valor: 10, unidade: "repeticoes", kg: "20.25" }).exercicio.kg, 20.25);
    igual(validarExtra().ok, false);
  } },
  { nome: "2.7-3 Exercício criado: texto na lista e nas partes", rodar() {
    igual(textoDoExtra({ nome: "Rosca", series: 3, repeticoes: 12, segundos: null, kg: null }), "3×12 Rosca");
    igual(textoDoExtra({ nome: "Prancha", series: 2, repeticoes: null, segundos: 40, kg: null }), "2×40s Prancha");
    igual(textoDoExtra({ nome: "Agacho", series: 4, repeticoes: 10, segundos: null, kg: 12.5 }), "4×10 Agacho · 12,5 kg");
    igual(textoDoExtra({ nome: "Terra", series: 3, repeticoes: 5, segundos: null, kg: 1250 }), "3×5 Terra · 1.250 kg");
  } },
  { nome: "2.7-3 Exercício guardado reaparece; ✕ tira só da lista daquela parte", rodar() {
    let extras = incluirExtra(undefined, "tronco", { nome: "Ab roda", series: 3, repeticoes: 8, segundos: null, kg: null }, "x1");
    extras = incluirExtra(extras, "tronco", { nome: "Prancha longa", series: 2, repeticoes: null, segundos: 45, kg: null }, "x2");
    extras = incluirExtra(extras, "superiores", { nome: "Remada", series: 3, repeticoes: 12, segundos: null, kg: 8 }, "x3");
    // fecha e abre o app: o cacador volta do banco como JSON
    const cacador = JSON.parse(json({ exerciciosCriados: extras }));
    const lido = lerExtras(cacador);
    igual(lido.tronco.length, 2); igual(lido.superiores.length, 1); igual(lido.inferiores.length, 0);
    igual(lido.tronco[0].nome, "Ab roda");
    // o treino já registrado com o exercício
    const antigo = montarRegistroTreino({
      dia: "2026-12-20", quando: 1, modalidade: "Calistenia", minutos: 30, esforco: 5, partes: ["tronco"],
      exercicios: exerciciosMarcados({ marcados: [chaveExtra("tronco", "x1")], partes: ["tronco"], rank: "E", extras }),
    });
    const depois = retirarExtra(extras, "tronco", "x1");
    igual(depois.tronco.length, 1); igual(depois.tronco[0].id, "x2");
    igual(depois.superiores.length, 1); // as outras partes não mudam
    igual(extras.tronco.length, 2); // não mexe no objeto antigo
    igual(antigo.exercicios[0].nome, "Ab roda"); // o treino antigo continua igual
    igual(lerExtras({}).tronco.length, 0); // cacador antigo, sem o campo
    igual(lerExtras(null).superiores.length, 0);
    igual(retirarExtra(undefined, "tronco", "zzz").tronco.length, 0);
  } },
  { nome: "2.7-3 Registro leva os exercícios marcados (da tabela e criados) só das partes ligadas", rodar() {
    const extras = incluirExtra(undefined, "superiores", { nome: "Rosca", series: 3, repeticoes: 12, segundos: null, kg: 10 }, "x9");
    const marcados = [
      chaveTabela("superiores", "2×10 mergulhos no banco"), chaveExtra("superiores", "x9"),
      chaveTabela("tronco", "2×20s prancha"), chaveTabela("inferiores", "2×12 agachamentos"),
    ];
    const lista = exerciciosMarcados({ marcados, partes: ["superiores", "tronco"], rank: "E", extras });
    igual(lista.length, 3); // agachamento é de parte desligada: fica de fora
    igual(lista[0], "2×10 mergulhos no banco");
    igual(lista[1].nome, "Rosca"); igual(lista[1].series, 3); igual(lista[1].repeticoes, 12); igual(lista[1].segundos, null); igual(lista[1].kg, 10);
    igual("id" in lista[1], false);
    igual(lista[2], "2×20s prancha");
    igual(exerciciosMarcados({ marcados: [], partes: ["tronco"], rank: "E", extras }).length, 0);
  } },
  { nome: "2.7-3 Backup e restauração levam os exercícios criados", rodar() {
    const extras = incluirExtra(undefined, "inferiores", { nome: "Salto na caixa", series: 3, repeticoes: 8, segundos: null, kg: null }, "x5");
    const stores = Object.fromEntries(NOMES_STORES.map((n) => [n, []]));
    stores.cacador = [{ id: "eu", nome: "Teste", exerciciosCriados: extras }];
    const arquivo = JSON.parse(json(montarBackup(stores)));
    igual(validarBackup(arquivo).ok, true);
    const migrado = migrarDados(arquivo);
    const volta = lerExtras(migrado.stores.cacador[0]);
    igual(volta.inferiores.length, 1);
    igual(volta.inferiores[0].nome, "Salto na caixa");
    igual(volta.inferiores[0].id, "x5");
  } },
  { nome: "2.7-3 Textos novos existem e batem com o texto aprovado", rodar() {
    igual(json(corpoTreino.partes), json({ superiores: "SUPERIORES", tronco: "TRONCO", inferiores: "INFERIORES" }));
    igual(corpoTreino.titulo, "TREINO DO RANK {RANK} · {PARTE}");
    igual(corpoTreino.outro, "+ OUTRO EXERCÍCIO");
    igual(corpoTreino.tirar.pergunta, "Tirar {NOME} dos seus exercícios?");
    igual(corpoTreino.janela.repeticoesBotao, "REPETIÇÕES");
    igual(corpoTreino.janela.segundosBotao, "SEGUNDOS");
  } },

  // ---- 4. Carga sem ponto de milhar ----
  { nome: "2.7-4 formatarNumero: ponto de milhar a partir de 1.000 e vírgula nos decimais", rodar() {
    igual(formatarNumero(0), "0");
    igual(formatarNumero(315), "315");
    igual(formatarNumero(999), "999");
    igual(formatarNumero(1000), "1.000");
    igual(formatarNumero(1410), "1.410");
    igual(formatarNumero(1234567), "1.234.567");
    igual(formatarNumero(12.5), "12,5");
    igual(formatarNumero(1250.75), "1.250,75");
    igual(formatarNumero(-1410), "-1.410");
  } },
  { nome: "2.7-4 Carga no histórico e no título do mês usa o ponto de milhar", rodar() {
    igual(detalheDoTreino(treino("2026-12-20", ["tronco"], { minutos: 141, esforco: 10 })), "Tronco · Calistenia · 141 min · esforço 10 · carga 1.410");
    const g = agruparPorMes([treino("2026-12-20", ["tronco"], { minutos: 141, esforco: 10 })]);
    igual(tituloDoMes(g[0]), "Dezembro 2026 · 1 treino · 0 descansos · carga 1.410");
  } },
];
