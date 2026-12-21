# Lista de Presentes — Happy Kids: novo visual de teste

Cópia experimental criada em 21/12/2026 para avaliar uma interface mais alegre,
preservando os fluxos do projeto original.

O recorte atual usa cabeçalhos neutros. No catálogo, a logo está centralizada e
maior, com mais respiro; nome e data seguem alinhados à esquerda. A cliente pode
ordenar por menor/maior preço e escolher Todos, Disponíveis ou Comprados. Busca e
faixa de preço foram retiradas. A ordem inicial é menor preço primeiro. Menus e
galeria mantêm transições discretas, movimento reduzido e teclado preservados.

Leia [VISUAL-NOVO.md](VISUAL-NOVO.md) para abrir a prévia, entender as alterações,
ver os testes e os limites. O ponto de partida é `admin.html`; o catálogo é
`lista.html?lista=SLUG_DA_LISTA`.

```powershell
node ".\visual novo teste\iniciar-preview.cjs"
```

Execute o comando acima na pasta original. Se o terminal já estiver nesta cópia,
use `node iniciar-preview.cjs`. Abra http://127.0.0.1:5521/admin.html.

A cópia usa o mesmo Supabase do projeto original. Alterações salvas com conta
real afetam os dados reais. Os testes da renovação usaram serviços simulados.
Sessão e rascunhos locais ficam separados do original quando a porta é diferente.

HTML5, CSS puro e JavaScript ES6+ com módulos. Supabase JS por CDN; sem framework,
bundler ou dependências de execução instaladas. A tipografia usa Google Fonts.
O Node.js serve apenas como opção de servidor local, não como requisito de hospedagem.

Há 31 arquivos de execução, incluindo a nova folha `css/visual-test.css`. Não há
ZIP nesta cópia e o `publicacao.zip` da raiz original não foi alterado.

O [mapa](MAPA-PROJETO.md), o [AGENTS.md](AGENTS.md) e as instruções em
[supabase/SETUP.md](supabase/SETUP.md) documentam os fluxos e o banco preservados.
As datas de levantamentos anteriores nesses documentos são históricas.
