# Ciclo de vida das fotografias

Cadastro e edição aceitam até 20 fotos JPEG, PNG ou WebP de 5 MiB cada. O navegador envia uma foto por requisição, sequencialmente, e o backend mantém a validação efetiva do conteúdo e das dimensões. O Sharp gera o WebP. O proxy administrativo autoriza a sessão e encaminha o multipart por streaming ao Express, com timeout de 30 segundos. O backend limita o upload a 120 requisições por administrador a cada 15 minutos, incluídas na cota administrativa de 240 requisições por janela. A cota pública permanece em 100 requisições por IP. Consulte [limites de requisição](limites-requisicao.md).

## Contrato administrativo

| Requisição no backend | Uso |
| --- | --- |
| `POST /veiculos/operacoes` | Abre ou recupera uma operação. Envie `id` UUID estável, `tipo` igual a `CADASTRO` ou `EDICAO`, `fotoIds` com os UUIDs das fotos novas e `veiculoId` para edição. O resultado inclui fotos prontas e, após confirmação, a resposta persistida. |
| `GET /veiculos/operacoes/:operacaoId` | Consulta o estado da operação do administrador autenticado. |
| `POST /veiculos/upload-imagens` | Recebe uma parte de arquivo com campo `imagens`. Exige `x-operacao-id` e `x-foto-id`. Devolve `urls` com uma URL. |
| `POST /veiculos` e `PATCH /veiculos/:id` | Exigem `x-operacao-id`. Aceitam a estrutura de dados do veículo anterior. As URLs novas devem corresponder a objetos prontos da operação. IDs preservam fotos já associadas na edição. |

O navegador guarda a chave da operação no armazenamento da aba. Numa nova tentativa, reaproveita fotos prontas e recupera o resultado de uma confirmação anterior. Após recarregar ou autenticar novamente na mesma aba, selecione os mesmos arquivos para retomar uma operação incompleta. O site mantém a chave em memória quando o armazenamento do navegador está bloqueado. Uma confirmação idêntica repete o resultado para a mesma operação. O backend responde `409` se a mesma chave já concluída receber dados diferentes, ou se o upload ainda estiver em processamento. Uma operação incompleta e expirada retorna `410`. Arquivos acima de 5 MiB recebem `413`, com mensagem de tamanho por arquivo. Respostas `413` do ingresso podem indicar limite da requisição.

## Persistência e concorrência

A operação pertence ao administrador e expira em 24 horas para uploads e confirmações ainda pendentes. Operações concluídas conservam o resultado para replay. Cada tentativa tem caminho exclusivo em `Imagens/veiculos/v2/`, registrado antes da escrita. Uma reserva de upload dura cinco minutos. Se expirar, o próximo envio usa novo caminho, e o anterior fica disponível para reconciliação após carência.

O commit associa as fotos e grava a confirmação junto com o veículo e a auditoria. Exclusões lógicas na edição ou na venda registram o descarte na mesma transação. A fila de limpeza usa os registros de objetos no PostgreSQL. O worker revalida o estado, prazo e referências sob lock da linha, grava `EXCLUINDO` e só então chama o Storage. Esse estado bloqueia novas associações. Um trigger também protege as referências do namespace gerenciado, e um índice parcial impede dois uploads ativos para a mesma foto. O Storage só confirma remoções por caminho exato ou por ausência verificada na API autenticada. Resultados ambíguos ficam pendentes com nova tentativa programada. Após a primeira confirmação de exclusão, há uma nova verificação aproximadamente 24 horas depois para cobrir gravações tardias.

As referências legadas permanecem válidas. A migration adiciona a relação opcional e não reclassifica nem remove objetos legados. O inventário legado é somente de leitura e suspende candidatos quando alguma referência incerta pode ser um alias. Candidatos desse inventário exigem revisão manual.

## Relatório e ativação

Em ambiente isolado, com o backend configurado, execute periodicamente o relatório até revisar os resultados. O primeiro comando mostra até 50 objetos gerenciados elegíveis. O segundo lê o diretório legado do bucket e aponta possíveis órfãos com mais de 24 horas.

```sh
npm run imagens:reconciliar -w server
npm run imagens:reconciliar -w server -- --inventario-legado
```

A instalação não inicia nenhum agendamento de exclusão. Para homologar o modo de execução, use banco e bucket descartáveis, confirme que todos os escritores usam a migration e o novo fluxo e execute os testes de concorrência e de falha. Depois, com aprovação para o ambiente alvo, configure `LIMPEZA_IMAGENS_AUTOMATICA=true` e agende externamente o comando abaixo. Planeje o agendamento com base no volume dos relatórios e monitore códigos de saída diferentes de zero. Para interromper, desabilite a variável e suspenda o agendamento.

```sh
npm run imagens:reconciliar -w server -- --executar
```

## Ambiente isolado e checklist

- [ ] Separar PostgreSQL, Supabase Auth, bucket `Imagens`, domínio, credencial interna e lista de administradores de produção. Configurar callback de login para o endereço isolado.
- [ ] Aplicar a migration com uma cópia de dados sintéticos e conferir URLs legadas, listagem, detalhe, navegação e ordenação do POST e do PATCH.
- [ ] Cadastrar, reordenar, trocar a capa, editar e vender veículos com zero, uma e 20 fotos. Verificar IDs de fotos existentes, revisão, previews e carrossel.
- [ ] Testar uma foto de 5 MiB, arquivo acima do limite, MIME enganoso, formato e dimensões inválidos e um lote completo. Medir o limite efetivo por requisição, timeout e memória com o ingresso real de homologação.
- [ ] Interromper upload antes e depois do PUT, perder respostas do upload e do commit, recarregar, expirar sessão, repetir operação e tentar a operação de outro administrador.
- [ ] Rodar concorrência real com duas conexões em associação versus limpeza, edição versus venda e duas confirmações iguais. Conferir uma única criação e auditoria, integridade das referências e preservação de objetos compartilhados.
- [ ] Simular `remove` vazio ou parcial, credencial inválida, timeout, morte do worker e PUT tardio. Conferir relatório, recuperação, confirmação por caminho e ausência de exclusões com o modo desabilitado.

O streaming reduz o buffer no proxy da aplicação. Uma regra de payload na hospedagem pode bloquear uma foto de 5 MiB antes de chegar ao proxy. O transporte definitivo fica condicionado a uma medição em homologação. Se necessário, avaliar upload direto autenticado ao Express ou uma área privada de entrada no Storage, mantendo validação e otimização no backend.

## Teste de concorrência reproduzível

Crie um PostgreSQL descartável de loopback, com banco exclusivo cujo nome comece por `moveo_integracao_` e com permissão para criar schemas. Execute o build local do backend, passe a URL descartável como `MOVEO_INTEGRATION_DATABASE_URL` e execute `node --test server/tests/integracao-postgres.mjs` na raiz. O teste aplica as migrations SQL em um schema de nome aleatório, grava registros sintéticos, usa dois clientes Prisma, simula as respostas do Storage e remove somente o schema que criou.

## Sequência de publicação e rollback

1. Compare o commit candidato com as referências atualizadas de `develop` e `main`. Identifique mudanças concorrentes e a branch que alimenta a hospedagem antes de preparar a publicação.
2. Faça backup verificável do PostgreSQL e retenha uma cópia do Storage no mesmo ponto lógico. Registre os identificadores do release anterior e verifique o procedimento de restauração em ambiente isolado.
3. Valide as variáveis do frontend e do backend, em especial a mesma credencial interna em ambos, os callbacks de Auth, a origem pública do Storage e `LIMPEZA_IMAGENS_AUTOMATICA` desabilitada. Em homologação, confirme upload de uma foto de 5 MiB pelo mesmo ingresso da publicação. Registre status HTTP, serviço que respondeu, duração e limite do plano. Se o ingresso rejeitar a foto, valide outro transporte antes de liberar a administração.
4. Pause as mutações administrativas e qualquer rotina de exclusão. Aplique as migrations em ordem e confira o status. Publique frontend e backend como um par. O backend novo exige o identificador de operação e o frontend novo usa rotas que faltam no backend anterior. A API pública mantém seu formato.
5. Valide login, cadastro, edição, venda e imagens da listagem e dos detalhes em homologação. Reabra as mutações depois de confirmar o par e revisar apenas o modo de relatório.
6. Em rollback, desative a reconciliação e pause as mutações administrativas. Reponha frontend e backend do mesmo release e preserve a migration aditiva. Confirme a compatibilidade com os objetos gerenciados antes de reabrir escritas. Mantenha a administração bloqueada se a versão anterior puder usar a limpeza antiga sobre dados novos. Se houver corrupção, restaure PostgreSQL e Storage de snapshots consistentes e avalie as escritas posteriores ao backup.
7. Trate a ativação futura da exclusão como mudança separada. Revise os relatórios, valide os cenários concorrentes e ambíguos e faça uma primeira execução limitada no ambiente autorizado.
