# LIA A02 — Auditoria administrativa

**Estado:** pendente; art. 7º, IX não aprovado. **Data:** 21/11/2026. Controlador e revisor a confirmar. [Mapa](../data-map.md) · [bases](../legal-basis.md).

**Finalidade:** rastrear ações administrativas para segurança e responsabilização. O schema registra ID, ação, resultado e data; registros reais não foram consultados. **Necessidade:** um identificador pode relacionar evento ao autor; não foram justificadas todas as ações, detalhes e duração. **Balanceamento:** administradores podem esperar registro de operações, mas vigilância, acesso excessivo e retenção prolongada podem afetá-los; relação, transparência e extensão do uso não foram confirmadas.

**Salvaguardas observadas:** consulta protegida e transações em parte dos eventos ([audit](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/audit.ts#L18), [rotas](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/routes/rotas.ts#L963)); não comprova proteção de produção. **Pendências:** eventos reais, acesso, prazo, usos secundários, informação aos titulares, alternativas menos intrusivas e obrigação legal específica, se alegada. Vulnerabilidade, inclusive idade, não apurada; dados sensíveis não identificados no modelo.

**Conclusão:** necessidade e impacto não demonstrados; teste pendente, não aprovado. Revisão jurídica após levantamento operacional.
