# Chapitre 3 — L'appartement

Suite directe du dock : Abel s'est montré, Ilan a le billet écrit de la main de Maëlle. Il rentre l'affronter. Huis clos, la nuit, durée visée 30 à 40 min. C'est le **milieu du jeu** : à la fin, l'oiseau parle avec la voix d'Ilan d'il y a sept ans, et tout bascule.

## Lieux
- **`salon`** : le petit appartement au-dessus de l'atelier. Une table près de la fenêtre, où Maëlle est assise de dos, tournée vers la vitre et le phare lointain au bord de la coupole. Sa lampe sur le rebord, qui grésille. La chaise de Lina, toujours à table. Le coin cuisine et sa cafetière. Le tableau de liège (mots, factures). La porte de la chambre de Lina.
- **`chambre`** : la chambre de Lina, intacte depuis sept ans. Le lit, le mobile d'étoiles au plafond, ses dessins de moteurs punaisés au mur, le bureau au tiroir verrouillé.

## Maëlle
Elle ne parle pas. Elle répond par écrit sur un carnet (répliques `by: maelle` sans voix, présentées entre guillemets, « Elle écrit : … »), par des gestes, des objets. Elle ne regarde jamais Ilan en face (assise de dos, trois quarts).

## Les pistes
1. **Le carnet.** Au début, Maëlle ne réagit pas. Ilan fait du café et sert **deux tasses** par habitude (geste d'identification). Il pose une tasse devant elle : elle pousse son carnet vers lui. Désormais on peut « parler » avec elle, et elle répond par écrit. Lui montrer le billet : « Oui. C'est mon écriture. » puis « Je ne l'ai pas vendue. » ; la photo : sa main tremble.
2. **La lampe et la chaise.** La lampe de Maëlle grésille ; elle regarde l'horloge. Ilan veut la réparer : avant le carnet, elle pose la main dessus. Après, elle le laisse faire (outil). La lampe réparée, c'est « l'heure » : Maëlle, les deux mains sur le volet de la lampe, envoie son signal vers le phare (longs, courts). Elle ne peut plus retenir la chaise de Lina : Ilan la prend.
3. **Le mobile et le tiroir.** Dans la chambre, le tiroir du bureau a une petite serrure mécanique. Ilan reconnaît **sa propre façon de tailler les pênes**, et n'a aucun souvenir de l'avoir faite (indice honnête de l'effacement). Le mobile est trop haut : avec la chaise, Ilan l'atteint. L'étoile du milieu est une clé (une astuce de père). Avec la clé, Ilan ouvre le tiroir et y trouve les **lettres de Lina**, jamais montrées : « Maman, est-ce que papa se souvient de moi ? ». Avec l'outil, il ouvre aussi le boîtier à musique du mobile et y prend un **ressort** fin.
4. **Convergence : l'oiseau.** Oiseau démonté + ressort = oiseau réparé. Ilan le tend à Maëlle :
   - Lettres pas lues : elle le repousse, et écrit « Le tiroir d'abord. »
   - Lettres lues : elle le remonte elle-même ; elle savait.
   - Cinématique `flash_oiseau` : l'oiseau chante la berceuse, puis la voix d'Ilan, enregistrée il y a sept ans : « Si tu entends ça, c'est que tu as tout oublié. C'est moi qui l'ai fait partir. Et c'est moi qui ai choisi de t'oublier. Ne cherche pas… Sauf si elle t'appelle. »
   - Lettres lues, mais signal pas encore envoyé : « Pas encore. » « Elle t'a demandé quelque chose. Fais-le d'abord. »
   - Après l'oiseau, Maëlle écrit le nom de la Dre Aube Ferrant et l'adresse de la clinique : on enchaîne sur le chapitre 4.
5. **Le signal au phare** (ajouté). Dans ses lettres, Lina demande à son père de lui envoyer *son* signal : « notre chanson. Une étoile pour un éclat long, un dors pour un court. » La ligne de la berceuse est gravée sur le disque du boîtier à musique du mobile : « Petite étoile, dors, dors ; étoile des docks, dors. » → long, court, court, long, court. Lampe réparée et lettres lues : Maëlle tend la lampe à Ilan (gros plan `lampe_signal`, sans marche : le **levier** fait un éclat long, le **volet** un éclat court, flag numérique `eclats`, une erreur remet à zéro). Le phare répond par la même séquence (flag `signal_lina`).

## Médias
- Deux décors, un personnage (Maëlle assise de dos, sans animation d'attente : elle respire), la chaise en image posée (`props`), le tiroir ouvert en image posée.
- Icônes : tasse, chaise, étoile-clé, lettres, oiseau réparé.
- La cinématique : l'oiseau sur la table dans la lumière de la lampe, la voix d'Ilan (« Laurent ») passée dans un filtre de vieil enregistrement, la berceuse fredonnée (`fredonne.mp3`).

## Aide (trois niveaux par piste)
`carnet`, `lampe`, `mobile`, `tiroir`, `phare`, `oiseau`.
