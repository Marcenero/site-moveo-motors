# Atendimento a direitos dos titulares — procedimento proposto

**Data:** 21/11/2026 · **Pipeline B, L9:** diagnóstico e procedimento para revisão; não implementado. Fontes: [mapa A01–A07](../data-map.md), [retenção](../retention.md), [fornecedores](../vendors/inventario.md), [encarregado/canal](../encarregado.md) e [bases L3](../legal-basis.md). Nenhum dado real, painel ou serviço foi consultado. A administração informou que não há pessoa ou canal específico de privacidade definido; não se conclui que canais gerais deixem de existir ou receber pedidos. Controlador, responsáveis e enquadramento ATPP ainda não confirmados.

## Fontes e premissas

- [LGPD, arts. 18, 19 e 20](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), arts. 8º §5º e 15–16; [Resolução CD/ANPD nº 2/2022, arts. 14 e 15](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022); [orientação da ANPD sobre direitos](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares).
- Direitos são exercidos mediante requisição expressa do titular ou representante legalmente constituído, sem custo para o titular, nos termos legais. O pedido pode usar linguagem comum; o controlador deve identificar seu significado. Não presumir eliminação automática de todos os dados nem recusa geral por existirem obrigações de guarda.
- Este procedimento é **proposta**, não evidência de canal, funcionário, rotina, prazo contratual ou mecanismo já estabelecido. Bases de L3, LIAs, retenções, papéis de fornecedores, ATPP e regras de conservação permanecem pendentes de validação. Se identificados dados de crianças ou adolescentes, analisar melhor interesse e representação aplicáveis; não presumir tratamento existente.

## Direitos e pertinência por fluxo

| Direito | Aplicação ao projeto e ressalvas |
|---|---|
| **Confirmação e acesso** — art. 18 I–II, art. 19 | Administradores: conta, sessão e `adminId` em auditoria (A01–A02), na medida em que existam e possam ser associados. Visitantes: dados técnicos (A04–A06) somente se existentes e identificáveis; cookie local isolado não garante que a loja possa identificar o visitante. A03: verificar eventual identificação em imagens/textos sem presumir que fotos contenham dados pessoais. |
| **Correção** — art. 18 III | Corrigir dados inexatos ou desatualizados de administrador ou conteúdo de anúncio quando aplicável; avaliar natureza e integridade de registros históricos de auditoria e modo adequado de registrar correção, sem presumir direito de reescrever fatos históricos. |
| **Anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou irregulares** — art. 18 IV | Examinar fotos/textos de veículos, registros de auditoria e logs se associáveis; há referências PostgreSQL e objetos Storage (A03), além de cópias potenciais. Ver [retenção](../retention.md). |
| **Portabilidade** — art. 18 V | Avaliar mediante requerimento expresso, conforme regulamentação aplicável e segredos comercial/industrial. Não presumir que todo registro de auditoria ou formato solicitado seja automaticamente portável. |
| **Eliminação de dados tratados com consentimento** — art. 18 VI; **revogação** — IX e art. 8º §5º | Quando o tratamento se fundar efetivamente em consentimento, examinar pedido e exceções do art. 16; revogação por procedimento gratuito e facilitado. GA/Pixel estão inativos; preferência local A05 não prova tratamento atual fundado em consentimento. Não prometer exclusão de dados que não sejam identificáveis ou estejam sujeitos a conservação legítima. |
| **Compartilhamento e informação sobre não consentir** — art. 18 VII–VIII | Informar entidades e consequências conforme operação e base real; Supabase PostgreSQL/Auth confirmados, demais fornecedores e papéis/contratos pendentes. Não afirmar acesso real de Sentry, Vercel ou Render sem confirmação. |
| **Oposição** — art. 18 §2º | Para tratamento sem consentimento, analisar oposição em caso de descumprimento da lei. Não presumir oposição irrestrita ou impossibilidade absoluta. |
| **Revisão de decisão exclusivamente automatizada** — art. 20 | Direito surge se decisão baseada unicamente em tratamento automatizado afetar interesses. Não foi identificada tal decisão no catálogo; financiamento externo não foi confirmado. Se existir, avaliar revisão e informação sobre critérios, resguardados segredos nos termos legais. A lei não estabelece aqui revisão necessariamente humana. |

**Fronteiras de controle:** a Moveo pode controlar dados da aplicação e requerer atuação de provedores conforme o papel efetivo e contrato. Dados efetivamente retidos por Supabase, hospedagem, Sentry ou fornecedores de recursos A06 dependem de confirmação, assim como cópias em cache/backups. Contato WhatsApp originado do site não opera; GA/Pixel estão inativos; operações comerciais externas A07 não estão confirmadas. Se não for agente de tratamento dos dados solicitados, informar e, quando possível, indicar o agente (art. 18 §4º); não prometer acesso, correção ou exclusão em serviço alheio sem apurar quem o controla.

## Matriz de prazos preliminar

| Pedido | Controlador padrão | ATPP elegível, somente se confirmado | Marco / ressalva |
|---|---|---|---|
| Confirmação de existência ou acesso em **formato simplificado** | Imediatamente — art. 19 I. | Até **15 dias** — Res. 2/2022 art. 15. | Contagem a partir do requerimento para prazo diferenciado; regime ATPP ainda não aprovado. |
| Declaração clara e completa de confirmação/acesso | Até **15 dias** — art. 19 II. | Prazo em dobro, até **30 dias**, Res. 2/2022 art. 14 III, se elegível. | A partir do requerimento; observar regulamentação específica aplicável. |
| Revogação de consentimento | A qualquer momento, por procedimento gratuito e facilitado — art. 8º §5º. | Mesma regra, sem pressupor dispensa. | Não inventar prazo numérico universal; apurar tratamento posterior, direitos e exceções. |
| Correção, bloqueio, anonimização, eliminação, portabilidade, informação ou revisão de decisão | Não atribuir automaticamente os prazos do art. 19 a todos estes pedidos. Identificar regra específica; art. 18 §4º prevê resposta nas situações de impossibilidade de adoção imediata. | Res. 2/2022 art. 14 prevê prazo em dobro para hipóteses ali especificadas, nos termos de regulamentação; não presumir dobro para qualquer pedido sem prazo aplicável. | Registrar data do pedido e analisar prazo vigente conforme tipo e regime; eventual meta interna é recomendação, não prazo legal. |

Na falta de enquadramento confirmado, não tratar os prazos diferenciados como automaticamente disponíveis. Escalonar pedidos de confirmação e acesso imediatamente e observar os prazos da regra geral enquanto administração e jurídico concluem o enquadramento, sem apresentar isso como decisão jurídica definitiva.

## Fluxo operacional proposto

1. **Receber:** administração deverá definir canal real, responsável e cobertura em ausências, conforme [L4](../encarregado.md). Receber e encaminhar pedidos feitos por canais gerais da loja, se existentes e monitorados, inclusive presenciais ou por comunicação comum; não exigir jargão ou cadastro público. Registrar a data original de recebimento, o pedido e meio de resposta escolhido; não reiniciar a contagem apenas pelo encaminhamento interno. Não supor que WhatsApp do site funcione.
2. **Registrar o mínimo:** em ferramenta operacional já disponível e com acesso restrito, registrar data, referência interna, categoria, status, providências e fundamento de eventual impossibilidade. Evitar copiar documentos, mensagens, dados de veículos ou credenciais sem necessidade. Definir prazo de guarda desse registro; cinco anos de registro de incidentes não se aplicam automaticamente a pedidos DSAR.
3. **Verificar identidade e representação proporcionalmente:** usar meios já disponíveis e confiáveis de contato/sessão quando adequados ao risco; para visitante sem conta, solicitar apenas informação mínima necessária para localizar e associar dados. Verificar poderes do representante quando aplicável. Não exigir por padrão RG, selfie ou biometria. Não presumir suspensão automática de prazo pela verificação; escalar dúvidas e proteger informação de terceiros.
4. **Localizar e classificar:** verificar dados próprios e, quando necessário, solicitar cooperação aos fornecedores efetivamente envolvidos. Examinar Auth e auditoria para administradores, fotos/descrições e objetos Storage para anúncios, logs técnicos identificáveis e caches/backups quando existirem. Avaliar finalidades, provas de identificação, dados de terceiros, possibilidade técnica e conservação legal; não pressupor que cada IP ou imagem identifique o requerente.
5. **Decidir e executar de forma controlada:** corrigir, disponibilizar, restringir, anonimizar ou eliminar apenas quando cabível e autorizado; para exclusão avaliar registros e objetos, réplicas, cache, backups, restauração e conservação justificada em [retenção](../retention.md). Se tratamento não puder ser realizado imediatamente, comunicar fatos ou razões jurídicas adequadas nos termos do art. 18 §4º. Encaminhar casos controversos ao jurídico; documentar motivos sem expor dados de terceiros.
6. **Coordenar fornecedores:** quando ocorrer correção, eliminação, anonimização ou bloqueio, comunicar imediatamente aos agentes com quem houve uso compartilhado, nas condições do art. 18 §6º, ressalvadas impossibilidade comprovada ou esforço desproporcional. Verificar o que fornecedor pode realizar e acompanhar retorno; não prometer remoção de cópias fora do controle.
7. **Responder e fechar:** usar canal apropriado e seguro, em linguagem clara, sem custo ao titular; indicar o que foi feito, eventual limitação fundamentada e como acompanhar. Proteger informações de terceiros e segredos conforme o caso. Registrar a conclusão e aplicar retenção própria, ainda a definir; verificar pedidos não resolvidos e eventuais recursos à ANPD.

## Necessidade técnica e implementação

**Não foi demonstrada necessidade concreta de endpoint DSAR, conta pública, tabela de tickets ou fila automatizada para o estágio atual.** Procedimento operacional documentado, canal monitorado e ferramentas existentes podem ser proporcionais se a administração confirmar que permitem atender de modo efetivo, seguro e dentro dos prazos. Isso ainda não está comprovado: canal, responsável, meios de localizar dados em fornecedores e rotina são pendências. Reavaliar automação somente se volume, repetição, risco de erro, prazos ou limitações de fornecedor demonstrados a justificarem. Não há recomendação de implementação imediata ou especificação de rota nesta etapa.

## Pendências para administração e jurídico

- Identidade do controlador, enquadramento ATPP e eventual encarregado; definir canal público real, monitoramento, responsável interno e substituição sem inventar contatos.
- Quais canais gerais recebem pedidos; qual ferramenta restrita e qual processo de registro, resposta, capacitação e escalonamento serão adotados.
- Como confirmar identidade proporcional e localizar dados em Auth, auditoria, Storage, logs, cópias e fornecedores, sem acesso indevido a terceiros; papéis, contratos, tempos e limites de cooperação.
- Prazos e fundamentos de conservação por categoria, inclusive backups e eventual Marco Civil; procedimentos para correção, eliminação e restauração.
- Existência de processos comerciais externos ou decisões automatizadas, dados de menores e eventuais dados sujeitos a direitos de terceiros.

**Checkpoint L9:** proposta para revisão; nenhum canal, responsável, endpoint, tabela ou exclusão foi criado. L10 não iniciado.
