# Interliga Tecnologia - CMD005
# Execute em uma conta Windows de teste. Sem administrador; não altera políticas.
[CmdletBinding(SupportsShouldProcess)]
param(
    [ValidateSet(1,2,3)][int]$Terminal=1,
    [switch]$MonitorCliente,
    [switch]$AbrirAgora,
    [switch]$Remover
)
$ErrorActionPreference='Stop'
$base='https://interliga-pdv-mercado-cmd001.pointybike16.chatgpt.site/'
$startup=[Environment]::GetFolderPath('Startup')
if (-not (Test-Path -LiteralPath $startup)) { throw 'Pasta de inicializacao nao encontrada.' }
$stationLink=Join-Path $startup 'Interliga PDV - Estacao.lnk'
$monitorLink=Join-Path $startup 'Interliga PDV - Monitor Cliente.lnk'
if ($Remover) {
    foreach ($link in @($stationLink,$monitorLink)) {
        if ((Test-Path -LiteralPath $link) -and $PSCmdlet.ShouldProcess($link,'Remover atalho Interliga')) { Remove-Item -LiteralPath $link }
    }
    return
}
$candidates=@(
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe')
)
$edge=$candidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge nao encontrado. Instale pela fonte oficial antes de executar.' }
$stationUrl=$base+'?estacao='+$Terminal
$monitorUrl=$base+'?cliente='+$Terminal
$wsh=New-Object -ComObject WScript.Shell
function Save-Shortcut([string]$Path,[string]$Url,[string]$Description) {
    if ($PSCmdlet.ShouldProcess($Path,'Criar atalho de inicializacao do PDV')) {
        $shortcut=$wsh.CreateShortcut($Path)
        $shortcut.TargetPath=$edge
        $shortcut.Arguments='--app="'+$Url+'" --start-maximized'
        $shortcut.WorkingDirectory=Split-Path -Parent $edge
        $shortcut.Description=$Description
        $shortcut.Save()
    }
}
Save-Shortcut $stationLink $stationUrl "Interliga PDV Caixa $Terminal"
if ($MonitorCliente) { Save-Shortcut $monitorLink $monitorUrl "Interliga Monitor Cliente Caixa $Terminal" }
elseif ((Test-Path -LiteralPath $monitorLink) -and $PSCmdlet.ShouldProcess($monitorLink,'Remover atalho antigo de monitor')) { Remove-Item -LiteralPath $monitorLink }
if ($AbrirAgora -and $PSCmdlet.ShouldProcess($stationUrl,'Abrir o PDV')) {
    Start-Process -FilePath $edge -ArgumentList @('--app="'+$stationUrl+'"','--start-maximized')
    if ($MonitorCliente) { Start-Process -FilePath $edge -ArgumentList @('--app="'+$monitorUrl+'"','--start-maximized') }
}
Write-Host "Caixa $Terminal configurado para abrir apos login do Windows. Nenhuma senha foi salva."
Write-Host 'Modo app: nao bloqueia o Windows. Posicione o monitor secundario manualmente. A previa privada pode solicitar login ChatGPT.'
