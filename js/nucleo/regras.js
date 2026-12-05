// Regras do jogo (Livro 2, 3, 4). Lógica pura, sem DOM e sem banco.
import { somarDias } from "./dia.js";

export const LIMITE_XP_DIA = 300;

// Livro 3.1: { xp, cristais }
export const RECOMPENSAS = {
  missao: { xp: 10, cristais: 1 },
  todasMissoes: { xp: 30, cristais: 5 },
  principal: { xp: 25, cristais: 3 },
  secundaria: { xp: 5, cristais: 0 },
  treino: { xp: 30, cristais: 3 },
  recuperacao: { xp: 15, cristais: 1 },
  registroOuro: { xp: 10, cristais: 1 },
  checkinManha: { xp: 5, cristais: 0 },
  ritualNoite: { xp: 10, cristais: 1 },
  registroBatalha: { xp: 15, cristais: 1 },
  estudo: { xp: 20, cristais: 2 },
  revisao: { xp: 5, cristais: 0 },
  conexao: { xp: 10, cristais: 1 },
  ritualEspiritual: { xp: 10, cristais: 1 },
  bossSemanal: { cristais: 20 }, // o XP é o que falta para o próximo nível
};

export const AREAS = ["financas", "corpo", "mente", "gestao", "profissional", "relacionamentos", "espiritualidade"];
export const ATRIBUTOS = ["forca", "agilidade", "vitalidade", "financas", "disciplina", "inteligencia", "carisma", "espirito"];

// XP para sair do nível n e ir para n+1.
export function xpParaProximo(n) {
  return 50 + 30 * n;
}

// Nível a partir do XP total (começa no nível 1).
export function nivelDe(xpTotal) {
  let nivel = 1;
  let resto = Math.max(0, xpTotal);
  while (resto >= xpParaProximo(nivel)) {
    resto -= xpParaProximo(nivel);
    nivel++;
  }
  return { nivel, xpNoNivel: resto, xpParaProximo: xpParaProximo(nivel) };
}

export function rankDaNota(nota) {
  if (nota >= 90) return "S";
  if (nota >= 75) return "A";
  if (nota >= 60) return "B";
  if (nota >= 40) return "C";
  if (nota >= 20) return "D";
  return "E";
}

// Teto do diagnóstico (Livro 12): o Despertar Rápido dá no máximo a nota 74 (Rank B) por área.
export const TETO_DESPERTAR_RAPIDO = 74;

export function notaDespertarRapido(indice) {
  return Math.min(notaDaOpcao(indice), TETO_DESPERTAR_RAPIDO);
}

// Devolve uma cópia de ranksArea em que as áreas provisórias (vindas do Despertar Rápido)
// respeitam o teto: nota limitada a 74 e rank recalculado. Protege também dados antigos.
export function aplicarTetoDiagnostico(ranksArea) {
  const saida = {};
  for (const [area, v] of Object.entries(ranksArea || {})) {
    if (v && v.provisorio && typeof v.nota === "number" && v.nota > TETO_DESPERTAR_RAPIDO) {
      saida[area] = { ...v, nota: TETO_DESPERTAR_RAPIDO, rank: rankDaNota(TETO_DESPERTAR_RAPIDO) };
    } else saida[area] = v;
  }
  return saida;
}

// Opção 0..4 vale 0, 25, 50, 75, 100.
export function notaDaOpcao(indice) {
  return indice * 25;
}

// Aplica XP com o limite diário e a Zona de Penalidade.
// Devolve { xpGanho, xpTotal, subiuPara: [níveis novos] }. O XP nunca diminui.
export function aplicarXP(xpTotal, xpJaGanhoHoje, xp, { foraDoLimite = false, zona = false } = {}) {
  let ganho = Math.max(0, xp);
  if (zona) ganho = Math.floor(ganho / 2);
  if (!foraDoLimite) ganho = Math.min(ganho, Math.max(0, LIMITE_XP_DIA - xpJaGanhoHoje));
  const antes = nivelDe(xpTotal).nivel;
  const novoTotal = xpTotal + ganho;
  const depois = nivelDe(novoTotal).nivel;
  const subiuPara = [];
  for (let n = antes + 1; n <= depois; n++) subiuPara.push(n);
  return { xpGanho: ganho, xpTotal: novoTotal, subiuPara };
}

export function criarCacadorInicial(nome) {
  return {
    id: "eu",
    nome,
    nivel: 1,
    xpTotal: 0,
    hp: 100,
    cristais: 0,
    rankCacador: "E",
    titulo: "O Mais Fraco de Todos",
    titulos: ["O Mais Fraco de Todos"],
    classe: "Caçador",
    vilao: null,
    fofa: null,
    testeCompleto: null, // dia do último Teste do Despertar completo
    pontosFoco: 0,
    ranksArea: {},
    atributos: Object.fromEntries(ATRIBUTOS.map((a) => [a, null])), // null = não medido
    parq: { respondido: false, temRisco: false, liberadoMedico: false },
    diasTreino: [],
    zona: { ativa: false, diasCumpridos: 0 },
  };
}

export function criarDiaVazio(dia) {
  return {
    dia,
    missoes: { treino: false, agua: false, principal: false, ouro: false, sono: false },
    principalTexto: "",
    semGastos: false,
    raids: [],
    punicao: { ativa: false, feita: false },
    xpDia: 0,
    avaliado: false,
    resultado: null,
  };
}

const limitar = (v, min, max) => Math.max(min, Math.min(max, v));

// ---- Raid de Foco (Livro 5.3): cada Raid terminado dá +5 XP, só os 4 primeiros do dia ----
export const RAID_XP = 5;
export const RAIDS_COM_XP_POR_DIA = 4;

// O cronômetro terminou? (início em milissegundos)
export function raidTerminou(raid, agoraMs) {
  return !!raid && agoraMs >= raid.inicio + raid.minutos * 60000;
}

// Registra um Raid terminado na lista do dia. Devolve { raids, daXP }.
export function registrarRaidConcluido(raids, raid) {
  const lista = Array.isArray(raids) ? raids : [];
  const daXP = lista.length < RAIDS_COM_XP_POR_DIA;
  return { raids: [...lista, { inicio: raid.inicio, minutos: raid.minutos, xp: daXP }], daXP };
}

// { n, minutos } para "Raids hoje: N (M min)".
export function resumoRaids(raids) {
  const lista = Array.isArray(raids) ? raids : [];
  return { n: lista.length, minutos: lista.reduce((s, r) => s + r.minutos, 0) };
}

// Calcula o efeito de um ganho/perda sobre o caçador e o dia, sem gravar nada.
// Devolve { cacador, dia, evento, subiuPara } (novos objetos).
export function calcularGanho(cacador, diaReg, { xp = 0, cristais = 0, hp = 0, tipo = "", descricao = "", foraDoLimite = false } = {}, quando = Date.now()) {
  const r = aplicarXP(cacador.xpTotal, diaReg.xpDia || 0, xp, { foraDoLimite, zona: !!cacador.zona?.ativa });
  const novo = { ...cacador };
  novo.xpTotal = r.xpTotal;
  novo.nivel = nivelDe(r.xpTotal).nivel;
  novo.pontosFoco = (cacador.pontosFoco || 0) + 3 * r.subiuPara.length;
  const hpNovo = limitar(cacador.hp + hp, 0, 100);
  const cristaisNovo = Math.max(0, cacador.cristais + cristais);
  novo.hp = hpNovo;
  novo.cristais = cristaisNovo;
  // Se o XP não conta para o limite do dia (Boss, meta mensal), o contador do dia não cresce.
  const dia = { ...diaReg, xpDia: foraDoLimite ? diaReg.xpDia || 0 : (diaReg.xpDia || 0) + r.xpGanho };
  const evento = {
    dia: diaReg.dia, quando, tipo, descricao,
    xp: r.xpGanho, cristais: cristaisNovo - cacador.cristais, hp: hpNovo - cacador.hp,
  };
  return { cacador: novo, dia, evento, subiuPara: r.subiuPara };
}

// ---- Cores e marca dos ranks (CLAUDE.md seção 5) ----
export const ORDEM_RANKS = ["E", "D", "C", "B", "A", "S"];

const CORES_RANK = { E: "#8A9BB0", D: "#2BE38B", C: "#00D4FF", B: "#B57BFF", A: "#FF8A3D", S: "#FFD34D" };

// ÚNICA fonte da cor de um rank. Só a letra usa essa cor; só o S brilha.
export function corDoRank(rank) {
  return CORES_RANK[rank] || CORES_RANK.E;
}

// Áreas que ganham a marca "⚠ MAIS FRACA": as de rank mais baixo.
// Em empate, todas as empatadas; nenhuma se todas tiverem o mesmo rank.
// ranksArea: { area: { rank } }. Considera só as áreas que têm rank.
export function areasMaisFracas(ranksArea) {
  const lista = Object.entries(ranksArea || {}).filter(([, v]) => v && ORDEM_RANKS.includes(v.rank));
  if (lista.length === 0) return [];
  const indices = lista.map(([, v]) => ORDEM_RANKS.indexOf(v.rank));
  const menor = Math.min(...indices);
  if (menor === Math.max(...indices)) return [];
  return lista.filter(([, v]) => ORDEM_RANKS.indexOf(v.rank) === menor).map(([area]) => area);
}

// ---- Missões diárias, avaliação do dia e Zona de Penalidade (Livro 5) ----
export const MISSOES_V1 = [
  { id: "treino", curto: "TREINO", titulo: "Treino ou Recuperação", descricao: "10 flexões, 15 agachamentos e 15 min de caminhada" },
  { id: "agua", curto: "ÁGUA", titulo: "Beber 2 L de água", descricao: "Ao longo do dia, até completar 2 litros" },
  { id: "principal", curto: "MISSÃO PRINCIPAL", titulo: "Missão Principal", descricao: "A coisa mais importante de hoje" },
  { id: "ouro", curto: "REGISTRO DO OURO", titulo: "Registro do Ouro sem impulso", descricao: "Registre seus gastos na aba OURO, sem nenhum por impulso" },
  { id: "sono", curto: "SONO", titulo: "Dormir antes das 23h", descricao: "Você dormiu antes das 23h na noite passada?" },
];

export const MISSOES_ZONA = [
  { id: "agua", curto: "ÁGUA", titulo: "Beber 2 L de água", descricao: "Ao longo do dia, até completar 2 litros" },
  { id: "sono", curto: "SONO", titulo: "Dormir antes das 23h", descricao: "Você dormiu antes das 23h na noite passada?" },
  { id: "caminhada10", curto: "CAMINHADA", titulo: "Caminhada de 10 min", descricao: "Só 10 minutos. O mínimo para sair da Zona" },
];

export const DIAS_PARA_SAIR_DA_ZONA = 3;
export const MAX_DIAS_AVALIAR = 7;

const clampHP = (v) => Math.max(0, Math.min(100, v));

// Avalia um dia ENCERRADO. Fora da Zona: >=3 cumpridas = +5 HP; <=2 = -10 HP e punição.
// Na Zona: sem perda de HP; conta para sair se água, sono e caminhada10 foram cumpridos.
export function avaliarDia(registroDia, { zona = false } = {}) {
  const m = registroDia?.missoes || {};
  if (zona) {
    const total = MISSOES_ZONA.length;
    const cumpridas = MISSOES_ZONA.filter((x) => m[x.id]).length;
    return { cumpridas, total, deltaHP: 0, gerarPunicao: false, contaParaZona: cumpridas === total };
  }
  const total = MISSOES_V1.length;
  const cumpridas = MISSOES_V1.filter((x) => m[x.id]).length;
  const ok = cumpridas >= 3;
  return { cumpridas, total, deltaHP: ok ? 5 : -10, gerarPunicao: !ok, contaParaZona: false };
}

// Punição ativa e não feita: -10 HP e -10 Cristais.
export function avaliarPunicao(registroDia) {
  const p = registroDia?.punicao;
  if (p && p.ativa && !p.feita) return { deltaHP: -10, deltaCristais: -10 };
  return { deltaHP: 0, deltaCristais: 0 };
}

// Soma deltaHP (0 a 100). Chegar a 0 fora da Zona ativa a Zona.
export function aplicarHPeZona(cacador, deltaHP) {
  const hp = clampHP(cacador.hp + deltaHP);
  const zonaAntes = !!cacador.zona?.ativa;
  const entrouNaZona = !zonaAntes && hp === 0;
  const zona = entrouNaZona ? { ativa: true, diasCumpridos: 0 } : { ...(cacador.zona || { ativa: false, diasCumpridos: 0 }) };
  return { cacador: { ...cacador, hp, zona }, entrouNaZona };
}

// Chamada ao fechar um dia que estava na Zona: conta o dia cumprido; com 3, sai da Zona e HP vai a 50.
export function avancarZona(cacador, contaParaZona) {
  if (!cacador.zona?.ativa || !contaParaZona) return { cacador, saiuDaZona: false };
  const dias = (cacador.zona.diasCumpridos || 0) + 1;
  if (dias >= DIAS_PARA_SAIR_DA_ZONA) {
    return { cacador: { ...cacador, hp: 50, zona: { ativa: false, diasCumpridos: 0 } }, saiuDaZona: true };
  }
  return { cacador: { ...cacador, zona: { ativa: true, diasCumpridos: dias } }, saiuDaZona: false };
}

// Processa um dia encerrado inteiro (puro). Nunca mexe em XP.
// Devolve { cacador, resultado, eventos: [{tipo, hp, cristais, descricao}], mensagens: [chaves de textos.mensagens] }.
export function processarDiaEncerrado(cacador, registroDia) {
  const zonaNoDia = !!cacador.zona?.ativa;
  const a = avaliarDia(registroDia, { zona: zonaNoDia });
  const p = avaliarPunicao(registroDia);
  const eventos = [];
  const mensagens = [];
  let c = { ...cacador };

  if (a.deltaHP !== 0) eventos.push({ tipo: "avaliacao-dia", hp: a.deltaHP, cristais: 0, descricao: `${a.cumpridas}/${a.total} missões` });
  if (a.gerarPunicao) mensagens.push("penalidade");
  if (p.deltaHP !== 0 || p.deltaCristais !== 0) {
    eventos.push({ tipo: "punicao-nao-feita", hp: p.deltaHP, cristais: p.deltaCristais, descricao: "Missão de Punição não feita" });
  }

  const antesCristais = c.cristais;
  c.cristais = Math.max(0, c.cristais + p.deltaCristais);
  // o evento registra o que realmente mudou (Cristais nunca ficam negativos)
  const ev = eventos.find((e) => e.tipo === "punicao-nao-feita");
  if (ev) ev.cristais = c.cristais - antesCristais;

  const r = aplicarHPeZona(c, a.deltaHP + p.deltaHP);
  c = r.cacador;
  if (r.entrouNaZona) mensagens.push("hpZerou");

  const z = avancarZona(c, a.contaParaZona);
  c = z.cacador;
  if (z.saiuDaZona) mensagens.push("saiuDaZona");

  // total real da penalidade do dia (inclui a Punição não feita e só os Cristais que de fato saíram)
  const penalidade = { hp: Math.abs(Math.min(0, a.deltaHP + p.deltaHP)), cristais: Math.abs(Math.min(0, c.cristais - antesCristais)) };

  return { cacador: c, resultado: { ...a, zona: zonaNoDia }, eventos, mensagens, penalidade };
}

// Dias encerrados que faltam avaliar: depois de ultimoDiaAvaliado e antes de hoje, no máximo os 7 últimos.
export function diasParaAvaliar(ultimoDiaAvaliado, hoje) {
  if (!ultimoDiaAvaliado) return [];
  const lista = [];
  let d = somarDias(ultimoDiaAvaliado, 1);
  while (d < hoje) { lista.push(d); d = somarDias(d, 1); }
  return lista.slice(-MAX_DIAS_AVALIAR);
}

// Missão que já "falhou hoje": sono respondido com NÃO, ou Ouro desmarcado por impulso.
export function falhouHoje(registroDia, id, { ouroImpulso = false } = {}) {
  if (registroDia?.missoes?.[id]) return false;
  if (id === "sono") return registroDia?.sonoRespondido === "nao";
  if (id === "ouro") return ouroImpulso;
  return false;
}

// Missões ainda pendentes no dia (considera a Zona). O que já falhou não é pendente.
export function missoesPendentes(registroDia, { zona = false, ouroImpulso = false } = {}) {
  const lista = zona ? MISSOES_ZONA : MISSOES_V1;
  return lista.filter((x) => !registroDia?.missoes?.[x.id] && !falhouHoje(registroDia, x.id, { ouroImpulso }));
}

// Recompensa de cada missão ao concluir (Livro 3.1).
export function recompensaDaMissao(id, recuperacao = false) {
  if (id === "treino") return recuperacao ? RECOMPENSAS.recuperacao : RECOMPENSAS.treino;
  if (id === "principal") return RECOMPENSAS.principal;
  return RECOMPENSAS.missao;
}
