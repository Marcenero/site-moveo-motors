# Build e testes locais

Use Node.js 22.18 ou uma versão posterior da linha 22 e execute os comandos na raiz do repositório. No Windows, use `npm.cmd`. Nos demais sistemas, use `npm`.

```powershell
npm.cmd ci
npm.cmd run build:server
npm.cmd test
npm.cmd run typecheck:server
```

`build:server` gera o Prisma Client em `server/src/generated/prisma` e compila o backend em `server/dist`. Execute esse comando antes dos testes e da verificação de tipos em uma instalação limpa e quando o schema mudar. A configuração usada nessa geração dispensa `.env`, credenciais e acesso ao banco. Os sourcemaps ficam em `server/dist`.

| Comando | Função |
| --- | --- |
| `npm.cmd test` ou `npm.cmd test -w server` | Executa os arquivos `server/tests/*.test.mjs` com o loader TypeScript do projeto. |
| `npm.cmd run typecheck:server` ou `npm.cmd run typecheck -w server` | Verifica os tipos do backend sem emitir arquivos. |
| `npm.cmd run build:server` ou `npm.cmd run build:local -w server` | Gera o client e compila o backend localmente. |
| `npm.cmd run build -w server` | Fluxo de deploy que gera o client, compila o backend e publica os sourcemaps no Sentry. |
