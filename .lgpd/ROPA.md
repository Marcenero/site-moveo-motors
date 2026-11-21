# Registro preliminar de operações de tratamento — Moveo Motors

**Versão:** 0.1 · **Data:** 21/11/2026 · **Estado:** minuta técnica L11 para revisão, não validada juridicamente, não publicada e incompleta quanto a fatos externos. Fontes: [discovery](discovery.md), [mapa de dados](data-map.md), [bases legais](legal-basis.md), [encarregado](encarregado.md), [fornecedores](vendors/inventario.md), [transferências](transfers/avaliacoes.md), [retenção](retention.md), [segurança](security/criptografia-e-chaves.md), [auditoria](security/logs-auditoria.md), [DSAR](dsar/workflow.md) e [incidentes](incidents/runbook.md). Análise estática e confirmações fornecidas pelo usuário; sem acesso a produção, credenciais, variáveis de ambiente, contratos privados ou dados reais.

## Síntese dos estados e natureza do documento

- **Atuais ou implementados com elementos confirmados:** catálogo como finalidade principal; PostgreSQL e Supabase Auth confirmados pelo usuário. Auditoria, logs e preferência local existem no código, mas sua operação e configuração em produção não foram integralmente verificadas. Dados pessoais em textos ou fotos permanecem potenciais, conforme conteúdo.
- **Condicionais ou inativos:** GA e Meta Pixel têm código preparado, mas estão inativos em produção conforme usuário; ativação do Sentry e configuração efetiva do Storage requerem confirmação. Referências a mapa e imagem externos não comprovam todo o tráfego efetivo.
- **Externos não confirmados:** avaliação, consignação e financiamento fora do site. WhatsApp ainda não recebe contatos originados do site. Não se presume CRM, cadastro público de clientes ou operação externa pelo simples fato de haver referências no site.

Este ROPA é **documento interno de governança** nesta auditoria. O art. 37 da LGPD exige manutenção do registro nas condições legais, mas não estabelece exigência geral de sua publicação pública; o controlador deve atender a eventual requisição ou determinação aplicável. Sua aprovação técnica para continuidade não constitui validação jurídica.

**Histórico:** versão 0.1 aprovada tecnicamente para continuidade em L11; revisada em L12 para incluir síntese dos estados e esclarecer a natureza interna. Mantém classificação de registro preliminar, sem validação jurídica ou publicação.

## Identificação e critérios do registro

- **Entidade, razão social e CNPJ:** pendentes — confirmar com administração. **Papel da Moveo Motors:** possível controladora das operações do próprio site, pois a loja determina sua finalidade e conteúdo; confirmar entidade e decisões reais. Nenhuma operação como **operadora para outro controlador** foi demonstrada; não criar categoria fictícia.
- **Responsável pelo registro, encarregado e canal de privacidade:** não definidos conforme informação do usuário. Decisão e eventual indicação dependem da administração e revisão jurídica; [L4](encarregado.md).
- **Porte/ATPP:** desconhecido. O [art. 37 da LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) prevê registro por controlador e operador, especialmente para operações baseadas em legítimo interesse. A [Resolução ANPD nº 2/2022, art. 9º](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022) admite registro simplificado a agentes elegíveis; **não se presume elegibilidade**. Após confirmação de porte e demais condições, a administração e jurídico podem avaliar apresentação simplificada, agrupando campos repetidos de contato, categorias, finalidade, compartilhamento, segurança e armazenamento conforme modelo ANPD, sem apagar fatos necessários nem concluir automaticamente por dispensa de outras obrigações.
- **Titulares vulneráveis e dados sensíveis:** crianças, adolescentes e idosos não foram identificados em dados reais; conteúdo livre e operação externa não foram examinados. Não há campo de dado sensível explícito no schema; não se conclui que tais dados jamais sejam tratados. Se identificados, reavaliar [L3](legal-basis.md) e [ECA Digital](eca-digital.md).
- **Bases:** todas são candidatas, não aprovadas. IX = art. 7º, IX, legítimo interesse; V = art. 7º, V, contrato ou procedimentos preliminares nas condições legais; I = art. 7º, I, consentimento; II = art. 7º, II, obrigação legal específica quando demonstrada. As LIAs vinculadas permanecem **pendentes**; nem a existência da LIA nem este registro aprova a base.
- **Transferências:** não foi comprovado destino internacional nem sua ausência; localização, suporte remoto, réplicas, suboperadores, contratos e mecanismos do art. 33 dependem de confirmação. [Avaliação L5](transfers/avaliacoes.md) descreve critérios e decisão de adequação UE/EEE quando aplicável, sem selecionar mecanismo para uma rota não comprovada.
- **Retenção e segurança:** prazos e marcos externos não comprovados. Cookie de preferência de 180 dias é configuração técnica, não prazo legal. TLS, repouso, backups, roles e configurações produtivas seguem não verificados. Medidas em código não demonstram eficácia operacional.

## Operações relacionadas ao site — papel de controlador a confirmar

### A01 — Autenticação e sessão administrativa

- **Estado e finalidade:** Supabase Auth confirmado pelo usuário; login implementado por magic link para autorizar administração, com criação de usuário desabilitada ([login](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/app/admin/login/page.tsx#L13)). Operação e configuração efetivas de cada sessão não foram auditadas.
- **Titulares / dados / origem:** pessoas administradoras; email fornecido, ID de usuário e tokens/credenciais de sessão produzidos pelo provedor. **Operações:** coleta, autenticação, sessão, uso em autorização e eventual encerramento.
- **Base candidata / LIA:** IX para controle de acesso [LIA A01](lia/a01-autenticacao.md); V somente se necessário a contrato de que o titular seja parte. Ambas pendentes.
- **Sistemas e compartilhamento:** navegador, Next.js, Express e Supabase Auth; provedor de email e host não confirmados. Supabase pode atuar como operador nesta finalidade, sujeito a contrato e fatos; destino de dados e acesso de suporte desconhecidos. [L5](vendors/inventario.md).
- **Segurança observada:** verificação do usuário e lista de administradores, token interno de curta duração, validação de assinatura/emissor/audiência ([admin](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/lib/auth/admin.ts#L8), [middleware](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/middlewares/exigirAdmin.ts#L39)); TLS e parâmetros reais de sessão não comprovados. **Retenção:** desconhecida; revisar na saída da pessoa e no fim da necessidade, sem prazo legal presumido.
- **Confirmações:** administração e tecnologia — entidade, administradores, duração, provedor de email, regiões, acessos, exclusão e backups; jurídico — base, vínculo e contratos.

### A02 — Auditoria das operações administrativas

- **Estado e finalidade:** mecanismo implementado, registros reais e funcionamento em produção não inspecionados; responsabilização e segurança. **Titulares / dados:** administradores; ID, ação, resultado, data, veículo opcional e JSON de detalhes ([schema](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L58)). Detalhes observados em código incluem motivo, contagem e nomes de campos; conteúdo real não examinado.
- **Base candidata / LIA:** IX [LIA A02](lia/a02-auditoria.md); II só se obrigação específica for demonstrada. Pendentes.
- **Sistemas / compartilhamento:** PostgreSQL no Supabase confirmado, Prisma/Express e administradores autorizados; papel de operador do fornecedor é hipótese. Não há destino internacional ou mecanismo comprovado.
- **Segurança / retenção:** consulta API exige admin, e parte das alterações registra evento na mesma transação. Criação de veículo não chama auditoria e registro automático de login não foi demonstrado; privilégios diretos, integridade e retenção não verificados ([L8](security/logs-auditoria.md)). Data do evento é marco possível de revisão, sem prazo aprovado.
- **Confirmações:** administração/tecnologia — eventos reais, acesso, integridade, retenção e correções necessárias; jurídico — bases e eventual obrigação específica.

### A03 — Gestão e divulgação do catálogo

- **Estado e finalidade:** catálogo é a funcionalidade principal atual; administradores incluem e editam anúncios e fotos, público consulta veículos. **Titulares / dados:** proprietários e outras pessoas apenas se identificáveis em fotos ou textos; final de placa e atributos de veículo não identificam necessariamente uma pessoa. Conteúdo real não inspecionado; `VendaDia` guarda data e quantidade, sem comprador no schema ([schema](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L11)).
- **Base candidata / LIA:** se houver dados pessoais, IX [LIA A03](lia/a03-catalogo.md), V ou I conforme relação e finalidade; nenhuma aprovada. Para dado efetivamente não pessoal não atribuir base LGPD. Avaliar eventual inferência em agregados antes de divulgação.
- **Sistemas / compartilhamento:** PostgreSQL Supabase confirmado; Supabase Storage implementado, configuração ativa a confirmar; fotos e descrições de anúncios são potencialmente públicas, acessíveis a visitantes. Supabase pode ser operador; papéis, cache e destinatários efetivos não verificados.
- **Segurança / retenção:** escrita restrita na aplicação; na venda, registro do veículo é removido e há tentativa de remover objetos, que pode falhar ([rota](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L1113)). Prazos de anúncios, imagens, cache, cópias e backups desconhecidos; não equiparar venda a prazo legal. Confirmação de conteúdo, TLS e permissões é externa.
- **Confirmações:** administração — origem e revisão de imagens/textos, direitos e procedimentos de remoção; tecnologia/fornecedores — Storage, caches e backups; jurídico — finalidade, base e retenção.

### A04 — Logs técnicos, limitação de acesso e observabilidade

- **Estado e finalidade:** logs e rate limiting implementados; Sentry configurável, mas operação efetiva não confirmada. Diagnóstico, disponibilidade e segurança. **Titulares / dados:** visitantes e administradores quando dados técnicos forem associáveis; IP, metadados ou dados em erro são potenciais, não comprovados em registros reais.
- **Base candidata / LIA:** IX [LIA A04](lia/a04-logs.md); II somente se uma obrigação específica para o registro e o agente for demonstrada. Pendentes.
- **Sistemas / compartilhamento:** consoles e infraestrutura a identificar; Sentry Node somente se ativo; hospedagem Vercel/Render não comprovada. Papéis e regiões dependem de contratos; nenhuma transferência internacional comprovada.
- **Segurança / retenção:** Sentry restringe coleta automática e aplica sanitização ([instrument](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/instrument.ts#L6)); não garante anonimização ou filtragem integral. Retenção, acesso e prazo são desconhecidos. Art. 15 do Marco Civil pode ser pertinente a registros específicos e agente abrangido, mas aplicação à loja não comprovada; não aplicar seis meses a todos os logs ([L6](retention.md)).
- **Confirmações:** tecnologia/operação — Sentry, tipos de log, destinatários, retenção e testes sintéticos; jurídico — enquadramento do agente, base e prazo por categoria.

### A05 — Preferência de cookies; analytics e publicidade condicionais

- **Estado e finalidade:** escolha local de aceitar/rejeitar implementada para lembrar preferência; cookie `moveo_cookie_consent` expira tecnicamente em 180 dias após gravação/regravação ([código](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx#L9)). GA e Meta Pixel **inativos em produção**, conforme usuário; código condicional é funcionalidade preparada, não atividade atual comprovada.
- **Titulares / dados:** visitantes; preferência potencialmente pessoal se associável a indivíduo; futuros identificadores/eventos dependem de configuração e não são comprovados. **Operações:** armazenar, ler e alterar escolha no navegador; eventual coleta por terceiros apenas após ativação/condições.
- **Base candidata / LIA:** para preferência, IX se dado pessoal e requisitos satisfeitos [LIA preferência](lia/a05-preferencia.md). Para medição futura, I ou IX em cenário restrito [LIA futura](lia/a05-analytics-futuro.md); publicidade/perfilamento futuro: I a avaliar conforme finalidade. Todas pendentes; não se aprova uso de IX em publicidade por mera referência.
- **Sistemas / compartilhamento:** navegador para preferência; Google/Meta apenas em eventual ativação. Papel, regiões, contratos, retenções e transferências futuras não definidos. Reabertura de preferência e recarga após revogação estão implementadas; remoção de cookies de terceiros e comportamento real não foram testados.
- **Confirmações:** administração/produto e jurídico — finalidade, bases e evidência adequada antes de eventual ativação; tecnologia — teste sintético de rede e revogação; L7 registra ausência de necessidade demonstrada de ledger ([avaliação](consent/avaliacao.md)).

### A06 — Recursos externos para mapa e imagem

- **Estado e finalidade:** mapa OpenStreetMap e imagem Unsplash referenciados no código para apresentação; tráfego real e caminho da imagem não verificados ([mapa](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/home/MapaLoja.tsx#L30), [imagem](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/home/LandingPageClient.tsx#L159)). **Titulares / dados:** visitantes; IP e metadados de conexão são potenciais quando houver requisição.
- **Base candidata / LIA:** IX se houver dados pessoais e necessidade e balanceamento forem demonstrados [LIA A06](lia/a06-recursos.md); I pode ser avaliado para uso opcional segundo contexto. Pendentes.
- **Sistemas / compartilhamento:** navegador e serviços de mosaicos; imagem pode passar por otimizador/cache e não se presume acesso direto da Unsplash ao IP visitante. Papéis de OpenStreetMap/Unsplash, hosts de cache, destinos e instrumentos não confirmados.
- **Segurança / retenção:** HTTPS na URL de mosaicos é evidência de código, não prova de todos os trechos/certificados; retenção dos terceiros e caches é desconhecida. Tecnologia e fornecedores devem confirmar rede, locais e alternativas; jurídico deve validar papéis, bases e transparência.

### A07 — Atendimento e serviços externos

- **Estado:** WhatsApp **ainda não recebe contatos originados do site** segundo usuário; links de exemplo não comprovam atendimento. Avaliação, consignação e financiamento fora do site são **não confirmados**. Não há cadastro público de clientes, CRM ou formulário público de contato identificados no repositório examinado.
- **Finalidade futura e dados potenciais:** responder interesse em veículo ou serviço se implementado; possíveis dados de contato, mensagens e interesse, conforme interação. Não se afirma existência, armazenamento ou compartilhamento atual destes dados pela aplicação.
- **Base candidata / LIA:** V para procedimento preliminar relacionado a contrato a pedido do titular, se requisitos demonstrados; IX ou I para finalidades distintas, conforme contexto [LIA futura A07](lia/a07-atendimento-futuro.md). Todas pendentes, sem autorização para uso futuro.
- **Sistemas / compartilhamento / segurança / retenção:** plataforma de comunicação, responsáveis, controles, destinatários, prazos, backups e transferências desconhecidos. Administração deve confirmar se processos externos existem; jurídico deve avaliar finalidade e base por operação se existirem.

## Consistência e delimitação

1. **L1 e L5 — documento antigo de infraestrutura:** [segurança-banco-de-dados](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/docs/seguranca-banco-de-dados.md#L9) descreve Neon; usuário confirmou PostgreSQL e Auth no Supabase. Este registro segue a confirmação mais recente e mantém atualização da documentação como lacuna.
2. **L2/L3/L6 — dados versus atividades:** A03 inclui objetos, textos e contagem agregada para contexto, sem afirmar que todo dado de veículo seja pessoal. A02 e A04 distinguem auditoria administrativa de logs/Sentry; A05 separa preferência local de analytics inativo. Não há duplicação de tratamento comprovado apenas por haver integração preparada.
3. **L4/L9/L10 — governança pendente:** canal específico e pessoa responsável não definidos; procedimentos DSAR e incidentes são propostas, não rotinas implantadas. Nenhum incidente real ou suspeito foi informado.
4. **L5/L8 — implantação e segurança:** Vercel e Render não são confirmadas como ativas; Sentry e Storage possuem código, mas configuração produtiva permanece a verificar. Não há prova de TLS, repouso, backup, acesso remoto ou DPA efetivo.
5. **L7 — menores:** incidência ECA Digital e possível controle editorial estão pendentes; não presumir necessidade de coleta de idade ou ausência de menores.
6. **Cobertura da auditoria:** L8 encontrou criação de veículo sem registro de auditoria e registro automático de login não demonstrado. O presente ROPA não corrige nem afirma eventos completos.

## Decisões e evidências necessárias

| Responsável a designar | Confirmações necessárias |
|---|---|
| Administração / contabilidade | Identidade e papel da entidade, porte, receitas, grupo econômico, dados e atividades fora do site; definir governança, canal, responsáveis e escopo operacional. |
| Tecnologia / fornecedores | Confirmar uso de Storage, hospedagem e Sentry; TLS, permissões, logs, regiões, backups, retenções, compartilhamentos, acesso remoto e cooperação em exclusões/incidentes, sem expor segredos. |
| Jurídico / privacidade | Validar bases, LIAs, contratos e papéis, eventual transferência e mecanismo, prazos, ECA Digital, enquadramento ATPP e necessidade de encarregado; nenhuma conclusão antecipada. |
| Administração / produto | Confirmar público, curadoria, origem de imagens e textos, uso de canais de atendimento e eventual ativação futura de rastreadores. |

**Checkpoint L11:** minuta para revisão administrativa e jurídica; não é ROPA final publicado, nem aprovação de bases, LIAs, fornecedores ou transferências. Atualizar quando os fatos ou funcionalidades mudarem.
