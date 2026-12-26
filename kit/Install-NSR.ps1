<#
.SYNOPSIS
    Assemble NS Remastered à partir de votre Half-Life. Votre installation Steam est lue, jamais modifiée.
.EXAMPLE
    .\Install-NSR.ps1
    .\Install-NSR.ps1 -HalfLifePath 'D:\Jeux\Half-Life'
#>
[CmdletBinding()]
param(
    [string]$HalfLifePath,
    [string]$NsZip,
    [string]$Destination = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'NSRemastered'),
    [string]$SteamPath,
    [string]$XashPath = (Join-Path $PSScriptRoot 'xash3d'),
    [string]$NsZipSha256 = '5fcde859156f613f6cd968ac614b089b2059280582f71d7f23bb989c1f8d0fe1'
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$NsUrl = 'https://github.com/ENSL/NS/releases/download/v3.3b9/ns_v33b9_full.zip'
$Marker = 'installe-par-nsr.txt'
$Preserved = 'ns/config.cfg', 'ns/userconfig.cfg', 'ns/video.cfg', 'ns/opengl.cfg'

function Find-HalfLife {
    if (-not $SteamPath) {
        $SteamPath = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
    }
    if (-not $SteamPath) { return }
    $libraries = @($SteamPath)
    $vdf = Join-Path $SteamPath 'steamapps/libraryfolders.vdf'
    if (Test-Path -LiteralPath $vdf) {
        $text = [IO.File]::ReadAllText($vdf, [Text.Encoding]::UTF8)
        $libraries += [regex]::Matches($text, '"path"\s+"([^"]+)"') | ForEach-Object { $_.Groups[1].Value.Replace('\\', '\') }
    }
    $libraries | ForEach-Object { Join-Path $_ 'steamapps/common/Half-Life' } |
        Where-Object { Test-Path -LiteralPath (Join-Path $_ 'valve/liblist.gam') } | Select-Object -First 1
}

# --- Vérifications, avant toute écriture ---
if (-not $HalfLifePath) { $HalfLifePath = Find-HalfLife }
if (-not $HalfLifePath -or -not (Test-Path -LiteralPath (Join-Path $HalfLifePath 'valve/liblist.gam'))) {
    throw "Half-Life est introuvable. Installez-le depuis Steam, ou indiquez son dossier : .\Install-NSR.ps1 -HalfLifePath 'D:\...\Half-Life'"
}
if (-not (Test-Path -LiteralPath (Join-Path $XashPath 'xash3d.exe'))) {
    throw "Le dossier xash3d du kit est incomplet : $XashPath. Extrayez tout le kit avant de lancer l'installation."
}
$installed = Test-Path -LiteralPath $Destination
if ($installed -and -not (Test-Path -LiteralPath (Join-Path $Destination $Marker))) {
    throw "Le dossier $Destination existe déjà et n'a pas été créé par ce kit. Choisissez-en un autre avec -Destination."
}

$staging = "$Destination.nouveau"
if (Test-Path -LiteralPath $staging) {
    if (-not (Test-Path -LiteralPath (Join-Path $staging $Marker))) { throw "Le dossier $staging existe déjà. Renommez-le puis relancez." }
    Remove-Item -LiteralPath $staging -Recurse -Force
}
New-Item -ItemType Directory -Force $staging | Out-Null
[IO.File]::WriteAllText((Join-Path $staging $Marker), 'Dossier créé par Install-NSR.ps1')

try {
    if (-not $NsZip) {
        $NsZip = Join-Path $staging 'ns.zip'
        Write-Host 'Téléchargement de Natural Selection 3.3 beta 9 (219 Mo)...'
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -UseBasicParsing $NsUrl -OutFile $NsZip
    }
    if ((Get-FileHash -LiteralPath $NsZip -Algorithm SHA256).Hash -ne $NsZipSha256) {
        throw "L'empreinte de l'archive Natural Selection est incorrecte : téléchargement incomplet ou autre version. Relancez l'installation."
    }

    Write-Host "Copie des fichiers de Half-Life depuis $HalfLifePath..."
    Copy-Item -LiteralPath (Join-Path $HalfLifePath 'valve') -Destination $staging -Recurse
    Write-Host 'Extraction de Natural Selection...'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($NsZip, $staging)
    $downloaded = Join-Path $staging 'ns.zip'
    if (Test-Path -LiteralPath $downloaded) { Remove-Item -LiteralPath $downloaded }

    Get-ChildItem -LiteralPath $XashPath | Copy-Item -Destination $staging -Recurse -Force
    foreach ($name in 'materials') {
        $extra = Join-Path $PSScriptRoot $name
        if (Test-Path -LiteralPath $extra) { Copy-Item -LiteralPath $extra -Destination (Join-Path $staging 'ns') -Recurse -Force }
    }

    $run = "@echo off`r`ncd /d `"%~dp0`"`r`nstart `"`" xash3d.exe -game ns -bugcomp always_textinput -log -dev 1"
    [IO.File]::WriteAllText((Join-Path $staging 'Lancer-NSR.cmd'), "$run +host_allow_materials 0`r`n")
    [IO.File]::WriteAllText((Join-Path $staging 'Lancer-NSR-nouveau-marine.cmd'), "$run +host_allow_materials 1`r`n")

    if ($installed) {
        foreach ($file in $Preserved) {
            $old = Join-Path $Destination $file
            if (Test-Path -LiteralPath $old) { Copy-Item -LiteralPath $old -Destination (Join-Path $staging $file) -Force }
        }
        Remove-Item -LiteralPath $Destination -Recurse -Force
    }
    Move-Item -LiteralPath $staging -Destination $Destination
}
catch {
    if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force }
    throw
}

if ($env:WINDIR -and -not (Test-Path (Join-Path $env:WINDIR 'SysWOW64\msvcp140.dll'))) {
    Write-Warning 'Il manque le composant Microsoft Visual C++ (x86). Installez-le : https://aka.ms/vc14/vc_redist.x86.exe'
}
Write-Host "Terminé. Lancez : $(Join-Path $Destination 'Lancer-NSR.cmd')"
