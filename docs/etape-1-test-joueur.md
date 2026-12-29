# Premier test sur votre PC

Il faut Windows 10 ou 11 en 64 bits et Half-Life installé depuis Steam.

1. Extrayez tous les fichiers zip **au même endroit** : ils se complètent. Prévoyez 8 Go libres.
2. Double-cliquez sur `Installer.cmd`. Il télécharge Natural Selection (219 Mo) et copie les fichiers de Half-Life. Votre installation Steam n'est pas modifiée.
3. Ouvrez le dossier `%LOCALAPPDATA%\NSRemastered` et lancez `Lancer-NSR-remaster.cmd`.

`Lancer-NSR.cmd` lance le même jeu avec les textures d'origine, pour comparer.

`Lancer-NSR-nouveau-rendu.cmd` ajoute le nouveau rendu : lumières, ombres, reflets et matières. Il est à l'essai.
En jeu, **F9** passe de l'ancien rendu au nouveau. S'il ne démarre pas ou s'il est lent, revenez à `Lancer-NSR-remaster.cmd`.

Les nouvelles textures sont réglées pour le gamma livré avec NS (2.95). Si vous le changez, elles paraîtront un peu plus claires ou plus sombres que l'original.

Windows peut afficher un avertissement : ces fichiers ne sont pas signés.
Si Half-Life n'est pas trouvé, ouvrez une invite de commandes dans le dossier du kit et tapez :
`Installer.cmd -HalfLifePath "D:\...\Half-Life"`

## À vérifier

| Point | Oui / non | Remarque ou capture |
|---|---|---|
| Le menu de Natural Selection s'affiche | | |
| La carte `ns_eclipse` se charge | | |
| On peut choisir son équipe | | |
| Les nouvelles textures s'affichent, sans couture ni trou | | |
| Le jeu reste fluide | | |
| Le nouveau rendu démarre, F9 change l'image | | |
| Images par seconde (console, touche ² ou ~ : `cl_showfps 1` puis `fps_max 300`) avec puis sans le nouveau rendu | | |
| Le skulk resculpté s'affiche et bouge bien (console : `r_nsr_sculpt 0` puis `1`) | | |
| La mitrailleuse refaite s'affiche bien au repos, au tir et au rechargement | | |
| Les aliens se voient aussi bien qu'avant avec le nouveau rendu | | |
| Le chat fonctionne | | |
| La vue du commandant fonctionne | | |
| Un marine peut construire un bâtiment | | |
| Un alien peut évoluer | | |
| Le son fonctionne | | |
| Une partie complète contre des bots se termine | | |
| Un second joueur peut rejoindre | | |

## En cas de problème

Envoyez une capture et le fichier `engine.log` du dossier `%LOCALAPPDATA%\NSRemastered`.
Pour désinstaller, supprimez ce dossier.
