# Moveo Motors

Catálogo de veículos em Next.js, com administração autenticada e backend Express. O Prisma acessa PostgreSQL, o Supabase cuida da autenticação e do Storage, e o Sharp valida e otimiza as fotografias.

## Desenvolvimento

Use Node.js 22.18 ou posterior da linha 22, com npm. Execute os comandos na raiz. No Windows, use `npm.cmd` nos mesmos comandos.

```sh
npm ci
npm run build:server
npm test
npm run typecheck:server
npm exec -w client -- tsc --noEmit
npm run lint -w client
```

O build local gera o Prisma Client e compila o backend em `server/dist`, com sourcemaps locais. Execute-o antes dos testes e da verificação de tipos em uma instalação limpa ou após mudar o schema. A geração local e os testes automatizados dispensam banco, Storage e credenciais. O comando de deploy do servidor continua sendo `npm run build -w server`, que publica sourcemaps no Sentry conforme a configuração de deploy.

Para rodar a aplicação, configure as variáveis abaixo. Em um PostgreSQL **isolado**, revise e aplique as migrations versionadas. Use `migrate dev` apenas em um banco descartável de desenvolvimento, com permissão de banco sombra, quando precisar gerar uma nova migration.

```sh
npm exec -w server -- prisma migrate status
npm exec -w server -- prisma migrate deploy
npm run dev:server
npm run dev:client
```

Execute os dois processos de desenvolvimento em terminais separados. `npm run build:client` compila o frontend e `npm run start:client` executa essa compilação. Para iniciar o backend previamente compilado, use `npm run start -w server`.

## Variáveis de ambiente

Use `client/.env.local` e `server/.env` conforme a tabela. Mantenha os arquivos locais fora do Git.

| Local | Variável | Uso |
| --- | --- | --- |
| Frontend | `NEXT_PUBLIC_DEPLOY_ENV` | Finalidade do deploy: `development`, `staging` ou `production`. Obrigatória em builds Next.js (`NODE_ENV=production`). |
| Frontend | `NEXT_PUBLIC_API_URL` | URL pública do backend usada pelo navegador. |
| Frontend | `API_URL` | URL do backend usada pelo frontend em renderização no servidor. |
| Frontend | `BACKEND_INTERNAL_URL` | URL do Express para as chamadas administrativas iniciadas no Next.js. |
| Frontend | `NEXT_PUBLIC_SITE_URL` | Origem pública do site, usada nos metadados. |
| Frontend | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Projeto e chave pública de autenticação. |
| Frontend | `NEXT_PUBLIC_IMAGE_STORAGE_URL` | Opcional. Origem explícita do Storage público se distinta do Supabase de autenticação. Somente o caminho do bucket público `Imagens` é configurado nessa origem. HTTP é aceito apenas em loopback no desenvolvimento. |
| Frontend | `MOVEO_LOCAL_IMAGE_OPTIMIZER` | Opcional. Use `true` em desenvolvimento isolado para testar o otimizador com Storage em loopback. A lista de origens e caminhos continua restrita ao bucket configurado e à imagem fixa da página inicial, com redirecionamentos bloqueados nesse modo. |
| Frontend | `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | Opcionais. Identificadores das integrações de análise com consentimento. |
| Ambos | `ADMIN_EMAILS` | Lista de e-mails permitidos, separada por vírgulas. |
| Ambos | `INTERNAL_AUTH_SECRET` | Segredo compartilhado exclusivamente entre os servidores. Use 32 bytes aleatórios codificados em Base64. |
| Backend | `DATABASE_URL` | Conexão PostgreSQL da aplicação. |
| Backend | `DIRECT_URL` | Conexão direta PostgreSQL para a configuração Prisma usada pelas migrations. |
| Backend | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Projeto e credencial privilegiada de Storage. A credencial fica apenas no backend. |
| Backend | `FRONTEND_URL` | Origem(ns) exata(s) permitida(s) pelo CORS do Express, separadas por vírgulas. HTTPS nos deploys. |
| Backend | `PORT`, `NODE_ENV` | Porta e modo do processo. |
| Backend | `LIMPEZA_IMAGENS_AUTOMATICA` | Ausente ou `false` por padrão. O valor `true` permite o modo de execução do reconciliador. |
| Backend e deploy | `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | O DSN configura a instrumentação. O token é reservado ao fluxo de publicação de sourcemaps. |

Consulte a [matriz de ambientes e roteiro de homologação](docs/ambientes-deploy.md). O site não depende de variáveis específicas da Vercel. Configure as variáveis `NEXT_PUBLIC_*` antes de executar o build e mantenha os mesmos valores durante a execução.

## Operação de imagens

Consulte o [ciclo de vida, reconciliação e homologação](server/docs/imagens-veiculos.md) e o [guia de build e testes locais](server/docs/desenvolvimento-local.md).
