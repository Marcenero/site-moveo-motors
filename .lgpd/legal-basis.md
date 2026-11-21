# Bases legais — Moveo Motors, L3

**Data:** 21/11/2026 · **Estado:** análise técnica preliminar concluída; nenhuma base definitivamente aprovada. Controlador, revisão jurídica e responsável: a confirmar. Base: [mapa v1.1](data-map.md), [discovery](discovery.md), [lacunas](gaps.md), código e confirmações do usuário. Não houve consulta a produção, segredos ou dados reais. Confiança abaixo mede a robustez da hipótese, não conformidade ou aprovação.

## Referências e critérios

A [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), art. 7º, I, II, V e IX, prevê respectivamente consentimento, cumprimento de obrigação legal ou regulatória, execução de contrato ou procedimentos preliminares nas condições do dispositivo, e legítimo interesse sujeito à prevalência de direitos e liberdades. Arts. 6º, 8º e 10 exigem avaliação contextual de finalidade, necessidade, transparência e condições do consentimento ou interesse. O [guia da ANPD de legítimo interesse](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_legitimo_interesse.pdf) estrutura o teste em finalidade, necessidade, balanceamento e salvaguardas; recomenda documentação do teste como boa prática de responsabilização. LIA não equivale a RIPD, e o art. 10 §3º prevê que a ANPD pode solicitar RIPD.

O [guia ANPD sobre cookies](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf) distingue finalidades e contexto: a medição restrita pode admitir legítimo interesse em certos casos; perfilamento e publicidade exigem análise específica, sendo consentimento uma hipótese a avaliar. A escolha de consentimento exige liberdade, informação, manifestação inequívoca e finalidade determinada; não se presume que uma opção global satisfaça todos os requisitos. Se o titular revogar consentimento, observar art. 8º §5º; a oposição em tratamento não baseado em consentimento observa art. 18 §2º. O canal específico de privacidade ainda não foi definido, conforme usuário.

Não há campo de dado sensível identificado no schema, mas conteúdo livre e externo não foi examinado. As hipóteses de art. 7º IX e V abaixo não resolvem eventual tratamento de dado sensível, sujeito ao art. 11. A presença de crianças e adolescentes é desconhecida; se identificada, avaliar melhor interesse em concreto conforme art. 14 e [Enunciado ANPD nº 1/2023](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/enunciados/enunciado-cd-anpd-no-1-de-22-de-maio-de-2023). Não presumir que qualquer tratamento de menor existe ou que a avaliação já foi feita.

## Avaliação por atividade

### A01 — Autenticação administrativa

- **Situação e evidência:** Supabase Auth confirmado; código usa email, ID, magic link e sessão ([login](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/app/admin/login/page.tsx#L13), [admin](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/lib/auth/admin.ts#L8)). Finalidade: verificar identidade e restringir operações administrativas; identificação e sessão são em princípio necessárias para essa finalidade, mas duração, acesso e alternativas exigem confirmação.
- **Proposta:** art. 7º, IX para segurança e controle de acesso, **provisória / confiança média**, com [LIA pendente](lia/a01-autenticacao.md). V é alternativa apenas se a autenticação for necessária à execução de contrato do qual o administrador seja parte; não se presume pelo vínculo profissional. Consentimento não é automaticamente adequado em contexto de desequilíbrio. Validar vínculo, titulares, provedor de email, retenção, condições de sessão e informação prestada.

### A02 — Auditoria administrativa

- **Situação:** escrita de auditoria implementada, uso real não verificado. Finalidade: rastrear ações e falhas; `adminId`, data, ação, resultado, ID de veículo e detalhes eventuais ([schema](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L58)). Campos observados podem apoiar responsabilização, mas a necessidade de cada evento, acesso e duração não foi comprovada.
- **Proposta:** IX para segurança e responsabilização, **provisória / confiança média**, [LIA pendente](lia/a02-auditoria.md). II somente se identificada obrigação legal ou regulatória concreta para o registro específico, ainda não demonstrada. Confirmar eventos efetivamente registrados, retenção, finalidade e controles de acesso; não inferir obrigação pelo nome auditoria.

### A03 — Catálogo e imagens

- **Situação:** catálogo atual; descrições, imagens e final de placa são potencialmente pessoais dependendo de identificação no caso concreto ([schema](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L11)). Vendas por dia são agregadas, sem comprador no modelo. Finalidade: divulgar e gerenciar veículos; dados pessoais não são comprovadamente necessários em todos os anúncios.
- **Proposta:** **não atribuir base até confirmar dados e titulares / confiança baixa**. Se divulgação pessoal for necessária, avaliar IX, com [LIA pendente](lia/a03-catalogo.md); alternativamente V para contrato pertinente do qual o titular seja parte, quando a publicação for necessária, ou I se escolha específica e livre for adequada. Fotos de pessoas, identificadores e conteúdo sensível exigem análise própria. Apurar origem, conteúdo e alternativa de publicar imagens sem identificadores.

### A04 — Logs e observabilidade

- **Situação:** logs, limites e instrumentação implementados; atividade Sentry não confirmada. IP, identificadores e conteúdo de exceções são potenciais; [configuração](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/instrument.ts#L6) limita coleta e sanitiza, mas não demonstra composição real. Finalidade: disponibilidade, segurança e diagnóstico; testar necessidade e retenção de cada categoria.
- **Proposta:** IX para segurança e diagnóstico, **provisória / confiança baixa a média**, [LIA pendente](lia/a04-logs.md). II só com obrigação específica aplicável à categoria e ao controlador; não inferir prazo. Confirmar Sentry, dados, logs da infraestrutura, terceiros, acesso, retenção e alternativas de minimização.

### A05 — Preferência, analytics e publicidade

- **Situação:** preferência local implementada; dados de preferência podem ser pessoais conforme associação, duração local de 180 dias ([código](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx#L9)). GA e Meta Pixel estão **inativos em produção**, segundo usuário; analytics e publicidade são futuros/condicionais.
- **Preferência:** IX é candidato para lembrar a escolha, **provisório / confiança média**, somente se ela for dado pessoal e se sua necessidade e duração forem justificadas; [LIA pendente](lia/a05-preferencia.md). Se não houver dado pessoal, não há atribuição de base LGPD para essa informação isolada.
- **GA futuro:** I é candidato à medição opcional; IX para medição estritamente limitada sem perfilamento pode ser avaliado somente quando configuração, dados e destinatários forem conhecidos, com [LIA futura pendente](lia/a05-analytics-futuro.md). **Confiança baixa; nenhuma base aprovada.**
- **Meta Pixel futuro:** I é hipótese candidata para publicidade/perfilamento, **confiança baixa**, sujeita a finalidade, capacidade de escolha, informação e revogação verificáveis. Não propor IX para perfilamento com fatos desconhecidos. Antes de ativação, verificar eventos, cookies, escolha por finalidade, evidência e revogação; sem prescrever solução técnica nesta etapa.

### A06 — Recursos externos de apresentação

- **Situação:** mapa OpenStreetMap e imagem Unsplash referenciados no código; requisições e destinatários efetivos dependem de implantação ([mapa](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/home/MapaLoja.tsx#L30), [imagem](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/home/LandingPageClient.tsx#L159)). IP e metadados de conexão podem identificar pessoas. Finalidade: apresentar localização e imagens; necessidade do envio a terceiros deve ser comparada com alternativas.
- **Proposta:** IX apenas se houver tratamento pessoal e a necessidade e balanceamento forem demonstrados, **confiança baixa**, [LIA pendente](lia/a06-recursos.md). I pode ser candidato para recurso opcional se adequado ao contexto. Confirmar fluxo de rede, terceiros, finalidades próprias, retenção, dados e alternativas; não presumir que incorporação seja estritamente necessária.

### A07 — Atendimento comercial

- **Situação:** WhatsApp não recebe contatos originados do site; avaliação, consignação e financiamento externos não confirmados. Código contém links exemplificativos ([detalhe](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/estoque/detalhes/VehicleDetailsClient.tsx#L59)); nenhum tratamento comercial pelo site é aqui afirmado. Eventual email, telefone, mensagens e interesse em veículo dependeriam da interação.
- **Proposta futura:** V pode ser candidato para responder pedido do titular relacionado a contrato do qual seja parte, quando necessário; IX ou I para finalidades separadas, como comunicações posteriores, apenas após análise específica. **Confiança baixa; nenhuma base aprovada.** [LIA futura pendente](lia/a07-atendimento-futuro.md) para possível IX, sem estender automaticamente a base a marketing. Confirmar se processos externos existem, seus titulares, dados, relação contratual, destinatários e retenção.

## Confirmações e decisões para revisão

1. Identificar controlador, representantes e canal de privacidade; confirmar porte e operação dos direitos dos titulares.
2. Para administradores: vínculo, forma de informação, dados efetivos, validade de sessão e acessos; para auditoria/logs: eventos, finalidade, destinatários, retenção, alternativas e qualquer obrigação específica.
3. Confirmar produção e configuração de Sentry, região e contratos dos fornecedores, tráfego de mapa/imagens, retenção e controles efetivos; PostgreSQL e Auth Supabase já foram confirmados, sem inferir região ou contrato.
4. Esclarecer se anúncios contêm pessoas identificáveis, qual a origem e relação contratual e se podem ser publicados sem dados identificáveis, sem consultar dados reais nesta etapa.
5. Antes de eventual ativação de GA/Pixel, definir finalidades, dados, vinculação de perfis, destinatários, opções, consentimento quando adotado, revogação e transferências.
6. Confirmar existência de serviços comerciais externos, atendimento, titulares, dados e direitos envolvidos; avaliar menores e dados sensíveis se efetivamente presentes. Revisão jurídica deve validar cada hipótese e LIAs antes de classificá-las como aprovadas.
