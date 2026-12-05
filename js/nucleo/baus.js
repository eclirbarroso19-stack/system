// Baús (Livro 7.1.1). Por enquanto só as constantes que a migração 1 -> 2 usa.
// As regras completas chegam na etapa 2.4. Lógica pura, sem DOM.

// Categoria de saída -> Baú (textos-v2.md, "Para qual Baú vai cada gasto").
// "dividas" vai para o Baú de Guerra; em "outros" o jogador escolhe (null).
export const MAPA_BAU = {
  moradia: "necessidades",
  contas: "necessidades",
  mercado: "necessidades",
  transporte: "necessidades",
  saude: "necessidades",
  educacao: "educacao",
  dividas: "guerra",
  "comida-fora": "diversao",
  lazer: "diversao",
  compras: "diversao",
  doacao: "doacao",
  outros: null,
};

// Baú de uma categoria. Perfil sem Baú de Guerra: dívidas caem em Necessidades.
export function bauDaCategoria(categoria, { temGuerra = false } = {}) {
  const bau = MAPA_BAU[categoria] ?? null;
  return bau === "guerra" && !temGuerra ? "necessidades" : bau;
}
