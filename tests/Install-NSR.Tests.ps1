BeforeAll {
    $script:Kit = Join-Path $PSScriptRoot '../kit/Install-NSR.ps1'

    function New-File($Path, $Text) {
        New-Item -ItemType Directory -Force (Split-Path $Path) | Out-Null
        [IO.File]::WriteAllText($Path, $Text)
    }
    function New-World($Root, $Library) {
        # Steam dans un dossier, Half-Life dans une autre bibliothèque
        $steam = Join-Path $Root 'Steam'
        $escaped = $Library.Replace('\', '\\')
        New-File (Join-Path $steam 'steamapps/libraryfolders.vdf') "`"libraryfolders`"`n{`n`"0`"`n{`n`"path`"`t`t`"$($steam.Replace('\','\\'))`"`n}`n`"1`"`n{`n`"path`"`t`t`"$escaped`"`n}`n}"
        New-File (Join-Path $Library 'steamapps/common/Half-Life/valve/liblist.gam') 'game "Half-Life"'
        New-File (Join-Path $Library 'steamapps/common/Half-Life/valve/sound/a.wav') 'son'
        $src = Join-Path $Root 'nszip'
        New-File (Join-Path $src 'ns/liblist.gam') 'game "Natural Selection"'
        New-File (Join-Path $src 'ns/config.cfg') 'config livree'
        $zip = Join-Path $Root 'ns.zip'
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [IO.Compression.ZipFile]::CreateFromDirectory($src, $zip)
        $xash = Join-Path $Root 'xash3d'
        New-File (Join-Path $xash 'xash3d.exe') 'exe'
        New-File (Join-Path $xash 'valve/extras.pk3') 'extras'
        @{
            Steam = $steam; Zip = $zip; Xash = $xash; HL = Join-Path $Library 'steamapps/common/Half-Life'
            Sha = (Get-FileHash $zip -Algorithm SHA256).Hash; Dest = Join-Path $Root 'NS Remastered'
        }
    }
    function Install($W, $Extra = @{}) {
        $p = @{ SteamPath = $W.Steam; NsZip = $W.Zip; NsZipSha256 = $W.Sha; XashPath = $W.Xash; Destination = $W.Dest } + $Extra
        & $script:Kit @p
    }
}

Describe 'Install-NSR' {
    BeforeEach {
        $script:Root = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid())
        $script:W = New-World $Root (Join-Path $Root 'Jeux vidéo/Bibliothèque Steam')
    }
    AfterEach { Remove-Item -Recurse -Force $Root }

    It 'trouve Half-Life dans une seconde bibliothèque et assemble le jeu' {
        Install $W
        foreach ($f in 'xash3d.exe', 'valve/liblist.gam', 'valve/extras.pk3', 'ns/liblist.gam', 'Lancer-NSR.cmd') {
            Join-Path $W.Dest $f | Should -Exist
        }
    }
    It 'échoue proprement sans Half-Life' {
        Remove-Item -Recurse $W.HL
        { Install $W } | Should -Throw '*-HalfLifePath*'
        $W.Dest | Should -Not -Exist
    }
    It "échoue proprement si l'archive NS est mauvaise" {
        $W.Sha = '0' * 64
        { Install $W } | Should -Throw '*empreinte*'
        $W.Dest | Should -Not -Exist
    }
    It 'conserve config.cfg à la relance' {
        Install $W
        [IO.File]::WriteAllText((Join-Path $W.Dest 'ns/config.cfg'), 'mes touches')
        Install $W
        Get-Content -Raw (Join-Path $W.Dest 'ns/config.cfg') | Should -Be 'mes touches'
    }
    It 'ne modifie pas le dossier Steam' {
        $state = { Get-ChildItem -Recurse -File $W.HL | ForEach-Object { "$($_.FullName) $($_.LastWriteTimeUtc.Ticks) $($_.Length)" } }
        $before = & $state
        Install $W
        & $state | Should -Be $before
    }
    It "refuse d'écraser un dossier qu'il n'a pas créé" {
        New-File (Join-Path $W.Dest 'photos/vacances.jpg') 'important'
        { Install $W } | Should -Throw '*déjà*'
        Join-Path $W.Dest 'photos/vacances.jpg' | Should -Exist
    }
    It 'installe le jeu même si les textures sont illisibles' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path $pack 'liste.txt') 'a.jpg|common/a'
        New-File (Join-Path $pack 'images/a.jpg') 'pas une image'
        Install $W @{ TexturesPath = $pack } 3>$null
        Join-Path $W.Dest 'xash3d.exe' | Should -Exist
        Join-Path $W.Dest 'Lancer-NSR-remaster.cmd' | Should -Not -Exist
    }
    It 'demande de compléter le kit si une image manque' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path $pack 'liste.txt') 'a.jpg|common/a'
        { Install $W @{ TexturesPath = $pack } } | Should -Throw '*incomplet*'
        $W.Dest | Should -Not -Exist
    }
    It 'vérifie aussi le pack de textures Half-Life' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path "$pack-halflife" 'liste.txt') 'z.jpg|common/z'
        { Install $W @{ TexturesPath = $pack } } | Should -Throw '*incomplet*'
    }
    It 'vérifie aussi le pack de modèles refaits' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path "$pack-modeles" 'liste.txt') 'z.jpg|common/z'
        { Install $W @{ TexturesPath = $pack } } | Should -Throw '*incomplet*'
    }
    It 'vérifie aussi le pack de murs en pleine taille' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path "$pack-cartes" 'liste.txt') 'z.jpg|common/z'
        { Install $W @{ TexturesPath = $pack } } | Should -Throw '*incomplet*'
    }
    It "copie tels quels les fichiers d'interface du pack" {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path $pack 'liste.txt') ''
        New-File (Join-Path $pack 'fichiers/ns_addon/sprites/mainhud.spr') 'interface fine'
        Install $W @{ TexturesPath = $pack } 3>$null
        [IO.File]::ReadAllText((Join-Path $W.Dest 'ns_addon/sprites/mainhud.spr')) | Should -Be 'interface fine'
        Join-Path $W.Dest 'Lancer-NSR-remaster.cmd' | Should -Exist
    }
    It 'installe la lumière calculée des cartes' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path "$pack-lumiere" 'liste.txt') ''
        New-File (Join-Path "$pack-lumiere" 'fichiers/ns/materials/lumiere/ns_eclipse.lux') 'lumiere'
        Install $W @{ TexturesPath = $pack } 3>$null
        [IO.File]::ReadAllText((Join-Path $W.Dest 'ns/materials/lumiere/ns_eclipse.lux')) | Should -Be 'lumiere'
    }
    It 'installe les modèles sculptés' {
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path "$pack-sculptures" 'liste.txt') ''
        New-File (Join-Path "$pack-sculptures" 'fichiers/ns/materials/models/player/alien1/alien1.nsm') 'skulk'
        Install $W @{ TexturesPath = $pack } 3>$null
        [IO.File]::ReadAllText((Join-Path $W.Dest 'ns/materials/models/player/alien1/alien1.nsm')) | Should -Be 'skulk'
    }
    It 'ajoute un lanceur et la touche F9 quand le kit contient le nouveau rendu' {
        New-File (Join-Path $W.Xash 'ref_nsr.dll') 'rendu'
        Install $W
        Join-Path $W.Dest 'ref_nsr.dll' | Should -Exist
        $new = [IO.File]::ReadAllText((Join-Path $W.Dest 'Lancer-NSR-nouveau-rendu.cmd'))
        $new | Should -BeLike '*-ref nsr *+host_allow_materials 0 *+exec nsr-rendu.cfg*'
        [IO.File]::ReadAllText((Join-Path $W.Dest 'ns/nsr-rendu.cfg')) | Should -BeLike 'bind "F9" "toggle r_nsr"*'
        [IO.File]::ReadAllText((Join-Path $W.Dest 'Lancer-NSR.cmd')) | Should -Not -BeLike '*nsr-rendu*'
    }
    It "n'ajoute pas ce lanceur quand le nouveau rendu est absent" {
        Install $W
        Join-Path $W.Dest 'Lancer-NSR-nouveau-rendu.cmd' | Should -Not -Exist
        Join-Path $W.Dest 'ns/nsr-rendu.cfg' | Should -Not -Exist
    }
    It 'utilise les nouvelles textures avec le nouveau rendu' {
        New-File (Join-Path $W.Xash 'ref_nsr.dll') 'rendu'
        $pack = Join-Path $Root 'textures'
        New-File (Join-Path $pack 'liste.txt') ''
        Install $W @{ TexturesPath = $pack } 3>$null
        [IO.File]::ReadAllText((Join-Path $W.Dest 'Lancer-NSR-nouveau-rendu.cmd')) | Should -BeLike '*+host_allow_materials 1 +fs_mount_addon 1*'
    }
}
