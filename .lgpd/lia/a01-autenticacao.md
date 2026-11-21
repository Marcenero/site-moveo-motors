# LIA A01 — Autenticação administrativa

**Estado:** pendente; art. 7º, IX não aprovado. **Data:** 21/11/2026. Controlador e revisor: não confirmados. [Mapa](../data-map.md) · [bases](../legal-basis.md).

**Finalidade:** proteger o acesso ao catálogo administrativo. O Supabase Auth é confirmado; email, ID e sessão constam do fluxo de login. O interesse na segurança é concreto. **Necessidade:** credenciais são coerentes com identificação, mas duração e alternativas não foram verificadas. **Expectativa e impacto:** o administrador provavelmente espera autenticação; riscos incluem exposição de conta e monitoramento excessivo. Sua relação com a loja e informação recebida não são conhecidas.

**Salvaguardas observadas:** usuário validado, lista de emails e JWT validado ([admin](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/client/src/lib/auth/admin.ts#L8), [middleware](https://github.com/Marcenero/site-moveo-motors/blob/5c4cb6871ca16b6757002bb90e2e1dfe7f0284b5/server/src/middlewares/exigirAdmin.ts#L39)). **Pendências:** identidade do controlador, vínculo do titular, duração e atributos da sessão, retenção no Auth, destinatários, transparência e procedimento de direitos; confirmar se contrato do titular oferece hipótese alternativa. Faixas etárias e vulnerabilidades desconhecidas. Dados sensíveis não identificados.

**Conclusão:** insuficiente para concluir necessidade, expectativas e prevalência; não aprovado. Reavaliar quando os fatos forem informados e obter revisão jurídica.
