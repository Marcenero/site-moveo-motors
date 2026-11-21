# ECA Digital — avaliação preliminar da Moveo Motors

**Data:** 21/11/2026 · **Etapa:** L7, checkpoint para revisão · **Conclusão:** aplicabilidade ainda não determinada; não há evidência suficiente para classificá-la como aplicável ou afastá-la definitivamente. Avaliação estática do repositório, [mapa](data-map.md) e informações do usuário; sem dados reais, observação de produção ou pesquisa de público. O guia da ANPD orienta a interpretação e não substitui a lei.

## Fontes e enquadramento

[Lei nº 15.211/2025, arts. 1º, 2º e 39](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm); [Decreto nº 12.880/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12880.htm); [guia ANPD de escopo, outubro/2026](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-fornecedores-de-produtos-ou-servicos-de-tecnologia-da-informacao.pdf/@@display-file/file); [orientações preliminares ANPD para aferição de idade](https://www.gov.br/anpd/pt-br/assuntos/eca-digital/mecanismos-confiaveis-de-afericao-de-idade-orientacoes-preliminares.pdf). Verificar atualizações regulatórias antes de qualquer decisão de implementação.

O catálogo público acessível por requisição individual pode constituir aplicação/serviço de TI do art. 2º, I; isso **não determina por si só** incidência do regime dirigido a crianças e adolescentes ou de acesso provável por eles. A possibilidade genérica de acesso de menores é diferente da conclusão fundamentada sobre direcionamento ou acesso provável. A área administrativa exige autenticação e lista de pessoas autorizadas ([admin](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/lib/auth/admin.ts#L8)); não foi encontrado cadastro público de clientes, interação social aberta ou compra concluída no site. Google Analytics e Meta Pixel estão inativos em produção e o WhatsApp ainda não recebe contatos originados do site, conforme usuário.

### Categoria e direcionamento

Não há evidência examinada de que o catálogo seja rede social, jogo, loja de aplicativos, sistema operacional, serviço de IA generativa ou plataforma que intermedeie comércio de produtos proibidos a menores. A loja seleciona anúncios; a lei define **serviço com controle editorial** pelo objetivo principal de disponibilizar conteúdo previamente selecionado sem seleção automatizada, e o guia ANPD trata essa categoria entre hipóteses com presunção de acesso provável ou direcionamento. Se esse conceito alcança este catálogo comercial, considerando finalidade principal, curadoria e busca/ordenação, é **questão em aberto para validação jurídica**. Não descartamos nem afirmamos a presunção; tampouco presumimos dispensa do art. 39 §1º ou do decreto, sujeita a condições próprias. A existência de curadoria de anúncios, isoladamente, não resolve a classificação.

Não foram encontradas evidências de campanha, linguagem ou funcionalidade explicitamente direcionadas a crianças/adolescentes; público pretendido, publicidade externa e uso real são desconhecidos. Uma declaração de público adulto ou faixa etária, isoladamente, não seria prova conclusiva.

### Teste de acesso provável — art. 1º, parágrafo único

Na análise concreta da ANPD, os critérios são considerados conjuntamente; a possível incidência de presunção de categoria acima deve ser resolvida antes de afastar o enquadramento apenas pelo teste.

| Critério | Achados e conclusão provisória |
|---|---|
| Probabilidade suficiente de uso e atratividade | Catálogo automotivo; não foram identificados recursos explicitamente voltados a menores. Interesse de adolescentes, divulgação e dados de uso não são conhecidos. **Não demonstrado nem excluído.** |
| Facilidade considerável de acesso e uso | Catálogo público via navegador e sem cadastro. **Acesso tecnicamente facilitado**; administração é restrita. Essa facilidade sozinha não estabelece acesso provável. |
| Grau significativo de risco à privacidade, segurança ou desenvolvimento | Não foram identificados chat público, publicação por usuários, cadastro público ou compra no site; trackers publicitários estão inativos segundo usuário. Não há evidência de risco significativo a menores no repositório examinado; conteúdo real, terceiros e operação externa não foram auditados. **Não demonstrado, sem exclusão definitiva.** |

**Síntese:** na informação disponível, direcionamento e satisfação cumulativa do teste não estão demonstrados. Há dúvida material sobre eventual classificação editorial e faltam fatos de público e operação. Portanto manter incidência **pendente de avaliação jurídica**, sem classificar o site como dispensado ou sujeito a todas as obrigações.

## Controles e fatos a confirmar

- **Obrigação condicionada:** caso a lei se aplique, examinar os deveres específicos segundo a função, conteúdo e risco, incluindo art. 9º para conteúdo/produto/serviço impróprio ou proibido, e modulação do art. 39. Não presumir que catálogo de veículos seja produto proibido a menores ou que todas as rotas requeiram verificação de idade.
- **Nenhuma implementação recomendada agora:** não há justificativa demonstrada para coleta de documento, aferição de idade, bloqueio de acesso ou vinculação parental neste catálogo. Se incidência ou características mudarem, avaliar a norma e orientações vigentes antes de decidir.
- **Pendências à administração/jurídico:** finalidade e público-alvo, divulgação comercial, sinais agregados já disponíveis de uso por menores sem criar coleta nova; como anúncios são escolhidos, ordenados e apresentados para análise de controle editorial; conteúdo e serviços efetivamente oferecidos; existência de produtos proibidos ou funcionalidades não versionadas; fluxo e impacto de eventual ativação de GA/Pixel; provedores e riscos de dados. Confirmar se há informações de menores sem examinar dados reais nesta etapa.
- **Gatilhos para revisão:** mudança de público, catálogo ou conteúdo, implantação de cadastro público, comunicação entre usuários, compra, perfis, recomendação ou rastreadores; novas evidências de acesso ou nova orientação da ANPD. Se o tratamento de dados de criança/adolescente for identificado, avaliar melhor interesse sob LGPD art. 14, independentemente de a aplicação estar ou não sujeita às obrigações específicas do ECA Digital.

| Recomendação | Necessidade / risco / esforço |
|---|---|
| Confirmar finalidade, público, curadoria e fatos de uso com jurídico | **Necessária para concluir escopo; risco jurídico indeterminado; esforço baixo a médio.** |
| Reavaliar antes de mudança de funcionalidades ou rastreadores | **Boa prática proporcional; risco condicionado à mudança; esforço baixo.** |
| Coletar idade/documentos ou criar supervisão parental | **Não justificado pelos fatos atuais; risco de coleta desnecessária; esforço não estimado.** |
