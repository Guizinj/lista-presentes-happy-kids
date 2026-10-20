# Rollback anterior ao cadastro de vários brinquedos

Snapshot solicitado em 20/10/2026, antes de qualquer alteração deste recorte.
`files/` guarda os arquivos atuais do site, documentação, SQL e `publicacao.zip`.
`manifest.json` registra o SHA-256 de cada arquivo; Git não foi copiado.

Para restaurar, execute a partir da raiz do projeto:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .rollback/batch-add-2026-10-20/restore.ps1
```

O script valida todos os hashes antes de copiar, restaura os arquivos e remove
apenas o novo módulo `js/ui/item-batch-editor.js`. Depois confere o resultado.
Ele substitui alterações locais posteriores nos arquivos do snapshot.

O rollback é local: não desfaz brinquedos ou fotos já salvos no Supabase.
Se já publicou a alteração, publique também os arquivos restaurados.
Este diretório não faz parte do pacote de publicação.
