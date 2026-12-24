$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
Push-Location $raiz
try {
    $versao = (Get-Content -LiteralPath 'apps/desktop/package.json' -Raw | ConvertFrom-Json).version
    if ($versao -notmatch '^\d+\.\d+\.\d+$') { throw 'Versao invalida no pacote.' }
    $arquivo = Join-Path $raiz ('release/Castelinho-PDV-Instalador-' + $versao + '-x64.exe')
    $checksum = $arquivo + '.sha256'
    $notas = Join-Path $raiz ('docs/ATUALIZACAO-' + $versao + '.md')
    foreach ($item in @($arquivo, $checksum, $notas)) { if (!(Test-Path -LiteralPath $item -PathType Leaf)) { throw ('Arquivo nao encontrado: ' + $item) } }
    $esperado = ((Get-Content -LiteralPath $checksum -Raw).Trim() -split '\s+')[0]
    if ((Get-FileHash -LiteralPath $arquivo -Algorithm SHA256).Hash -ine $esperado) { throw 'O instalador foi alterado depois da verificacao. Gere e verifique novamente.' }
    & gh auth status
    if ($LASTEXITCODE -ne 0) { throw 'Entre no GitHub com gh auth login e execute este arquivo novamente.' }
    & gh release view ('v' + $versao) --repo mDoxSeven/castelinho --json url 2>$null
    if ($LASTEXITCODE -eq 0) { throw 'Esta versao ja existe no GitHub. Confira a publicacao antes de reenviar.' }
    $preparados = @(& git diff --cached --name-only)
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel consultar o repositorio.' }
    if ($preparados.Count -gt 0) { throw 'Existem arquivos preparados para outro commit. Revise-os antes de publicar.' }
    # Inclui o PDV atual; o site separado, dados locais e arquivos de agentes ficam fora.
    $fontes = @('README.md','CHANGELOG.md','SECURITY.md','PUBLICAR-ATUALIZACAO.cmd','package.json','package-lock.json','apps','packages','scripts','.github','docs/ATUALIZACAO-*.md','docs/MANUAL-OPERACAO.md','docs/MANUAL-INSTALACAO-E-DUVIDAS.html')
    & git add -- $fontes
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o codigo da atualizacao.' }
    & git diff --cached --quiet
    if ($LASTEXITCODE -eq 1) {
        & git commit -m ('Atualiza o Castelinho PDV (' + $versao + ')')
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao registrar o codigo.' }
    } elseif ($LASTEXITCODE -ne 0) { throw 'Falha ao conferir o codigo preparado.' }
    & git push origin HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao enviar o codigo ao GitHub.' }
    $commit = (& git rev-parse HEAD).Trim()
    & gh release create ('v' + $versao) $arquivo $checksum --repo mDoxSeven/castelinho --target $commit --title ('Castelinho PDV ' + $versao) --notes-file $notas
    if ($LASTEXITCODE -ne 0) { throw 'A publicacao nao foi confirmada. Confira a versao no GitHub antes de repetir.' }
} finally { Pop-Location }
