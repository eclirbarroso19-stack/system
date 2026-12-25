// Rascunho automático dos campos de texto. Sem DOM.
// Cada rascunho fica na store "meta" como { texto, dia } e só vale no mesmo dia do jogo.
// Privacidade: o texto nunca vai para log ou console.
import { lerMeta, gravarMeta, apagar as apagarRegistro, listar } from "./db.js";
import { diaDoJogo } from "./dia.js";

export const PREFIXO = "rascunho:";
export const PAUSA_MS = 1000;

// As dependências entram por parâmetro para os testes rodarem sem banco e sem esperar.
export function criarRascunhos({
  ler, gravar, apagar, listarChaves, hoje,
  agendar = (f, ms) => setTimeout(f, ms), cancelar = (t) => clearTimeout(t),
}) {
  const pendentes = new Map(); // chave -> { texto, base, dia, timer }: digitado e ainda não gravado
  let fila = Promise.resolve();
  const emOrdem = (f) => (fila = fila.then(f, f)); // gravar e apagar nunca se atropelam

  function esquecerPendente(chave) {
    const p = pendentes.get(chave);
    if (p) cancelar(p.timer);
    pendentes.delete(chave);
    return p;
  }

  // Grava agora o que está esperando a pausa.
  function gravarJa(chave) {
    const p = esquecerPendente(chave);
    if (!p) return fila;
    // texto igual ao que já está salvo (base) não precisa de rascunho
    return emOrdem(() => (p.texto === p.base ? apagar(chave) : gravar(chave, { texto: p.texto, dia: p.dia })));
  }

  const api = {
    // Chamar a cada tecla: grava depois de 1 s sem digitar. base = valor já salvo do campo.
    digitar(chave, texto, base = "") {
      esquecerPendente(chave);
      pendentes.set(chave, { texto, base, dia: hoje(), timer: agendar(() => gravarJa(chave), PAUSA_MS) });
    },
    gravarTudo() {
      for (const chave of [...pendentes.keys()]) gravarJa(chave);
      return fila;
    },
    // Texto do rascunho de hoje, ou null. Rascunho de outro dia é apagado.
    async recuperar(chave) {
      await gravarJa(chave);
      return emOrdem(async () => {
        const r = await ler(chave);
        if (!r) return null;
        if (r.dia === hoje()) return r.texto;
        await apagar(chave);
        return null;
      });
    },
    // Ao concluir ou salvar.
    descartar(...chaves) {
      for (const chave of chaves) {
        esquecerPendente(chave);
        emOrdem(() => apagar(chave));
      }
      return fila;
    },
    // Quando o dia do jogo vira.
    limparVelhos() {
      return emOrdem(async () => {
        for (const chave of await listarChaves()) {
          if ((await ler(chave))?.dia !== hoje()) await apagar(chave);
        }
      });
    },
    // Escolhas por toque (humor, partes do treino...): o objeto vai como JSON e é gravado na hora,
    // sem esperar a pausa. Vale só no dia do jogo, como o rascunho de texto.
    guardar(chave, objeto) {
      api.digitar(chave, JSON.stringify(objeto));
      return api.gravarTudo();
    },
    // O objeto guardado hoje, ou null (nada guardado, outro dia ou JSON estragado).
    async recuperarEscolhas(chave) {
      const texto = await api.recuperar(chave);
      if (texto === null) return null;
      try {
        const obj = JSON.parse(texto);
        return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : null;
      } catch { return null; }
    },
  };
  return api;
}

// O que o app usa, ligado ao IndexedDB.
export const rascunhos = criarRascunhos({
  ler: (chave) => lerMeta(PREFIXO + chave),
  gravar: (chave, valor) => gravarMeta(PREFIXO + chave, valor),
  apagar: (chave) => apagarRegistro("meta", PREFIXO + chave),
  listarChaves: async () => (await listar("meta")).filter((m) => m.chave.startsWith(PREFIXO)).map((m) => m.chave.slice(PREFIXO.length)),
  hoje: () => diaDoJogo(),
});
