# Preferências de cookies e consentimento — L7

**Data:** 21/11/2026 · Análise estática de [CookieConsent.tsx](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx) e [Footer.tsx](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/layout/Footer.tsx), além das confirmações do usuário. Não foram feitos testes em produção nem acessados dados reais, configurações ou painel. Base legal de L3 continua pendente.

## Estado atual e controles observados

- O visitante pode aceitar todos ou rejeitar não essenciais; `moveo_cookie_consent` guarda `accepted` ou `rejected` localmente por `Max-Age` de 180 dias, renovado quando gravado ([código](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx#L9)). Não há evidência de histórico central por usuário ou de versão de política no cookie.
- A interface de preferências pode ser reaberta pelo rodapé; ao trocar aceite por rejeição, grava rejeição e recarrega a página ([componente](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx#L98), [rodapé](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/layout/Footer.tsx#L7)). O código não mostra remoção explícita de cookies já criados por terceiros, nem escolhas distintas para análise e publicidade.
- GA e Meta Pixel são carregados no componente somente quando a escolha local é `accepted` e seus IDs estão configurados ([scripts](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx#L202)). **Ambos estão inativos em produção conforme usuário.** O comportamento efetivo de rede, navegação e revogação não foi testado.
- Armazenar preferência local e tratar dados pessoais com consentimento são coisas distintas. Se o valor for associável a pessoa, avaliar base e necessidade do próprio cookie conforme [L3](../legal-basis.md); não presumir que ele constitua consentimento para todo tratamento nem que a escolha seja prova completa.

## Obrigações, evidência e ledger

Quando consentimento for efetivamente utilizado como base legal, [LGPD art. 8º §§2º, 4º e 5º](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) prevê ônus do controlador de demonstrar sua obtenção conforme a lei, finalidades determinadas e revogação por procedimento gratuito e facilitado. Essa obrigação de demonstração **não prescreve por si só um ledger em banco ou modelo Prisma específico**. A escolha local não garante que o controlador possa recuperar histórico ou demonstrar todas as circunstâncias da manifestação; tampouco prova que o tratamento atual dependa dessa base. Consultar [guia ANPD sobre cookies](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf).

**Conclusão:** não há necessidade concreta demonstrada de criar ledger, modelos Prisma ou registro central para o funcionamento atual. Isso não equivale a afirmar que a evidência local seja suficiente em todo cenário. Avaliar a proporcionalidade, minimização e meio de comprovação antes de futuro tratamento baseado em consentimento, sem criar identificador persistente apenas por suposição.

## Antes de eventual ativação de rastreadores

1. Confirmar finalidade e base por operação, categorias e destinatários; revisar as condições para escolha livre, informada e específica, inclusive a adequação de uma escolha conjunta para analytics e publicidade.
2. Com dados sintéticos, verificar rede antes da escolha e após rejeição, aceite, navegação, retorno e revogação; avaliar comportamento dos scripts e cookies já existentes, incluindo comunicação da mudança aos fornecedores conforme configuração real. Não declarar falha real sem teste.
3. Decidir com jurídico evidência adequada à finalidade, risco e ônus da prova: texto e versão apresentados, categorias, escolha e momento, quando efetivamente necessários. Considerar alternativas proporcionais e seus impactos de identificação; só avaliar registro central se houver necessidade demonstrada, sem escolher implementação nesta etapa.
4. Reavaliar se houver perfis, finalidades novas, usuários identificados, pedidos de auditoria, mudança normativa ou sinais de público infantil; consultar [avaliação ECA](../eca-digital.md). Não iniciar GA/Pixel automaticamente.

| Ação | Necessidade / risco / esforço |
|---|---|
| Confirmar configuração de produção e avaliar eventual tratamento baseado em consentimento | **Necessária para decisão informada; risco indeterminado; baixo a médio.** |
| Testar granularidade, carregamento e revogação antes de ativar rastreadores | **Necessária para validar futura operação; risco condicionado à ativação; baixo a médio.** |
| Criar ledger, tabelas, ou coletar identidade para provar preferência | **Não justificado hoje; pode ampliar dados tratados; esforço médio ou maior.** |
