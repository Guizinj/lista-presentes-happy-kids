# Lista de Presentes — Happy Kids

## Etapa atual

Aplicação estática em HTML5, CSS puro e JavaScript ES6+ com módulos, sem
framework, bundler ou instalação de dependências. Usa o SDK do Supabase v2 via
CDN e as fontes Fredoka e Nunito pelo Google Fonts.

O código contém login e saída de vendedoras, criação, edição de nome/data/capa e listagem de listas,
cadastro e edição de brinquedos com foto, alteração de disponibilidade, exclusão de
itens e listas, cópia do link público, catálogo e galeria com WhatsApp.

Documentação atualizada em **22/10/2026**, com leitura e testes no navegador.
As gravações administrativas foram simuladas; ainda precisam ser validadas com
uma conta de vendedora no ambiente real. O catálogo foi consultado por suas RPCs públicas.
Consulte o [mapa do projeto](MAPA-PROJETO.md) para arquivos, dados e fluxos, e
o [AGENTS.md](AGENTS.md) para regras de colaboração e requisitos do produto.

## Páginas e execução local

Sirva a pasta por HTTP usando um servidor de arquivos estáticos, como o
Live Server do VS Code. Abra o endereço e a porta informados pelo servidor.
Evite abrir os HTMLs por `file://`, pois as páginas usam módulos JavaScript.

| Página | Função |
| --- | --- |
| `index.html` | Apresentação e acesso à administração |
| `admin.html` | Login, saída, busca/filtro, criação em diálogo e edição de nome/data/capa pelo lápis de cada cartão |
| `admin-list.html?id=UUID` | Busca e grade de brinquedos, edição pelo lápis, exclusão confirmada, disponibilidade e compartilhamento |
| `lista.html?lista=SLUG` | Catálogo público; slug hexadecimal de 32 caracteres |

Os links com UUID e slug são gerados pela administração. O catálogo usa apenas
as RPCs `get_public_gift_list` e `get_public_gift_items`, sem leitura direta das
tabelas. Listas sem itens, inexistentes e erros de carregamento têm mensagens
próprias.

## Publicação

O arquivo `publicacao.zip` reúne somente os 29 arquivos usados pelo site:
quatro HTMLs, cinco folhas CSS, 18 módulos JavaScript, `logoteste.png` e `favicon.svg`, usado
como favicon nas quatro páginas. Ele incorpora a imagem original `nuvem.png`
em uma área quadrada transparente, centralizada e sem alterar a proporção.
Um recorte no SVG oculta o fragmento de letra solto na lateral da imagem.
O PNG está incorporado no SVG, sem precisar de um arquivo PNG separado. Extraia o pacote
e envie para a hospedagem estática, preservando as pastas `css/` e `js/` e
deixando `index.html` na raiz publicada. Use HTTPS. Não há etapa de build.

O SDK do Supabase e as fontes são carregados de CDNs; as fotos vêm do Storage.
O funcionamento depende de acesso à internet e do ambiente Supabase configurado.
Esta versão precisa dos campos de capa da migração
[`003_add_list_cover.sql`](supabase/003_add_list_cover.sql). A responsável
informou execução bem-sucedida no Supabase em 22/10/2026; ainda falta validar
upload e gravação de capas com uma sessão real de vendedora.
Git, documentação e SQL foram mantidos na pasta de trabalho para manutenção,
mas ficam fora do pacote. Em 23/10/2026, a pasta `.rollback/` foi removida do
projeto; o backup antigo continua recuperável pelo histórico do Git.
O pacote foi regenerado com os arquivos atuais, incluindo a ampliação das
prévias no cadastro e a liberação do zoom nativo na galeria pública.
Após futuras alterações no site, gere novamente o pacote
antes de publicar, usando os quatro HTMLs, `favicon.svg`, `logoteste.png` e as pastas `css/` e `js/`
atualizados.

## Encontrar e criar listas

O e-mail da conta conectada e o botão neutro “Sair” ficam em uma linha na barra
superior, tanto no celular quanto no computador. O cabeçalho não exibe logo.
Um emoji de perfil decorativo aparece à esquerda do e-mail.
O rótulo “Área da equipe” fica abaixo dessa linha e permanece visível antes e
depois do login. O e-mail e “Sair” aparecem somente após o login e somem ao
encerrar a sessão. O título e a
descrição da página ficam separados dos controles da conta.
O encaixe foi conferido em quatro larguras, com e-mail longo, login e saída
simulados, incluindo erro ao sair e espera pela confirmação do serviço.

Na área “Suas listas”, a busca aceita nome sem diferenciar maiúsculas e acentos,
datas como `25/10` ou `25/10/2026` e datas no formato `2026-10-25`. O filtro de
período combina com a busca: todas as datas, próximos sete dias (hoje e os seis
seguintes), mês atual ou “Escolher data…”, considerando a data local do aparelho
e a data do evento.
O contador mostra os resultados e “Limpar” restaura a visão completa.
As listas aparecem pela proximidade da data do evento: hoje primeiro, depois
as futuras em ordem crescente. Eventos passados ficam no final, do mais recente
ao mais antigo. A ordem considera a data local do aparelho e é reaplicada após
busca, filtros, criação e edição, sem alterar os dados salvos.
O campo de busca não tem placeholder. O seletor de período tem altura de
3rem (48px com a fonte padrão), fonte de 16px e largura de 100%, inclusive no
celular; a seta do seletor é desenhada em SVG e a escolha continua nativa.

“Escolher data…” revela o campo “Data do evento” e abre o calendário do navegador.
A data fica visível no campo e filtra pelo dia, mês e ano exatos, junto da busca
por nome. Sem escolher um dia, as listas continuam visíveis. “Limpar” apaga a
data e volta a todas as datas; selecionar outro período também limpa o campo.
Se o calendário não abrir automaticamente, o campo continua disponível para
digitação ou abertura pelo ícone de calendário.

“Nova lista” abre um diálogo com nome, data e capa opcional. Cancelar descarta o rascunho;
erros preservam os campos; durante o envio o fechamento fica bloqueado. A criação
usa o serviço existente e atualiza os cartões após a resposta do Supabase. Os
filtros ativos são mantidos, com aviso quando ocultarem a lista recém-criada.
O botão de abertura usa fundo branco, borda discreta e texto neutro.

A grade administrativa mostra uma coluna no celular, duas a partir de
48rem e três a partir de 64rem. Os nomes continuam completos e as ações mantêm
área de toque confortável.

Cada cartão mostra a capa na faixa esquerda ou um pequeno calendário quando
não há capa ou a imagem falha. Nome, data completa, quantidade e os dois botões
ficam à direita. “Gerenciar” e “Visualizar” permanecem lado a lado, com altura
mínima de 44px e aparência compacta; a capa preenche a faixa sem esticar.
“Suas listas” mantém apenas o título, e os calendários usam um azul suave da
marca. Nomes usam Fredoka com mais destaque e a quantidade ganhou mais peso.
Os espaçamentos dos filtros foram compactados, mantendo o período com 48px de
altura e os botões neutros. O visual foi conferido entre 320 e 1440px com 15
listas simuladas, nomes longos, busca, filtros, criação e edição de datas.

Os cabeçalhos da entrada e da administração são compactos, sem logo ou faixa
vazia reservada para ela. Na gestão de uma lista, “Voltar para as Listas” fica
no topo, alinhado à esquerda, e retorna a `admin.html`. “Área da equipe” aparece
logo abaixo desse link em `admin-list.html`.

No catálogo público `lista.html`, `logoteste.png` substitui o texto Happy Kids
Brinquedos no topo. A logo fica centralizada, com 172px de largura na base,
180px a partir de 48rem e 26px de espaço abaixo, preservando a proporção original. Nome da criança e
data continuam abaixo dela. A imagem faz parte do pacote de publicação.

A hierarquia visual do catálogo usa títulos Fredoka de peso 500, menores e
com mais espaço entre linhas. O título principal varia de 24 a 36px, a seção
de presentes de 18 a 22px e o nome na galeria de 20 a 26px. A data e o contador
têm apresentação discreta; os nomes longos quebram sem aumentar a largura da tela.
Cards mantêm fotos 4:3, grade de duas/três/quatro colunas e títulos em até duas
linhas, com o preço separado. “Comprado” usa selo neutro, mantendo o texto e a
foto atenuada. Fechar e navegar na galeria usam botões neutros com pelo menos
44px de altura; o WhatsApp mantém seu link e ganhou contraste, sem pulso contínuo.
As mudanças são somente de CSS. Foram conferidos seis viewports de 320 a
1440px, 15 itens simulados, nomes longos, estados vazios/erro e contrastes de
texto de pelo menos 4,5:1 nos elementos revisados.

Os cartões de aniversariantes usam ações em tons neutros e uma prévia abaixo da
data: “Lista sem brinquedos”, “Lista com 1 brinquedo” ou “Lista com N brinquedos”.
A quantidade inclui todos os brinquedos cadastrados, disponíveis e comprados.
Ela vem junto da leitura das listas, sem carregar fotos ou consultar cada cartão
separadamente. Quando a contagem não está disponível, isso é informado em vez
de mostrar zero. Ao voltar para a página pelo histórico do navegador, os dados
são atualizados. Uma lista recém-criada começa com zero brinquedos.

### Capa temática da lista

Ao criar ou editar pelo lápis, a funcionária pode tirar uma foto ou escolher
uma imagem do dispositivo. Há prévia, nome do arquivo, troca e remoção. A capa
é opcional e só é enviada ao salvar; cancelar não muda a lista. Sem trocar ou
remover, editar o nome ou a data preserva a capa existente.

São aceitas fotos JPG, PNG e WebP com validação da assinatura, decodificação e
limites de tamanho. A preparação reaproveita a otimização das fotos, com lado
maior até 1.600px. Para capas, se a otimização falhar, preserva um original
decodificável de tipo permitido e até 10 MiB. O cadastro de brinquedos mantém
seu comportamento anterior.

`list-cover-picker.js` cuida da seleção e prévia; `admin.js` coordena o upload
e o salvamento; `lists-service.js` grava `cover_image_url` e `cover_image_path`
em `gift_lists`. A imagem usa o bucket existente `toys_images`, dentro do
prefixo `gift-lists/`, com nome único e sem alterar as políticas RLS.
Na criação, o navegador gera o UUID da lista antes do upload; o slug público
continua sendo gerado pelo banco.

Se a gravação falhar, o upload novo é removido e os campos permanecem para
tentar novamente. A capa anterior só é apagada após confirmar a troca ou
remoção no banco. Excluir uma lista também tenta apagar a capa. Falhas na
limpeza são informadas, sem desfazer uma alteração já salva. Banco e Storage
não compartilham uma transação.

Os fluxos foram testados no Chrome com serviços simulados, incluindo falhas,
cancelamento, nova tentativa, limpeza de prévia e botões lado a lado de 320 a
1440px. A capa é usada apenas nos cartões administrativos; o catálogo público
e suas RPCs continuam com os mesmos campos.

## Configurar o Supabase

A URL do projeto e uma chave **Publishable** já estão preenchidas em
`js/config.js`. Confirme que pertencem ao ambiente pretendido; a verificação
local de formato não testa a conexão nem as permissões. A chave `anon` legada
também é aceita pelo código. Nunca use `service_role` no navegador.

O [guia do Supabase](supabase/SETUP.md) descreve o schema local, as políticas,
o bucket `toys_images`, a migração de `image_path` para bases antigas e o
cadastro manual de uma conta com perfil `seller`. A aplicação desses arquivos
no ambiente remoto ainda precisa ser confirmada.

## Gerenciar presentes

`admin-list.html` mostra os presentes em cartões com foto 4:3, nome, preço e
status. A grade começa com duas colunas, passa a três em 38rem e quatro em 64rem.
Nomes longos aparecem em até duas linhas no cartão e completos no diálogo.

A busca por nome ignora acentos, maiúsculas e espaços repetidos. Ela usa a
coleção já carregada, mostra a quantidade encontrada e oferece “Limpar”. Busca
sem resultados, lista vazia, falha de leitura e imagem indisponível têm estados
distintos. A busca permanece aplicada após cadastro, remoção e mudança de status.

Clique, Enter ou espaço no cartão abrem o diálogo com foto maior e a ação
“Marcar comprado”/“Marcar disponível”. Não há lixeira nesse diálogo.

O lápis no canto inferior direito de cada cartão abre “Editar” e “Excluir”.
Ele é um botão separado do cartão, com área de toque de 44px, sem abrir os
detalhes junto. O menu fecha por toque fora, Escape ou rolagem, e se ajusta
quando estiver perto da borda da tela. Só um menu fica aberto por vez.

“Editar” abre um diálogo preenchido com nome, preço e foto atual. O preço
aceita zero ou ausência, conforme os campos existentes no banco. A foto pode
ser trocada pela galeria/câmera; “Desfazer troca” retorna à foto atual antes
de salvar. Cancelar descarta a edição local e libera a prévia. O status de
disponibilidade, o ID e o vínculo com a lista são preservados.

`item-image-editor.js` cuida da seleção e da prévia, usando a validação de
assinatura e otimização de `image-picker.js`. `admin-list.js` coordena o envio
e chama `updateGiftItem()` em `items-service.js` para atualizar os campos
existentes. A foto antiga só é apagada após a confirmação da gravação. Em
falha, o formulário permanece preenchido e um upload novo é limpo quando
possível. Falhas de limpeza geram aviso. Não há nova migração, bucket ou política.

“Excluir” pede confirmação com foco inicial em Cancelar; somente ao confirmar
remove o brinquedo e tenta apagar sua foto. Ao terminar, o foco volta à busca.
Durante o salvamento, fechar e enviar novamente ficam bloqueados. Se a edição
mudar um nome que não combina com a busca ativa, o filtro é mantido e aparece
um aviso para limpar a busca. Os fluxos foram conferidos no Chrome com serviços
simulados em seis tamanhos de tela, incluindo toque, teclado, validações,
falhas, nova tentativa e limpeza de fotos. Escritas reais ainda exigem teste
com uma conta de vendedora.

Os três pontinhos no canto de “Presentes da lista” abrem “Ver Lista”, com
aparência neutra, seta SVG para a direita e abertura em nova aba, e
“Compartilhar lista”, que abre o compartilhamento nativo do aparelho quando
disponível. Compartilha o link público e o nome da criança. Cancelar apenas
restaura o botão, sem copiar o link automaticamente. Sem suporte ou em falha
de abertura, tenta copiar o link; se a cópia falhar, mostra o endereço para
cópia manual. O recurso nativo requer um navegador compatível e contexto
seguro, como HTTPS.
O cabeçalho apresenta somente o nome e a data da criança.
“Excluir lista” é a última opção do menu, separada visualmente do compartilhamento.
Ela abre a confirmação existente; a seção de exclusão no rodapé foi removida.
As três opções usam texto neutro e hover cinza, sem cores de marca. O texto
de ajuda permanente abaixo de compartilhar foi removido; retornos da ação e
o campo de cópia manual aparecem somente quando necessários.

O menu permanece aberto quando um toque apenas remove o foco, sem indicar
outro elemento. Isso permite que o clique da opção seja recebido no celular.
Toque fora, foco em outro controle e Esc continuam fechando o menu. A opção
de visualizar usa o link nativo em nova aba antes de fechar o menu.
Em telas curtas, as opções ficam acima das mensagens temporárias para que elas
não bloqueiem o toque.

## Fotos e WhatsApp

- “Adicionar”, na gestão da lista, abre um diálogo amplo com rolagem interna e
  ações no rodapé. A galeria aceita várias fotos de uma vez; a câmera continua
  disponível para acrescentar uma foto. Cada foto vira um brinquedo, com campos
  próprios de nome e preço. É possível acrescentar mais fotos ou remover escolhas
  antes de salvar. Os campos já preenchidos são preservados ao acrescentar fotos.
- Nada é enviado antes de “Salvar brinquedos”. Nome e preço são obrigatórios,
  como no formulário anterior. Fotos e campos, inclusive incompletos, formam um
  rascunho automático em IndexedDB, separado por conta e lista. Fechar o diálogo,
  atualizar, fechar o navegador ou sair da conta preserva esse rascunho naquele
  navegador, aparelho e endereço do site. Ao abrir “Adicionar”, ele volta direto.
  Não há rascunhos no banco nem sincronização entre aparelhos.
- “Fechar” guarda o rascunho e libera as prévias temporárias. “Descartar rascunho”
  exige confirmação e apaga somente os pendentes daquela conta/lista no aparelho;
  brinquedos publicados são preservados. Remover uma foto apaga seu registro e
  arquivo local. Esc na foto ampliada fecha somente a foto.
- O aviso “Rascunho salvo neste aparelho” depende da confirmação da transação
  local. Em falta de espaço/falha, o preenchimento permanece aberto e aparece
  “Tentar guardar rascunho”; o cadastro ainda pode ser enviado ao servidor.
  Se nem a leitura local funcionar, abrir o cadastro informa o erro e permite
  tentar novamente, sem substituir os dados guardados por um rascunho vazio.
- Cada brinquedo recebe um UUID persistente, reutilizado como ID na criação.
  Restaurar ou reenviar confere os IDs já gravados. Quando a resposta do envio
  for incerta, a foto é preservada até conferir a gravação; uma tentativa posterior
  pode reutilizá-la. Uma foto referenciada por item confirmado não é removida.
- O envio processa até três brinquedos ao mesmo tempo. Cada vaga inicia o próximo
  pendente assim que termina, e o contador mostra “N de total brinquedos salvos”,
  considerando somente gravações confirmadas. Falhas são informadas separadamente. Durante ele,
  os campos e seletores do conjunto ficam bloqueados e o diálogo não fecha.
  Cada brinquedo confirmado sai do cadastro. Se algum falhar, os demais continuam
  e apenas os que falharam permanecem preenchidos para uma nova tentativa,
  sem reenviar os confirmados. Os confirmados já passam a fazer parte da lista.
  A fila de três foi conferida no Chrome com serviços simulados, incluindo
  conclusões fora de ordem, falhas parciais/totais, limpeza de uploads e nova
  tentativa sem duplicação. O ganho de tempo depende da conexão e ainda precisa
  ser medido na loja; não foram feitas gravações no Supabase real nesses testes.
- O cliente aceita arquivos de origem até 15 MiB e tenta decodificá-los como
  imagem. Otimiza imagens com lado maior acima de 1.600 px, tamanho acima de
  5 MiB ou MIME fora de JPEG/PNG/WebP, convertendo para JPEG com qualidade 0,82.
  A saída otimizada deve ter até 10 MiB, limite também previsto no bucket.
- O envio grava primeiro a foto e depois o brinquedo com `image_url` e
  `image_path`. Se a gravação falhar de forma definitiva e a consulta confirmar
  a ausência do item, tenta remover o upload. Cada sucesso limpa somente seu
  rascunho e prévia. Exclusões removem registros e depois tentam
  limpar as fotos; falhas de remoção no Storage são informadas na interface.
- `STORE_WHATSAPP_NUMBER`, em `js/config.js`, já contém um número. Confirme o
  destino comercial antes de divulgar o catálogo. O código aceita de 8 a
  15 dígitos; número vazio ou fora desse formato oculta o CTA.
- O WhatsApp aparece somente na galeria e para itens disponíveis. A mensagem
  contém saudação, criança, brinquedo e preço quando houver. Abrir a conversa
  não reserva o item nem registra venda; a vendedora marca a compra na
  administração após confirmar com o cliente.
- Brinquedos vendidos continuam visíveis, com selo “Comprado” tanto no cartão
  público quanto na galeria.

O armazenamento local não tem expiração automática. Limpar os dados do site,
perder o perfil do navegador ou usar navegação privada pode apagar os rascunhos.
Use uma aba por lista durante o preenchimento; edição simultânea do mesmo
rascunho em várias abas não é suportada. IndexedDB não substitui um backup.
O rascunho foi testado no Chrome com armazenamento local real e Supabase
simulado, incluindo reinício do navegador, contas/listas distintas, falhas de
quota/leitura, descarte, envios interrompidos e confirmação sem duplicar itens.
O teste com a conta da loja e em aparelhos reais continua pendente.

## Limitações conhecidas

- O cartão inteiro abre a galeria por clique ou teclado; faltam o botão
  “Ver foto ampliada” e o CTA de WhatsApp no cartão previstos no AGENTS.md.
- A mensagem do WhatsApp ainda não inclui o link da lista.
- O formulário exige preço, embora o banco aceite ausência de preço.
- No cadastro de brinquedos, falhas na otimização descartam a seleção, sem fallback para o
  original. Não há botão com o rótulo “Trocar foto”.
- O schema publica listas por padrão (`is_published = true`); a administração
  não oferece um controle para publicar ou despublicar.
- A conformidade visual integral com os tokens e a acessibilidade precisam de
  revisão contínua. Os diálogos administrativos foram testados em seis tamanhos
  de tela, com teclado, foco, cancelamento, sucesso e falhas simuladas. Não há
  suíte de testes automatizados no repositório.

## Verificações realizadas

O cadastro em conjunto foi conferido no Chrome em cinco viewports (320, 390,
640 em orientação horizontal, 768 e 1440px), incluindo seleção múltipla, câmera,
acréscimo/remoção, preservação dos campos, validação, otimização, cancelamento
durante otimização, falhas de upload/gravação/limpeza, nova tentativa sem duplicar
confirmados, bloqueio durante envio, busca ativa, foco e limpeza das URLs temporárias.
As chamadas ao Supabase foram simuladas, sem gravações reais. O seletor nativo
de fotos e os envios autenticados ainda precisam ser conferidos no aparelho da loja.

Após a limpeza, os 23 arquivos do site e suas cópias dentro do ZIP foram
comparados por SHA-256 com o estado anterior: nenhum foi alterado. As referências
locais e os links da documentação foram conferidos, e os 14 módulos JavaScript
passaram pela verificação de sintaxe. Isso valida a limpeza e o pacote; não
substitui a validação das operações autenticadas no Supabase real.

Busca, períodos e criação foram testados com 15 listas simuladas em oito tamanhos
de tela, incluindo combinação de filtros, virada do ano e falhas de gravação.
As gravações autenticadas no ambiente real continuam pendentes.

A gestão de presentes foi conferida em sete tamanhos de tela com fotos públicas
de teste e operações administrativas simuladas, incluindo busca, teclado,
confirmações, falhas de gravação/remoção e cópia do link. Não houve alterações
reais de disponibilidade, cadastros ou exclusões nesses testes.

O visual neutro e a prévia de quantidade foram conferidos em cinco tamanhos de
tela com dados simulados: zero, um, vários, mais de mil itens, itens comprados,
falha de contagem e atualização ao voltar à página. A contagem com a conta de
vendedora no Supabase real ainda precisa ser confirmada.

O filtro de data foi conferido no Chrome em cinco tamanhos de tela, incluindo
abertura do calendário nativo, busca combinada, troca de ano, cancelamento,
limpeza e fallback do campo. O filtro usa os dados já carregados, sem novas
consultas ao Supabase.

## Identidade visual prioritária

Toda cor e tipografia de marca deve usar exclusivamente os tokens definidos no
`:root` de `css/base.css`. Não altere seus nomes, valores ou famílias sem
autorização explícita, nem crie outra paleta ou tipografia de marca.

```css
:root {
  --logo-rosa: #d73d6f;
  --logo-laranja: #f66a09;
  --logo-azul: #24b1a1;
  --logo-verde: #7CBc42;
  --fonte-titulos: 'Fredoka', sans-serif;
  --fonte-textos: 'Nunito', sans-serif;
}
```

Use Fredoka em títulos, preços e chamadas de destaque; use Nunito nos demais
textos da interface.

Conforme a preferência visual solicitada, os controles não exibem contornos
externos, `outline-offset` ou halos de foco ao clicar, tocar ou navegar com Tab.
As bordas normais dos campos são mantidas.

## Limites de alteração

Pedidos para adicionar funções, ajustar a interface ou mudar o visual não
autorizam alterações nas regras de negócio, banco de dados, Supabase, RLS ou
Storage. Esses elementos devem permanecer intactos, salvo autorização explícita
para esse escopo.

## Estrutura

- `css/`: estilos globais, de layout, de componentes e específicos de página.
- `js/config.js`: configuração pública do Supabase, bucket e WhatsApp comercial.
- `js/supabase-client.js`: cria uma única conexão reutilizável com o Supabase.
- `js/pages/`: controla o comportamento específico de cada página.
- `js/services/`: encapsula operações de autenticação, banco, RPC e Storage,
  sem manipular a tela.
- `js/ui/`: implementa seleção de fotos, cartões e galeria, sem fazer consultas.
- `supabase/`: contém o SQL do banco, políticas RLS, Storage e o guia de
  execução no painel do Supabase.
- `README.md`, `MAPA-PROJETO.md` e `AGENTS.md`: documentação de uso,
  arquitetura e regras de colaboração.
- `publicacao.zip`: pacote do site para hospedagem, sem material de manutenção.

## Verificação antes de uso externo

Confirme no ambiente real o schema, a migração quando aplicável, as políticas
RLS, as RPCs, o bucket e o perfil de vendedora. Teste login, criação de lista,
envio de foto, mudança de status, exclusões e o link público. Confira também
galeria, teclado, gesto de deslizar, destino do WhatsApp e telas estreitas e
largas. A presença da configuração no código não comprova esses resultados.
