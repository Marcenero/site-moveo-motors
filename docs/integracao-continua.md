
# Integração contínua

O workflow [CI](../.github/workflows/ci.yml) valida o monorepositório em pushes para `main`, `develop`, `Marcelo` e branches `ci/**`, em pull requests destinados a `main` ou `develop` e por execução manual quando disponível na aba Actions.

Os jobs Backend e Frontend usam runners Ubuntu independentes, Node.js da linha 22 e `npm ci` na raiz. O cache usa o `package-lock.json` da raiz e não substitui a instalação limpa. Os jobs não fazem deploy.

## Backend

Na raiz do repositório:

```sh
npm ci
npm run build:server
npm run typecheck:server
npm test
```

O build gera o Prisma Client e compila o TypeScript sem acesso ao banco nem publicação de sourcemaps. Não substitua esse comando por `npm run build -w server`, reservado ao deploy com Sentry.

O job também executa `node --test server/tests/integracao-postgres.mjs` usando um serviço PostgreSQL 16 descartável. Os testes criam um schema isolado, aplicam as migrations e usam dados e adaptadores de Storage sintéticos. O banco se chama `moveo_integracao_ci` e a conexão usa loopback. O usuário e a senha do container são exclusivos deste teste e não são credenciais de produção.

Para repetir essa integração localmente, com Docker e a porta 5432 disponível:

```sh
docker run --rm -d --name moveo-ci-postgres -e POSTGRES_USER=moveo_ci -e POSTGRES_PASSWORD=moveo_ci_local -e POSTGRES_DB=moveo_integracao_ci -p 127.0.0.1:5432:5432 postgres:16

docker exec moveo-ci-postgres pg_isready -U moveo_ci -d moveo_integracao_ci
```

Quando o serviço estiver pronto, no PowerShell:

```powershell
$env:MOVEO_INTEGRATION_DATABASE_URL = "postgresql://moveo_ci:moveo_ci_local@127.0.0.1:5432/moveo_integracao_ci"

node --test server/tests/integracao-postgres.mjs

Remove-Item Env:MOVEO_INTEGRATION_DATABASE_URL

docker stop moveo-ci-postgres
```

Em Bash, use `export MOVEO_INTEGRATION_DATABASE_URL=...` com o mesmo valor e `unset MOVEO_INTEGRATION_DATABASE_URL` após o teste. Não execute a integração contra um banco real.

## Frontend

O ambiente do job utiliza os valores abaixo, que não habilitam autenticação real nem apontam para o deploy. No PowerShell, após `npm ci` na raiz:

```powershell
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:NEXT_PUBLIC_DEPLOY_ENV = "development"
$env:NEXT_PUBLIC_SITE_URL = "http://localhost:3000"
$env:NEXT_PUBLIC_API_URL = "http://localhost:3001"
$env:API_URL = "http://localhost:3001"
$env:BACKEND_INTERNAL_URL = "http://localhost:3001"
$env:NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321"
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = "ci-placeholder-not-a-real-key"

npm exec -w client -- next typegen
npm exec -w client -- tsc --noEmit
npm run lint -w client
npm run test -w client --if-present
npm run build:client
```

Em Bash, use `export NOME="valor"`. Use uma sessão de terminal sem arquivos de ambiente de produção. Os valores acima são apenas para o build; não use essa compilação para publicar o site. O Next.js pode precisar de acesso à rede para baixar as fontes Geist de `next/font/google`, mas não precisa de acesso a uma API real.

A suíte própria de frontend da issue #136 ainda não existe nesta branch. O job informa sua ausência e passa a executá-la quando `client/package.json` declarar o script `test`; se o script existir e falhar, o job falha. Parte das regressões do frontend já está em `server/tests/*.test.mjs`.

A suíte E2E da issue #137 deve ser conectada em um job próprio quando estiver disponível, com o navegador, frontend, API, Auth, Storage e banco isolados, sem credenciais de produção. Os testes PostgreSQL não substituem E2E.

## Diagnóstico de falhas

1. Na aba Actions, selecione a execução e abra o job com falha.
2. Abra a etapa que falhou para consultar o erro. Repita os mesmos comandos localmente com Node.js 22.18 ou posterior da linha 22.
3. Se `npm ci` falhar, verifique a consistência do lockfile da raiz e dos manifests dos workspaces. Não use `npm install` no workflow para contornar divergências.
4. Se a integração falhar, confira o health check do PostgreSQL, a conexão em loopback e a migration ou teste indicado.
5. Se o build do Next.js falhar, confira as variáveis de teste, a geração de tipos e, quando o erro for de fontes, a conectividade com o Google Fonts.
6. Corrija o problema, execute novamente e verifique que ambos os checks (Backend e Frontend) ficaram verdes.

O workflow usa permissões de leitura, não recebe secrets de produção e não publica artefatos externos. O cache contém dependências npm, não dados de banco. Não inclua dumps, variáveis reais ou tokens nos logs.

Para impedir merges com falhas, configure uma regra de proteção da branch de destino exigindo os checks Backend e Frontend após a primeira execução bem-sucedida. Essa configuração é feita nas configurações do repositório, não no YAML.