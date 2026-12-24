<p align="center">
  <img src="./client/public/Moveo-motors3.png" alt="Logo da Moveo Motors" width="500" />
</p>

<h1 align="center">Moveo Motors</h1>

<p align="center">
  Plataforma web para apresentação de veículos seminovos e gerenciamento do estoque da Moveo Motors.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" />
</p>

> **Status:** branch de desenvolvimento e integração. As funcionalidades descritas abaixo correspondem ao código da `develop` e podem ainda não estar disponíveis em produção.

## Sobre o projeto

A **Moveo Motors** reúne um site institucional, um catálogo de veículos seminovos e um painel administrativo para a gestão do estoque da loja.

O projeto utiliza um monorepositório com frontend Next.js e API Express. O PostgreSQL armazena os dados dos veículos, imagens, vendas, operações de upload e auditoria. A autenticação administrativa e o armazenamento dos arquivos de imagens utilizam serviços do Supabase.

## Tecnologias

| Camada | Tecnologias e serviços |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript e Tailwind CSS 4 |
| Interface | Lucide, React Icons, Tabler Icons, dnd-kit, Lenis e OverlayScrollbars |
| Backend | Node.js, Express 5, TypeScript e Zod |
| Banco de dados | PostgreSQL (Supabase), Prisma ORM 7 e adapter PostgreSQL |
| Autenticação | Supabase Auth, magic link por e-mail e sessão SSR |
| Armazenamento de imagens | Supabase Storage, Multer e Sharp |
| Mapas | Leaflet, React Leaflet e OpenStreetMap |
| Monitoramento | Sentry e logs estruturados |
| Infraestrutura | Frontend com configuração para StayCloud ou Vercel; backend com deploy independente, incluindo Render |
| Qualidade | Testes automatizados com Node.js, TypeScript, ESLint e Prettier |

## Funcionalidades

### Site público

- Página inicial com apresentação da loja e veículos em destaque.
- Estoque com pesquisa, filtros e ordenação dos anúncios.
- Estados de carregamento, estoque vazio e catálogo indisponível.
- Carrossel de fotos dos veículos no catálogo, acionado por hover em dispositivos compatíveis e respeitando a preferência por movimento reduzido.
- Páginas individuais de veículos, com galeria de imagens, informações detalhadas e botão para copiar o link do anúncio.
- Páginas institucionais de Serviços, Sobre Nós, Privacidade e Termos.
- Página Sobre Nós reformulada, com apresentação da empresa, missão, valores e canais de atendimento.
- Navbar retrátil durante a rolagem, rolagem suave com Lenis e barra de rolagem personalizada com OverlayScrollbars em dispositivos compatíveis.
- Interface responsiva, com componentes de mapa e recursos de contato.
- Metadados de compartilhamento (Open Graph e Twitter Cards), sitemap, URLs canônicas e `robots.txt`, condicionados ao ambiente quando aplicável.

Os links comerciais sem dados confirmados são mantidos em preparação. A página Sobre Nós utiliza o arquivo `client/src/lib/contato.ts` para organizar os canais de contato; a migração dos demais componentes para essa configuração ainda está em andamento.

### Painel administrativo

- Login por magic link enviado por e-mail, utilizando Supabase Auth.
- Restrição do acesso a administradores autorizados.
- Dashboard com quantidade de veículos disponíveis e indicadores de vendas dos últimos 45 dias.
- Cadastro e edição de veículos e de suas características.
- Upload, visualização, remoção e reordenação das fotografias, com a primeira imagem utilizada como capa.
- Envio de até 20 fotos por veículo, em JPEG, PNG ou WebP, de até 5 MiB por arquivo, com validação e conversão para WebP no backend.
- Retomada de operações de upload e confirmação, com reaproveitamento de fotos já enviadas e proteção contra duplicação de operações concluídas.
- Registro da venda e remoção do veículo do estoque.
- Histórico de auditoria das ações administrativas.
- Reconciliação de imagens descartadas, com modo de relatório e execução controlada.

O limite de 5 MiB também depende do ingresso HTTP da hospedagem. A rotina de exclusão automatizada não é ativada por padrão; a liberação depende de homologação e agendamento externo.

### Segurança e observabilidade

- Validação de sessão e autorização no Next.js e nas rotas administrativas do Express.
- Autenticação da comunicação administrativa entre servidores por JWT interno de curta duração.
- Lista de e-mails autorizados via `ADMIN_EMAILS`.
- Validação de entradas, arquivos, dimensões de imagens e limites de requisições.
- CORS com origens explícitas, cabeçalhos de segurança e CSP em modo Report-Only.
- Logs estruturados, registros de auditoria e instrumentação do Sentry.
- Endpoint `GET /health` para verificar a disponibilidade da API e do banco de dados.
- Separação da configuração de desenvolvimento, homologação e produção.

## Arquitetura

```text
Visitantes e administradores
            |
            v
       Next.js
       |     |
       |     +--> Supabase Auth (magic link e sessão)
       |
       +--> API Express
                 |     |
                 |     +--> Supabase Storage (arquivos de imagens)
                 |
                 +--> Prisma ORM --> PostgreSQL
                                     (veículos, referências de imagens,
                                      vendas, operações e auditoria)
```

O navegador consome os dados públicos pela API. As operações administrativas passam pelo Next.js, que verifica a sessão e encaminha chamadas autorizadas ao Express. O backend mantém o acesso ao banco de dados e as credenciais privilegiadas de Storage.

## Estrutura do repositório

```text
site-moveo-motors/
├── client/
│   ├── public/                    # Identidade visual e recursos estáticos
│   └── src/
│       ├── app/                   # Páginas, layouts, metadata e rotas Next.js
│       │   ├── admin/             # Painel administrativo
│       │   ├── api/admin/         # Proxy de operações administrativas
│       │   ├── auth/              # Callback de autenticação
│       │   ├── estoque/           # Catálogo e detalhes dos veículos
│       │   ├── sobre/             # Página institucional e contatos
│       │   ├── servicos/
│       │   ├── privacidade/
│       │   └── termos/
│       ├── components/            # Componentes da interface
│       ├── lib/                   # Autenticação, configuração e utilitários
│       └── types/
├── server/
│   ├── prisma/                    # Schema e migrations versionadas
│   ├── src/
│   │   ├── routes/                # Rotas Express
│   │   ├── middlewares/           # Autorização e upload
│   │   ├── schemas/               # Validação de dados
│   │   └── services/              # Lógica de negócio e integrações
│   ├── tests/                     # Testes do backend e regressões
│   └── docs/                      # Documentação técnica do backend
├── docs/                          # Documentação de deploy
├── package.json                   # Workspaces e scripts npm
└── package-lock.json
```

## Cookies e privacidade

O visitante pode aceitar ou rejeitar cookies opcionais e revisar suas preferências pelo rodapé. O Google Analytics 4 e o Meta Pixel somente são carregados com consentimento e identificadores válidos configurados. A presença dessas integrações no código não significa que estejam ativas em produção.

## Desenvolvimento

Use Node.js 22.18 ou posterior da linha 22, com npm. Execute os comandos na raiz. No Windows, use `npm.cmd` nos mesmos comandos.

```sh
npm ci
npm run build:server
npm test
npm run typecheck:server
npm exec -w client -- next typegen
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

## Ambientes e publicação

A variável `NODE_ENV` representa o modo técnico de execução. Já `NEXT_PUBLIC_DEPLOY_ENV` define a finalidade do deploy.

| Ambiente | `NEXT_PUBLIC_DEPLOY_ENV` | Indexação pública prevista |
| --- | --- | --- |
| Desenvolvimento | `development` | Não |
| Homologação | `staging` | Não |
| Produção | `production` | Sim, exceto rotas restritas |

Em produção, o site deve utilizar seu domínio canônico definitivo, URLs públicas HTTPS e origens CORS autorizadas. As credenciais, callbacks e configurações de banco e Storage devem ser isolados por ambiente. Os callbacks do Supabase Auth devem corresponder aos endereços do frontend, com a rota `/auth/callback`.

A configuração do deploy é independente do provedor. O roteiro contempla frontend em StayCloud ou Vercel e API Express em Render. Os comandos de build e as variáveis devem ser configurados para o ambiente real de publicação.

**Atenção:** no estado atual da `develop`, a página `/sobre` ainda define `noindex` e `nofollow` explicitamente. Antes de publicar a nova página institucional, revise esse bloqueio e o título temporário da versão alternativa para que os metadados sigam a configuração do ambiente. A diretiva de indexação não substitui controle de acesso.


## Documentação técnica

- [Testes automatizados de frontend e E2E](docs/testes-automatizados.md)

- [Integração contínua e diagnóstico de falhas](docs/integracao-continua.md)
- [Matriz de ambientes, deploy e homologação](docs/ambientes-deploy.md)
- [Build e testes locais](server/docs/desenvolvimento-local.md)
- [Segurança do banco de dados, autenticação e Storage](server/docs/seguranca-banco-de-dados.md)
- [Ciclo de vida, reconciliação e homologação das imagens](server/docs/imagens-veiculos.md)

## Fluxo de desenvolvimento

- `develop`: integração das funcionalidades e preparação de releases.
- `main`: branch principal do repositório. A versão publicada depende da configuração da hospedagem.
- As alterações devem ser revisadas e testadas antes da integração e da publicação.
- O acompanhamento de correções e melhorias é realizado pelas [issues do GitHub](https://github.com/Marcenero/site-moveo-motors/issues).

## Autores

- [@Marcenero](https://github.com/Marcenero)
- [@pedruxo](https://github.com/pedruxo)

## Licença

Distribuído sob a licença MIT. Consulte [LICENSE](LICENSE).