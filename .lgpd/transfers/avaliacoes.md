# Avaliação preliminar de transferências internacionais — L5

**Data:** 21/11/2026. Não foi confirmada nenhuma rota internacional, nem sua ausência. Países/regiões, backups, suboperadores, acessos, retenções, instrumentos e destinatários efetivos estão não verificados. Não foram acessados contratos privados ou painéis. A nacionalidade de fornecedor não basta para determinar uma transferência.

## Critérios jurídicos

[LGPD, arts. 33–36](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) e [Resolução ANPD nº 19/2024](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados) tratam de mecanismos e regras para transferência. A [Resolução ANPD nº 32/2026](https://bibliotecadigital.mj.gov.br/bitstream/1/16638/2/RES_ANPD_2026_32.pdf) reconhece adequação para Estados da UE, Islândia, Liechtenstein, Noruega e instituições abrangidas, com exceções expressas. Seu uso depende de confirmar destino, destinatário, âmbito e circunstâncias; não comprova automaticamente a licitude de qualquer fluxo ou transferência subsequente. Conforme informação pública da ANPD consultada, a UE é a decisão de adequação identificada até o momento; revalidar antes de decidir.

Para cada fluxo confirmado, verificar separadamente base para o tratamento e compartilhamento, mecanismo do art. 33 e demais requisitos. Se adequação não cobrir o caso, avaliar cláusulas-padrão brasileiras da Res. 19/2024 ou outra hipótese legal apropriada; não presumir sua incorporação, nem que cláusulas estrangeiras equivalham automaticamente às brasileiras. Contrato, transparência e demais controles continuam relevantes quando houver adequação.

## Fluxos a investigar

| Serviço / situação | Armazenamento e backup | Acesso remoto ou subprocessadores | Outros fluxos / mecanismo |
|---|---|---|---|
| Supabase PostgreSQL, Auth e Storage: banco/Auth confirmados; Storage implementado | Região primária, réplicas, backups e retenção desconhecidos. | Países de suporte, fornecedores de infraestrutura e email de autenticação desconhecidos. | Possível transferência de email/ID, auditoria ou conteúdo de imagens; exportador/importador e mecanismo não verificados. |
| Vercel: hospedagem não confirmada | Runtime, cache, logs e região desconhecidos. | Suporte, CDN e subprocessadores não verificados. | Possível transferência de dados de requisição/sessão se usado; destino e mecanismo desconhecidos. |
| Render: uso não confirmado | Região, backup e logs desconhecidos. | Suporte/subprocessadores desconhecidos. | Fluxo Express apenas hipotético; país e mecanismo não verificados. |
| Sentry: implementação presente, ativação não confirmada | Região e retenção de eventos/sourcemaps desconhecidas. | Suporte e suboperadores desconhecidos. | Exceções podem conter dados pessoais; envio real, destino e mecanismo não comprovados. |
| OpenStreetMap: mapa implementado | Local de logs do serviço desconhecido. | Operador real do serviço e acesso não confirmados. | Requisições de mosaicos podem conter IP; verificar rota em produção e qualificação jurídica antes de concluir transferência. |
| Unsplash: imagem referenciada | Região e retenção de cache desconhecidas. | Otimizador e provedores a confirmar. | Navegador pode acessar via otimizador; não presumir envio direto do IP a Unsplash ou local da requisição. |
| GA e Meta Pixel: inativos | Sem armazenamento atual comprovado no projeto; hipótese futura. | Suboperadores e acessos não verificados. | Se ativados, mapear eventos/destinos e mecanismo antes da decisão. |
| WhatsApp: atendimento pelo site inativo | Sem fluxo atual de atendimento pelo site confirmado. | Operação externa e acesso desconhecidos. | Caso seja habilitado, avaliar conta, dados, destinos e mecanismo aplicável. |

Armazenamento fora do Brasil, replicação, acesso remoto internacional e envio a suboperadores são hipóteses distintas a averiguar conforme definição da resolução; cada uma depende de fatos, papéis e contexto. Tráfego técnico e acesso direto do próprio visitante também exigem análise contextual, sem afirmar automaticamente transferência regulada. Armazenar no Brasil, sozinho, não comprova ausência de acesso externo. Priorizar Supabase e hospedagem efetivamente contratada; depois Sentry, recursos externos e integrações futuras.
