$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$snapshotRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'files'))
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json

# Valida toda a cópia antes de substituir qualquer arquivo do projeto.
foreach ($entry in $manifest) {
  $source = [IO.Path]::GetFullPath((Join-Path $snapshotRoot $entry.path))
  $target = [IO.Path]::GetFullPath((Join-Path $projectRoot $entry.path))
  if (-not $source.StartsWith($snapshotRoot + '\', [StringComparison]::OrdinalIgnoreCase) -or
      -not $target.StartsWith($projectRoot + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'O manifesto contém um caminho fora do projeto.'
  }
  if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $entry.sha256) {
    throw "O backup não passou na conferência: $($entry.path)"
  }
}

foreach ($entry in $manifest) {
  $target = Join-Path $projectRoot $entry.path
  [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
  Copy-Item -LiteralPath (Join-Path $snapshotRoot $entry.path) -Destination $target -Force
}

$addedModule = [IO.Path]::GetFullPath((Join-Path $projectRoot 'js\ui\item-batch-editor.js'))
if (-not $addedModule.StartsWith($projectRoot + '\', [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Caminho inesperado para o módulo adicionado.'
}
if (Test-Path -LiteralPath $addedModule) { Remove-Item -LiteralPath $addedModule }

foreach ($entry in $manifest) {
  if ((Get-FileHash -LiteralPath (Join-Path $projectRoot $entry.path) -Algorithm SHA256).Hash -ne $entry.sha256) {
    throw "Arquivo restaurado divergente: $($entry.path)"
  }
}
Write-Output 'Estado anterior ao cadastro de vários brinquedos restaurado e conferido.'
