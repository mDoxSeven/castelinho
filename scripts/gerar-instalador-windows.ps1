param([switch]$ReutilizarPacote, [switch]$ReutilizarAplicativo)
$ErrorActionPreference = 'Stop'
$raizProjeto = Split-Path $PSScriptRoot -Parent
$programa = Join-Path $raizProjeto 'apps\desktop\dist\win-unpacked'
$saida = Join-Path $raizProjeto 'release'
$icone = Join-Path $raizProjeto 'apps\desktop\dist\.icon-ico\icon.ico'
$compilador = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$compactador = Join-Path $raizProjeto 'node_modules\7zip-bin\win\x64\7za.exe'
$pacote = Join-Path $saida 'Castelinho-PDV-Aplicativo.7z'
$fonte = Join-Path $PSScriptRoot 'InstaladorWindows.cs'
New-Item -ItemType Directory -Path $saida -Force | Out-Null

if (!$ReutilizarPacote -and !$ReutilizarAplicativo) {
    Push-Location $raizProjeto
    try {
        & npm run build
        if ($LASTEXITCODE -ne 0) { throw 'Falha na compilacao do PDV.' }
        Push-Location (Join-Path $raizProjeto 'apps\desktop')
        try {
            & npx electron-builder --win --x64 --dir --config.electronDist=../../node_modules/electron/dist
            if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o aplicativo.' }
        } finally { Pop-Location }
    } finally { Pop-Location }
}

$referencias = @('/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', '/reference:Microsoft.CSharp.dll')
& $compilador /nologo /target:winexe /platform:x64 /optimize+ /define:UNINSTALLER @referencias "/win32icon:$icone" "/out:$(Join-Path $programa 'Desinstalar Castelinho PDV.exe')" $fonte
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o desinstalador.' }

if (!$ReutilizarPacote) {
    if (Test-Path -LiteralPath $pacote) { Remove-Item -LiteralPath $pacote }
    Push-Location -LiteralPath $programa
    try {
        & $compactador a -t7z -mx=5 -mmt=4 $pacote '*'
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao compactar o aplicativo.' }
    } finally { Pop-Location }
}
if (!(Test-Path -LiteralPath $pacote)) { throw 'Pacote do aplicativo nao encontrado.' }

$versao = (Get-Content -LiteralPath (Join-Path $raizProjeto 'apps/desktop/package.json') -Raw | ConvertFrom-Json).version
$instalador = Join-Path $saida ('Castelinho-PDV-Instalador-' + $versao + '-x64.exe')
$logo = Join-Path $raizProjeto 'apps\desktop\build\icon.png'
$licenca = Join-Path $PSScriptRoot '7zip-LICENSE.txt'
& $compilador /nologo /target:winexe /platform:x64 /optimize+ @referencias "/win32icon:$icone" "/resource:$pacote,aplicativo.7z" "/resource:$compactador,7za.exe" "/resource:$logo,logo.png" "/resource:$licenca,7zip-LICENSE.txt" "/resource:$(Join-Path $programa 'Desinstalar Castelinho PDV.exe'),desinstalador.exe" "/out:$instalador" $fonte
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o instalador.' }
Write-Output "Instalador gerado: $instalador"
Get-Item -LiteralPath $instalador | Select-Object Name, Length
