[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$InstanceUuid,

  [Parameter(Mandatory = $true)]
  [string]$ZipPath
)

$ErrorActionPreference = "Stop"

if ($PSVersionTable.PSVersion.Major -lt 7) {
  throw "Se requiere PowerShell 7 o posterior. Abre pwsh, no Windows PowerShell 5.1."
}

$resolvedZip = (Resolve-Path -LiteralPath $ZipPath).Path
if ([IO.Path]::GetExtension($resolvedZip) -ne ".zip") {
  throw "El archivo indicado no es un ZIP."
}

$tokenSecure = Read-Host "Roku Cloud Emulator Personal Access Token" -AsSecureString
$tokenPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($tokenSecure)
try {
  $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPtr)
}
finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPtr)
}

$passwordSecure = Read-Host "Contraseña de Developer Mode del dispositivo virtual" -AsSecureString
$credential = [Management.Automation.PSCredential]::new("rokudev", $passwordSecure)

$uri = "https://device.rce.roku.com/instance/$InstanceUuid/api/v0/ports/80/http/plugin_install"
$headers = @{ "X-Authorization" = "Bearer $token" }
$form = @{
  mysubmit = "Install"
  archive = Get-Item -LiteralPath $resolvedZip
}

Write-Host "Subiendo el paquete a Roku Cloud Emulator..."
try {
  $response = Invoke-WebRequest -Uri $uri -Method Post -Authentication Digest -Credential $credential -Headers $headers -Form $form
  Write-Host "El servidor respondió HTTP $([int]$response.StatusCode)."
  Write-Host "Respuesta del instalador:"
  Write-Host $response.Content
  Write-Host ""
  Write-Host "Importante: Roku puede devolver HTTP 200 incluso si la instalación falló."
  Write-Host "Confirma el resultado en el Device Viewer antes de dar la instalación por válida."
}
finally {
  $token = $null
  $headers = $null
  $form = $null
  $credential = $null
  $tokenSecure.Dispose()
  $passwordSecure.Dispose()
}
