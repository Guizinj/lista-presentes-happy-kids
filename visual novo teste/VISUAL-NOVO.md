# Novo visual de teste — Happy Kids

Versão de avaliação criada em 21/12/2026. A raiz original e seu `publicacao.zip`
continuam preservados. Nenhuma alteração de schema, RLS ou Storage foi aplicada.

## Abrir a cópia

Com Node.js instalado, execute a partir da pasta original:

```powershell
node ".\visual novo teste\iniciar-preview.cjs"
```

Abra **http://127.0.0.1:5521/admin.html**. A entrada fica em `/index.html`.
Para abrir o catálogo, use `/lista.html?lista=SLUG_DA_LISTA` ou o botão Visualizar.
Encerre o servidor com Ctrl+C. Ele atende apenas neste computador.

A porta deve ser diferente da usada pelo original. Navegadores separam sessão e
IndexedDB por endereço/porta, não pelo nome da pasta. Não abra simplesmente a
subpasta no mesmo endereço do original se quiser separar os rascunhos locais.
Rascunhos existentes no endereço antigo não são migrados nem apagados.

**A cópia utiliza o mesmo Supabase.** Salvar, marcar comprado ou excluir com uma
conta real afeta os mesmos registros e imagens da loja. O servidor de prévia não
simula dados. Os testes automatizados descritos abaixo interceptaram o SDK no
navegador e usaram dados de exemplo, sem gravar no ambiente real.

## Contrato visual

- Fredoka para títulos e preços; Nunito para campos, controles e textos.
- Tokens de marca intactos: rosa `#d73d6f`, laranja `#f66a09`, azul `#24b1a1`,
  verde `#7CBc42`; branco e texto `#273047` como apoio. Superfícies coloridas
  derivam dos tokens, sem uma segunda paleta de marca.
- Cabeçalhos neutros, sem superfícies coloridas ou bordas laterais de marca.
  Logo, títulos menores e data identificam cada tela. No catálogo, a logo é
  centralizada, com mais respiro; nome e data ficam alinhados à esquerda.
  O catálogo usa o nome da criança, sem repetir “Lista de presentes de” no título.
- Uma coluna de aniversariantes no celular e tablet estreito, duas a partir de
  56rem. Capas à esquerda e Gerenciar/Visualizar lado a lado.
- Brinquedos e catálogo mantêm duas colunas no celular e os breakpoints existentes.
- Ações secundárias neutras; salvar em laranja; exclusões com destaque contido e
  confirmação. Foco de teclado dentro do controle, sem offset externo.
- Sem ilustração fictícia de presentes na entrada, rótulos decorativos em caixa
  alta ou animações automáticas de entrada.

O ponto de personalidade está na logo, nas fontes da loja e nas fotos. Cores de
marca continuam nos estados e nas ações, com destaque contido. Não há indicadores
ou estatísticas fictícias.

## Arquivos e fluxo preservado

`css/visual-test.css` reúne a camada visual experimental e é carregado por último
nas quatro páginas. Os estilos originais permanecem como base. O HTML recebe essa
folha, identificação da página pública e a logo no login/entrada; a entrada foi
simplificada. `iniciar-preview.cjs` é apenas uma ferramenta local de desenvolvimento.

Serviços, armazenamento de rascunhos, configurações, SQL e imagens continuam
idênticos aos originais. Os coordenadores das três páginas recebem atributos de
acessibilidade e estados de UI; `js/ui/interaction-feedback.js` centraliza a
modalidade de entrada, carregamento e transições de conteúdo. A galeria reutiliza
essa transição na troca de fotos. Os serviços fazem as mesmas
chamadas ao Supabase. O rascunho continua no IndexedDB, por conta e lista, com
UUID persistente e fila de até três brinquedos.

## Validação

Navegador Chrome com serviços simulados, nas larguras 320, 390, 768 e 1440 px:
busca e período, ordenação, botões lado a lado, criação/edição em diálogo, edição
de brinquedo, disponibilidade, confirmação de exclusão cancelada, login/saída,
menus, galeria, navegação por teclado e WhatsApp apenas para disponíveis.

Também foram exercitados rascunho com quatro fotos, fechamento e recarga,
restauração dos campos, Escape da foto sem fechar o cadastro, e salvamento com
três uploads simultâneos. Os arquivos de teste e dados fictícios ficam fora do
projeto. Fontes reais Fredoka/Nunito foram usadas na inspeção visual.

Sem transbordamento horizontal nas quatro larguras, sem exceções JavaScript e
sem requisições ao Supabase real. Estados de erro/vazio, foto ausente e foco
visível fazem parte da revisão. A preferência por movimento reduzido é preservada.

A validação em aparelho físico, especialmente Safari/iOS, e as operações com
conta real continuam pendentes. Não houve alteração de backend a validar por SQL.

## Refinamento de interações — 21/12/2026

Aplicadas as skills `emil-design-eng`, `animate` e `webapp-testing` fornecidas na
área de trabalho (as duas primeiras agora estão em `.agents/`). Os ajustes são
exclusivos desta cópia de teste.

| Antes | Depois | Motivo |
| --- | --- | --- |
| Pressão sem retorno consistente | Escala discreta em ações por toque/mouse, sem deslocar o layout | Confirmar que o controle recebeu o toque |
| Foco do cartão podia ficar coberto pela foto | Contorno interno sobre a foto e os dados, sem offset externo | Tornar a navegação por teclado perceptível |
| Período escolhido com aparência de campo neutro | Borda e superfície de marca quando há filtro de período | Ajudar a reconhecer o filtro ativo |
| Carregamento indicado principalmente por texto | `aria-busy`, indicador e largura mínima temporária do botão | Comunicar espera e manter o alvo de toque estável |
| Sucesso visual pouco distinto em detalhes | Texto, sinal de confirmação e superfície verde derivada do token | Confirmar a operação sem depender apenas de cor |
| Abertura dos detalhes imediata | Entrada de 280 ms por ponteiro, com opacidade e escala de 0,97 a 1 | Suavizar a chegada dos detalhes sem atrasar o uso |
| Fechar dos detalhes à esquerda após ocultar o rótulo | Botão no canto direito e título em coluna própria | Evitar disputa de espaço com nomes longos |

Movimento usa CSS nativo: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, pressão
de 160 ms e abertura de diálogo de 280 ms. O indicador de progresso usa rotação
linear de 500 ms. Não há animação de entrada da grade ou ao digitar filtros.
As ações de teclado abrem imediatamente. O fechamento nativo é imediato, inclusive
por Escape, sem adiar limpeza, devolução de foco ou qualquer operação.

Com movimento reduzido, não há escala ao pressionar ou abrir, nem rotação do
indicador; a entrada por ponteiro usa somente opacidade por 160 ms. Navegadores
sem `@starting-style` abrem diretamente. Hover de controles é limitado a mouse
com ponteiro preciso; fotos não ampliam ao passar o cursor.

A largura mínima temporária do botão é calculada em JS porque depende do rótulo
renderizado. O valor anterior é restaurado ao terminar, inclusive em falha, e o
limite de 100% evita impor a medida antiga ao reduzir a tela durante um envio.
Isso é uma medida dinâmica de UI, sem CSS inline no HTML.

O sucesso permanece dependente das respostas já usadas pela aplicação. Abrir
WhatsApp não produz confirmação de compra, reserva ou alteração de status.

A rodada adicional verificou aberturas com e sem movimento reduzido, acionamento
por teclado, fechamento rápido/reabertura, pressão, resposta lenta, sucesso após
confirmação e falha com botão reabilitado. Foram coletadas capturas de meio da
transição e dos estados de espera, sucesso e erro.

A revisão de layout usa Playwright para Node disponível no ambiente: o Python
recomendado pela skill não está executável. A inspeção aguarda rede ociosa e as
fontes antes de verificar DOM e capturas; SDK e imagens de exemplo são simulados.
Os nomes longos e sem espaços são conferidos integralmente nos detalhes. O limite
de duas linhas nos cartões é intencional; campos de texto de uma linha continuam
permitindo rolagem interna para editar valores longos.

Foram verificadas as telas 320 × 640, 360 × 740, 390 × 844, 412 × 915, 768 × 900,
1024 × 768 e 1440 × 900. Celulares usam emulação mobile com toque; computadores
usam mouse. Busca por nome/data, resultado vazio, data escolhida, limpeza dos
filtros, menus, detalhes, edição e cadastro foram exercitados após rede ociosa.
Os testes conferem os limites dos controles, alinhamento de Gerenciar/Visualizar,
separação entre título e botão de fechar, posição do rodapé dos formulários e
ausência de transbordamento horizontal. Não foram encontrados cortes indevidos
de controles ou sobreposição nos fluxos testados.

Scripts e capturas ficaram na pasta temporária do sistema (`happy-kids-polish`
e `happy-kids-layout-review`); não entram na hospedagem. Não houve requisições ao
Supabase real nem exceções JavaScript. A validação física em Safari/iOS continua
pendente, assim como a avaliação de sensação do movimento no aparelho da loja.

## Cabeçalhos e filtros do catálogo — recorte atual

Entrada, login, administração, gestão, diálogos e catálogo agora têm cabeçalhos
neutros. Foram removidos os blocos azul/laranja/rosa, a borda lateral colorida e
os espaçamentos que davam aparência de banner. A logo pública agora fica no centro,
com 160 px no celular e 176 px a partir de 40rem, preservando sua proporção. O topo
ganhou respiro; rótulo “Lista de presentes”, nome e data ficam alinhados à esquerda.

`lista.html` oferece ordenação por menor/maior preço e Todos/Disponíveis/Comprados.
`js/pages/public-list.js` combina os controles sobre os dados já retornados pelas
duas RPCs; nenhum filtro faz nova consulta ou altera registros. Busca e faixa de
preço foram removidas da interface, do estado e dos estilos. O estado inicial
mostra todos os presentes com menor preço primeiro.

Itens sem preço seguem visíveis, ao final em ambas as ordenações. Preço zero é
válido e empates preservam a ordem de origem. “Limpar filtros” restaura Todos e
Menor preço, devolvendo o foco à ordenação.
Resultado vazio dos filtros é distinto de lista ainda sem brinquedos.

Cartões abrem o item pelo ID, mesmo depois de filtrar e ordenar. A galeria segue
a ordenação escolhida, mas percorre todos os presentes da lista, inclusive os
comprados e os ocultos pelos filtros. O WhatsApp continua exclusivo dos disponíveis.

Menus surgem a partir do acionador em 160 ms; detalhes mantêm 280 ms. Troca de foto
e alterações dos filtros por ponteiro usam opacidade por 160 ms, sem mover cartões.
Ações de teclado são imediatas; uma tecla cancela transições de
conteúdo em andamento. Movimento reduzido elimina escalas e mantém somente
opacidade. Fechar a galeria cancela a transição pendente. Não há dependência nova.

Validação específica com preço zero, empates e preços ausentes: ordenação inicial,
crescente/decrescente, disponibilidade combinada, resultado vazio, limpeza e
abertura do item correto na galeria. Foram conferidos o centro e a proporção da
logo, o respiro do cabeçalho e a ausência dos campos retirados. Os testes cobriram
320, 360, 390, 412, 768, 1024 e 1440 px, com rodada adicional de movimento reduzido
em 320, 390 e 1440 px, teclado e WhatsApp. Somente as duas RPCs iniciais foram
chamadas durante os testes, com serviços simulados e sem tráfego ao Supabase real.

## Publicação

Esta pasta contém 31 arquivos de execução: quatro HTMLs, seis CSS, 19 módulos JS
e duas imagens/ícones. Documentação, SQL e servidor local não entram no pacote.
Não foi criado ZIP nem modificado o pacote original. A promoção do novo visual
para o site principal depende de avaliação e autorização posteriores.
