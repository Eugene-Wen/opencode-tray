# send-command.ps1 — send a single command to the opencode tray helper
# Usage: powershell.exe -File send-command.ps1 -PipeName <pipe> -Command <HIDE|SHOW|TOGGLE|EXIT|PING>
param(
    [Parameter(Mandatory = $true)][string]$PipeName,
    [Parameter(Mandatory = $true)][string]$Command
)

$p = New-Object System.IO.Pipes.NamedPipeClientStream('.', $PipeName, [System.IO.Pipes.PipeDirection]::Out)
try {
    $p.Connect(8000)
} catch {
    Write-Error "tray helper connect failed: $($_.Exception.Message)"
    exit 1
}
$bytes = [System.Text.Encoding]::ASCII.GetBytes($Command + "`n")
$p.Write($bytes, 0, $bytes.Length)
$p.Flush()
$p.Dispose()
exit 0
