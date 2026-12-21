> Cópia de avaliação visual de 21/12/2026. Consulte [VISUAL-NOVO.md](VISUAL-NOVO.md)
> para a camada visual, execução local e validação. Os fluxos abaixo foram preservados;
> os levantamentos anteriores são históricos. O Supabase continua compartilhado.

# Mapa do projeto — Lista de Presentes Happy Kids

Na cópia experimental, a camada visual está em `css/visual-test.css` e o novo
`js/ui/interaction-feedback.js` centraliza modalidade de entrada e carregamento.
Os cabeçalhos são neutros. A logo pública é centralizada e tem mais respiro no
topo. O catálogo oferece somente ordenação por preço e disponibilidade, sem busca
ou faixas de valor, e inicia no menor preço. Não há novas chamadas ao banco.
A galeria usa a ordem escolhida e mantém todos os presentes navegáveis, inclusive
os que não aparecem na grade filtrada. Transições de conteúdo e menus respeitam
teclado e movimento reduzido.
São 19 módulos JavaScript; as três páginas receberam somente integração de UI e
atributos de acessibilidade. Serviços, SQL, configuração e persistência de
rascunhos preservam os arquivos originais. Consulte os testes e tempos atuais
em [VISUAL-NOVO.md](VISUAL-NOVO.md).

Referência do código local atualizada em **27/10/2026**, para continuidade do
trabalho. Este documento descreve a implementação; o [AGENTS.md](AGENTS.md)
estabelece as regras e os requisitos. Diferenças registradas aqui não autorizam
alterações no produto. Atualize este mapa quando os fluxos ou arquivos mudarem.

## Produto e stack

A loja cria listas de aniversário, cadastra brinquedos e compartilha um link
com convidados. O catálogo permite visualizar fotos e iniciar conversa com a
loja pelo WhatsApp. A venda é confirmada pela vendedora, que altera o status
manualmente; não há reserva ou pagamento automatizado no código.

O projeto usa HTML5, CSS puro e JavaScript ES6+ com `type="module"`. O SDK
Supabase JS v2 é carregado por jsDelivr; as fontes Fredoka e Nunito vêm do
Google Fonts. Não há `package.json`, bundler, framework, servidor próprio ou
suíte de testes automatizados. A hospedagem serve arquivos estáticos.

## Páginas

| Arquivo | Responsabilidade | Módulo |
| --- | --- | --- |
| `index.html` | Entrada estática com acesso à administração | Nenhum |
| `admin.html` | Login, logout, busca/filtro, criação em diálogo, grade e edição de nome/data/capa | `js/pages/admin.js` |
| `admin-list.html` | Busca, grade com lápis e menu, edição/exclusão, disponibilidade e compartilhamento, por `?id=UUID` | `js/pages/admin-list.js` |
| `lista.html` | Catálogo público, por `?lista=SLUG` | `js/pages/public-list.js` |

A gestão valida o formato do UUID e redireciona para o login quando não há
sessão. A página pública valida slug hexadecimal de 32 caracteres, busca a
lista e depois seus itens, com mensagens para link inválido, lista inexistente,
vazia, configuração ausente ou erro de carregamento.

## Arquivos e responsabilidades

### Configuração e estilos

| Arquivo | Responsabilidade |
| --- | --- |
| `js/config.js` | URL, chave pública do Supabase, bucket, WhatsApp e validação de formato da configuração |
| `js/supabase-client.js` | Instância única do cliente a partir de `window.supabase.createClient` |
| `css/base.css` | Tokens de marca, reset, tipografia, inputs, supressão do contorno de foco e utilitários globais |
| `css/layout.css` | Contêiner, cabeçalhos, grupos de ação e painel de estados |
| `css/components.css` | Botões, mensagens temporárias fecháveis, formulários e utilitários |
| `css/admin.css` | Administração responsiva, prévia, cartões compactos e diálogos administrativos |
| `css/public-list.css` | Grade pública, cartões, estado vendido, galeria e CTA animado |

Todas as páginas carregam base, layout e components; administração e catálogo
acrescentam sua folha específica. Os seis tokens obrigatórios estão em
`base.css`. Existem cores literais adicionais nos estilos, inclusive nas ações
destrutivas e no efeito do WhatsApp; a conformidade integral ainda precisa de
revisão. A grade pública usa 2 colunas na base, 3 a partir de 38rem e 4 a partir
de 64rem, com fotos 4:3.

Por solicitação visual, foram removidos os contornos externos, os
`outline-offset` e os halos específicos de foco dos campos e demais controles.
`base.css` usa `:focus { outline: none; outline-offset: 0; }`; o foco e a navegação por teclado
continuam funcionais. Os offsets de rolagem dos diálogos têm outra finalidade
e continuam preservando a posição da página ao abrir e fechar os diálogos.

### Serviços

| Arquivo em `js/services/` | Operações |
| --- | --- |
| `auth-service.js` | Consultar sessão, entrar com e-mail/senha e sair |
| `lists-service.js` | Criar, listar com contagem, editar nome/data/capa e excluir `gift_lists`, retornando o caminho da capa excluída |
| `items-service.js` | Consultar lista por ID; listar, criar, editar nome/preço/foto, excluir itens e mudar status |
| `public-lists-service.js` | Chamar as duas RPCs públicas e normalizar os resultados |
| `storage-service.js` | Upload, obtenção da URL pública e remoção por caminho |

Os serviços usam o cliente único e não manipulam DOM. As páginas coordenam
eventos e operações; os módulos de UI recebem dados e callbacks. As consultas
administrativas ordenam listas e itens do mais recente para o mais antigo; a
RPC pública ordena itens do mais antigo para o mais recente.

### Interface

| Arquivo em `js/ui/` | Responsabilidade |
| --- | --- |
| `admin-dialog.js` | Abertura, fechamento, bloqueio durante envio, rolagem do fundo e retorno de foco dos diálogos administrativos |
| `image-picker.js` | Validação, decodificação, assinatura de arquivos e otimização compartilhadas |
| `item-image-editor.js` | Prévia da foto atual ou substituta, câmera/galeria, desfazer troca, estados e liberação das URLs na edição de um brinquedo |
| `list-cover-picker.js` | Seleção de capa por câmera/galeria, assinatura do arquivo, prévia, remoção, estados e liberação de URLs temporárias |
| `item-batch-editor.js` | Seleção múltipla/câmera, prévias, campos por brinquedo, exportação/restauração do rascunho, remoção e validação do conjunto |
| `item-card.js` | Formatação de preço e cartão público com imagem, fallback, título e status |
| `public-gallery.js` | Modal, navegação, gesto, fallback de imagem e CTA de WhatsApp |

O cartão é um `article` com `role="button"` e `tabIndex=0`: clique, Enter ou
espaço abrem a galeria. O parâmetro `purchaseUrl` e o validador
`isValidWhatsAppUrl()` existem em `item-card.js`, mas não são usados na
renderização. Não há CTA no cartão nem botão “Ver foto ampliada”.

A galeria usa `dialog.showModal()`, fechar/Esc, contador, anterior/próximo,
setas do teclado e Pointer Events com deslocamento horizontal mínimo de 48 px.
A navegação é circular, inclui vendidos e bloqueia/restaura a rolagem do fundo.
Há fallback para falhas de imagem no catálogo, na galeria e na administração.

### Documentação, SQL e apoio

| Caminho | Responsabilidade |
| --- | --- |
| `README.md` | Visão geral, execução local e limitações |
| `AGENTS.md` | Regras de colaboração, requisitos e estado implementado |
| `supabase/SETUP.md` | Preparação e verificações do ambiente Supabase |
| `supabase/schema.sql` | Tabelas, índices, funções, gatilhos, RLS, privilégios e bucket |
| `supabase/002_add_image_path.sql` | Adição de `image_path` a bases antigas |
| `supabase/003_add_list_cover.sql` | Adição dos campos opcionais `cover_image_url` e `cover_image_path` nas listas, sem mudar permissões |
| `favicon.svg` | Favicon quadrado com o PNG original incorporado, centralizado e sem distorção, compartilhado pelas quatro páginas |
| `logoteste.png` | Logo Happy Kids Brinquedos exibida no topo do catálogo público, incluída no pacote de publicação |
| `publicacao.zip` | Pacote de hospedagem com os quatro HTMLs, cinco CSS, 18 módulos JS, favicon e logo, sem documentação ou SQL |
| `js/storage/item-draft-store.js` | IndexedDB local: metadados e fotos por conta/lista, transações, fila de gravações e leitura validada |
| `.gitattributes` | Normalização automática de arquivos de texto |

Na limpeza de 20/10/2026, foram removidos os rollbacks, as imagens locais sem
referência, os marcadores de diretório e a configuração local do editor. Git,
documentação e SQL continuam disponíveis para manutenção, fora do pacote de
publicação. O favicon usa a imagem `nuvem.png` incorporada em `favicon.svg`,
com área quadrada transparente e proporção original preservada;
o SVG oculta o fragmento de letra isolado na lateral, sem modificar o PNG.
As fotos dos brinquedos são carregadas do Supabase Storage. O pacote deve ser
gerado novamente após futuras alterações no site; publique seu conteúdo com
`index.html`, `favicon.svg` e `logoteste.png` na raiz e mantenha as pastas `css/` e `js/`.

Em 23/10/2026, a pasta `.rollback/` foi removida do projeto e o pacote de
publicação foi regenerado com os 28 arquivos atuais do site. O backup antigo
continua recuperável pelo histórico do Git. Git, documentação e SQL foram
mantidos para manutenção, fora do pacote de deploy.

A limpeza de 20/10/2026 preservou o conteúdo dos 23 arquivos então usados pelo site, conferido por
SHA-256 antes e depois e também em cada entrada do ZIP. As referências locais,
os links da documentação e a sintaxe dos 14 módulos JavaScript foram validados.
Nenhuma alteração foi feita no banco, nas políticas ou no Storage nessa limpeza.

## Dados e acesso previstos no SQL local

| Entidade | Campos e relações |
| --- | --- |
| `profiles` | `id` UUID ligado a `auth.users` com cascata, `role` limitado a `seller`, `created_at` |
| `gift_lists` | `id`, `child_name`, `event_date`, `cover_image_url` e `cover_image_path` opcionais, `public_slug` único, `is_published`, `created_at`, `updated_at` |
| `gift_items` | `id`, `list_id` com cascata, `title`, `price` opcional, `image_url`, `image_path`, `status`, `created_at`, `updated_at` |

O banco possui defaults para IDs e slug. Ao criar uma lista, o cliente gera
seu UUID antes de enviar a capa; o slug continua gerado no banco, com 32 caracteres hexadecimais, e
`is_published` inicia como `true`; não há controle de publicação na UI.
`status` aceita somente `available` e `sold`. Gatilhos atualizam `updated_at`.

A função `is_seller()` consulta o perfil da conta autenticada; as políticas
permitem às vendedoras gerenciar todas as listas e itens, sem propriedade
individual. Uma sessão abre o dashboard, mas a autorização depende da RLS.
O cadastro de contas e perfis é manual.

Em `admin.html`, o e-mail e “Sair” ficam em `#dashboard-account`, na barra
superior. `showDashboard()` revela esse grupo; `showLogin()` esconde o grupo e
limpa o e-mail. “Área da equipe” permanece visível abaixo da conta, antes e
depois do login, com o cabeçalho `.admin-session-topbar` organizado em uma coluna.
Em todas as larguras a conta ocupa uma linha na barra superior, sem logo.
O grupo `.dashboard-identity` mantém o emoji de perfil decorativo à esquerda
de `#seller-email`, sem alterar o preenchimento e a limpeza feitos pelo JavaScript.
Isso altera a apresentação da sessão, usando o mesmo serviço
de autenticação existente.
O encaixe foi testado em 320, 390, 768 e 1440px, inclusive com e-mail longo.
Login, saída por toque, espera da operação, falha e sucesso foram simulados;
em falha, a conta continua visível, e no sucesso o e-mail é limpo do cabeçalho.

Anônimos acessam apenas `get_public_gift_list(p_list_slug)` e
`get_public_gift_items(p_list_slug)`, que exigem lista publicada. Os retornos
limitam-se aos campos do catálogo, sem `image_path`. As funções usam
`security definer` e `search_path` vazio.

O bucket público `toys_images` admite JPEG, PNG e WebP até 10 MiB. As políticas
de gestão exigem `seller` e prefixo `gift-lists/`. O SQL redefine privilégios
na tabela compartilhada `storage.objects`; veja o alcance no guia do Supabase.

## Fluxos de escrita e fotos

A página administrativa mantém todas as listas carregadas em `currentLists`.
Busca e período filtram essa coleção no navegador, sem requisições por digitação.
A busca normaliza acentos e maiúsculas; aceita dia/mês, dia/mês/ano, formato ISO,
ano e a data formatada. O período usa a data local do aparelho: hoje até seis dias
adiante, inclusive, ou o mês/ano atuais. “Escolher data…” compara o valor ISO do
campo de data diretamente com `event_date`, sem conversão de fuso, combinando
dia, mês e ano exatos com a busca. `getVisibleLists()` ordena o resultado por
proximidade do evento: hoje e futuras em ordem crescente, depois passadas em
ordem decrescente. Datas iguais mantêm a ordem recebida. Usa o ano completo e
a data local, sem converter aniversários em eventos recorrentes. A ordenação
ocorre sobre o resultado de `filter`, preservando a coleção original e os
dados salvos. Criação e edição reaplicam a mesma função de renderização.
Essa ordem foi conferida no Chrome entre 320 e 1440px, com serviços simulados:
hoje, futuras, passadas, empates, virada de ano/dia local, busca, períodos,
lista vazia, criação e edição com sucesso/falha. Não houve chamadas ao banco real.
Limpar filtros recupera a coleção completa e o contador informa a quantidade.

O campo `list-period-date` aparece ao escolher o período `custom`. O evento
`change` do seletor revela o campo, move o foco e tenta abrir o calendário com
[`showPicker()`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/showPicker).
Se a API não existir ou a abertura for recusada, o campo nativo permanece
operável. Cancelar sem data mantém as listas; mudar de período ou limpar apaga
o valor e oculta o campo. Escolher uma data reaplica apenas a renderização local.
O alinhamento dos campos é pelo topo para evitar deslocar a busca em telas largas.
O campo de busca não possui placeholder. O período usa altura e altura mínima
de 3rem, fonte de 1rem, largura total e `appearance: none` para manter a dimensão
em navegadores móveis. O chevron é um SVG no fundo; o `select` continua nativo.

Os cartões de aniversariantes exibem ações neutras e `item_count` abaixo da data,
com texto para zero, um ou vários brinquedos. `getGiftLists()` pede
`gift_items(count)` junto dos campos da lista, usando o relacionamento existente
por `list_id`, conforme a [referência do Supabase](https://supabase.com/docs/reference/javascript/select#querying-referenced-table-with-count).
Essa leitura não filtra disponibilidade: inclui comprados. O serviço normaliza
a contagem para inteiro não negativo ou `null`. Se a consulta com contagem falhar,
repete somente a leitura básica das listas e marca a quantidade como indisponível;
não interpreta falha como lista vazia. Se ambas falharem, mantém o tratamento de erro.
Uma criação bem-sucedida retorna `item_count: 0`, sem gravar esse campo no banco.
A edição preserva o contador em cache. O evento `pageshow` com `persisted` atualiza
os dados ao retornar pelo histórico; versões de carregamento impedem que uma
resposta antiga substitua uma lista recém-criada ou editada. Não há migração,
mudança em RLS, Storage ou configuração do Supabase neste recorte.

“Nova lista” abre um diálogo com os campos existentes e reutiliza
`createGiftList()`. Após sucesso, o registro retornado entra no começo da coleção
e os filtros são reaplicados. Se ainda não houve uma leitura bem-sucedida, busca
a coleção completa novamente. Falhas de criação mantêm os campos e erros dentro
do diálogo; cancelamento limpa o rascunho. O helper `admin-dialog.js` controla
foco, rolagem do fundo e fechamento, também usado na edição e no cadastro de itens.
O botão que abre a criação usa a classe administrativa `button-neutral`, com
fundo branco, borda e texto neutros, inclusive no estado de hover.

Os cartões administrativos usam uma coluna abaixo de 48rem, duas a partir desse
ponto e três a partir de 64rem. O formulário lateral foi movido para o diálogo,
liberando a largura para a grade. O catálogo público permanece independente.

`createListCalendar()` em `admin.js` monta o dia e o mês em pt-BR ao lado dos
dados de cada cartão, usando a data local ao meio-dia como a formatação existente.
O calendário é decorativo (`aria-hidden`), enquanto `time` mantém a data completa
e o ano acessíveis. Criar ou editar uma lista recria também esse calendário.
O título “Suas listas” aparece sem ícone decorativo; os calendários usam
detalhes de `--logo-azul`, sem colorir os botões. Nomes usam Fredoka e a contagem
ganhou peso. Os filtros têm menos espaço entre os grupos, sem reduzir o campo
de período (48px). O cabeçalho se adapta para manter título e botão lado a lado
em 320px. Foram conferidos 15 registros simulados entre 320 e 1440px, incluindo
nomes longos, quantidades zero/um/indisponível, busca com acentos, filtro por data,
ano bissexto, criação e edição, sem escritas no Supabase real.

`index.html`, `admin.html` e `admin-list.html` usam cabeçalhos compactos, sem
logo. Os estilos em `admin.css` mantêm apenas a identificação da área ou os
controles pertinentes. Em `admin-list.html`, “Voltar para as Listas” fica no
topo, alinhado à esquerda, e leva a `admin.html`. A identificação “Área da equipe”
aparece abaixo desse link; `.admin-list-topbar` organiza as duas linhas.
O catálogo `lista.html` usa `logoteste.png` no lugar do texto da marca no topo.
`.public-list-logo` em `public-list.css` centraliza a imagem, com largura de
172px na base e 180px a partir de 48rem, com 26px de espaço abaixo e proporção original.
A logo faz parte do pacote de publicação; os cabeçalhos administrativos seguem sem logo.

Em `public-list.css`, o catálogo público substitui a escala de títulos
herdada de `layout.css` por uma hierarquia menor: `h1` de 24 a 36px, título
de seção de 18 a 22px, nomes dos cartões de 15 a 17px e nome na galeria de
20 a 26px, todos com Fredoka de peso 500. O título principal usa quebra
balanceada e os nomes permitem quebra de palavras longas. Data e contador
usam Nunito, cor neutra e menor destaque; o contador não tem fundo de selo.

Preços perderam margens negativas e usam o token laranja escurecido com um
neutro para contraste. Selos de disponível usam o verde de marca suavizado;
comprados usam selo neutro sem caixa alta, mantendo o texto e a foto atenuada.
Fechar e navegar na galeria usam botões neutros com altura mínima de 44px.
O CTA mantém rótulo, destino e regras existentes, com contraste ampliado por
mistura de `--logo-verde` e neutro e sem animação de pulso. Grade 2/3/4,
miniaturas 4:3, clamping e lógica JavaScript permanecem iguais.

Foram conferidos seis viewports de 320 a 1440px, inclusive paisagem, com 15
itens simulados, nomes longos, galeria, ausência de preço, itens comprados,
estados vazios/inexistente/erro e contraste mínimo de 4,5:1 nos textos revisados.

Na tela de listas, o lápis abre um diálogo com nome, data e capa atual.
`admin.js` valida os campos e chama `updateGiftList()`; o serviço altera nome
e data, incluindo os campos de capa somente quando ela muda. O ID, o slug e os brinquedos são mantidos.
O cartão muda após a confirmação da operação. Falhas preservam os campos no
diálogo. As capas requerem dois campos novos; RLS e configuração do bucket não mudam.

### Capas das listas (22/10/2026)

`createListVisual()` usa `cover_image_url` para montar a faixa esquerda do
cartão, com imagem em `object-fit: cover`. Sem foto ou em erro de carregamento,
mostra `createListCalendar()`. A grade usa `visual` nas duas linhas da esquerda
e `details`/`actions` à direita. As ações não quebram de linha e preservam 44px
de altura; a seta de Gerenciar é ocultada em larguras até 22.5rem para caber.

`list-cover-picker.js` não consulta o Supabase. Valida assinatura JPG/PNG/WebP,
chama `prepareImageFile(file, { fallbackToOriginal: true })`, mantém apenas um
arquivo local e libera URLs ao remover, trocar, cancelar ou concluir. O fallback
do original exige decodificação, tipo permitido e tamanho até 10 MiB; o padrão
de `prepareImageFile` e o fluxo de brinquedos permanecem inalterados.

`saveListWithCover()` em `admin.js` envia primeiro a foto pelo serviço de
Storage existente. Criar uma lista usa UUID gerado no navegador, permitindo
associar o upload ao mesmo ID antes do insert. Se insert/update falhar, tenta
apagar o upload novo e mantém o formulário. A capa antiga só é apagada depois
de confirmar a mudança no banco. Cancelamento não efetua gravações.

`deleteGiftList()` retorna `cover_image_path` da linha excluída; `removeList()`
inclui esse caminho na limpeza das fotos dos brinquedos, sem duplicá-lo.
Falha de limpeza gera aviso explícito e não desfaz o sucesso no banco.

O schema para instalações novas inclui as colunas. A migração idempotente
`003_add_list_cover.sql` só adiciona os dois campos e recarrega o cache do
PostgREST. A responsável informou execução no Supabase em 22/10/2026. As RPCs
públicas e as políticas de acesso não foram alteradas. Testes no Chrome
simularam criação, edição, falhas, nova tentativa, cancelamento, exclusão e
limpeza, com layouts de 320 a 1440px. Escritas com vendedora real ainda precisam
ser verificadas.

Na gestão de presentes, “Adicionar brinquedos” abre um diálogo quase do tamanho
da tela, com conteúdo rolável e rodapé fixo. A galeria permite selecionar várias
fotos; a câmera acrescenta uma por vez. Cada foto ocupa um cartão com nome e
preço obrigatórios, miniatura, arquivo e remoção. Há uma coluna no celular e
duas a partir de 48rem. Acrescentar fotos preserva os dados dos cartões existentes.
Fechar invalida preparações ainda em andamento e libera as URLs temporárias,
preservando as fotos já preparadas e os campos no rascunho local. Durante a
gravação, fechar fica bloqueado. Esc na prévia ampliada fecha somente a foto.

O banco local `happy-kids-item-drafts` (versão 1) usa as stores `entries` e
`images`, com chave composta por ID da conta, lista e UUID do brinquedo.
Cada foto otimizada é guardada uma vez; campos e estado do envio são atualizados
por uma fila de transações. A interface só anuncia rascunho salvo após commit.
Falhas mantêm os campos e oferecem nova tentativa; não se apaga um rascunho
existente quando a leitura falha. Não há expiração nem limpeza no logout.
Ao voltar à mesma conta/lista no mesmo navegador/origem, a restauração é direta.
Descartar exige confirmação e remove metadados/fotos apenas desse rascunho.
Limpar os dados do site pode apagar tudo; não há sincronização entre aparelhos
nem suporte a edição simultânea do mesmo rascunho em múltiplas abas.

`createGiftItem()` recebe `id` opcional, sem mudança no schema. O cadastro usa
o UUID persistido antes do envio; restauração e nova tentativa consultam os
itens já confirmados, removendo seus rascunhos. Uma resposta perdida após o
commit não causa outro item. Em resposta incerta, guarda a foto enviada para
conferir/reutilizar; só tenta limpeza compensatória de falha definitiva após
consulta bem-sucedida sem o item. Conflitos de chave também são reconciliados.
Esse controle não torna banco e Storage uma transação única: upload interrompido
antes de retornar seu caminho ainda pode deixar uma foto órfã.

O rascunho foi conferido no Chrome com IndexedDB real e serviços Supabase
simulados: reinício do navegador com o mesmo perfil, fechamento/Esc/atualização,
campos incompletos, gravações rápidas em ordem, foto armazenada uma única vez,
separação de contas/listas e saída/retorno à conta. Também foram testados descarte
confirmado, remoção de foto, exclusão da lista, falhas de leitura e quota (sem
sobrescrita vazia nem confirmação falsa), liberação das URLs, interrupção com
três envios, falhas parciais/totais, resposta perdida após commit e conflito de
UUID, sem duplicar itens nem apagar sua foto confirmada. O visual foi conferido
em 320, 390, 768 e 1440px. Não houve escritas no Supabase real; ainda falta
validar esse fluxo na conta da loja e em navegadores de aparelhos reais.

Os presentes administrativos ficam em uma grade de duas colunas, três a partir
de 38rem e quatro a partir de 64rem. Cada cartão mostra foto, status, nome em até
duas linhas e preço. Clique, Enter e espaço no botão do cartão abrem os detalhes,
com foto maior, nome completo e ação de disponibilidade. Não há lixeira nos
detalhes. Os cartões usam `createElement` e `textContent`, sem HTML vindo do banco.

Um lápis no canto inferior direito abre as opções neutras “Editar” e “Excluir”.
Ele é um botão separado do cartão, com área de toque de 44px. O menu se ajusta
perto das bordas e fecha ao tocar fora, rolar ou pressionar Esc. A exclusão usa
a confirmação existente, com foco inicial em cancelar; cancelar devolve o foco
ao lápis. Erros preservam o item; a remoção confirmada devolve o foco à busca.

“Editar” abre um diálogo para nome, preço e foto. `item-image-editor.js` gerencia
a prévia atual, câmera/galeria, troca local e descarte das URLs temporárias.
Cancelar não envia nada. O preço aceita zero ou ausência, como previsto no SQL.
`updateGiftItem` atualiza somente título/preço e, quando houver troca, URL/caminho
da foto; preserva identificador, lista e status. A foto nova é enviada antes da
atualização; a antiga só é apagada após confirmação do banco. Falhas de gravação
tentam limpar o novo upload e mantêm campos e prévia para nova tentativa. Falhas
de limpeza são informadas sem desfazer uma gravação confirmada. Fechar e enviar
novamente ficam bloqueados durante o salvamento. Nenhuma migração ou política
foi alterada. Testes no Chrome usam serviços simulados; escrita real com uma
vendedora continua pendente.

`currentItems` mantém a coleção completa; a busca normalizada em `admin-list.js`
filtra apenas a renderização. Contagem e estados vazios distinguem ausência de
cadastro e ausência de resultados. Status e exclusão confirmados atualizam a
coleção local e a tela, depois recarregam os itens. A edição usa o registro
retornado pelo banco, mantendo a busca ativa. Uma versão de carregamento impede
que respostas anteriores substituam o estado mais recente. Falhas de atualização
preservam o cache, inclusive o status já confirmado.

Os diálogos de detalhes e edição usam `admin-dialog.js` para foco, rolagem e
fechamento. A sequência de remoção de registro/foto foi preservada, incluindo
aviso sobre arquivo órfão. O fluxo de cadastro em lote abaixo usa até três envios
simultâneos, com fila local e sem alteração dos serviços ou do schema.

1. A vendedora escolhe arquivos pela câmera ou galeria. Para cada foto, o cliente verifica
   MIME começando por `image/`, tamanho de origem até 15 MiB e decodificação
   pelo navegador; não há inspeção explícita de assinatura binária.
2. Se o lado maior exceder 1.600 px, o arquivo exceder 5 MiB ou o MIME não for
   JPEG/PNG/WebP, tenta converter para JPEG com qualidade 0,82 e fundo branco.
   A saída deve ter até 10 MiB. Falhas descartam a seleção, sem fallback.
3. Cada prévia mostra nome original e tamanho final. Remover revoga a URL
   temporária e descarta campos e referências daquele cartão. Um contador de
   geração impede que uma preparação antiga recoloque fotos após fechar o diálogo.
   Arquivos inválidos são informados sem descartar as fotos válidas do conjunto.
4. Antes do primeiro upload, os nomes e preços de todos os cartões são validados.
   `admin-list.js` reaproveita os serviços existentes, enviando foto e gravando
   até três brinquedos ao mesmo tempo. Cada um envia sua foto antes de gravar
   seus dados, e cada vaga livre inicia o próximo pendente. O contador “N de
   total brinquedos salvos” considera confirmações, independentemente da ordem
   de conclusão; falhas aparecem separadamente. O caminho continua
   `gift-lists/ID-DA-LISTA/UUID-DO-ARQUIVO.ext`, gravando URL e caminho no item.
5. Se uma gravação falhar definitivamente, confere sua ausência antes de tentar
   apagar o upload, avisando caso a limpeza falhe. Respostas incertas mantêm a foto.
   O processamento continua para os próximos brinquedos. Confirmados são removidos
   do editor e entram no cache; os que falharam mantêm foto/campos e erro próprio.
   A nova tentativa processa somente os pendentes. Após qualquer confirmação,
   recarrega a lista preservando a busca. O diálogo fecha ao salvar todo o conjunto.
   A fila de três foi validada em 27/10/2026 com uploads, gravações e limpezas
   controlados no Chrome: limite de três durante todo o ciclo, conclusão fora de
   ordem, reposição imediata da vaga, progresso confirmado, falhas parciais/totais,
   nova tentativa sem duplicar itens, campos preservados e liberação de URLs.
   O cadastro também passou pela conferência de regressão em cinco tamanhos de
   tela. Foram usados serviços simulados, sem gravações no Supabase real;
   o ganho de tempo na conexão da loja ainda precisa ser medido no uso real.
6. Alterar status aguarda resposta do banco e recarrega os itens. Remover item
   ou lista exige confirmação em dialog, com foco inicial em cancelar.
7. Excluir item remove primeiro o registro, depois a foto. Excluir lista busca
   os caminhos, apaga a lista e tenta apagar as fotos com `Promise.allSettled`.
   Falhas de limpeza são informadas; não há transação entre banco e Storage.

Na migração antiga, `image_path` pode ficar nulo e não recebe preenchimento
automático. Sem caminho, o serviço ignora a remoção da foto, mesmo ao excluir
o registro. A criação de tabela pelo schema atual exige esse campo.

## Compartilhamento e WhatsApp

A administração gera `lista.html?lista=SLUG` e oferece compartilhar/abrir o link.
O compartilhamento usa `navigator.share({ title, url })`, chamado diretamente
no clique, sem aguardar requisições antes de abrir a interface nativa. O URL
é sempre o catálogo público e o título identifica a criança. Após conclusão,
fecha o menu. `AbortError` restaura o botão sem copiar automaticamente. Se a
API não existir ou ocorrer outra falha, tenta Clipboard API; falha de cópia
mostra o endereço para cópia manual. A interface nativa depende do navegador,
do sistema e de contexto seguro, como HTTPS. Referência:
[Navigator.share — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share).
Os links externos usam nova aba e `rel="noopener noreferrer"`.

Em `admin-list.html`, o painel permanente de compartilhamento foi substituído
por um menu de opções no canto superior direito da seção de presentes. O botão
controla `aria-expanded`; Esc, clique ou foco fora fecham o menu. “Compartilhar
lista” aciona o fluxo nativo ou de cópia descrito acima. “Ver Lista” é a primeira opção do menu,
com texto neutro, abertura em nova aba e o mesmo link público gerado pelo código.
Sua seta é um SVG horizontal para a direita, sem caractere que possa virar emoji.
Ao abrir o menu, o foco vai para essa opção; acioná-la fecha o menu e devolve
o foco aos três pontinhos. O cabeçalho mostra apenas o nome e a data da criança.
“Excluir lista” é a última opção desse menu, abaixo de um separador. O rodapé de
exclusão foi removido. Ao acioná-la, o menu fecha e a confirmação existente abre;
cancelar devolve o foco aos três pontinhos. O fluxo de banco e Storage permanece igual.
Todas as opções usam `--admin-ink` e hover `--admin-canvas`, sem cores de marca.
O texto permanente de ajuda do compartilhamento foi removido; `share-feedback`
e `share-link-fallback` permanecem disponíveis para os retornos da ação.

No `focusout`, o menu só fecha quando `relatedTarget` identifica um elemento
fora dele. Perder foco sem destino durante um toque não esconde as opções antes
do clique; toque fora continua tratado por `pointerdown`. A visualização mantém
a navegação nativa do link e adia o fechamento para depois da ação padrão.
O menu usa `z-index: 31`, acima do feedback temporário administrativo (`30`), evitando que a
mensagem de carregamento concluído intercepte toques nas opções em telas curtas.

A correção foi verificada no Chrome com toques simulados em quatro tamanhos
de tela (320, 390, 768 e 1440 px), incluindo perda de foco sem destino antes
do clique, cópia e sua alternativa manual, link nativo em nova aba e confirmação
de exclusão cancelada. Esc, Tab, foco e toque fora também foram conferidos.
Em 320 × 568 px, a mensagem temporária visível não bloqueou a opção de excluir.
Os serviços foram simulados, sem gravações ou exclusões no Supabase real;
a confirmação final no aparelho da loja continua necessária.

O compartilhamento nativo foi verificado com a API simulada: chamada durante
a ativação do toque, URL público correto, título da criança, bloqueio de toque
duplicado, conclusão, cancelamento e alternativas em falhas. O painel real do
iOS/Android precisa ser conferido no aparelho. O período foi conferido com
48px de altura em 320, 390, 768 e 1440px, incluindo escolha de data e limpeza;
a busca sem placeholder e a seta SVG também foram inspecionadas no navegador.

O número comercial é único em `STORE_WHATSAPP_NUMBER`, já preenchido em
`config.js`. O código exige 8 a 15 dígitos para oferecer a conversa. O CTA
“Compre este presente pelo WhatsApp” aparece apenas na galeria para itens
`available`. A URL `wa.me` usa `encodeURIComponent()` na mensagem com saudação,
nome da criança, brinquedo e preço quando houver. Falta a URL da lista.

Vendidos continuam no catálogo com selo “Comprado”, imagem atenuada e sem
ação de compra na galeria, onde o selo também é “Comprado”. Nenhum clique no WhatsApp
altera banco ou disponibilidade.

## Diferenças e verificações pendentes

- O cadastro em conjunto foi testado no Chrome em cinco tamanhos de tela, com
  seleção múltipla, câmera, acréscimo e remoção, validações de dados/arquivos,
  otimização até 1.600px, cancelamento durante otimização, envio, falhas parciais,
  compensação de uploads, aviso de arquivo órfão e nova tentativa sem duplicar
  confirmados. Busca ativa, bloqueios, retorno de foco e liberação das URLs
  temporárias também foram conferidos. As gravações foram simuladas.
- Requisitos ainda não atendidos: botão “Ver foto ampliada”, WhatsApp no
  cartão, URL da lista na mensagem, ação rotulada “Trocar foto” e fallback
  do original no cadastro de brinquedos se a otimização falhar.
- O preço é obrigatório no formulário, mas opcional no SQL.
- Os tokens existem, mas cores literais adicionais e a apresentação forte das
  ações destrutivas precisam ser avaliadas em relação ao AGENTS.md.
- O catálogo de teste foi carregado pelas RPCs públicas, com 15 itens e fotos;
  a leitura anônima direta das tabelas administrativas foi recusada. Isso não
  confirma todas as políticas, migrações, o perfil `seller` ou o destino comercial
  do WhatsApp.
- Os diálogos foram verificados no Chrome em seis viewports, incluindo telas
  curtas, com foco, teclado, cancelamento, validação, sucesso e falhas simuladas
  de gravação/upload. Não houve gravações administrativas reais nesses testes.
- Busca, filtros e nova lista foram testados com 15 registros simulados em oito
  tamanhos de tela, com datas locais, virada do ano, validação, falhas e foco.
- Após a avaliação visual, a grade administrativa voltou a uma coluna abaixo
  de 48rem, com ações lado a lado. A correção foi conferida em sete larguras.
- A apresentação dos presentes foi testada em sete viewports, com busca por
  acentos/maiúsculas, cartão acionado por teclado, foco, rolagem, confirmações
  aninhadas, sucesso/falha de status e remoção, aviso de foto órfã, cadastro com
  busca ativa, fallback de imagem e cópia do link. As escritas foram simuladas.
- A contagem foi testada com dados simulados em cinco tamanhos de tela, incluindo
  zero, um, vários, mais de mil itens, comprados, falha de contagem e retorno à página.
  A validação da consulta com uma conta de vendedora real continua pendente.
- A abertura nativa do calendário e o filtro foram conferidos no Chrome em
  cinco viewports, com ano exato, busca combinada,
  cancelamento, limpeza, fallback e cadastro de lista com a data filtrada.

As próximas alterações devem começar pela confirmação do código relevante e
seguir a autorização prevista no AGENTS.md. A documentação registra o estado
observado; os resultados funcionais precisam ser verificados no ambiente real.
