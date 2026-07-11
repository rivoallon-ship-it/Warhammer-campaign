# MANAWAR_MODE_SPEC.md
## HexRealm
### Mode de jeu « Manawar » — spécification de game design (lot 0)

Statut : proposition à relire et amender avant tout développement.
Manawar est un jeu de conquête, de gestion et de diplomatie dans l'esprit des jeux par correspondance, conçu pour le moteur de carte HexRealm.
Identifiant technique du mode : `manawar`. Le mode Warhammer existant n'est pas modifié.

Les valeurs chiffrées de ce document font référence ; les points encore ouverts sont listés dans les sections « Choix de conception » (12) et « Points d'équilibrage » (14).

---

## 1. Vision et positionnement

HexRealm propose un second mode de jeu au moment de créer une campagne :

- **Warhammer Age of Sigmar** (mode actuel) : couche de campagne, batailles jouées sur table et saisies par le maître de jeu.
- **Manawar** (nouveau mode) : jeu complet de conquête, gestion et diplomatie, entièrement résolu par le serveur, dans l'esprit des jeux par correspondance — un tour à la fois, des ordres secrets, une chronique par joueur, un brouillard de guerre.

Différences structurantes avec le mode actuel :

| | Warhammer | Manawar |
|---|---|---|
| Ordres par tour | 1 par joueur | Illimités (constructions, mouvements, attaques…) |
| Résolution | Maître de jeu saisit les résultats | 100 % automatique |
| Carte | Entièrement visible | Brouillard de guerre par joueur |
| Victoire | Gloire, fin ouverte | Points par classe, tour final secret |
| Rôle du maître de jeu | Central | Arbitre optionnel |

## 2. Univers

Il y a mille ans, le royaume de **Manawar** couvrait tout le continent. Une nuit, la **Déchirure** — un cataclysme arcanique dont nul ne connaît la cause — a englouti la cour, brisé les routes et rendu les provinces à la friche. Seules quelques **cités franches** ont survécu, protégées par leurs murailles et leurs ateliers.

Une génération de prétendants s'élance aujourd'hui pour ramasser les morceaux : rois sans trône, seigneurs brigands, grands prêtres, nécromanciens, cartographes, conservateurs de reliques et maîtres de guilde. Le continent est jonché des **reliques** de l'ancien royaume, et percé de **failles** laissées par la Déchirure, qui avalent les imprudents pour les recracher à l'autre bout du monde.

Chaque prétendant écrit sa **chronique** : à la fin de la partie, celle qui pèse le plus lourd (en points) fait de son auteur le nouveau souverain.

## 3. Lexique et abréviations

| Terme | Abréviation | Définition |
|---|---|---|
| **Province** | — | Un hexagone de la carte |
| **Cité franche** | — | Province de départ d'un joueur, riche en ateliers |
| **Faille** | — | Hexagone maudit qui téléporte et détruit (section 4.3) |
| **Bannière** | B | Étendard indestructible qui regroupe et déplace des troupes |
| **Soldat** | S | Troupe de combat des bannières |
| **Caravane** | CA | Troupe de transport des bannières |
| **Garnison** | G | Troupe qui protège les ateliers d'une province |
| **Milice** | MI | Troupe qui protège les habitants d'une province |
| **Atelier** | A | Bâtiment de production |
| **Ressource** | RS | Matière extraite des gisements, consommée par les ateliers |
| **Point d'ouvrage** | PO | Production d'un atelier actif ; monnaie des ordres du tour |
| **Habitant** | H | Population d'une province |
| **Fidèle** | F | Habitant converti à la Foi d'un Grand Prêtre |
| **Mort-vivant** | MV | Population relevée par un Nécromancien |
| **Présent** | PR | Ressource distribuée pour déconvertir des fidèles |
| **Relique** | R | Artefact de l'ancien royaume, source de points |
| **Grimoire** | — | L'une des 9 reliques majeures de Manawar |
| **Reliquaire** | — | 12 reliques réunies sur une même province |
| **L'Innommable** | — | Relique chaotique errante |
| **Éclaireur** | — | Troupe sacrifiée pour voir une province voisine |
| **Rituel cataclysmique** | — | Sacrifice de 25 soldats qui rase une province |
| **Croisade** | — | Guerre sainte du Grand Prêtre contre un joueur |
| **Brigandage** | — | Capture de bannières par le Seigneur brigand |
| **Mise en valeur des terres** | — | Aménagement d'une province par le Grand Cartographe |
| **Gisement** | — | Capacité d'extraction de ressources d'une province |
| **Les Sans-Bannière** | — | Le joueur neutre (provinces et bannières sans maître) |
| **Chronique** | — | Rapport de tour personnel de chaque joueur |

Les sept classes de personnages — **Roi, Seigneur brigand, Conservateur, Grand Prêtre, Nécromancien, Grand Cartographe, Maître de guilde** — sont détaillées en section 8.

Les six savoirs (technologies) :

| Savoir | Effet |
|---|---|
| **Marche** | Provinces traversées par tour |
| **Art de la guerre** | Coefficient d'attaque des soldats |
| **Fortification** | Coefficient de défense des soldats |
| **Vigies** | Précision de la carte |
| **Charrois** | Capacité des caravanes |
| **Renseignement** | Informations sur les autres joueurs |

## 4. La carte

### 4.1. Provinces et graphe de déplacement

La carte réutilise le moteur hexagonal existant (`territories`, `territory_adjacencies`, rendu hexagonal du centre de commandement). Chaque hexagone est une **province**. Contrairement au mode Warhammer :

- **Le graphe est irrégulier.** À la génération, 25 à 35 % des adjacences hexagonales sont supprimées (montagnes infranchissables, forêts impénétrables, marais) tout en garantissant que le graphe des provinces praticables reste **connexe** (hors failles). Le générateur garantit quelques **culs-de-sac** (provinces à une seule connexion) et quelques carrefours à 5–6 connexions (chaque province praticable garde de 1 à 8 connexions).
- Les adjacences supprimées sont rendues visuellement (arête de montagne entre deux hexagones) pour que la carte reste lisible.
- **Monde torique** : option où la carte se referme sur elle-même (bord est ↔ bord ouest, bord nord ↔ bord sud). Hors MVP, voir « Choix de conception ».

### 4.2. Dimensions et dotations par nombre de joueurs

Valeurs initiales, à équilibrer en test (section 14) :

| Joueurs | Grille | Provinces | Failles | Bannières neutres | Reliques placées |
|---|---|---|---|---|---|
| 2 | 8×6 | 48 | 3 | 6 | 24 |
| 3 | 9×7 | 63 | 4 | 8 | 28 |
| 4 | 10×8 | 80 | 5 | 10 | 32 |
| 5 | 11×9 | 99 | 6 | 12 | 36 |
| 6 | 12×10 | 120 | 7 | 15 | 40 |

La génération reste **déterministe par campagne** (graine dérivée de l'identifiant, comme le mode actuel) et équilibrée par distance aux cités franches (réutilisation des utilitaires BFS existants).

### 4.3. Les failles

Une faille occupe un hexagone : ni habitant, ni gisement, ni atelier. Une bannière qui **entre** dans une faille est projetée aléatoirement sur une autre province de la carte, et chaque bannière qui la traverse perd aléatoirement **de 0 à 100 % de ses troupes**.

Les failles sont **invisibles** tant qu'on ne les a pas traversées (ou révélées par un éclaireur perdu). Exception : le **Grand Cartographe** voit les failles adjacentes à toute province qu'il observe.

### 4.4. Les cités franches

Chaque joueur démarre sur une cité franche, placée à distance équilibrée des autres. Dotation de départ :

- **30 ateliers**, protégés par **1 garnison** ;
- **50 habitants** (limite : **100**), protégés par **1 milice** ;
- **30 ressources** en stock, gisement **+2** ;
- **5 bannières** vides stationnées sur la cité.

Aucune province équivalente n'existe ailleurs sur la carte : les cités franches des voisins sont les seules cibles de cette richesse. Les provinces neutres sont générées selon trois gabarits (proportions à équilibrer) :

- **Terres sauvages** (~60 %) : 2–15 habitants, gisement 0–3, pas d'atelier ;
- **Bourgs** (~30 %) : 15–40 habitants, gisement 1–4, parfois 1–3 ateliers ;
- **Cités en ruine** (~10 %) : 10–30 habitants, gisement 2–5, 3–8 ateliers, parfois protégées (garnisons/milices neutres).

### 4.5. Brouillard de guerre

C'est l'écart le plus structurant avec le mode Warhammer. Chaque joueur possède sa propre connaissance de la carte, avec trois états par province :

1. **Inconnue** : jamais vue. Rendue en hexagone voilé, sans information.
2. **Connue** : vue par le passé. Le joueur voit le **dernier état observé**, daté du tour d'observation (« vue au tour 8 »). L'état réel a pu changer.
3. **Observée ce tour** : état courant complet (propriétaire, ateliers, habitants, ressources, troupes, bannières, reliques posées).

Une province est observée à la fin d'un tour si :

- le joueur la possède, ou
- une de ses bannières ou troupes s'y trouve en fin de tour, ou
- ses colons y sont arrivés ce tour (rapport d'émigration), ou
- un de ses éclaireurs l'a visée ce tour (vision de l'état de fin de tour), ou
- une de ses bannières l'a traversée pendant un mouvement (vision au passage, avec traces).

Règles complémentaires :

- Les **connexions** d'une province (et leurs absences) sont révélées quand la province est observée.
- Les **chroniques** consignent les traces de passage sur les provinces observées : pertes constatées (`-6 habitants`, `-2 fidèles`…), embuscades subies, provinces capturées ce tour.
- Un joueur devient **connu de nom** dès qu'on observe une de ses provinces ou une de ses bannières. Les déclarations diplomatiques ne peuvent viser que des joueurs connus.
- Le niveau de **Vigies** enrichit la carte : niveau 1, position exacte de ses propres provinces ; niveau 2, position des provinces vues ; niveau 3, position des provinces connectées aux provinces vues. (Adaptation : sur une carte hexagonale la « position » est toujours connue ; les Vigies révèlent à la place la **silhouette** des provinces adjacentes aux provinces vues — voir « Choix de conception ».)
- Le côté serveur doit garantir le secret : un joueur ne peut pas lire en base l'état d'une province qu'il n'observe pas, ni les ordres des autres.

## 5. Les éléments du jeu

### 5.1. Les provinces

Chaque province porte :

- **Propriétaire** et **compteur de possession** (nombre de tours consécutifs). Au bout de **7 tours consécutifs**, le gisement augmente de 1 (maximum **10**). Un gisement nul n'a pas de compteur et ne progresse pas (seule la mise en valeur du Grand Cartographe peut l'amorcer).
- **Ateliers** : seuls bâtiments de production. Protégés par les **garnisons**.
- **Habitants** : croissance de **10 % par tour** — partie entière garantie, partie décimale = probabilité d'un habitant supplémentaire. Pas de croissance le tour où la province change de propriétaire (sauf cadeau). Trois types : habitants (non fidèles), **fidèles** (convertis à un Grand Prêtre, notés `12F:"Miria"`), **morts-vivants** (exclusifs : morts-vivants et vivants ne coexistent jamais). Tant qu'il reste au moins un non-fidèle, la croissance produit des non-fidèles ; une province entièrement fidèle croît en fidèles. Protégés par les **milices**.
- **Ressources** : extraites en fin de tour à hauteur de min(habitants inoccupés, gisement). Un habitant occupé (production, émigration…) n'extrait pas. Une province neutre ne produit pas de ressources ; une province capturée ne produit rien le tour de sa capture (sauf cadeau).
- **Reliques posées**, le cas échéant.
- Le propriétaire peut **renommer** ses provinces (personnalisation, sans effet de jeu).

### 5.2. Les bannières

Une bannière est un étendard : elle regroupe des troupes et leur permet de voyager. Elle est **indestructible** et **ne peut pas être créée** — seul son contenu vit et meurt. Un nombre fixe de bannières existe dès la génération : 5 par joueur sur sa cité franche, plus des bannières neutres disséminées. Une bannière **vide ne peut pas se déplacer** ; une bannière vide isolée change de main selon les règles de capture.

### 5.3. Les troupes

Quatre types, tous au coût de recrutement de **1 PO** :

- **Soldats (S)** : troupe polyvalente des bannières. Attaque et défense selon Art de la guerre / Fortification. Capacité de portage **1** (non améliorable).
- **Caravanes (CA)** : uniquement sur des bannières (elles n'existent pas démontées sur une province). Capacité = niveau de **Charrois** du propriétaire. Combattantes médiocres : coefficient d'attaque **30** et coefficient de défense **70**, fixes, jamais améliorés. Elles ne participent jamais aux attaques spéciales des classes.
- **Garnisons (G)** : stationnées sur une province, protègent les ateliers. Ne peuvent tirer que sur des bannières.
- **Milices (MI)** : stationnées sur une province, protègent les habitants. Seules troupes capables de frapper **sélectivement** les fidèles ou les non-fidèles d'une province.

Soldats, garnisons et milices sont **interchangeables par transfert** (aucune différence hors dénomination). Les caravanes ne se transforment jamais en autre chose (sauf création par le Maître de guilde : soldats → caravanes, irréversible).

### 5.4. Les reliques

Les reliques de l'ancien royaume sont nommées **nom + adjectif** : 13 noms × 14 adjectifs = **182 reliques « normales »**, plus **18 reliques spéciales**. Sur chaque carte, seul un sous-ensemble est placé (section 4.2), voir « Choix de conception ».

- **13 noms** : couronne, épée, croix, statue, crâne, carte, monnaie, calice, heaume, anneau, sceptre, harpe, miroir.
- **14 adjectifs** (accordés en genre) : royal, brillant, sacré, ancien, noir, perdu, doré, maudit, brisé, pâle, éternel, oublié, sanglant, hurlant.

Relique « la plus recherchée » par classe :

| Classe | Relique la plus recherchée |
|---|---|
| Roi | La couronne royale |
| Seigneur brigand | L'épée brillante |
| Grand Prêtre | La croix sacrée |
| Conservateur | La statue ancienne |
| Nécromancien | Le crâne noir |
| Grand Cartographe | La carte perdue |
| Maître de guilde | La monnaie dorée |

Les reliques **« recherchées »** d'une classe sont celles qui partagent le nom **ou** l'adjectif de sa relique la plus recherchée (ex. Roi : toutes les couronnes et toutes les reliques royales). Les reliques **« maudites »** portent l'adjectif *maudit* (cumulable avec une catégorie).

Points par tour de possession :

| Relique | Points | Points Conservateur |
|---|---|---|
| La plus recherchée | +15 | +90 |
| Recherchée | +5 | +30 |
| Non recherchée | 0 | +15 |
| Maudite (cumul) | −10 | 0 |

Reliques spéciales (18) :

| Relique | Points | Points Conservateur |
|---|---|---|
| Le petit diamant | +10 | +30 |
| Le grand diamant | +20 | +30 |
| Le très grand diamant | +30 | +40 |
| Le diamant gigantesque | +40 | +40 |
| La petite gemme du malheur | −15 | +30 |
| La grande gemme du malheur | −30 | +30 |
| La très grande gemme du malheur | −35 | +40 |
| La gemme du malheur gigantesque | −40 | +40 |
| Grimoires de Manawar (×9) | 0 | +30 |
| **L'Innommable** | relique chaotique : effets aléatoires, se déplace à son gré (lot 5) | — |

Bonus de fin de partie (toutes classes, sauf première ligne) :

| Condition | Conservateur | Autres classes |
|---|---|---|
| Toutes les reliques d'une catégorie recherchée | 1500 | 500 |
| Les 9 grimoires | 3500 | 3500 |
| 8 grimoires | 3000 | 3000 |
| 7 grimoires | 2500 | 2500 |
| 6 grimoires | 2000 | 2000 |
| 5 grimoires | 1500 | 1500 |
| 4 grimoires | 1000 | 1000 |
| 3 grimoires | 500 | 500 |

Transport : une relique a un **encombrement nul** (une bannière vide peut la porter). Charger une relique exige d'être propriétaire du monde **et** de la bannière ; la poser sur la province exige seulement de posséder la bannière. Exceptions : le **Conservateur** peut passer une relique de bannière à bannière ; tout joueur peut confier une de ses reliques à la bannière d'un Conservateur présent sur la même province.

## 6. La production

### 6.1. Principe

La production croise **ateliers**, **habitants** et **ressources**. Chaque tour, sur chaque province :

> ateliers actifs = min(ateliers, habitants, ressources en stock)

Chaque atelier actif emploie 1 habitant (non consommé), consomme 1 ressource et produit **1 point d'ouvrage (PO)**. Les PO d'une province financent les ordres de cette province **ce tour uniquement** (pas de trésorerie) — à l'exception des savoirs, dont l'investissement est cumulatif. Le ravitaillement en ressources par caravanes est donc le nerf de la guerre : une cité franche à 30 ateliers et gisement +2 doit importer ~28 ressources par tour pour tourner à plein.

### 6.2. Recrutement de troupes

Coût : **1 PO par troupe**, quel que soit le type.

- Soldats et caravanes sont recrutés **sur une bannière** présente sur la province (les caravanes n'existent que sur bannière).
- Garnisons et milices sont recrutées sur la province elle-même.

### 6.3. La colonisation (émigration)

Une province avec des ateliers productifs peut envoyer des colons vers une **province voisine** (connexion directe). Coût : **1 PO par habitant** émigré. On choisit d'envoyer des habitants (indifférent), des non-fidèles, des fidèles ou des morts-vivants.

- Les colons rejoignent la population d'arrivée et rapportent à leur propriétaire ce qui s'y passe au tour suivant.
- **Capture par colonisation** : si la province d'arrivée est **neutre** et qu'un seul joueur y émigre ce tour, il la capture (avec ses garnisons/milices). Si plusieurs joueurs y émigrent, le plus gros contingent l'emporte ; égalité = la province reste neutre. Une province possédée n'est jamais capturée par colonisation.
- Émigrer les fidèles d'un autre joueur : c'est le **propriétaire des fidèles** (le Grand Prêtre) qui est réputé colonisateur.
- L'émigration de **morts-vivants** est traitée comme une attaque de morts-vivants (section 8.5).
- L'émigration est résolue **en début de tour** : une province capturée ainsi est immédiatement utilisable, mais peut être reprise avant la fin du même tour.
- Émigrer vers une faille = colons perdus.

### 6.4. Les savoirs

On investit des PO dans un savoir (`x PO → savoir`). L'investissement est **cumulable sur plusieurs tours et plusieurs provinces**, mais **non transférable** d'un savoir à l'autre. Un niveau acquis est **immédiatement actif** dans le tour (phase 3).

**Marche** — niveau initial **3**, maximum **7**. Niveau = provinces traversées par tour et par bannière.

| Classe | Coût par niveau |
|---|---|
| Seigneur brigand | 9 |
| Maître de guilde | 8 |
| Grand Cartographe | 6 |
| Autres | 10 |

**Art de la guerre** — niveau initial **1**. Coefficient d'attaque (CAtt) des soldats : 50 au niveau 1, +10 % arrondi par niveau.

| Niveau | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CAtt | 50 | 55 | 61 | 67 | 73 | 81 | 89 | 97 | 107 | 118 | 130 | 143 |

| Classe | Coût par niveau | Niveau max |
|---|---|---|
| Roi | 5 | 12 |
| Grand Cartographe, Maître de guilde | 12 | 9 |
| Autres | 10 | 10 |

Au-delà de 100 de CAtt, certains soldats touchent deux cibles. Les caravanes n'en bénéficient jamais.

**Fortification** — niveau initial **1**. Coefficient de défense (CDef) des soldats : pourcentage des troupes touchées qui meurent (plus bas = mieux) ; 100 au niveau 1, −10 % par niveau.

| Niveau | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CDef | 100 | 90 | 81 | 73 | 66 | 59 | 53 | 48 | 43 | 39 | 35 | 31 |

| Classe | Coût par niveau | Niveau max |
|---|---|---|
| Conservateur | 5 | 12 |
| Seigneur brigand | 11 | 10 |
| Grand Cartographe | 12 | 9 |
| Maître de guilde | 12 | 8 |
| Autres | 10 | 10 |

Les caravanes n'en bénéficient jamais.

**Vigies** — niveau initial **0**, maximum **3**. Coût : **4** (Grand Cartographe), **5** (autres). Effets : voir section 4.5.

**Charrois** — niveau initial **1**, **sans maximum**. Capacité de chaque caravane (ressources et/ou habitants, toute combinaison). Coût : **5** (Maître de guilde), **8** (Conservateur), **10** (autres).

**Renseignement** — niveau initial **0**, **sans maximum**. Coût : **3** (Grand Cartographe), **4** (Conservateur), **5** (autres).

- Niveau 0 : on ne voit que le **total** de troupes des bannières étrangères.
- Niveau 1 : on voit la **composition** soldats/caravanes.
- Niveau 2 : on apprend le niveau de **Fortification** des joueurs connus.
- Niveau 3 : leur niveau d'**Art de la guerre**.
- Niveau 4 et plus (contre-espionnage) : tout joueur au niveau de Renseignement **strictement inférieur** au vôtre ne voit plus vos niveaux d'Art de la guerre et de Fortification.

### 6.5. Les espions

Chaque joueur voit gratuitement ses propres statistiques. Pour connaître celles des autres : dépenser des PO en espions dans une catégorie (**1 espion = 1 PO**) :

| # | Catégorie |
|---|---|
| 1 | Gisements |
| 2 | Habitants (hors morts-vivants) |
| 3 | Cargaison transportée |
| 4 | Provinces |
| 5 | Bannières |
| 6 | Ateliers |
| 7 | Troupes |
| 8 | Reliques |
| 9 | Ateliers actifs |

Marge d'erreur selon le nombre d'espions :

| Espions | 1 | 2 | 3 | 4 | 5 | 6 | 7+ |
|---|---|---|---|---|---|---|---|
| Erreur | 50 % | 30 % | 20 % | 10 % | 5 % | 2 % | 0 % |

Le rapport donne le classement et la valeur pour **tous les joueurs connus**, plus le premier et le dernier de la partie (identité masquée s'ils sont inconnus) et la moyenne générale. Chaque valeur subit une variation aléatoire de ± l'erreur (le classement peut donc être faux) ; ses propres valeurs restent exactes. Validité : le tour en cours uniquement.

### 6.6. Construction d'ateliers

Deux voies :

1. **Construction directe** (exige des ateliers productifs sur place) : **4 PO par atelier pour le Roi, 5 PO pour les autres classes**.
2. **Conversion de garnisons** (possible même sans atelier — les garnisons démontent leurs fortifications) : coût en garnisons par atelier : **4 (Roi), 5 (Grand Prêtre), 6 (autres)**. Les garnisons doivent être présentes au début du tour.

Les ateliers sont indéplaçables et se construisent **en un seul tour** (pas de chantier fractionné).

### 6.7. Limite d'habitants et surpopulation

Augmenter la limite d'habitants d'une province : **1 PO par point**, exige au moins un atelier productif sur place. (Le Grand Cartographe peut aussi l'augmenter par mise en valeur.)

On peut décharger ou coloniser au-delà de la limite, avec un **dépassement maximal de +10**. Les surnuméraires survivent au moins un tour ; ensuite, chaque tour, on tire au hasard (population − limite) habitants « menacés » (au prorata fidèles/non-fidèles) : **chacun a 1 chance sur 2 de mourir**. Les morts-vivants ignorent la surpopulation.

### 6.8. Présence ennemie

Toute troupe ennemie (ni alliée, ni en paix) présente sur une province gêne la production sans combattre. Calcul : défense du propriétaire = milices + **garnisons comptées double** ; chaque soldat ennemi **excédentaire** paralyse 1 atelier. Exemple : 10 soldats ennemis contre 3 garnisons (=6) + 1 milice = 7 → 3 ateliers paralysés. Les troupes d'un allié déclaré sont ignorées.

## 7. Les autres ordres (sans coût en PO)

Certains ordres sont **exclusifs** : une bannière ne peut exécuter qu'un seul ordre exclusif par tour — attaque (y compris riposte), mouvement, attaque de morts-vivants, largage de rituel, cadeau de bannière — mais autant d'ordres non exclusifs que voulu.

### 7.1. Les éclaireurs

Sacrifier **1 troupe** (une garnison, une milice, ou un soldat d'une bannière — jamais une caravane) pour voir une province **voisine** telle qu'elle sera **à la fin du tour**. La troupe doit être présente au début du tour ; l'éclaireur est **indétectable** par les joueurs de la province visée. Éclairer une faille = éclaireur perdu, la faille apparaît sur la chronique.

### 7.2. Le pillage

Il faut être **propriétaire** de la province. Effets :

- province **stérile 4 tours** (gisement à 0, indicateur `Pi=n/4` ; re-pillage possible seulement à `Pi=n/1`) ;
- **un tiers des habitants disparaît** (toujours au moins 1 survivant ; morts-vivants non affectés ; disparitions au prorata fidèles/non-fidèles — une province peut devenir entièrement fidèle par pillage, sans passer au Grand Prêtre à la fin de ce tour-là) ;
- les ateliers continuent de produire sur le stock de ressources ;
- pas de croissance de population le tour du pillage, reprise normale ensuite.

Points : le **Seigneur brigand** gagne **80 points (1er pillage de la province), 50 (2e), 40 (3e), 30 (4e), puis 20** par pillage supplémentaire. Toute autre classe qui pille perd **40 points**. Les déclarations « pilleur / non pilleur » permettent à un Seigneur brigand de piller une province qu'il possédait en début de tour mais perdue avant la phase de pillage, si le nouveau propriétaire l'y autorise.

### 7.3. Chargement et déchargement

Encombrement : ressource et habitant = 1 ; soldat = capacité 1 ; caravane = capacité égale au niveau de Charrois du propriétaire ; relique = encombrement nul.

**Chargement** (quantité optionnelle, sinon maximum possible) :

- Être propriétaire de la province, sinon être **déclaré chargeur** par le propriétaire (chargeur de ressources → ressources ; chargeur d'habitants → non-fidèles).
- Seul un **Grand Prêtre** peut charger ses fidèles ; déclaré chargeur d'habitants, il peut charger fidèles **et** non-fidèles.
- Charger « des habitants » sans précision = mélange fidèles/non-fidèles au prorata.

**Déchargement** :

- Ressources : sur **n'importe quelle province**.
- Habitants / fidèles / morts-vivants : être propriétaire, ou déclaré **déchargeur d'habitants**, ou province **sans aucun habitant ni mort-vivant** (elle est alors capturée). Le déchargement ne sert donc pas d'invasion.
- Morts-vivants déchargés sur une province peuplée (ou habitants sur une province morte-vivante) : entre-tuerie au ratio 1 mort-vivant ↔ 4 habitants ; morts-vivants d'un joueur sur la province morte-vivante d'un autre : conflit de morts-vivants (section 8.5).
- **Présents** : décharger x ressources sous forme de présents pour **déconvertir** des fidèles (section 8.4) ; les ressources sont perdues.

### 7.4. Les transferts

Tous les transferts sont **simultanés** : une troupe ne peut pas être transférée deux fois dans le même tour (pas de chaîne de dons). On peut transférer à d'autres joueurs (il suffit de posséder les troupes, pas la destination). Mouvements possibles : garnison ↔ milice ; garnison/milice → bannière (deviennent soldats) ; soldats de bannière → garnison/milice ; soldats/caravanes de bannière → autre bannière. Le Maître de guilde dispose en plus des conversions soldats → caravanes (section 8.7).

### 7.5. Les déplacements

Une bannière saute de province en province via les connexions, dans la limite de son niveau de **Marche** par tour (3 au départ, 7 maximum). Une bannière vide ne bouge pas. Le déplacement est un ordre **exclusif**.

## 8. Les sept classes

Chaque joueur choisit sa classe au lobby (plusieurs joueurs peuvent prendre la même). Sauf mention contraire, chaque classe **perd 1 point par habitant (fidèle ou non) qu'elle détruit**.

### 8.1. Le Roi

Le bâtisseur-conquérant : posséder le plus de provinces prospères.

- Ateliers à **4 PO** (ou 4 garnisons) ; Art de la guerre à **5 PO** par niveau, maximum **12**.
- Relique : la couronne royale.
- **Points par tour : 1 par tranche de 10 habitants contrôlés ; 1 par atelier ; +1 supplémentaire par atelier actif (un atelier actif vaut donc 2) ; 1 par point de gisement possédé.** −1 par habitant détruit.

### 8.2. Le Seigneur brigand

Piller et détrousser : accumuler bannières et butin.

- Marche à 9 PO, Fortification à 11 PO.
- Relique : l'épée brillante.
- **Points : pillages (80/50/40/30 puis 20) ; 5 points par tour et par bannière possédée.** −1 par habitant détruit.
- **Brigandage (automatique, non désactivable sauf mise en paix de ses bannières)** : sur une province, il y a brigandage si le Seigneur brigand a **au moins 3 fois plus de soldats en guerre** que le total des troupes (soldats + caravanes) ennemies et alliées présentes. Ses caravanes, garnisons et milices ne détroussent pas ; les troupes ennemies sur des bannières **en paix ne comptent pas** dans la comparaison (1 soldat brigand peut détrousser 15 soldats en paix) ; les garnisons/milices de la province comptent en défense si elle n'appartient pas au brigand. Si les conditions sont réunies, il capture **toutes les bannières présentes avec leur contenu**, sauf celles de ses alliés déclarés (qui comptent néanmoins contre lui si elles sont en guerre).

### 8.3. Le Conservateur

Rassembler les reliques de l'ancien royaume.

- Transfert de reliques de bannière à bannière ; **aucun malus** des reliques maudites (bonus au contraire) ; Fortification à **5 PO**, maximum **12** ; Charrois à 8 PO, Renseignement à 4 PO.
- Relique : la statue ancienne.
- Barème de reliques spécifique (tableaux section 5.4) ; **100 points par tour et par reliquaire**, plus **1000 points par reliquaire en fin de partie** ; points de familles ; −1 par habitant détruit.
- **Reliquaire** = 12 reliques quelconques réunies sur une même province.
- **Famille** = reliques de même nom (complète : 13) ou de même adjectif (complète : 14) ; une relique compte dans ses deux familles. Les familles se comptent **réunies sur une province** (pas sur bannière) :

| Reliques réunies | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|
| Bonus fin de partie | 100 | 150 | 250 | 400 | 600 | 850 | 1150 | 1500 | 1900 | 2350 |
| Points par tour | 10 | 15 | 25 | 40 | 60 | 85 | 115 | 150 | 190 | 235 |

### 8.4. Le Grand Prêtre

Étendre sa Foi, convertir le continent, mener la Croisade.

- Ateliers à 5 garnisons.
- Relique : la croix sacrée.
- **Points par tour : 5 par province possédée (+20 si entièrement fidèle) ; 1 par tranche de 10 fidèles ; 2 par martyr** (fidèle tué par un autre joueur, sauf par la cible de la Croisade). Contre la cible de la Croisade : **2 points par habitant, troupe ou atelier détruit** (et le rituel cataclysmique sur ses provinces ne coûte aucun point). Il **perd 1 point par troupe, habitant ou atelier qu'il détruit hors Croisade**.
- **Croisade** : une seule cible à la fois, changeable après **5 tours** ; une nouvelle déclaration annule la précédente. Donne **+4 niveaux d'Art de la guerre** contre la cible (peut dépasser le maximum, ex. 10 → 14). Les destructions rapportent aussi sur toute **province corrompue** par l'ennemi : province dont il fut le premier capteur, ou propriétaire actuel, ou possesseur pendant au moins 5 tours (pas forcément consécutifs) ; la corruption est indiquée dans la chronique.
- **Conversion (automatique)** : chaque fidèle et chaque soldat en guerre du Grand Prêtre (les garnisons ne convertissent pas ; les caravanes et les bannières en paix non plus) convertit **0,25 non-fidèle par tour**, y compris chez les alliés. Arrondi aléatoire : la partie décimale est la probabilité d'arrondir au supérieur. Une province **entièrement fidèle** passe automatiquement au Grand Prêtre, **avec ses garnisons et milices** (exception : conversion totale résultant d'un pillage). Les milices peuvent frapper sélectivement fidèles ou non-fidèles ; une bannière, non.
- **Conflit entre Grands Prêtres** sur une même province : chacun convertit d'abord comme s'il était seul (le total peut dépasser la population). Puis, avec m = moyenne des fidèles présents, cX = fidèles du joueur X, S = leur somme : **P(X garde ses fidèles) = ((cX − m) × 2 + m) / S** (≤ 0 → échec automatique, ≥ 100 % → réussite automatique ; trois fois plus de fidèles que l'adversaire = victoire assurée). Le vainqueur garde tous ses fidèles, le reste redevient non-fidèle ; si les fidèles dépassent la population totale, la province est entièrement fidèle.
- **Déconversion** : chaque **présent** déchargé (section 7.3) a **1 chance sur 2** de déconvertir un fidèle ; les ressources correspondantes sont perdues.

### 8.5. Le Nécromancien

Éteindre la vie et la remplacer par ses légions de morts-vivants.

- Relique : le crâne noir.
- **Points : 2 par habitant détruit, 2 par atelier détruit, 2 par troupe détruite, 200 par rituel cataclysmique accompli, 20 par tour et par province morte-vivante possédée.** Aucun malus pour les habitants détruits.
- **Ratio : 1 mort-vivant tue 4 habitants, 4 habitants détruisent 1 mort-vivant.**
- **Attaque de morts-vivants** (ordre exclusif) : sacrifier x soldats d'une bannière dans un rite sombre → **2x morts-vivants** déferlent sur la province. Capture si, le combat fini, il reste au moins un mort-vivant. Contre une province morte-vivante adverse : pure comparaison — **le plus grand nombre l'emporte** et il lui reste la différence (60 contre 40 → capture avec 20). Si la bannière essuie des tirs simultanés, les soldats voués au rite sont **détruits en premier** (le déferlement peut être réduit).
- Constructions et transformations (réservées au Nécromancien) : relever 1 mort-vivant = **1 PO** ; **12 morts-vivants = 1 atelier** ; **2 morts-vivants = 1 soldat** (sur bannière) ; **2 morts-vivants = 1 garnison ou 1 milice**.

### 8.6. Le Grand Cartographe

Connaître chaque recoin du continent et le faire fructifier.

- Voit les **failles** adjacentes aux provinces observées, sans les traverser ; Marche à 6 PO, Vigies à 4 PO, Renseignement à 3 PO ; Art de la guerre et Fortification chers (12 PO) et plafonnés à 9.
- Relique : la carte perdue.
- **Points : 20 par province localisée** (vue pour la première fois — éclaireur compris) ; **40 − (10 × X) par province étudiée** (X = mises en valeur déjà réalisées sur cette province ; « étudiée » = une de ses troupes présente pour la première fois en fin de tour, ce qui incrémente aussi le compteur d'exploration) ; **20 par mise en valeur effectuée** ; −1 par habitant détruit.
- **Potentiel d'exploration des cités franches** : chaque cité franche (sauf la sienne) a un potentiel partant de 0 et croissant de **+100 par tour**. Un Grand Cartographe qui l'étudie marque autant de points que le potentiel, **plafonné à 300 par tour et par cité** ; le potentiel diminue d'autant. Plusieurs cartographes simultanés : chacun marque le même montant (partage du potentiel disponible, chacun plafonné à 300).
- **Mise en valeur des terres** (ordre non exclusif) : détacher des soldats-bâtisseurs d'une bannière, **chaque soldat met en valeur 1/8 de la province** (8 mises en valeur maximum par province, compteur `E=x/8` visible de tous, réalisables en plusieurs tours, types mélangeables) :
  - **Terres** : **+2,5 % de taux de croissance** et **+5 de limite d'habitants** par soldat, définitivement.
  - **Gisements** : avance de **3 tours par soldat** le compteur de possession (prochaine hausse de gisement). Sur une province à gisement nul, la mise en valeur **amorce le compteur** (seul moyen) ; le compteur disparaît si la province est offerte.
  - Si plusieurs cartographes dépassent ensemble le quota de 8 : points répartis **au prorata des soldats sacrifiés**, tous les soldats sont perdus, et les mises en valeur réellement appliquées sont tirées **au hasard** parmi les soldats dépensés.

### 8.7. Le Maître de guilde

Faire circuler les richesses — et prélever sa dîme au passage.

- Seul à pouvoir transformer **soldats → caravanes** (irréversible), sur bannière ou depuis garnisons/milices vers une bannière. Charrois à **5 PO** ; Marche à 8 PO ; Art de la guerre et Fortification chers (12 PO) et plafonnés (9 / 8).
- Relique : la monnaie dorée.
- **Points : 7 par ressource déchargée sur une province à ateliers ne lui appartenant pas**, dans la limite du **double des ateliers** de la province et par tour (ressources déchargées puis rechargées le même tour : 0 point). Plusieurs maîtres de guilde au-delà de la limite : points réduits au prorata (limite 60, A décharge 60 et B 30 → A : 7×60×(60/90) = 280 ; B : 7×30×(60/90) = 140). **1 point par présent déchargé sans déconversion, 15 points par présent qui déconvertit.** −1 par habitant détruit.

## 9. Relations entre joueurs

### 9.1. Les combats

**Cibles autorisées :**

- Une bannière (soldats/caravanes) peut attaquer : une autre bannière ; les **protections** d'une province (ne touche que garnisons et milices, épargne le reste) ; les **habitants** (les milices meurent avant les habitants ; sans distinction fidèles/non-fidèles) ; les **ateliers** (les garnisons meurent avant les ateliers). 1 habitant = 1 atelier = 1 troupe en termes de dégâts.
- Les milices d'une province peuvent attaquer : une bannière ; les non-fidèles ; les fidèles (frappe sélective).
- Les garnisons d'une province : une bannière uniquement.

**Résolution d'une attaque** — soldats : CAtt/CDef selon Art de la guerre / Fortification du propriétaire ; **caravanes : CAtt = 30, CDef = 70, fixes**. Notations : Ns1/Nc1 = soldats/caravanes attaquants ; Ns2/Nc2 = soldats/caravanes de la cible ; C = cargaison de la cible (ressources + habitants) ; Cm = capacité maximale de la cible (Ns2 + Nc2 × Charrois).

1. **Troupes touchées** : n = ⌈(Ns1 × CAttS + Nc1 × 30) / 100⌉.
2. **Coefficient de défense de la cible** : CD = [(Ns2 × CDefS + Nc2 × 70) / (Ns2 + Nc2)] × (1 + C/Cm) — moyenne pondérée, majorée par le taux de remplissage (une bannière pleine encaisse jusqu'à deux fois plus).
3. **Troupes détruites** : Nd = ⌈n × CD / 100⌉. Les **soldats meurent en premier**, pour préserver la plus grande capacité de portage.

Repère : en début de partie (niveaux 1/1), une attaque détruit ⌈attaquants / 2⌉.

### 9.2. Les ripostes (tirs conditionnels)

Toute attaque peut être déclarée **conditionnelle** : elle ne se déclenche que si le propriétaire de la cible **agresse** (attaque ou attaque de morts-vivants) l'auteur de l'ordre **ou l'un de ses alliés déclarés** ce tour. La riposte est un ordre **exclusif**, même si elle ne se déclenche pas.

### 9.3. Le rituel cataclysmique

- **Préparer le rituel** (ordre non exclusif, résolu en toute fin de tour) : consume **25 soldats** de la bannière — prévoir une troupe de marge, une bannière vidée est capturable.
- **Accomplir le rituel** (ordre exclusif, possible même si la bannière est vide — impossible d'empêcher un rituel préparé en tirant) : la province est **rasée** — toute vie éteinte, ateliers réduits à 0, garnisons et milices anéanties, **limite d'habitants à 0**, province neutre ; seules les reliques subsistent ; les bannières présentes ne subissent rien. Une province rasée est réputée vierge de pillage.
- Pénalité : **−100 points** pour tout non-Nécromancien (le Nécromancien gagne **+200** ; le Grand Prêtre en Croisade contre le propriétaire ne subit pas le malus).
- Une bannière capturée avec son rituel préparé le transmet ; on ne s'en défait qu'en l'accomplissant.

### 9.4. L'embuscade (automatique)

Se déclenche quand une bannière **traverse** (sans s'y arrêter — ni départ ni arrivée) une province où se trouvent des troupes **en guerre** d'un autre joueur **n'ayant reçu aucun ordre exclusif** ce tour. Effet : **attaque gratuite** sur chaque bannière traversante, avec **CAtt doublé**. Désactivation : ordre « laisser passer » sur une province ou partout, valable pour **ce tour seulement** ; la déclaration d'allié supprime aussi l'embuscade. Une bannière vidée par embuscade est immobilisée sur place (puis neutre ou capturée selon la situation).

### 9.5. La fuite

Toute bannière qui quitte une province est « en fuite » **sur sa province de départ uniquement** : son **CDef y est divisé par 2** contre les attaques qu'elle y subit (et elle ne peut pas riposter : le mouvement est exclusif). Elle reste exposée aux embuscades sur le reste du trajet. Si elle perd toutes ses troupes pendant sa fuite, le départ **n'a pas lieu** : elle est immobilisée sur place.

### 9.6. Les Sans-Bannière (le joueur neutre)

Toute province ou bannière sans propriétaire appartient aux **Sans-Bannière** : sans classe, sans ordres, **en guerre avec tous**, ne se défendent jamais mais **tendent des embuscades**. Une province neutre protégée (garnisons/milices) doit être nettoyée par les armes — ou prise par colonisation, qui capture les protections avec. On ne peut ni leur faire de cadeau, ni les déclarer alliés ou chargeurs ; leurs bannières sont toujours en guerre. Transférer par erreur des troupes sur une bannière neutre peut lui faire capturer une province.

### 9.7. Les déclarations

Elles ne visent que des joueurs **connus de nom** et prennent effet **immédiatement** (phase 1 du tour) :

- **Allié / Ennemi** (défaut : ennemi) : l'allié ne subit plus vos embuscades, ne voit plus ses ateliers paralysés par vos troupes, ne peut pas se faire capturer une province par vous même si les conditions sont réunies ; vos ripostes le protègent aussi (déclenchement si on l'agresse).
- **Chargeur / non chargeur de ressources** (aucun contrôle sur les quantités prélevées).
- **Chargeur / non chargeur d'habitants** et **déchargeur / non déchargeur d'habitants**.
- **Bannière en paix / en guerre** : une bannière en paix ne participe pas aux captures (réputée absente), ne tend pas d'embuscade, ses soldats ne convertissent pas, ne détroussent pas (et **ne comptent pas en défense contre le brigandage**), ne paralysent pas les ateliers — mais **peut attaquer** sur ordre.
- **Laisser passer** (annulation d'embuscade) : une province ou toutes, pour ce tour seulement.
- **Croisade** (Grand Prêtre) ; **pilleur / non pilleur**.

### 9.8. Les cadeaux

- **Cadeau de bannière** (ordre **exclusif**) : la bannière offerte est automatiquement mise en paix ; le tour du don, elle peut tendre une embuscade mais ni attaquer ni bouger.
- **Cadeau de province** : la province ne produit pas de ressources le tour du don ; ses troupes ne sont **pas** en ordre exclusif (elles peuvent attaquer et embusquer).
- Tout le contenu (reliques comprises) est offert avec. Un cadeau n'interrompt pas la croissance de population ni la production, contrairement à une capture.

### 9.9. Conditions de capture

Vocabulaire : **troupe en guerre** = soldat/caravane sur bannière en guerre, ou toute garnison/milice. **Province protégée** = au moins 1 garnison ou milice. La capture s'évalue province par province, en fin de tour.

**Règle de base : pour capturer une province, être le seul joueur à y avoir des troupes en guerre.** Les bannières vides présentes sont capturées avec.

Précisions et exceptions :

- Une province **protégée** reste à son propriétaire tant qu'il lui reste des protections.
- Une province non protégée reste à son propriétaire tant qu'aucun ennemi n'y débarque en guerre ; si **deux ennemis ou plus** y débarquent en guerre, elle devient (ou reste) **neutre**.
- Les **bannières** sont réattribuées à chaque tour : toute bannière vide sur une province sans aucune troupe en guerre devient neutre, même si elle vous appartenait le tour d'avant.
- **Colonisation** : capture d'une province neutre **avec ses protections** ; le plus gros contingent gagne, égalité = neutre.
- Une province **sans habitant** est toujours neutre : incapturable sans y décharger des habitants ou des morts-vivants, même seul en guerre dessus.
- Une province capturée **ne produit pas de ressources** le tour de sa capture.
- **Nécromancien** : capture avec protections via une attaque de morts-vivants réussie (toute la population tuée + au moins 1 mort-vivant survivant), même si d'autres joueurs ont des troupes en guerre sur place. Une province entièrement morte-vivante n'est **pas** auto-capturée par le Nécromancien ; elle ne se prend qu'en détruisant les morts-vivants (attaque des habitants) ou par une attaque de morts-vivants victorieuse.
- **Grand Prêtre** : province entièrement fidèle auto-capturée (avec protections) ; ensuite incapturable sauf déconversion partielle ou nécromancie.
- **Seigneur brigand** : capture des bannières non vides par brigandage, hors conditions normales.

## 10. Déroulement d'un tour

### 10.1. Cycle

1. **Phase d'ordres** : chaque joueur consulte sa chronique et sa carte, compose librement sa liste d'ordres (validée en continu par l'interface : possession, adjacence, coûts en PO par province, exclusivité), échange en messagerie diplomatique, puis **valide** son tour. Les ordres restent modifiables tant que la résolution n'a pas eu lieu.
2. **Résolution automatique** dès que tous les joueurs actifs ont validé (mécanisme « tous prêts » du mode actuel). Une échéance de calendrier optionnelle (lot 5) résout le tour à date fixe ; un joueur non validé à l'échéance est **ONR** (ordres non rendus) : il ne fait rien ce tour.
3. **Publication des chroniques** : chaque joueur reçoit sa chronique du tour (vision filtrée par son brouillard de guerre) et le tour suivant s'ouvre.

L'**arbitre** (le créateur de la campagne, rôle `game_master` existant) peut forcer la résolution, accorder un délai, ou exclure un joueur. Il joue normalement par ailleurs.

### 10.2. Ordre de résolution (phases)

Les ordres sont triés par phase ; à phase égale, l'ordre de saisie est indifférent. Les étapes marquées * sont automatiques (sans ordre).

0. *Surpopulation* : chaque habitant au-delà de la limite a 1 chance sur 2 de mourir.
1. **Déclarations** (immédiatement actives).
2. **Éclaireurs** (troupe dépensée immédiatement, avant les transferts ; la province est vue telle qu'elle sera en fin de tour).
3. **Recrutements et études** : soldats, caravanes, garnisons, milices, morts-vivants, espions, savoirs ; transformations morts-vivants → soldats/garnisons/milices. Les savoirs sont **immédiatement acquis** pour la suite du tour.
4. **Augmentation des limites d'habitants.**
5. **Colonisation et déchargements d'habitants** (habitants/morts-vivants déchargés comptent comme colons ; les morts-vivants relevés en 3 aussi ; les morts-vivants émigrés appartiennent au propriétaire de la province de départ). — *Résolution des conflits de colonisation* : nouveau propriétaire déterminé ; une province capturée ici est immédiatement disponible pour la suite.
6. **Construction d'ateliers** (aux PO).
7. **Conversion de garnisons en ateliers.**
8. **Déchargement des ressources.**
9. **Déchargement des présents** — *puis résolution des déconversions* (1 chance sur 2 par présent) et décompte des points du Maître de guilde.
10. **Dépôt de reliques.**
11. **Transferts** (garnisons/milices/soldats/caravanes ; soldats → caravanes du Maître de guilde).
12. **Chargement de reliques et mises en valeur** (terres et gisements).
13. **Chargement des ressources et habitants** — *résolution des conflits de chargement* (plusieurs joueurs sur le même stock) ; décompte des points de ressources du Maître de guilde ; enregistrement des cadeaux de bannière (contrôle d'exclusivité).
14. **Combats et déplacements (simultanés)** : attaques, ripostes, attaques de morts-vivants, rituels accomplis, mouvements et fuites. On calcule les dégâts potentiels de tous les actes, puis : décision des ripostes ; application des dégâts en **deux temps (1 : destruction des protections ; 2 : le reste)** ; *résolution des déplacements* (reste-t-il des troupes ? embuscades) ; *résolution des conflits morts-vivants / attaques d'habitants*.
15. **Préparation des rituels cataclysmiques.**
16. *Actions de l'Innommable* (lot 5). — ***Conversion.*** — ***Captures.***
17. **Pillages** et renommages (la capture a déjà eu lieu : être propriétaire ou déclaré pilleur par le nouveau propriétaire). — *Brigandages* (après capture ; une province neutre reste neutre même si le brigandage réussit). — **Cadeaux.**
18. *Mise au point* : contacts et rencontres, localisations/études, incrément des compteurs (possession, corruption), **croissance des habitants** (si sous la limite), **extraction des ressources** (min(habitants disponibles, gisement)), calcul des ateliers actifs du tour suivant. — ***Décompte des points.***

**Exclusivité** : parmi attaque (riposte comprise), mouvement, attaque de morts-vivants, rituel accompli et cadeau de bannière, **une bannière ne reçoit qu'un seul ordre par tour**. Les troupes d'une **province** offerte ne sont pas en ordre exclusif ; une **bannière** offerte peut embusquer mais ni attaquer ni bouger.

### 10.3. Fin de partie et victoire

- À l'entrée dans la campagne, chaque joueur choisit secrètement un **tour final souhaité entre 10 et 30**. Le tour final réel = **moyenne des vœux, arrondie à l'entier le plus proche**, gardée secrète (l'arbitre lui-même ne la voit pas dans l'interface — elle est stockée côté serveur).
- Le score de chaque joueur est recalculé à chaque tour et **visible de lui seul** (les espions servent à estimer celui des autres).
- Au tour final : ajout des bonus de fin de partie (reliques, familles, reliquaires, grimoires), classement révélé, chronique finale complète (toute la carte dévoilée, historique de la partie).
- **Vainqueur : le joueur au plus haut total de points.**

## 11. Liste canonique des ordres

Les ordres sont des **actions structurées** saisies dans l'interface, qui les valide en continu (possession, adjacence, coûts, exclusivité). Liste exhaustive, avec phase de résolution et exclusivité :

| Action | Contexte | Paramètres | Coût | Exclusif | Phase |
|---|---|---|---|---|---|
| Renommer une province | Province possédée | nom | — | non | 17 |
| Déclarer allié / ennemi | Joueur connu | joueur | — | non | 1 |
| Déclarer chargeur / non chargeur de ressources | Joueur connu | joueur | — | non | 1 |
| Déclarer chargeur / déchargeur d'habitants (et annulations) | Joueur connu | joueur | — | non | 1 |
| Mettre une bannière en paix / en guerre | Bannière | — | — | non | 1 |
| Laisser passer (annuler embuscade) | Province / partout | province ? | — | non | 1 |
| Déclarer la Croisade | Grand Prêtre | joueur | — | non | 1 |
| Déclarer pilleur / non pilleur | Joueur connu | joueur | — | non | 1 |
| Envoyer un éclaireur | Garnison, milice ou bannière | province voisine | 1 troupe | non | 2 |
| Recruter soldats / caravanes | Province + bannière | quantité, bannière | 1 PO/troupe | non | 3 |
| Recruter garnisons / milices | Province | quantité | 1 PO/troupe | non | 3 |
| Relever des morts-vivants | Province (Nécromancien) | quantité | 1 PO/MV | non | 3 |
| Transformer morts-vivants → soldats / garnisons / milices | Province (Nécromancien) | quantité | 2 MV/troupe | non | 3 |
| Transformer morts-vivants → ateliers | Province (Nécromancien) | quantité | 12 MV/atelier | non | 7 |
| Recruter des espions | Province | quantité, catégorie 1–9 | 1 PO/espion | non | 3 |
| Étudier un savoir | Province | savoir, PO investis | variable | non | 3 |
| Augmenter la limite d'habitants | Province | quantité | 1 PO/point | non | 4 |
| Envoyer des colons | Province | quantité, type (H/F/N/MV), province voisine | 1 PO/colon | non | 5 |
| Construire des ateliers | Province | quantité | 4–5 PO/atelier | non | 6 |
| Convertir des garnisons en ateliers | Province | quantité | 4–6 G/atelier | non | 7 |
| Décharger ressources | Bannière | quantité ? | — | non | 8 |
| Distribuer des présents | Bannière | quantité | ressources perdues | non | 9 |
| Déposer une relique | Bannière | relique | — | non | 10 |
| Décharger habitants (H/F/N/MV) | Bannière | quantité ?, type | — | non | 5 |
| Transférer des troupes | Province / bannière | source, destination, quantité, type | — | non | 11 |
| Transformer soldats → caravanes | Bannière (Maître de guilde) | quantité, bannière cible ? | — | non | 11 |
| Charger une relique | Bannière | relique | — | non | 12 |
| Mettre en valeur (terres / gisements) | Bannière (Grand Cartographe) | soldats, type | soldats sacrifiés | non | 12 |
| Charger ressources / habitants | Bannière | quantité ?, type | — | non | 13 |
| Attaquer (bannière → bannière / protections / habitants / ateliers) | Bannière | cible | — | **oui** | 14 |
| Attaquer (milice → bannière / fidèles / non-fidèles) | Milices d'une province | cible | — | **oui*** | 14 |
| Attaquer (garnison → bannière) | Garnisons d'une province | cible | — | **oui*** | 14 |
| Riposter (attaque conditionnelle) | Idem attaques | cible | — | **oui** | 14 |
| Se déplacer | Bannière | itinéraire (≤ Marche) | — | **oui** | 14 |
| Attaque de morts-vivants | Bannière (Nécromancien) | soldats sacrifiés | 1 S → 2 MV | **oui** | 14 |
| Accomplir le rituel cataclysmique | Bannière (rituel préparé) | — | — | **oui** | 14 |
| Préparer un rituel cataclysmique | Bannière | — | 25 soldats | non | 15 |
| Piller | Province possédée (ou pilleur déclaré) | — | — | non | 17 |
| Offrir une bannière | Bannière | joueur connu | — | **oui** | 13/17 |
| Offrir une province | Province possédée | joueur connu | — | non | 17 |

(*) L'exclusivité des garnisons/milices s'applique par province : un même contingent ne combat qu'une fois par tour.

## 12. Choix de conception

1. **Carte hexagonale à graphe élagué** plutôt qu'un graphe abstrait : les propriétés recherchées (1 à 8 connexions, culs-de-sac, carrefours) sont obtenues en élaguant la grille, ce qui réutilise le moteur de carte existant et reste lisible visuellement. Le **monde torique** devient une option de création de campagne, hors MVP.
2. **2 à 6 joueurs** (contrainte du moteur actuel) sur des cartes de 48 à 120 provinces. Le nombre de reliques placées (24 à 40) et de bannières neutres est dimensionné en conséquence. Les barèmes de points sont conservés tels quels dans un premier temps.
3. **Familles de reliques** : le bonus « catégorie recherchée complète » (1500/500) s'entend **sur les reliques effectivement placées** dans la campagne (ex. toutes les couronnes de la carte), pas sur les 13/14 théoriques. Le tableau des familles (5 à 14 réunies) reste valable tel quel. Les **9 grimoires sont toujours tous placés**.
4. **Ordres structurés en interface**, validés en continu à la saisie ; la chronique est une page web par joueur et par tour (avec historique). La messagerie diplomatique existante sert aux négociations ; les **messages anonymes et rumeurs** sont reportés au lot 5.
5. **Résolution « tous prêts »** au MVP ; l'échéance de calendrier (hebdomadaire ou autre) et le statut ONR arrivent au lot 5 avec un déclencheur planifié.
6. **Vigies** : sur une carte hexagonale, la position des provinces est intrinsèque ; les niveaux du savoir portent donc sur autre chose. Niveau 1 = compteurs d'exploration `E=x/8` visibles sur ses provinces ; niveau 2 = silhouette (relief et connexions) des provinces **adjacentes** aux provinces observées ; niveau 3 = idem à distance 2. À valider en test.
7. **L'Innommable** et ses effets chaotiques : lot 5, optionnel à la création de campagne.
8. **Arbitre** : rôle repris du `game_master` existant, facultatif et non privilégié en information (il ne voit pas la carte complète, ni le tour final).
9. **Pseudonymes** : chaque joueur choisit un nom de dynastie au lobby, distinct de son profil, pour que l'anonymat diplomatique fonctionne (on ne sait pas qui se cache derrière une dynastie tant qu'on ne l'a pas rencontrée).
10. **Tour final** : bornes 10–30 et moyenne des vœux ; la valeur est stockée côté serveur et jamais exposée à l'interface avant la fin.

## 13. Rappel du découpage en lots

- **Lot 0** (ce document) : game design complet, à relire et amender.
- **Lot 1 — Socle** : colonne `game_mode`, création/lobby d'une campagne Manawar, génération de carte (graphe élagué, failles, cités franches, reliques), schéma de données `mw_*`, brouillard de guerre en lecture.
- **Lot 2 — Boucle minimale** : bannières, troupes, saisie multi-ordres (recrutement, mouvement, chargement, colonisation), économie complète, moteur de résolution TypeScript pur (phases 0–13, 18) avec tests, chronique, score du Roi.
- **Lot 3 — Guerre et diplomatie** : combats complets (phase 14), ripostes, embuscades, fuite, captures, déclarations, Sans-Bannière, paralysie d'ateliers, cadeaux.
- **Lot 4 — Les sept classes** : coûts/plafonds de savoirs par classe, pouvoirs spéciaux (pillage, brigandage, conversion/Croisade, nécromancie, mise en valeur, guilde), barèmes complets, tour final secret.
- **Lot 5 — Sel et polish** : reliques avancées (familles, reliquaires, grimoires, l'Innommable), espions, rituel cataclysmique, échéances automatiques et ONR, messages anonymes/rumeurs, option torique, équilibrage.

## 14. Points d'équilibrage ouverts

À trancher pendant les tests (valeurs proposées dans ce document en attendant) :

1. **Tailles de cartes et dotations** (section 4.2) : densité de provinces par joueur, nombre de failles, de bannières neutres, de reliques.
2. **Gabarits des provinces neutres** (section 4.4) : proportions terres sauvages / bourgs / cités en ruine et leurs fourchettes.
3. **Rythme** : les jeux par correspondance historiques se jouaient à un tour par semaine ; en ligne, des groupes voudront un tour par jour ou « au fil de l'eau ». Vérifier que les barèmes par tour (reliques, potentiel d'exploration…) restent sains à cadence rapide.
4. **Barèmes de classes sur petites cartes** : le Grand Cartographe (points de localisation) et le Conservateur (familles) dépendent de la taille de la carte ; ajuster si besoin.
5. **Taux de suppression d'adjacences** (25–35 %) : à calibrer pour garder des fronts intéressants sans étrangler la circulation.
6. **Potentiel d'exploration** des cités franches (+100/tour, plafond 300) : inchangé, à surveiller à 2–3 joueurs.
