# Configuração do banco e segurança

Este guia descreve os arquivos SQL e o cliente presentes no repositório em
22/10/2026. Não confirma toda a configuração do ambiente remoto.
A responsável informou execução da migração de capas em 22/10/2026;
o assistente não executou SQL remoto e não validou escritas autenticadas reais.

## 1. Confirmar a configuração pública

`js/config.js` já possui URL do Supabase, chave Publishable, nome do bucket
`toys_images` e número comercial do WhatsApp. Confirme se correspondem ao
ambiente pretendido. O cliente também aceita uma chave `anon` legada; a chave
`service_role` nunca deve entrar no front-end.

`isSupabaseConfigured()` verifica somente o formato da URL e da chave. Não
consulta o projeto, não verifica RLS e não confirma o perfil da usuária.

## 2. Preparar o schema

Para um projeto novo, o arquivo [schema.sql](schema.sql) reúne a preparação:

1. No SQL Editor do projeto correto, revise e execute o arquivo completo.
2. Confirme as tabelas `profiles`, `gift_lists` e `gift_items` com RLS ativada.
3. Confirme `is_seller()`, `get_public_gift_list(text)` e
   `get_public_gift_items(text)`, seus privilégios e as políticas criadas.
4. No Storage, confirme o bucket público `toys_images`, limite de
   10 MiB (10.485.760 bytes) e tipos JPEG, PNG e WebP.

O script usa `create table if not exists`: não remove registros, mas também
não atualiza automaticamente a estrutura de tabelas antigas. Ele substitui
funções, recria os gatilhos e políticas com os nomes definidos no arquivo,
redefine privilégios e atualiza a configuração do bucket existente. Portanto,
reexecutá-lo não equivale a apenas conferir o banco.

Os comandos de privilégios sobre `storage.objects` atingem a tabela
compartilhada do Storage, embora as políticas criadas filtrem `toys_images` e
o prefixo `gift-lists/`. Revise esse alcance antes de executar o script em um
projeto que tenha outros buckets ou aplicações.

### Bases antigas e image_path

Se `gift_items` já existe sem `image_path`, a migração
[002_add_image_path.sql](002_add_image_path.sql) adiciona a coluna quando
ausente. O schema atual já a inclui para instalações novas; nesses casos, a
migração não é necessária para criar a coluna.

A migração permite `NULL` e não preenche fotos antigas. O schema de uma tabela
nova exige `image_path NOT NULL`. Nos registros antigos sem caminho, o cliente
não tenta apagar a foto: `removeToyImage()` retorna sem operação quando o
caminho está vazio. Excluir esses registros pode deixar arquivos no bucket.

### Bases existentes e capa da lista

Antes de publicar a versão com capas, execute no SQL Editor do projeto correto
[`003_add_list_cover.sql`](003_add_list_cover.sql). O script adiciona, quando
ausentes, `cover_image_url text` e `cover_image_path text` a `gift_lists`.
Ambas permitem `NULL`, preservando listas e brinquedos existentes. Não altera
RPCs, políticas RLS, privilégios nem configuração de buckets.

A responsável informou execução bem-sucedida em 22/10/2026. Ainda é necessário
testar uma capa com login de vendedora no ambiente real. Para um projeto novo,
o `schema.sql` já inclui as duas colunas.

As fotos de capa reutilizam `toys_images` e o prefixo `gift-lists/ID/UUID.ext`.
Não é necessário criar bucket ou liberar novas permissões. A URL pública fica
em `cover_image_url`; o caminho de remoção fica em `cover_image_path`.
As RPCs públicas continuam retornando somente os campos originais do catálogo.

O navegador gera o UUID da lista antes do upload e faz o insert após receber
a URL e o caminho. Se a gravação falhar, tenta limpar o novo upload; se a troca
ou remoção for salva, tenta apagar a capa antiga. Excluir a lista também limpa
o caminho retornado pela exclusão. Erros de limpeza são apresentados à usuária.

## 3. Criar a primeira vendedora

1. Em Authentication, crie uma usuária com e-mail e senha controlados pela loja.
2. Copie o UUID dessa usuária.
3. Insira o perfil abaixo no SQL Editor, substituindo o UUID:

```sql
insert into public.profiles (id, role)
values ('COLE-O-UUID-DA-USUARIA-AQUI', 'seller');
```

Esse exemplo pressupõe que o perfil ainda não existe. O schema não cria
usuárias nem perfis automaticamente. A função `is_seller()` consulta
`profiles` pelo `auth.uid()` e exige `role = 'seller'`.

O front-end verifica a sessão para abrir a administração; a autorização das
operações depende das políticas do banco. Uma sessão válida, sozinha, não
concede acesso administrativo. Pelo SQL atual, todas as vendedoras autorizadas
podem gerenciar todas as listas e itens; não há separação por proprietária.

## 4. Leitura pública

Convidados não recebem privilégios diretos nas tabelas administrativas. As duas
RPCs aceitam `p_list_slug` e filtram por `is_published = true`:

| RPC | Campos retornados |
| --- | --- |
| `get_public_gift_list` | `id`, `child_name`, `event_date` |
| `get_public_gift_items` | `id`, `title`, `price`, `image_url`, `status` |

O slug é gerado a partir de UUID sem hífens, com 32 caracteres hexadecimais.
O link é `lista.html?lista=SLUG`. A consulta pública de itens inclui disponíveis
e comprados, em ordem de criação crescente. Listas novas são publicadas por
padrão; não há controle de publicação na interface administrativa.

O bucket público permite acesso às fotos por URL. As políticas de gestão dos
objetos exigem vendedora autorizada, bucket `toys_images` e primeiro segmento
`gift-lists`. Elas não verificam se o segundo segmento corresponde a uma lista
existente; essa associação é montada pelo cliente.

## 5. Fluxo de fotos implementado

Cada upload recebe nome único, sem sobrescrever arquivos existentes:

```text
gift-lists/ID-DA-LISTA/UUID-DO-ARQUIVO.jpg
gift-lists/ID-DA-LISTA/UUID-DO-ARQUIVO.png
gift-lists/ID-DA-LISTA/UUID-DO-ARQUIVO.webp
```

A extensão depende do MIME do arquivo enviado. A otimização no navegador gera
JPEG; PNG e WebP podem ser mantidos quando não precisam de conversão. O limite
de origem é 15 MiB; imagens acima de 1.600 px no lado maior, acima de 5 MiB ou
fora dos três MIME aceitos passam por tentativa de conversão com qualidade
0,82. A saída otimizada não pode exceder 10 MiB. Falhas limpam a seleção.

O serviço envia a foto e retorna URL pública e caminho. A página grava esses
valores no item; se o insert falhar, tenta remover a foto enviada. Se essa
limpeza compensatória também falhar, o detalhe é registrado no console, e a
interface informa o erro de cadastro.

Para excluir um brinquedo, o cliente remove o registro e depois tenta apagar
a foto por `image_path`. Para excluir uma lista, consulta os caminhos, exclui
a lista (com cascata dos itens no banco) e tenta limpar as fotos consultadas.
Falhas nessa limpeza são informadas na interface. Banco e Storage não são
alterados em uma transação única.

A edição pelo lápis dos brinquedos usa as colunas existentes de `gift_items`,
sem SQL adicional. Atualiza título e preço (inclusive zero ou ausência),
preservando status e vínculo com a lista. Quando há troca de foto, envia a nova,
grava URL/caminho e só então tenta apagar a anterior. Se a gravação falhar,
tenta apagar o novo upload e mantém a edição preenchida. Cancelar o diálogo
descarta somente a seleção local. Capa e edição de brinquedo validam a assinatura
JPEG/PNG/WebP e permitem o original válido como fallback de otimização; o
cadastro em lote mantém seu comportamento anterior de recusar a foto afetada.

## 6. Validação pendente no ambiente real

O cadastro em lote aceita UUID fornecido pelo cliente na coluna `gift_items.id`
já existente. Ele é persistido no rascunho IndexedDB para recuperar envios sem
duplicação. Não há tabela de rascunhos nem nova migração/permissão. Antes de
reenviar, consulta itens confirmados; respostas incertas preservam a foto até
conferir o resultado, em vez de remover uma imagem possivelmente publicada.
O limite de três envios simultâneos permanece. Uploads e gravações interrompidos
não formam uma transação única entre navegador, banco e Storage.

- Entrar com uma vendedora cadastrada e confirmar criação, leitura, mudança
  de status e exclusões pela administração.
- Confirmar bloqueio de operações administrativas e uploads para anônimos e
  para contas autenticadas sem perfil `seller`.
- Abrir um link público sem sessão e confirmar acesso pelas RPCs, incluindo
  itens comprados, sem leitura direta das tabelas.
- Conferir bucket, tipos e limite de arquivos; testar upload, falha de cadastro
  e remoção de fotos por caminho.
- Confirmar a presença de `image_path` e avaliar registros legados sem caminho.
- Testar edição de nome/preço, troca de foto, cancelamento e falhas de gravação
  com uma vendedora real; os testes locais dessa edição usam serviços simulados.
- Testar criação com/sem capa, leitura em outro aparelho, troca, remoção e
  exclusão da lista; confirmar as duas colunas de capa e a limpeza do Storage.
- Confirmar o número comercial e a abertura do WhatsApp para itens disponíveis.

Essas verificações são pendências; a leitura dos arquivos locais não comprova
o estado remoto nem a execução bem-sucedida desses fluxos.
