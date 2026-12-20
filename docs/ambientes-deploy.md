# Ambientes de deploy (#133)

## 1. Objetivo

Padronizar a configuração dos ambientes do Moveo Motors, evitando dependências de variáveis específicas de provedores de hospedagem.

A configuração distingue dois conceitos:

- `NODE_ENV`: modo técnico de execução da aplicação.
- `NEXT_PUBLIC_DEPLOY_ENV`: finalidade do ambiente em que a aplicação está disponibilizada.

Dessa forma, StayCloud, Vercel e outros provedores podem executar ambientes de homologação ou produção sem exigir alterações no código-fonte.

Um build local do Next.js também utiliza `NODE_ENV=production`, independentemente da finalidade do ambiente.

## 2. Matriz de ambientes

Os domínios apresentados abaixo são ilustrativos e devem ser substituídos pelos endereços reais do projeto.

| Variável | Desenvolvimento | Homologação | Produção |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_DEPLOY_ENV` | `development` | `staging` | `production` |
| `NODE_ENV` (frontend) | `development` ou `production`, conforme o comando | `production` | `production` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://preview.example.com` | `https://www.example.com` |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | `https://api-preview.example.com` | `https://api.example.com` |
| `API_URL` | `http://localhost:3001` | URL acessível pelo servidor Next.js | URL acessível pelo servidor Next.js |
| `BACKEND_INTERNAL_URL` | `http://localhost:3001` | Endpoint Express acessível pelo Next.js | Endpoint Express acessível pelo Next.js |
| `NODE_ENV` (backend) | `development` | `production` | `production` |
| `FRONTEND_URL` | `http://localhost:3000` | `https://preview.example.com` | `https://www.example.com` |
| `PORT` | `3001` | Fornecida pelo Render | Fornecida pelo Render |
| `NEXT_PUBLIC_SUPABASE_URL` | Projeto local ou isolado | Projeto de teste | Projeto de produção |
| `NEXT_PUBLIC_IMAGE_STORAGE_URL` | Opcional | Origem HTTPS | Origem HTTPS |
| `MOVEO_LOCAL_IMAGE_OPTIMIZER` | Opcional, durante `next dev` | Ausente | Ausente |

As demais variáveis de ambiente estão documentadas no [README principal](../README.md).

### 2.1. Comportamento esperado

| Comportamento | Desenvolvimento | Homologação | Produção |
| --- | --- | --- | --- |
| Indexação de páginas públicas | Não | Não | Sim |
| Indexação de páginas administrativas | Não | Não | Não |
| Sitemap público | Vazio | Vazio | Disponível |
| HTTPS obrigatório nas URLs públicas | Não | Sim | Sim |
| Fallback para localhost | Sim | Não | Não |
| Dependência de variáveis da Vercel | Não | Não | Não |

## 3. Configuração local

### 3.1. Frontend

Arquivo `client/.env.local`:

```env
NEXT_PUBLIC_DEPLOY_ENV=development
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3001
API_URL=http://localhost:3001
BACKEND_INTERNAL_URL=http://localhost:3001
```

As demais variáveis de autenticação, armazenamento e administração devem ser configuradas conforme o README principal.

### 3.2. Backend

Arquivo `server/.env`:

```env
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:3000
```

Configure também as variáveis de conexão com o PostgreSQL, Supabase e autenticação interna.

### 3.3. Execução

Na raiz do projeto, execute o backend:

```sh
npm run dev:server
```

Em outro terminal, execute o frontend:

```sh
npm run dev:client
```

Endereços locais:

- Frontend: http://localhost:3000
- Backend: http://localhost:3001

## 4. Configuração do frontend — StayCloud

Configure as variáveis de ambiente de acordo com a finalidade do deploy.

Exemplo para produção:

```env
NEXT_PUBLIC_DEPLOY_ENV=production
NEXT_PUBLIC_SITE_URL=https://www.example.com
NEXT_PUBLIC_API_URL=https://api.example.com
API_URL=https://api.example.com
BACKEND_INTERNAL_URL=https://api.example.com
```

### 4.1. Orientações

- Utilize o domínio público definitivo da loja em `NEXT_PUBLIC_SITE_URL`.
- Configure as URLs do backend, Supabase e Storage conforme o ambiente.
- Mantenha as credenciais administrativas exclusivamente nas variáveis de servidor.
- Não utilize endereços temporários de hospedagem como URL canônica de produção.
- Não dependa de `VERCEL_ENV`, `VERCEL_URL` ou `VERCEL_BRANCH_URL`.

As variáveis `NEXT_PUBLIC_*` são incorporadas ao JavaScript durante o build. Portanto, alterações nessas variáveis exigem um novo build e deploy.

### 4.2. Content Security Policy (CSP)

A CSP permanece configurada em modo `Report-Only`.

As origens da API, do Supabase e do Storage são determinadas pelas variáveis de ambiente durante o build.

Não devem ser adicionadas origens genéricas ou wildcards apenas para contornar erros de configuração.

### 4.3. Autenticação

Configure as URLs de redirecionamento no Supabase Auth para cada ambiente utilizado.

Exemplos:

```text
http://localhost:3000/auth/callback
https://preview.example.com/auth/callback
https://www.example.com/auth/callback
```

Verifique se a configuração também permite os parâmetros de consulta utilizados pelo fluxo de autenticação.

O login administrativo deve utilizar a origem correspondente ao frontend acessado pelo usuário.

## 5. Configuração do backend — Render

Exemplo para produção:

```env
NODE_ENV=production
FRONTEND_URL=https://www.example.com
```

O valor de `PORT` deve ser fornecido pelo Render.

### 5.1. CORS

A variável `FRONTEND_URL` determina quais origens estão autorizadas pela política CORS do Express.

Quando necessário, mais de uma origem pode ser configurada, utilizando vírgulas como separadores:

```env
FRONTEND_URL=https://www.example.com,https://preview.example.com
```

A configuração:

- Normaliza as origens informadas.
- Remove origens duplicadas.
- Rejeita URLs inválidas.
- Rejeita wildcards.
- Exige HTTPS quando `NODE_ENV=production`.

A ausência de `FRONTEND_URL` em produção impede a inicialização do backend.

Sempre que possível, utilize backends separados para homologação e produção.

### 5.2. Autenticação interna

A variável `INTERNAL_AUTH_SECRET` deve possuir o mesmo valor no frontend e no backend pertencentes ao mesmo ambiente.

Não compartilhe os segredos de produção com ambientes de desenvolvimento ou homologação.

### 5.3. Monitoramento

A instrumentação do Sentry segue o valor de `NODE_ENV`, que representa o modo técnico de execução.

O comando de deploy do backend inclui a publicação de sourcemaps, enquanto o build local não realiza esse envio.

## 6. Homologação

O ambiente de homologação permite validar alterações antes de disponibilizá-las em produção.

Exemplo de configuração do frontend:

```env
NEXT_PUBLIC_DEPLOY_ENV=staging
NEXT_PUBLIC_SITE_URL=https://preview.example.com
NEXT_PUBLIC_API_URL=https://api-preview.example.com
API_URL=https://api-preview.example.com
BACKEND_INTERNAL_URL=https://api-preview.example.com
```

Recomenda-se:

- Utilizar um banco de dados separado.
- Utilizar um projeto Supabase de teste.
- Utilizar credenciais próprias do ambiente.
- Não disponibilizar um sitemap público.
- Configurar diretivas `noindex`.
- Proteger o ambiente com controle de acesso quando necessário.

A homologação pode ser hospedada na Vercel, StayCloud ou em outro provedor.

## 7. SEO e indexação

A indexação das páginas públicas é determinada pela variável `NEXT_PUBLIC_DEPLOY_ENV`.

### Desenvolvimento e homologação

- As páginas devem sinalizar que não devem ser indexadas.
- O sitemap não deve disponibilizar URLs públicas.
- O ambiente deve utilizar controle de acesso quando precisar ser privado.

### Produção

- As páginas públicas devem permitir indexação.
- O sitemap deve utilizar o domínio canônico da loja.
- As rotas administrativas e de autenticação devem sinalizar que não devem ser indexadas.
- Nenhuma rota administrativa deve aparecer no sitemap.

O controle de indexação utiliza metadados, cabeçalhos HTTP e configurações de rastreamento.

As diretivas `noindex` e `robots.txt` possuem responsabilidades diferentes. Bloquear o rastreamento pode impedir que o buscador leia a diretiva `noindex`.

Esses mecanismos não substituem autenticação ou autorização e não garantem a remoção imediata de URLs anteriormente indexadas.

## 8. Otimização de imagens

As origens das imagens são determinadas pelas variáveis:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_IMAGE_STORAGE_URL`

O carregamento remoto deve permanecer restrito aos caminhos autorizados do Storage.

Para testar o otimizador do Next.js com Storage em loopback, durante o desenvolvimento local, pode-se utilizar:

```env
MOVEO_LOCAL_IMAGE_OPTIMIZER=true
```

Essa opção não deve ser habilitada nos ambientes de homologação ou produção.

## 9. Segurança das variáveis de ambiente

- Não versionar arquivos `.env` contendo credenciais.
- Não incluir segredos em variáveis com o prefixo `NEXT_PUBLIC_`.
- Não compartilhar credenciais entre ambientes.
- Manter chaves privilegiadas do Supabase exclusivamente no backend.
- Utilizar HTTPS nas origens públicas dos ambientes hospedados.
- Aplicar migrations inicialmente em bancos isolados.
- Não utilizar dados reais de produção em testes automatizados.

As variáveis `API_URL` e `BACKEND_INTERNAL_URL` podem apontar para endereços de rede privada, desde que sejam acessíveis pelo servidor Next.js.

O navegador deve utilizar `NEXT_PUBLIC_API_URL` para acessar diretamente o backend.

## 10. Validação

Utilize a versão do Node.js recomendada no README principal.

Na raiz do projeto, execute:

```sh
npm ci
npm run build:server
npm test
npm run typecheck:server
npm exec -w client -- tsc --noEmit
npm run lint -w client
npm run build:client
```

Para validar a aplicação compilada, execute em terminais separados:

```sh
npm run start:client
```

```sh
npm run start -w server
```

Repita a validação utilizando as configurações de desenvolvimento, homologação e produção em ambientes isolados.

### 10.1. Checklist por ambiente

- [ ] Frontend compila corretamente.
- [ ] Backend compila corretamente.
- [ ] Aplicação inicia com a configuração esperada.
- [ ] Landing page carrega corretamente.
- [ ] Estoque de veículos carrega corretamente.
- [ ] Página de detalhes dos veículos funciona.
- [ ] Imagens do Storage são carregadas corretamente.
- [ ] Origens autorizadas recebem o cabeçalho `Access-Control-Allow-Origin`.
- [ ] Origens não autorizadas não recebem permissão CORS.
- [ ] Cabeçalhos de segurança correspondem ao ambiente.
- [ ] Não existem erros inesperados relacionados à CSP.
- [ ] `/robots.txt` corresponde à estratégia de rastreamento.
- [ ] `/sitemap.xml` corresponde à finalidade do ambiente.
- [ ] Metadados de indexação estão corretos.
- [ ] URLs canônicas utilizam o domínio correto.
- [ ] Rotas administrativas não aparecem no sitemap.
- [ ] Login administrativo funciona no domínio correspondente.
- [ ] Nenhum segredo é exposto ao navegador.
- [ ] Testes automatizados são aprovados.

## 11. Referências

- [Issue #133 — Revisar configurações de ambiente para StayCloud e Render](https://github.com/Marcenero/site-moveo-motors/issues/133)
- [README do projeto](../README.md)