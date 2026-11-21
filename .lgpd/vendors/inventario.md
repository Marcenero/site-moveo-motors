# Auditoria de fornecedores — L5

**Data:** 21/11/2026. Fontes: repositório e confirmações do usuário; sem acesso a contas, contratos privados, variáveis de ambiente ou dados reais. Papéis são hipóteses por operação, não determinações contratuais. Risco é prioridade qualitativa de diligência, não vulnerabilidade comprovada. Regiões, retenção, acessos, contratos, suboperadores e mecanismos de transferência estão **não verificados** para todos, salvo indicação expressa. Veja [checklist](checklist-dpa.md) e [transferências](../transfers/avaliacoes.md).

## Supabase — PostgreSQL, Auth e Storage

**Estado:** PostgreSQL e Auth confirmados pelo usuário; Storage implementado e configuração em produção não confirmada. A documentação antiga descreve Neon e diverge da confirmação ([documento](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/docs/seguranca-banco-de-dados.md#L9)); não representa prova de uso atual de Neon.

| Serviço / atividades | Finalidade e dados potenciais | Papel preliminar / risco | Evidência e verificações |
|---|---|---|---|
| PostgreSQL / A02–A03 | Persistir catálogo e auditoria; ID de admin, horário e ações; texto/imagens podem conter pessoas identificáveis. | Operador possível para hospedagem sob instruções; eventuais finalidades próprias requerem análise separada. Prioridade P1. | Confirmação do usuário; [schema](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/prisma/schema.prisma#L58). Identificar entidade contratual, plano, DPA aplicável, região, backups, suportes, suboperadores, retenção e acesso. |
| Auth / A01 | Magic link e sessão de administradores: email, ID e tokens. | Operador possível para autenticação por conta da loja; finalidades próprias e serviço de email devem ser verificados. P1. | Confirmação do usuário e [login](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/app/admin/login/page.tsx#L13). Confirmar fornecedor de email, contato, logs, retenção, transferência e termos. |
| Storage / A03 | Armazenar e publicar imagens de veículos, que podem conter dados pessoais. | Operador possível no armazenamento; exposição pública depende do conteúdo e configuração. P1. | [Upload e URL pública](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L431). Confirmar implantação, acesso, remoção, backup, região e termos. |

## Hospedagem — Vercel e Render

**Vercel / A01–A06:** código lê variáveis de contexto Vercel e README genérico menciona deploy ([configuração](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/next.config.ts#L3), [README](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/README.md#L32)); isso não comprova hospedagem efetiva. Se usada, poderia processar solicitações, IP/metadados, sessão administrativa e logs para servir Next.js. Operador possível para hospedagem, com eventual tratamento para fins próprios a examinar. **P1 se ativa**: confirmar conta/entidade contratante, runtime, CDN, logs, regiões, suboperadores e termos/DPA. Não há confirmação de transferência.

**Render / A01–A04:** solicitado para análise, mas não foi encontrada referência comprobatória nos arquivos examinados; hospedagem Express é hipótese a confirmar com a administração. Se usada, poderia processar requisições, JWT interno, logs, dados do catálogo e auditoria em trânsito. Operador possível para hospedagem, sujeito a apuração. **P1 se ativa:** confirmar implantação, contrato, DPA, logs, regiões, suboperadores e suporte. Sem confirmação, não classificá-la como fornecedora ativa.

## Sentry — observabilidade

**A04 / P1 se ativo:** SDK de servidor, métricas e envio de exceções implementados ([instrument](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/instrument.ts#L6), [monitoring](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/services/monitoring.ts#L4)); build inclui upload de sourcemaps ([package](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/package.json#L11)), cuja execução efetiva depende do ambiente. Dados de erros e metadados são potencialmente pessoais; não se afirma que dados reais tenham sido enviados. Configuração limita coleta e sanitiza eventos, sem provar eliminação integral de dados de texto livre. Operador possível para monitoramento sob instruções; papéis próprios a confirmar. Verificar ativação, conta, plano, contrato/DPA, retenção, região, suporte e suboperadores.

## OpenStreetMap e Unsplash — apresentação

**OpenStreetMap / A06 / P2:** o navegador solicita mosaicos ([MapaLoja](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/home/MapaLoja.tsx#L30)); metadados de conexão e IP são potencialmente pessoais. Tráfego em produção não verificado. A entidade que fornece os mosaicos, finalidade própria e papel devem ser confirmados; pode atuar com autonomia para aspectos de operação do serviço, não se presume DPA de operador. Verificar termos, rede, retenção e eventual local de processamento.

**Unsplash / A06 / P2:** imagem referenciada por Next Image ([landing](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/home/LandingPageClient.tsx#L159)); o navegador pode receber via otimizador/cache, portanto o destinatário do IP do visitante e a rota não foram comprovados. Possíveis metadados de conexão; papel depende do fluxo e finalidades efetivas. Verificar solicitação com dados sintéticos, termos e cache; não presumir que Unsplash recebe dados do visitante.

## Google Analytics, Meta Pixel e WhatsApp

**Google Analytics / Meta Pixel / A05:** códigos condicionais existem ([cookies](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/privacidade/CookieConsent.tsx#L202)), mas ambos **inativos em produção** segundo o usuário. Antes de eventual ativação, identificar eventos, cookies, dados, destinatários, finalidades próprias, papéis, DPA/termos vinculantes e transferências. P2 futuro; não afirmar compartilhamento atual. Meta pode ter diferentes papéis conforme finalidade; não presumir controladoria conjunta ou independente.

**WhatsApp / A07:** links exemplificativos estão no código ([detalhes](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/components/estoque/detalhes/VehicleDetailsClient.tsx#L336)); segundo o usuário, loja ainda não recebe contatos originados do site. Não há operação de atendimento pelo site comprovada. Caso canal seja habilitado, avaliar dados trocados, contas, termos, papéis por finalidade e transferências. P2 futuro. Processos externos de avaliação, consignação e financiamento não foram confirmados.

## Outros serviços e confirmações

**Email de magic link / A01:** envio é implementado no Supabase Auth, mas provedor efetivo de email e suboperadores não identificados. Dados potenciais: email e conteúdo técnico do link. Identificar prestador e contrato; P1 junto ao Auth.

**Neon:** apenas documentação histórica contraditória; não classificar como atual sem evidência. Bibliotecas locais como Prisma e Next.js não provam, por si, transmissão a seus mantenedores. Infraestrutura de domínio, DNS, CDN, backups, suporte e email transacional adicionais: existência e fornecedores a confirmar. Links de Google Maps, Instagram, Waze ou outros são destinações potenciais dependentes de clique/configuração, não prova de fornecedor ativo ou de compartilhamento automático.
