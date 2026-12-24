# Limites de requisição (#134)

## Política

| Cota | Identidade | Requisições por 15 minutos |
| --- | --- | ---: |
| Pública e credenciais ausentes/inválidas | IP do Express | 100 |
| Administrativa (inclui uploads) | ID do administrador autenticado | 240 |
| Upload de imagens (adicional) | ID do administrador autenticado | 120 |

A credencial interna deve passar por verificação de assinatura,
emissor, audiência, expiração e lista de administradores.

Não use um e-mail, IP encaminhado pelo navegador ou ID de
administrador fornecido em cabeçalho como prova de identidade.

O upload continua protegido por autorização e pelo limitador
antes do Multer.

O login via Supabase/Auth permanece fora dessas cotas do Express;
não foi alterado.

## Justificativa e validação sintética

Um cadastro ou edição completo com 20 novas fotos exige uma
abertura de operação, 20 uploads e uma confirmação
(22 requisições, sem contar navegação, outras consultas ou
novas tentativas).

A política anterior permitia três lotes completos e bloqueava
o 61º upload. Além disso, a cota HTTP de 100 incluía toda a
atividade pública e administrativa por IP.

A referência inicial proposta é cinco operações de 20 fotos
na mesma janela, mais 20 tentativas adicionais de upload.

A carga usa 130 requisições administrativas, incluindo
120 uploads, e sobra margem para consultas e confirmações
adicionais.

É uma hipótese de capacidade, não uma medição de demanda
real da loja.

Não aumente o limite de 5 MiB nem o número de 20 fotos por
veículo.

O teste HTTP local usa Express e JWTs sintéticos em loopback,
sem banco, Storage ou arquivos reais.

Ele compara a política antiga, cobre o novo volume, a
separação de administradores e visitantes no mesmo IP,
bloqueio 429 e credenciais não autorizadas.

Os testes de cadastro/auditoria também verificam a mensagem
de erro no formulário e a propagação dos cabeçalhos pelo proxy.

## Validação local

```sh
npm run test -w server
npm run build:local -w server
npm run typecheck -w server
npm run lint -w client
npm exec -w client -- tsc --noEmit
```

## Homologação pendente (StayCloud e Render)

- [ ] Usar frontend, backend, Auth, banco e Storage isolados;
      não testar carga com registros ou credenciais reais.
- [ ] Confirmar a contagem de saltos e o comportamento de
      `trust proxy = 1` no ingresso do Render.
- [ ] Verificar se o provedor substitui ou normaliza
      `X-Forwarded-For` fornecido externamente e se o IP visto
      pelo Express corresponde à topologia. Não confiar em
      cabeçalhos arbitrários.
- [ ] Executar cinco cadastros/edições consecutivos com até
      20 novas fotos por veículo.
- [ ] Medir latência, contagem, status HTTP e retomada com
      reenvios.
- [ ] Atingir a cota de teste e confirmar 429, cabeçalho
      Retry-After, mensagem visível e operação preservada.
- [ ] Confirmar que outro administrador e consultas públicas
      não são indevidamente bloqueados.
- [ ] Registrar se há limites adicionais de payload, timeout,
      memória ou requisições na hospedagem.
- [ ] Validar arquivos reais de 5 MiB em conjunto com a #135.
- [ ] Ajustar as cotas com base nos resultados e registrar
      o número de instâncias.

## Limitações

Os stores padrão são locais a cada processo e reiniciam
junto dele.

Múltiplas réplicas requerem avaliar um store compartilhado
e limites do ingresso para uma cota global consistente.

Não desabilitar os limitadores.

Rate limiting não equivale a um limite de uploads simultâneos.

O cliente segue com envio sequencial, mas concorrência,
throughput e capacidade de memória da hospedagem ainda
precisam ser avaliados separadamente.