// SYSTEM: dados do PAINEL. Lido pelo painel.html (abra com duplo clique no Edge).
// O Claude Code atualiza este arquivo junto com o PAINEL.md ao fim de cada etapa.
// status: "feito" | "andamento" | "aberto"
window.PAINEL = {
  atualizadoEm: "05/12/2026",
  etapaAtual: "2.5",
  proximoPasso: "Começar a etapa 2.5, Monstros + Missão da Reserva (v2/2.5-monstros-reserva.md)",
  versoes: [
    {
      id: "0", nome: "Etapa 0", subtitulo: "Preparação",
      etapas: [
        { id: "0.1", nome: "Arquivo de prompts", dias: 2, status: "feito", arquivo: "00-COMO-USAR.md" },
        { id: "0.2", nome: "Ferramentas e anti-trava", dias: 3, status: "feito", arquivo: "v1/0.2-preparar-ferramentas.md" },
        { id: "0.3", nome: "Identidade visual", dias: 0, status: "feito", arquivo: "" },
        { id: "0.4", nome: "Textos da v1", dias: 1, status: "feito", arquivo: "" }
      ]
    },
    {
      id: "1", nome: "v1", subtitulo: "Primeiro SYSTEM no celular",
      etapas: [
        { id: "1.1", nome: "Esqueleto do app", dias: 2, status: "feito", arquivo: "v1/1.1-esqueleto.md" },
        { id: "1.2", nome: "Memória do app + Backup", dias: 2, status: "feito", arquivo: "v1/1.2-memoria.md" },
        { id: "1.3", nome: "Despertar Rápido + Status", dias: 3, status: "feito", arquivo: "v1/1.3-despertar-status.md" },
        { id: "1.4", nome: "Missões diárias", dias: 3, status: "feito", arquivo: "v1/1.4-missoes.md" },
        { id: "1.5", nome: "Registro do Ouro", dias: 2, status: "feito", arquivo: "v1/1.5-registro-ouro.md" },
        { id: "1.6", nome: "Treino + Check-in + Ritual", dias: 3, status: "feito", arquivo: "v1/1.6-treino-mente.md" },
        { id: "1.7", nome: "Instalar e fechar a v1", dias: 2, status: "feito", arquivo: "v1/1.7-publicar.md" },
        { id: "1.8", nome: "Uso real e ajustes", dias: 5, status: "feito", arquivo: "v1/B-modelo-conserto.md" }
      ]
    },
    {
      id: "2", nome: "v2", subtitulo: "Diagnóstico completo + Dinheiro",
      etapas: [
        { id: "2.1", nome: "Teste do Despertar completo", dias: 5, status: "feito", arquivo: "v2/2.1-teste-despertar.md" },
        { id: "2.2", nome: "FOFA em jogo + vilão pessoal", dias: 3, status: "feito", arquivo: "v2/2.2-fofa-vilao.md" },
        { id: "2.3", nome: "Espelho do Dinheiro", dias: 2, status: "feito", arquivo: "v2/2.3-espelho-dinheiro.md" },
        { id: "2.4", nome: "Dungeon do Ouro + 6 Baús", dias: 4, status: "feito", arquivo: "v2/2.4-dungeon-baus.md" },
        { id: "2.5", nome: "Monstros + Missão da Reserva", dias: 3, status: "andamento", arquivo: "v2/2.5-monstros-reserva.md" },
        { id: "2.6", nome: "Relatório do Mês + Exame Rank D", dias: 3, status: "aberto", arquivo: "v2/2.6-relatorio-mes.md" },
        { id: "2.7", nome: "Uso real e ajustes", dias: 5, status: "aberto", arquivo: "v2/2.7-uso-real.md" }
      ]
    },
    {
      id: "3", nome: "v3", subtitulo: "Corpo + Gestão",
      etapas: [
        { id: "3.1", nome: "Árvore do Corpo (6 × 6)", dias: 5, status: "aberto", arquivo: "v3/esboco.md" },
        { id: "3.2", nome: "3 modos + tela de treino", dias: 4, status: "aberto", arquivo: "v3/esboco.md" },
        { id: "3.3", nome: "Exame do Corpo + Fadiga", dias: 3, status: "aberto", arquivo: "v3/esboco.md" },
        { id: "3.4", nome: "Árvore do Destino + WOOP", dias: 4, status: "aberto", arquivo: "v3/esboco.md" },
        { id: "3.5", nome: "Missões Principais + Raid de Foco", dias: 3, status: "aberto", arquivo: "v3/esboco.md" },
        { id: "3.6", nome: "Conselho de Sexta + Pontos de Foco", dias: 3, status: "aberto", arquivo: "v3/esboco.md" },
        { id: "3.7", nome: "Uso real e ajustes", dias: 5, status: "aberto", arquivo: "v3/esboco.md" }
      ]
    },
    {
      id: "4", nome: "v4", subtitulo: "Mente + Sombras + Relacionamentos",
      etapas: [
        { id: "4.1", nome: "Grimório + feitiços", dias: 4, status: "aberto", arquivo: "v4/esboco.md" },
        { id: "4.2", nome: "Registro de Batalha (4 tipos)", dias: 4, status: "aberto", arquivo: "v4/esboco.md" },
        { id: "4.3", nome: "WHO-5 e segurança", dias: 2, status: "aberto", arquivo: "v4/esboco.md" },
        { id: "4.4", nome: "Exército das Sombras", dias: 5, status: "aberto", arquivo: "v4/esboco.md" },
        { id: "4.5", nome: "Círculo de Aliados + Fala de Paz", dias: 5, status: "aberto", arquivo: "v4/esboco.md" },
        { id: "4.6", nome: "Uso real e ajustes", dias: 5, status: "aberto", arquivo: "v4/esboco.md" }
      ]
    },
    {
      id: "5", nome: "v5", subtitulo: "Profissional + Espiritualidade + Progressão",
      etapas: [
        { id: "5.1", nome: "Missão de Estudo + revisão", dias: 4, status: "aberto", arquivo: "v5/esboco.md" },
        { id: "5.2", nome: "Dungeons de carreira + Conquistas", dias: 3, status: "aberto", arquivo: "v5/esboco.md" },
        { id: "5.3", nome: "Espiritualidade", dias: 4, status: "aberto", arquivo: "v5/esboco.md" },
        { id: "5.4", nome: "Boss Semanal + Loja", dias: 3, status: "aberto", arquivo: "v5/esboco.md" },
        { id: "5.5", nome: "Títulos + Exames de Promoção", dias: 3, status: "aberto", arquivo: "v5/esboco.md" },
        { id: "5.6", nome: "Reavaliação de 90 dias", dias: 3, status: "aberto", arquivo: "v5/esboco.md" },
        { id: "5.7", nome: "Uso real e ajustes", dias: 5, status: "aberto", arquivo: "v5/esboco.md" }
      ]
    },
    {
      id: "6", nome: "v6", subtitulo: "Portais Ocultos + Arte e Som",
      etapas: [
        { id: "6.1", nome: "Motor dos portais + Alquimista", dias: 6, status: "aberto", arquivo: "v6/esboco.md" },
        { id: "6.2", nome: "Silêncio + Corte Oculta", dias: 5, status: "aberto", arquivo: "v6/esboco.md" },
        { id: "6.3", nome: "Mercador + Fundador + Guerreiro", dias: 6, status: "aberto", arquivo: "v6/esboco.md" },
        { id: "6.4", nome: "Vilões ilustrados", dias: 4, status: "aberto", arquivo: "v6/esboco.md" },
        { id: "6.5", nome: "Sons e animações", dias: 4, status: "aberto", arquivo: "v6/esboco.md" },
        { id: "6.6", nome: "Uso real e ajustes", dias: 5, status: "aberto", arquivo: "v6/esboco.md" }
      ]
    }
  ],
  diario: [
    { data: "05/12/2026", texto: "Ajuste 2.4.1 (v2.3.1): a sobra da virada passou a somar o planejado e não guardado de Liberdade e Longo Prazo; o aviso [DIA DO CONSELHO] não aparece no Teste do Despertar nem no Espelho (aparece ao sair); queda de rank em Mente ou Espiritualidade na carta EVOLUÇÃO usa a frase de cuidado, com aviso de psicólogo e CVV 188; Doação e dízimo saiu de essencial/não essencial e ganhou linha própria no resumo do mês; Pergaminho dos Baús na primeira vez no OURO, lembrete em cada carta e ⓘ no topo da Dungeon; 214 testes, telas conferidas no Chrome sem janela em 360 e 320 px. Decisões: para nenhum centavo sumir, a sobra também soma as entradas do mês que ficaram sem distribuir e desconta o gasto antigo sem Baú (estouro continua descontando do total); guardar mais que o planejado não desconta a mais; o aviso de sexta só conta como mostrado quando aparece de fato; o Pergaminho só fica como visto no botão do fim (fechar no ✕ faz ele voltar); quem já tinha os Baús vê o Pergaminho uma vez com FECHAR; antes de configurar, o Baú de Guerra segue o perfil sugerido; a frase de cuidado vale para as duas áreas e o CVV aparece uma vez no fim da carta; ao editar um gasto de Doação a pergunta Essencial? some." },
    { data: "05/12/2026", texto: "Etapa 2.4 concluída (v2.3.0): Dungeon do Ouro (5 andares) e 6 Baús na tela OURO: configuração por perfil (porcentagens em passos de 5, total tem que dar 100), distribuição de entrada nos Baús (SIM, AJUSTAR ou AGORA NÃO), gasto cai no Baú pela categoria (categoria nova Doação e dízimo; em Outros o app pergunta o Baú), GUARDEI e TIRAR nos Baús de guardar, barras amarelas em 80% e vermelhas acima de 100%, virada do mês com a sobra, Baú Selado e botão AVANÇAR ATÉ O DIA 1º no modo de teste; 205 testes, telas conferidas no Chrome sem janela em 360 e 320 px. Decisões: as faixas do Livro viraram números, na ordem Necessidades/Liberdade/Educação/Longo Prazo/Diversão/Doação: organizado 55/10/10/10/10/5, endividado 70/0/0/0/5/0 + Guerra 25, renda baixa 85/0/5/5/5/0, jovem 30/20/20/10/20/0; o perfil confirmado vai para cacador.perfilSugerido; o andar nunca desce sozinho, começa no 1 se a pergunta 1 ou 3 de Finanças for 0 ou 1 (senão no 2) e o 1 só passa com os monstros da 2.5; os 3 meses seguidos com sobra contam até o mês passado (inclusive meses antes dos Baús); a sobra da virada é o saldo dos 4 Baús do mês (estouro desconta), é recalculada até responder e vira um lançamento que dá para editar ou apagar; o Baú de Guerra acumula desde o mês em que os Baús foram criados e nunca fica negativo; GUARDEI conta para a missão 4, retirada e sobra não; a retirada não passa do que está guardado; TIRAR da Liberdade só mostra a mensagem; Doação não pergunta de impulso; gasto antigo sem Baú segue a categoria, e Outros antigo fica sem Baú; mudar o valor de uma entrada desfaz a distribuição e pergunta de novo; AGORA NÃO deixa um lembrete nas entradas do mês; o nome do Portal fica escondido (Livro 9). Atenção para a 2.5: os monstros precisam alimentar andarAtual (dívidas em dia e atrasadas; atualizarAndar ainda não passa isso), o XP de andar concluído ainda não é pago (o histórico está em baus, registro dungeon) e o último monstro transforma o Baú de Guerra em Liberdade e Longo Prazo." },
    { data: "05/12/2026", texto: "Ajuste 2.3.1 (v2.2.1), cartas que dizem o que significam: cada desafio mostra a resposta escolhida; ARMAS e BRECHAS com os blocos ÁREAS e PONTOS FORTES/FRACOS; área só é brecha com rank E, D ou C e só é arma com B ou mais, com as mensagens de carta vazia; ANTES × DEPOIS virou a carta ⚡ EVOLUÇÃO com gráfico de linhas neon (Chart.js local), resumo com singular e as respostas que trocaram de lado; o vilão vindo do Espelho entra pela cena de maior nota e a carta dele tem uma descrição só. A FOFA já gravada no aparelho é refeita sozinha ao abrir (vilão, missão aceita e campos escritos ficam). 179 testes, telas conferidas no Chrome sem janela em 360 e 320 px. Decisões: a resposta é cortada acima de 60 caracteres, numa palavra inteira (o exemplo do texto corta antes, mas a regra diz ~60); a cor das linhas do gráfico segue a mudança de rank, não a nota, para bater com o resumo; BRECHA VIROU ARMA vale para qualquer área que saiu de E–C para B ou mais; a mensagem de sem arma não aparece se o Vigilante já é arma; sem brecha aberta e com o vilão derrotado, assume o da próxima área de nota mais baixa; no STATUS a EVOLUÇÃO é uma carta própria." },
    { data: "05/12/2026", texto: "Etapa 2.3 concluída (v2.2.0): Espelho do Dinheiro na tela OURO (aparece depois do Portal das Finanças; 8 cenas, resposta gravada a cada toque, PAUSAR e retomada, pergunta do Pé-de-Meia), resultado com roteiro, vilão financeiro ou arma Vigilante, aviso de prudência, perfil de Baús sugerido (dá para trocar) e compromisso de ação no topo do OURO; o rank de Finanças não muda e não há XP; 164 testes, telas conferidas no Chrome sem janela em 360 e 320 px. Decisões: empate entre roteiros com 5 ou mais segue a ordem evita, idolatra, status, vigilante; a arma Vigilante entra sempre que a soma for 5 ou mais, mesmo com outro roteiro dominante; vilão do Espelho que não é o pessoal aparece numa carta sem ACEITAR (só uma missão de vilão por vez); Espelho feito no meio do teste vale quando a FOFA nascer; refazer com resultado equilibrado ou vigilante não troca o vilão atual; vilão derrotado na reavaliação não volta na mesma medição por causa do Espelho; pausado, o Espelho continua na primeira cena sem resposta (não expira). Atenção para a 2.4: o perfil escolhido está em cacador.perfilSugerido (as porcentagens e a confirmação ainda faltam); sem Espelho esse campo não existe (usar organizado)." },
    { data: "05/12/2026", texto: "Ajuste 2.2.1 (v2.1.1): narrativa do mapa de batalha (princípio 10 do Livro): mensagem antes das 4 cartas, linha em itálico em cada carta, respostas para ACEITAR e AGORA NÃO, aviso dos 90 dias antes do ENTRAR, DERROTADA/ELA para Iara, Matinta Pereira e Boiúna, e antes × depois com resumo e uma linha por área que mudou; 147 testes. Decisões: AGORA NÃO agora fica registrado e depois dele a carta mostra só ACEITAR; o lembrete aparece nas MISSÕES na sexta, nunca no mesmo dia do \"não\" nem na Zona de Penalidade; uma área que sobe de rank e entra nas BRECHAS mostra VIROU BRECHA; sem nenhum rank mudado aparecem o resumo e a mensagem; reavaliação feita antes deste ajuste não tem resumo (não guardava os ranks de antes). Os textos literais ficam no plural mesmo com 1 área (1 ÁREAS SUBIRAM)." },
    { data: "05/12/2026", texto: "Etapa 2.2 concluída (v2.1.0): FOFA em 4 cartas neon no fim do teste e no STATUS, 2 campos opcionais com rascunho, vilão pessoal com missão secundária (+5 XP, fora das 5 diárias), reavaliação depois de 90 dias, derrota do vilão e BRECHAS antes × depois; botão AVANÇAR 90 DIAS no modo de teste; 135 testes, conferidos também no Chrome sem janela em 360 e 320 px. Decisões: o nome do Portal Oculto fica escondido (Livro 9 manda mais que o arquivo da etapa), aparecem a área e a condição; com notas empatadas uma área nunca é arma e brecha ao mesmo tempo; quem terminou o teste antes desta versão vê o mapa ao abrir o STATUS; sem subida de rank o vilão continua mesmo que outra área vire a mais fraca; o vilão derrotado não volta na mesma reavaliação; na Zona de Penalidade a missão do vilão some; a derrota não dá XP (o Livro não prevê); a reavaliação não troca o título em uso; a carta do Anhangá (Mente) leva o aviso de psicólogo e o CVV 188. Atenção para a 2.3: o Espelho pode trocar o vilão financeiro; ele precisa atualizar cacador.vilao e pôr o novo vilão em primeiro em cacador.fofa.viloes." },
    { data: "04/12/2026", texto: "Etapa 2.1 concluída (v2.0.0): Teste do Despertar completo (7 portais, 42 desafios), resposta gravada a cada toque, pausa e retomada, portal com mais de 7 dias recomeça, rank e atributos valendo ao fechar cada portal, mensagem calma com CVV 188 na Mente e no Espírito, título Desperto, migração dos dados 1 → 2 (no aparelho e no backup) e teste fictício pela metade no modo de teste; 115 testes, também conferidos no Chrome sem janela em 360 e 320 px. Decisões: o registro do teste só nasce na primeira resposta; nos portais sensíveis a mensagem calma vem antes do rank; dentro do teste o botão CVV é azul (sem vermelho) e aparece, com o aviso de psicólogo, em todas as telas do Portal da Mente; o fechamento do 7º portal não tem PAUSAR (para não perder a tela final); portal expirado zera sem aviso; refazer o Despertar Rápido no meio do teste não marca área medida como provisória; os 7 testes de deslocamento passam a ser pulados no navegador (falhavam no tests.html desde a 1.0.1). Atenção para a 2.4: na migração, gasto antigo de Dívidas ficou no Baú Necessidades (ainda não há perfil) e Outros ficou sem Baú; gastos lançados depois da 2.1 e antes da 2.4 não terão o campo bau." },
    { data: "05/12/2026", texto: "Prompts da v2 escritos pelo Claude no projeto (2.1 a 2.7), a partir do desenho aprovado em textos-v2.md. Livro atualizado com o XP das conquistas do Ouro (tabela 3.1). CLAUDE.md passa a apontar também para textos-v2.md." },
    { data: "04/12/2026", texto: "Ajuste 1.8.2 (v1.1.2): o botão vermelho da tela MENTE mostra 💙 CVV 188 · apoio emocional 24h e abre uma explicação com LIGAR 188 e FECHAR; rascunho automático nos campos de texto (Ritual da Noite, Missão Principal, nota do Ouro e nome no Despertar), gravado após 1 s de pausa com o dia do jogo, recuperado ao reabrir e apagado ao concluir/salvar ou quando o dia vira; 95 testes. Decisões: os rascunhos ficam na gaveta meta (sem mudar a versão dos dados); o texto da Missão Principal só é salvo de vez no RAID DE FOCO ou em JÁ CONCLUÍ; campos de número e a confirmação de APAGAR ficaram sem rascunho; o texto também é gravado na hora ao minimizar o app." },
    { data: "30/11/2026", texto: "Ajuste 1.8.1 (v1.1.1): na tela OURO o cartão HOJE fica aberto e o resto do mês fica em DIAS ANTERIORES, um dia por linha, que abre ao tocar; mudança nos dias de treino só vale a partir do dia seguinte (a escolha do começo do dia fica guardada no registro do dia); 89 testes. Decisões: dia só com entrada mostra apenas o +R$; ao salvar com data passada, o dia já aparece aberto; a primeira escolha dos dias também só vale no dia seguinte (até lá vale a anterior ou o padrão seg/qua/sex); aviso novo na tela CORPO: A mudança vale a partir de amanhã. Resolve o ponto de atenção anotado na 1.8." },
    { data: "29/11/2026", texto: "Etapa 1.8 concluída (v1.1.0), ajustes após 5 dias de uso real: o alerta das 21h diz os nomes das missões pendentes (sono com NÃO e Ouro com impulso contam como falhou hoje); gasto e entrada com data passada (até 60 dias, sem XP, sem mexer na missão 4); descanso planejado só em dia que não é de treino; dados fictícios completos no modo de teste; regras de 29/11 no Livro; 84 testes. Decisões: a data fica na tela do valor (o gasto continua em 3 toques); a lista do Ouro passou a mostrar todos os lançamentos do mês escolhido, para os antigos poderem ser vistos e editados; editar ou apagar lançamento de outro dia não mexe na missão de hoje; textos novos anotados no textos-v1.md. Atenção para a v2: mudar os dias de treino no próprio dia ainda libera o descanso." },
{ data: "24/11/2026", texto: "Correção 1.0.1 do modo de teste: o deslocamento do AVANÇAR 1 DIA agora fica no localStorage (chave system-teste-deslocamento, só com ?teste=1) e vale em todas as abas; APAGAR TUDO no modo de teste também zera o deslocamento; o banner amarelo mostra a data simulada (ex.: MODO DE TESTE · 01/12/2026) e se atualiza sozinho; 7 testes novos (78 no total). Decisão: o banner se reescreve ao trocar de tela, ao voltar à aba e ao focar a janela." },
{ data: "23/11/2026", texto: "v1.0 publicada. Etapa 1.7 concluída: botão INSTALAR O SYSTEM e \"App instalado ✓\" em Ajustes (memória protegida pedida de novo após instalar), erros globais com [ERRO DO SISTEMA] e COPIAR DETALHES, revisão de telas de 320 px (grades sem estouro, botões de 48 px), cache do service worker conferido (com teste), versão 1.0.0, README público; 71 testes. Antes, correção da 1.6: a mensagem de penalidade mostra o total real (ex.: −20 HP · −10 CRISTAIS quando a Punição também não foi feita), com teste. Decisões: o erro mostra só mensagem, pilha, versão, tela e aparelho (sem dados pessoais); console.error de erros foi mantido só onde não há tela para avisar." },
{ data: "23/11/2026", texto: "Etapa 1.6 concluída: regras de MP, Fadiga e treino do dia; telas CORPO (Checagem de Segurança, treino, descanso, histórico) e MENTE (check-in, Ritual da Noite, CVV 188); MP no STATUS e em MISSÕES; 69 testes. Antes, ajustes da 1.5 (teto do diagnóstico 74, botões, mês, XP do Raid). Decisões: dias de treino vazios = seg/qua/sex; Fadiga só com 28 dias de histórico; o ritual só pergunta do sono se a missão 5 ainda está aberta." },
    { data: "23/11/2026", texto: "Etapa 1.5 concluída: regras puras do Ouro, tela OURO com registro rápido, lista do dia, editar/apagar e resumo do mês; missão 4 ligada aos registros; 56 testes. Antes, ajuste da 1.4: Raid de Foco não conclui a Missão Principal (+5 XP, só os 4 primeiros do dia). Decisão: o Ouro paga no máximo +10 XP +1 Cristal por dia; com impulso a missão 4 não conta mas o registro paga; sem estorno." },
    { data: "23/11/2026", texto: "Etapa 1.4 concluída: regras do dia e da Zona; avaliação dos dias ao abrir; tela MISSÕES com Raid de Foco, punição, level up e alerta das 21h; modo de teste com AVANÇAR 1 DIA e dados fictícios; 39 testes. Antes, ajustes da 1.3: cores dos ranks, marca MAIS FRACA e selo sem quebra de linha. Decisões: TREINEI dá 30 XP e 3 Cristais; o alerta das 21h vale também de 0h às 4h." },
    { data: "22/11/2026", texto: "Etapa 1.3 concluída: regras de XP, nível e rank; serviço do caçador; Despertar Rápido com resultado e radar; tela STATUS; refazer nos Ajustes; 26 testes. Antes, ajuste da 1.2: a data do backup agora vai dentro do arquivo e a mais recente é mantida ao restaurar. Versão do app 0.1.7." },
    { data: "22/11/2026", texto: "Etapa 1.2 concluída: banco IndexedDB (20 stores, modo ?teste=1), migrações, backup/restaurar/apagar tudo, lembrete da sexta, formato.js e 17 testes verdes. Antes, ajustes da 1.1: fonte Audiowide no lugar da Orbitron, cores do tests.html e id no manifesto. Versão do app 0.1.3." },
    { data: "22/11/2026", texto: "Etapa 1.1 concluída: bibliotecas, fontes e ícones locais; manifesto; CSS neon; casca com 6 rotas; ui.js; textos.js; service worker com aviso de nova versão; 8 testes verdes. Etapa 0.2 marcada como feita." },
    { data: "22/11/2026", texto: "Etapa 0.2 (parte do Claude Code): criados package.json, página de teste (index.html), js/nucleo/dia.js, testes (tests/testes.js, tests/rodar.mjs, tests.html) e primeiro commit. Sem push: falta o Eclir fazer o push e ligar o Pages." },
    { data: "22/11/2026", texto: "Painel melhorado: as etapas abrem formatadas dentro do painel, com botão COPIAR, checklist marcável e botão TESTEI E ESTÁ OK, que mostra o prompt da próxima. O progresso é marcado só pelo Claude Code." },
    { data: "21/11/2026", texto: "Arquivo de prompts montado pelo Claude: CLAUDE.md, permissões, .gitignore, PAINEL e etapas da v1. Aguardando revisão do Eclir." },
    { data: "21/11/2026", texto: "Logo, paleta, fontes e textos da v1 aprovados. Livro de Regras v0.3 com a seção 16 (técnica e anti-trava)." }
  ]
};
