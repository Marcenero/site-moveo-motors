# LIA A04 — Logs e observabilidade

**Estado:** pendente; art. 7º, IX não aprovado. **Data:** 21/11/2026. Controlador e revisor a confirmar. [Mapa](../data-map.md) · [bases](../legal-basis.md).

**Finalidade:** segurança, disponibilidade e diagnóstico de falhas. Dados podem incluir metadados ou identificadores em logs e eventos; Sentry em produção não foi confirmado. **Necessidade:** registros mínimos podem apoiar diagnóstico, mas categorias, retenção e necessidade por finalidade não foram comprovadas.

**Balanceamento:** visitantes e admins podem esperar segurança, mas não necessariamente coleta extensa ou transmissão de informações em mensagens de erro. Riscos e escala dependem de dados reais, sem que seja necessário consultá-los nesta fase. Vulnerabilidade e menores não determinados. **Salvaguardas no código:** coleta automática limitada e sanitização de eventos ([instrument](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/instrument.ts#L6)); texto livre não está necessariamente coberto integralmente.

**Pendências:** ativação Sentry, tipos de dados por log, local e duração, acesso, destinatários, finalidade, amostras sintéticas, alternativas e eventual obrigação específica. **Conclusão:** proporcionalidade não verificável; teste pendente e base não aprovada.
