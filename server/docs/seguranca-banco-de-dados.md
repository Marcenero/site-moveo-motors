# Segurança do banco de dados, autenticação e Storage

## Arquitetura

O PostgreSQL da aplicação e a autenticação administrativa utilizam Supabase, conforme confirmação da administração. O código utiliza Prisma no Express, Supabase Auth no Next.js e Supabase Storage para imagens. A configuração efetiva em produção não foi inspecionada nesta revisão.

| Responsabilidade | Serviço ou componente | Utilização |
| --- | --- | --- |
| Dados da aplicação | Supabase PostgreSQL e Prisma no Express | Veículos, referências de imagens, contagens de vendas e auditoria |
| Autenticação administrativa | Supabase Auth e SSR no Next.js | Magic link por email e sessão administrativa |
| Imagens | Supabase Storage no Express | Upload, exibição por URL pública e tentativa de exclusão |
| Frontend e backend | Next.js e Express | Catálogo e operações administrativas protegidas |

## PostgreSQL e Prisma

- `server/src/services/prisma.ts` usa `@prisma/adapter-pg` e `DATABASE_URL`.
- `server/prisma.config.ts` usa `DIRECT_URL` para comandos e migrations do Prisma.
- `server/prisma/schema.prisma` define `Veiculo`, `ImagemVeiculo`, `VendaDia` e `LogAuditoria`.
- O frontend consulta veículos pela API Express e não necessita das credenciais do PostgreSQL.

`DATABASE_URL` e `DIRECT_URL` devem permanecer em ambientes de servidor ou ferramentas autorizadas, sem exposição em variáveis públicas. Quando possível, separe credenciais de execução e migração e aplique o menor privilégio.

**Pendente de verificação pela administração:** permissões e roles efetivas, RLS, criptografia e validação de certificado da conexão, backups, restauração e região do projeto Supabase. Não presumir configurações a partir do código ou do provedor.

Para validar o schema localmente, com configuração apropriada e sem acessar dados reais:

```powershell
cd server
npx prisma validate
```

Comandos de status ou aplicação de migrations podem acessar o banco configurado; confirme o ambiente e obtenha autorização antes de executá-los. Revise migrations e backups antes de aplicar alterações. Não use `prisma migrate reset` em banco com dados que precisam ser preservados.

## Autenticação administrativa

1. O usuário informa email; `signInWithOtp` solicita um magic link ao Supabase Auth sem criar usuário automaticamente.
2. O callback troca o código recebido por uma sessão.
3. Next.js verifica o usuário no Supabase e compara seu email com `ADMIN_EMAILS`.
4. Páginas administrativas verificam autorização; a API intermediária gera um JWT interno de curta duração.
5. O middleware `exigirAdmin` do Express valida o JWT e verifica novamente o email autorizado.

Arquivos principais: `client/src/app/admin/login/page.tsx`, `client/src/app/auth/callback/route.ts`, `client/src/lib/auth/client.ts`, `client/src/lib/auth/server.ts`, `client/src/lib/auth/admin.ts`, `client/src/proxy.ts`, `client/src/app/api/admin/[...path]/route.ts` e `server/src/middlewares/exigirAdmin.ts`.

O JWT interno usa HS256, duração de 60 segundos, emissor e audiência verificados pelo backend. `INTERNAL_AUTH_SECRET` deve decodificar para 32 bytes e estar disponível somente no servidor, com o mesmo valor nos dois componentes do mesmo ambiente. `ADMIN_EMAILS` deve estar configurada no Next.js e no Express. O comprimento da chave não comprova sua entropia ou gestão segura. CORS não substitui autenticação.

A duração efetiva da sessão Supabase, os atributos dos cookies, proteção das contas, mecanismos de revogação e configurações de callback e transporte ainda precisam ser confirmados. O JWT interno de 60 segundos não estabelece sozinho uma duração máxima de sessão nem limite de inatividade.

## Supabase Storage

O backend usa o bucket `Imagens` e o prefixo `veiculos/`, otimiza uploads com `sharp` e gera URLs públicas. As URLs e a ordem são armazenadas no PostgreSQL da aplicação. As rotas administrativas verificam autorização antes de upload e alterações.

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são utilizadas no backend. A chave privilegiada não deve ser exposta no cliente, no repositório ou em variável pública. O cliente de Storage do Express não realiza login administrativo e desativa persistência e atualização automática de sessão.

Uma URL pública de imagem não demonstra que escrita anônima seja permitida. Há documentação histórica de testes de policies, mas as permissões atuais, acesso privilegiado, região, retenção, caches e backups precisam ser verificados no projeto efetivamente utilizado. Não conceda escrita ou exclusão públicas sem análise. A remoção de imagens após venda é tentativa separada da transação de banco e pode retornar aviso em caso de falha; confirme também o tratamento de cópias e objetos órfãos.

## Checklist de verificação

Executar somente com autorização e no ambiente apropriado; não marcar como concluído sem evidência:

- [ ] Migrations correspondem ao banco Supabase correto e foram revisadas.
- [ ] Consulta pública e operações administrativas funcionam no ambiente autorizado.
- [ ] Magic link, callback, sessão e logout funcionam; usuários fora de `ADMIN_EMAILS` são bloqueados.
- [ ] Auditoria, gráfico de vendas e fluxo de imagens apresentam comportamento esperado.
- [ ] Policies e roles do PostgreSQL e Storage, TLS, backups e restauração foram verificados.
- [ ] Credenciais, segredos e callbacks estão restritos aos ambientes corretos.
- [ ] Retenção, acesso aos logs e cobertura dos eventos administrativos foram revisados.

Não foram acessados dados reais, credenciais ou painéis durante esta atualização. A confirmação do provedor não substitui a verificação operacional de suas configurações.
