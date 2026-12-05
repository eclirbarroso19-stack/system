// Migração dos dados 1 -> 2 (etapa 2.1). Todos os dados aqui são fictícios.
import { migrarDados } from "../js/nucleo/migracoes.js";
import { MAPA_BAU, bauDaCategoria } from "../js/nucleo/baus.js";
import { montarBackup, validarBackup } from "../js/nucleo/backup.js";
import { NOMES_STORES } from "../js/nucleo/db.js";
import { VERSAO_DADOS } from "../js/config.js";
import { categoriasSaida } from "../js/textos.js";

function igual(real, esperado) {
  if (real !== esperado) throw new Error(`esperado ${esperado}, veio ${real}`);
}

function backupV1() {
  const stores = Object.fromEntries(NOMES_STORES.map((n) => [n, []]));
  stores.cacador.push({ id: "eu", nome: "Fictício", xpTotal: 120, titulo: "O Mais Fraco de Todos" });
  stores.ouro.push(
    { id: 1, dia: "2026-11-24", tipo: "saida", valorCentavos: 500, categoria: "mercado" },
    { id: 2, dia: "2026-11-24", tipo: "saida", valorCentavos: 700, categoria: "dividas" },
    { id: 3, dia: "2026-11-24", tipo: "saida", valorCentavos: 900, categoria: "outros" },
    { id: 4, dia: "2026-11-24", tipo: "entrada", valorCentavos: 10000, categoria: "salario" },
  );
  return { app: "SYSTEM", versaoDados: 1, versaoApp: "1.1.2", stores };
}

export const testesMigracao = [
  { nome: "migração 1 -> 2: backup v1 ganha os campos novos sem perder nada", rodar() {
    igual(VERSAO_DADOS, 2);
    const antes = backupV1();
    igual(validarBackup(antes).ok, true);
    const m = migrarDados(antes);
    igual(m.versaoDados, 2);
    const c = m.stores.cacador[0];
    igual(c.vilao, null); igual(c.fofa, null); igual(c.testeCompleto, null);
    igual(c.titulos.join(), "O Mais Fraco de Todos");
    igual(c.xpTotal, 120); igual(c.nome, "Fictício");
    igual(m.stores.ouro.map((r) => r.bau).join(), "necessidades,necessidades,,");
    igual(m.stores.ouro[2].bau, null);
    igual("bau" in m.stores.ouro[3], false); // entrada fica como estava
    igual(m.stores.ouro[0].valorCentavos, 500);
    igual("bau" in antes.stores.ouro[0], false); // original intacto
  } },
  { nome: "migração 1 -> 2: migrar duas vezes não duplica nem sobrescreve", rodar() {
    const m = migrarDados(backupV1());
    m.stores.cacador[0].titulos.push("Desperto");
    m.stores.ouro[2].bau = "diversao"; // escolha feita depois
    const n = migrarDados({ ...m, versaoDados: 1 });
    igual(n.stores.cacador[0].titulos.join(), "O Mais Fraco de Todos,Desperto");
    igual(n.stores.ouro[2].bau, "diversao");
    igual(n.stores.ouro.length, 4);
  } },
  { nome: "migração: backup v2 é válido e restaura sem migrar", rodar() {
    const v2 = montarBackup(migrarDados(backupV1()).stores);
    igual(v2.versaoDados, 2);
    igual(validarBackup(v2).ok, true);
    igual(JSON.stringify(migrarDados(v2, [])), JSON.stringify(v2)); // sem nenhuma migração disponível
  } },
  { nome: "MAPA_BAU cobre todas as categorias de saída", rodar() {
    igual(categoriasSaida.every((c) => c.id in MAPA_BAU), true);
    igual(bauDaCategoria("dividas"), "necessidades");
    igual(bauDaCategoria("dividas", { temGuerra: true }), "guerra");
    igual(bauDaCategoria("comida-fora"), "diversao");
    igual(bauDaCategoria("educacao"), "educacao");
    igual(bauDaCategoria("outros"), null);
  } },
];
