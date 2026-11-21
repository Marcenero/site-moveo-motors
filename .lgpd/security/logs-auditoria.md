# Logs de auditoria — L8

**Data:** 21/11/2026 · diagnóstico estático; registros reais, roles, políticas e ambiente produtivo não foram consultados. [LGPD arts. 6º, X e 46](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) tratam de responsabilização e segurança; não exigem literalmente hash chain, WORM ou serviço imutável. O prazo de cinco anos da Resolução 15/2024 refere-se ao registro de incidentes, não automaticamente a toda auditoria; [retenção](../retention.md) permanece pendente.

## Eventos e cobertura observada

| Evento | Evidência e limite |
|---|---|
| Login administrativo | Existe endpoint protegido `POST /audit/login` que grava sucesso ([audit.ts](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/audit.ts#L84)). O [callback](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/app/auth/callback/route.ts#L5) apenas troca código e redireciona; na busca de código não foi encontrada chamada ao endpoint. Logo, registro automático de login **não está demonstrado no fluxo examinado**; endpoint invocável não é prova de cada login. Falhas de login também não são registradas nesse endpoint. |
| Criação de veículo | `VEICULO_CRIADO` existe no enum ([schema](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L45)), mas a [rota de criação](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L274) grava o veículo sem chamar `registrarAuditoria`. **Lacuna de cobertura confirmada no código**, não demonstra violação legal ou incidente. |
| Edição e venda | Sucesso é gravado junto à transação das alterações ([edição](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L963), [venda](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L1113)). Alguns erros geram registro de falha separado; validações/rejeições anteriores não são abrangidas em todos os caminhos. |
| Upload | Registros de sucesso e algumas falhas ([upload](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L395)); validações e limites anteriores podem encerrar sem evento de auditoria. |

## Dados, acesso e integridade

- [LogAuditoria](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L58) guarda ID de administrador, ação, resultado, data, veículo opcional e JSON. `adminId` é associável a pessoa. Detalhes observados nos pontos de chamada incluem motivo, contagem ou **nomes** de campos alterados, não seus valores; o tipo JSON permite conteúdo adicional em chamadas futuras. Nenhum dado sensível é comprovado no conteúdo real, que não foi acessado.
- Consulta HTTP exige `exigirAdmin` ([audit.ts](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/audit.ts#L18)); não foram identificadas rotas HTTP de alteração/exclusão da auditoria. **Isso não comprova** permissões de leitura, `UPDATE`, `DELETE` ou `TRUNCATE` no banco nem ausência de acesso por painel ou credencial privilegiada.
- A [migration](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/migrations/20260905191401_adicionar_logs_auditoria/migration.sql#L34) cria a tabela; não foram identificados nela controles de append-only, cadeia ou âncora externa. Não se conclui que não existam controles externos, nem que registros tenham sido alterados. A integridade e os privilégios efetivos devem ser confirmados.
- Logs técnicos são distintos da tabela de auditoria; Sentry captura erros/métricas quando configurado, com minimização em código ([instrument](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/instrument.ts#L6)). Ativação, conteúdo, acesso e prazo em produção são desconhecidos. Erros de auditoria podem ser encaminhados a logs técnicos/Sentry; eles não substituem uma trilha completa.
- Retenção de auditoria e backups segue não definida no repositório examinado. Bases legais da auditoria e LIA de L3 seguem pendentes. Avaliar necessidade por evento e impacto antes de ampliar dados ou prazo.

## Conclusão e recomendações proporcionais

Há controles de acesso na aplicação e integração transacional em algumas operações, mas **a cobertura de criação e o registro automático de login não estão demonstrados** e os controles reais de banco e retenção são desconhecidos. Portanto não é possível concluir que a trilha como um todo seja suficiente ou proporcional em produção. Não há evidência que justifique exigir hash chain, WORM ou imutabilidade avançada para o catálogo atual.

| Prioridade / esforço | Recomendação sem implementação | Risco |
|---|---|---|
| P1 / baixo a médio | Avaliar cobertura de criação e forma confiável de registrar login, com eventos mínimos e testes sintéticos. | Lacuna confirmada na criação e cobertura não demonstrada no login; dificulta reconstrução de ações. |
| P1 / baixo a médio | Confirmar roles e privilégios sobre tabela, contas com acesso ao painel, backups e acesso de leitura; avaliar necessidade de impedir alterações indevidas por princípio de menor privilégio. | Manipulação possível é hipótese, não ocorrência comprovada. |
| P1 / baixo a médio | Definir retenção justificada e revisar JSON/Sentry com amostras sintéticas; não introduzir dados pessoais desnecessários. | Retenção e exposição não verificadas. |
| P2 / futuro | Considerar proteção de integridade adicional apenas se risco, criticidade ou evidências futuras justificarem; hash chain/WORM são opções, não exigência legal expressa. | Complexidade e custo sem necessidade comprovada hoje. |
