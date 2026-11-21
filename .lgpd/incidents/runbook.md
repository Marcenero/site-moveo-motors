# Resposta a incidentes — procedimento preparatório

**Data:** 21/11/2026 · **L10:** diagnóstico documental; não há incidente real ou suspeito comunicado. Nenhuma ação de contenção, rotação, acesso, comunicação ou investigação real foi executada. Este plano depende de decisão e adoção pela administração; funções, canal, contratos, infraestrutura, enquadramento ATPP e encarregado ainda não foram confirmados.

**Fontes:** [LGPD art. 48](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm); [Resolução ANPD nº 15/2024, anexo arts. 3º–10](https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html); [canal oficial ANPD de comunicação](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis); [Resolução nº 2/2022](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022). Revalidar legislação específica e orientações vigentes em eventual evento.

## Distinguir os estados

- **Vulnerabilidade potencial ou alerta:** condição que pode permitir incidente ou sinal ainda não confirmado. Investigar prontamente; não afirmar vazamento nem declarar incidente confirmado por hipótese isolada.
- **Incidente confirmado com dados pessoais:** evento adverso confirmado que compromete confidencialidade, integridade, disponibilidade ou autenticidade de dados pessoais (art. 3º). Pode envolver perda/indisponibilidade, não apenas divulgação. Registrar também quando não notificável.
- **Incidente comunicável:** incidente confirmado envolvendo dados pessoais que possa acarretar risco ou dano relevante, após avaliação dos arts. 4º–5º. Dano não precisa ter se materializado. Um segredo de serviço isolado não prova, por si, afetação de dados pessoais; investigar o alcance sem retardar medidas de proteção quando necessárias.

## Fluxo proposto para uma ocorrência futura

1. **Receber e registrar alerta:** qualquer pessoa ou fornecedor que perceba sinal comunica ao ponto operacional a ser definido; registrar hora, fuso, fonte, sistemas e fatos conhecidos. Distinguir hora da ocorrência, do alerta e de ciência pelo controlador de que dados pessoais foram afetados. Não incluir credenciais no registro. Abrir triagem interna mesmo sem confirmação.
2. **Preservar e conter em paralelo:** técnico responsável coordena com fornecedor competente a preservação proporcional de logs, metadados e evidências em cópia restrita, com origem, horário, responsável e cadeia de custódia. Evitar apagar ou sobrescrever evidências; se houver risco imediato, contenção pode ocorrer antes de concluir preservação, registrando a decisão. Em evento real, considerar revogar sessões, isolar serviço ou substituir credenciais **conforme autorização e plano operacional**; não presumir meios ou acesso. Pedir ao operador relato rápido, preservação e informações, conforme contratos e regras aplicáveis; o controlador mantém decisão de comunicação.
3. **Investigar escopo:** identificar evento, período, possibilidade ou confirmação de acesso, integridade ou indisponibilidade; categorias, titulares e volume estimados; criptografia e quem detinha chaves; sistemas e fornecedores; meios de contato e efeitos. Dados e titulares desconhecidos devem ser explicitados como desconhecidos e atualizados; não exigir prova de dano efetivo.
4. **Avaliar o art. 5º:** verificar cumulativamente (A) possibilidade de afetar significativamente interesses e direitos fundamentais — por exemplo impedir uso de serviço ou causar dano material/moral, fraude, discriminação, dano à imagem ou roubo de identidade — **e** (B) envolvimento de pelo menos uma categoria: dados sensíveis; de crianças, adolescentes ou idosos; financeiros; de autenticação; sob sigilo legal, judicial ou profissional; ou em larga escala. Larga escala considera quantidade de titulares, volume, duração, frequência e extensão geográfica, sem limite numérico automático. Registrar evidências, incertezas, cenários de risco, decisão e revisão por função jurídica/decisora. Uma categoria sozinha não decide o resultado.
5. **Decidir e comunicar quando cabível:** o controlador decide conforme LGPD art. 48 e Resolução 15/2024; não esperar conclusão integral da investigação para respeitar prazo. Havendo obrigação, preencher [modelo ANPD](modelo-anpd.md), submeter pelo [canal/formulário oficial](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) com documentação de vínculo ou representação exigida, e comunicar titulares com [modelo](modelo-titular.md). Informação faltante pode ser complementada fundamentadamente. A aprovação jurídica interna é recomendação operacional e não suspende o prazo legal. Se não comunicar, documentar motivos e reavaliar diante de fatos novos.
6. **Recuperar e encerrar:** validar recuperação e integridade com pessoal autorizado; confirmar não reintrodução de acessos ou dados eliminados quando pertinente; registrar decisões, responsáveis, pendências e lições. Exercício de mesa com dados sintéticos, por exemplo anual, é boa prática opcional e não exigência legal específica. Guardar [registro](registro-modelo.md) conforme art. 10.

## Prazos e formas de comunicação

| Ato | Regra geral | ATPP elegível, se demonstrado |
|---|---|---|
| ANPD e titulares, quando comunicável | **3 dias úteis** desde o conhecimento pelo controlador de que o incidente afetou dados pessoais; ressalvada legislação específica aplicável. | **6 dias úteis** nos termos dos arts. 6º §8º e 9º §6º e regulamento ATPP. Enquadramento da Moveo é desconhecido; não presumir o dobro. |
| Complementação fundamentada à ANPD | Até **20 dias úteis** da comunicação inicial, art. 6º §3º. | Prazo em dobro, **40 dias úteis**, se regime efetivamente aplicável, art. 6º §8º. |
| Declaração à ANPD de que houve comunicação aos titulares e meios usados | Art. 9º §4º: até **3 dias úteis após o término do prazo do caput**; confirmar contagem e incidência de regras específicas com jurídico. | A dobra expressa no §6º refere-se ao prazo do caput; não presumir automaticamente extensão do prazo separado do §4º. |

A redação vigente da Resolução 2/2022 art. 14 II foi alterada pela Resolução 15/2024. A ressalva sobre integridade física/moral constante de redação anterior foi substituída; não apresentá-la como exceção atual automática. Não confundir prazo do regulamento com eventual prazo previsto em norma específica. O conhecimento de suspeita deve ser tratado rapidamente, mas o marco legal indicado nos arts. 6º §1º e 9º é ciência pelo controlador de que o incidente afetou dados pessoais.

Para titulares: linguagem simples e comunicação direta e individualizada quando possível; se inviável ou titulares não identificáveis integral ou parcialmente, usar meios disponíveis com ampla e fácil visualização por **no mínimo três meses** (art. 9º §§1º–3º). Declaração do §4º integra o processo. A ANPD pode determinar comunicação adicional, ampla divulgação ou medidas de mitigação; isso não equivale automaticamente à divulgação pública em qualquer incidente.

## Cenários simulados — nenhum ocorreu ou foi suspeitado

| Simulação | Impactos e contenção possível em ocorrência real | Evidências e fornecedores a acionar | Decisão regulatória |
|---|---|---|---|
| Exposição de `SUPABASE_SERVICE_ROLE_KEY` | Possível acesso privilegiado a dados ou objetos; preservar evidência e considerar revogação/substituição coordenada com Supabase e hospedagem, após decisão operacional. | Origem e duração da exposição, permissões, registros de uso e recursos acessados; sem reproduzir a chave. Supabase e host efetivo. | Chave de serviço não prova sozinha dados pessoais afetados; investigar se houve evento confirmado, categorias e risco, aplicando art. 5º. |
| Sessão ou conta administrativa comprometida | Possível uso indevido e acesso/alteração de dados; considerar invalidar sessões e restringir conta, preservando evidências. | Eventos Auth, horários, ações disponíveis, token sem valor, ambiente; Supabase Auth e host efetivo. Logs de login e criação têm cobertura incompleta conforme [L8](../security/logs-auditoria.md). | Dados de autenticação de pessoa afetados atendem potencialmente a uma categoria; avaliar também impacto significativo e confirmação. |
| Foto ou descrição publicada indevidamente | Possível exposição de pessoa identificável e dano de imagem; considerar retirar ou restringir publicação e objetos, após preservação controlada. | Conteúdo mínimo, origem, visibilidade, período e caches; Supabase Storage e eventuais CDNs. Conteúdo de veículos não é automaticamente dado pessoal. | Verificar pessoa identificável, natureza dos dados e os dois critérios do art. 5º; divulgação indevida não implica notificação automática. |
| Acesso não autorizado a auditoria | Exposição de IDs, ações e possíveis detalhes; considerar suspender acesso e credenciais afetadas. | Evidências de permissões e consultas, período e colunas, Supabase PostgreSQL e host. | Apurar titulares, categorias e impacto; `adminId` sozinho não determina automaticamente relevância. |
| Dados pessoais em logs/Sentry, se ativo | Exposição a equipe ou terceiro não autorizado; limitar acesso e solicitar retenção/preservação antes de remoção coordenada. | Destino, conteúdo mínimo, quem acessou, prazos, configuração; host e Sentry se efetivamente ativo. | Presença em log não prova incidente por si; verificar destinatários autorizados, categorias e impacto. |
| Exclusão acidental, perda ou indisponibilidade | Perda de disponibilidade/integridade; isolar causa e avaliar recuperação segura a partir de cópias verificadas. | Eventos, duração, escopo, integridade dos backups; Supabase e hospedagem efetiva. | Confirmar afetação de dados pessoais e avaliar ambos os critérios, inclusive impossibilidade de serviço; indisponibilidade sem dados pessoais afetados não basta. |

## Papéis a designar pela administração

| Função genérica | Responsabilidade proposta |
|---|---|
| Recebimento/plantão | Receber alertas, registrar horários, escalar e ter substituto acessível. |
| Técnico de resposta | Preservar evidências, conter, investigar e recuperar com autorização. |
| Contato de fornecedores | Acionar Supabase, hospedagem e Sentry se ativo; exigir informação oportuna e acompanhar cooperação. |
| Decisor do controlador / jurídico | Determinar risco, prazos, notificabilidade e medidas, mantendo justificativa; acionar encarregado se existir. |
| Representante de comunicação | Preparar peticionamento e avisos aprovados, com vínculo ou procuração; manter comprovações. |

Uma pessoa pode acumular funções conforme porte, desde que seja viável resposta e substituição. Nenhum nome ou canal foi designado. Definir previamente quem tem autorização para medidas técnicas, quem decide e como alcançar titulares e ANPD.
