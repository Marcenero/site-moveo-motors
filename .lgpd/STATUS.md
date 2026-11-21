# Estado da auditoria LGPD — Moveo Motors

**Atualização:** 21/11/2026 · **Pipeline:** B — Legacy Retrofit · **Estado:** L1–L14 concluídos quanto ao diagnóstico; ciclo inicial de remediação R1–R4 encerrado, com pendências e validações ainda abertas.

## Informações gerais e escopo

Diagnóstico baseado no repositório e confirmações do usuário; sem acesso a dados reais, valores de variáveis, credenciais ou produção. O site é principalmente catálogo de veículos com administração restrita. A análise não comprova conformidade operacional ou jurídica. Controlador, porte, risco, região, contratos, retenção e configurações efetivas permanecem a confirmar.

## Confirmações operacionais recebidas

- PostgreSQL e Auth utilizam Supabase. Storage consta no código; sua configuração efetiva precisa de verificação.
- Google Analytics e Meta Pixel estão inativos em produção. A loja ainda não recebe contatos WhatsApp originados do site.
- Avaliação de veículos, consignação e financiamento fora do site não foram confirmados.
- Não há pessoa ou canal específico de privacidade definido; canais gerais e seu funcionamento para pedidos exigem verificação. Enquadramento ATPP e público menor de idade são desconhecidos.
- Para A02, usuário informa plano Supabase Free, gravação adicional de Auth Audit Logs no PostgreSQL desligada e eventos Auth ainda não localizados em sua verificação; conteúdo, acesso, período e suficiência continuam pendentes.

## Progresso e artefatos

- **L1 concluído e aprovado:** [discovery](discovery.md) e [gaps](gaps.md).
- **L2 concluído e aprovado:** [mapa de dados](data-map.md), atualizado com confirmações operacionais.
- **L3 executado tecnicamente e aprovado como preliminar:** [bases legais](legal-basis.md) e oito [LIAs](lia/). Hipóteses e LIAs continuam pendentes de validação operacional e jurídica; nenhuma está definitivamente aprovada.
- **L4 diagnóstico técnico concluído e aprovado:** [encarregado e canal](encarregado.md). Enquadramento ATPP, indicação de encarregado e canal permanecem pendentes de decisão administrativa e validação jurídica.
- **L5 diagnóstico técnico preliminar concluído e aprovado:** [fornecedores](vendors/inventario.md), [checklist contratual](vendors/checklist-dpa.md) e [transferências](transfers/avaliacoes.md). Aprovação não valida fornecedores, contratos, regiões ou mecanismos; Vercel e Render não estão confirmadas como prestadoras ativas.
- **L6 análise técnica preliminar concluída e aprovada:** [retenção e anonimização](retention.md). Prazos, bases, cópias, procedimentos e aplicabilidade legal permanecem pendentes; nenhuma exclusão foi executada.
- **L7 diagnóstico técnico preliminar concluído e aprovado:** [ECA Digital](eca-digital.md) e [preferências e consentimento](consent/avaliacao.md). Incidência do ECA Digital e classificação editorial exigem validação; ledger e aferição de idade não têm necessidade demonstrada hoje.
- **L8 diagnóstico técnico preliminar concluído e aprovado:** [criptografia e chaves](security/criptografia-e-chaves.md) e [auditoria](security/logs-auditoria.md). TLS, permissões, chaves e proteção em repouso permanecem não verificados; as lacunas de criação e login foram tratadas nas rodadas de remediação abaixo, com validações ainda pendentes.
- **L9 diagnóstico técnico preliminar concluído e aprovado:** [procedimento DSAR proposto](dsar/workflow.md). Canal específico, responsável, enquadramento ATPP, rotinas e prazos permanecem pendentes; nenhum atendimento real foi realizado.
- **L10 diagnóstico preparatório concluído e aprovado:** [runbook](incidents/runbook.md), modelos para [ANPD](incidents/modelo-anpd.md) e [titular](incidents/modelo-titular.md), e [registro vazio](incidents/registro-modelo.md). Não houve incidente real ou suspeito informado; responsabilidades e adoção operacional continuam pendentes.
- **L11 registro técnico preliminar concluído e aprovado:** [ROPA](ROPA.md), interno e não validado juridicamente. Identidade do controlador, bases, LIAs, canal, fornecedores, retenção e transferências continuam pendentes de confirmação.
- **L12 diagnóstico técnico preliminar concluído e aprovado:** [riscos e RIPD](RIPD/triagem.md). Critérios cumulativos não demonstrados nem descartados; necessidade de RIPD específico indeterminada, sem relatório adicional ou aprovação jurídica. [ROPA](ROPA.md) registra revisão em L12.
- **L13 diagnóstico e minuta técnica preliminar concluídos e aprovados para continuidade:** [minuta interna da política](policies/privacy-policy-v1-draft.md) e [comparação](policies/comparacao-politica.md). A política não foi aprovada para publicação nem publicada; confirmação operacional e revisão jurídica permanecem pendentes.
- **L14 consolidação do diagnóstico concluída — revisão final:** [lacunas e plano de remediação](gaps.md) reúne pendências, responsáveis por função, dependências e critérios de verificação. Nenhuma pendência externa foi encerrada por documentação.

## Pendências externas prioritárias

Confirmar entidade controladora, porte, receita e grupo econômico; avaliar risco para a operação integral; definir canal, responsável e atendimento a titulares e eventual encarregado. Confirmar contratos, retenção, cópias e transferências; validar bases, LIAs e prazos por categoria. Avaliar público, classificação editorial e necessidade de RIPD específico, ainda indeterminada; confirmar transporte, repouso, chaves e privilégios. Validar integração da auditoria de criação e a suficiência dos logs de login; A08 ainda exige verificação operacional. A03 permanece aberta por recuperação durável, concorrência e integração pendentes. Rever banner enquanto rastreadores estão inativos. Detalhes e critérios em [gaps](gaps.md).

O [ROPA](ROPA.md) permanece interno e preliminar, sujeito à validação; a [triagem RIPD](RIPD/triagem.md) não é relatório completo e não decidiu dispensa definitiva. A [minuta de política](policies/privacy-policy-v1-draft.md) permanece não publicada. O procedimento DSAR e o plano de incidentes não foram implantados; nenhum incidente real ou suspeito foi informado.

No diagnóstico L1–L14 não houve mudança em aplicação, banco, infraestrutura, autenticação, configurações ou Política de Privacidade; as alterações posteriores na aplicação estão descritas abaixo. Nenhum contato foi publicado e nenhuma pessoa foi designada. A conclusão documental do Pipeline B **não comprova conformidade integral**.

## Histórico de remediação

- **R1 — A01 e A04:** `VEICULO_CRIADO` integrado à transação e três testes sintéticos aprovados; falta teste de integração PostgreSQL autorizado. Documento de segurança atualizado para PostgreSQL e Auth no Supabase; TLS, permissões, backups e regiões não foram verificados. Evidência: [revisão de código](https://github.com/Marcenero/site-moveo-motors/commit/0ac5c63).
- **R2/R2.2 — A02:** escolhidos provisoriamente os logs nativos Supabase Auth; removidos `POST /audit/login` e permissão no proxy; dez testes sintéticos aprovados. Acesso, conteúdo, retenção e suficiência dos logs aguardam confirmação; eles não comprovam a autorização por `ADMIN_EMAILS`. Evidência: [revisão de código](https://github.com/Marcenero/site-moveo-motors/commit/0b18cac).
- **R3 — A08:** logger estruturado substitui o registro direto do objeto de erro na confirmação de venda; sanitizador Sentry ampliado para padrões sensíveis; treze testes locais aprovados. Ativação, acesso, retenção e outros fluxos de telemetria permanecem não verificados; item parcialmente atendido. Evidência: [revisão de código](https://github.com/Marcenero/site-moveo-motors/commit/f62459f).
- **R4.1–R4.2 — A03:** diagnóstico identificou perda potencial das referências após cascata; tratamento da resposta, falhas e avisos e comparação de identidade dos objetos foram implementados e testados sinteticamente. R4.2 concluído tecnicamente; integração com PostgreSQL e Storage não verificada. Evidência: [revisão de código](https://github.com/Marcenero/site-moveo-motors/commit/79ddc81).
- **R4.3 — A03:** diagnóstico e planejamento encerrados sem implementação diante da ausência de unicidade global dos caminhos e do risco de concorrência. Não foram criadas tabela, migration ou rotina de recuperação durável. A03 permanece aberta com requisitos de continuidade em [gaps](gaps.md).

Essas evidências são de implementação e teste local, sem demonstração de deploy, configuração produtiva ou validação jurídica. Os testes sintéticos não comprovam integração com serviços reais. As pendências e seus critérios permanecem em [gaps.md](gaps.md).

## Próxima fase

Após revisão e instrução do usuário: continuar as correções priorizadas e as validações operacionais e jurídicas conforme dependências e evidências de [gaps.md](gaps.md). A publicação de política e o acesso a ambientes ou dados privados dependem de autorização apropriada.

**Revisão documental posterior ao L14:** seção de gatilhos futuros acrescentada em [gaps.md](gaps.md), mantendo as 21 pendências e seu estado. Nenhuma conclusão jurídica, correção ou validação operacional foi alterada.

**Referências de código:** a auditoria examinou a árvore `Marcelo` no commit `5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5`. Como a branch documental parte de `develop`, cujos arquivos podem diferir ou não existir, os links para código usam referências permanentes àquela revisão; links entre documentos LGPD permanecem relativos. O acesso aos links depende das permissões do repositório e da disponibilidade desse commit no remoto. Não houve merge nem inclusão de código de `Marcelo`.
