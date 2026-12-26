# Premier test sur votre PC

Il faut Windows 10 ou 11 et Half-Life installé depuis Steam.

1. Extrayez tous les fichiers zip **au même endroit** : ils se complètent. Prévoyez 4 Go libres.
2. Double-cliquez sur `Installer.cmd`. Il télécharge Natural Selection (219 Mo) et copie les fichiers de Half-Life. Votre installation Steam n'est pas modifiée.
3. Ouvrez le dossier `%LOCALAPPDATA%\NSRemastered` et lancez `Lancer-NSR-remaster.cmd`.

`Lancer-NSR.cmd` lance le même jeu avec les textures d'origine, pour comparer.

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
