# Mas provençal 3D — passe 6 : portes, sols, murs, cuisine, lits, escaliers, sous-sol, sons

Pièce jointe : `DEFAUTS-PASSE-6.jpg` (8 captures numérotées de la version `355e089`, 15 h, sans GPU). Regarde-la avant de commencer. La passe 5 a bien amélioré le rendu : garde cette base et ce style.

## Règles
- Phases dans l'ordre, un commit et un push par phase, deux lignes de résumé, enchaîne sans attendre mon accord.
- Pas de GPU ici : `timeout 300` sur chaque commande, aucune boucle d'attente, aucune mesure d'images/s, 6 vues au maximum par vérification.
- **Un seul précalcul de lumière, en phase 6**, quand murs, sols, portes et meubles sont définitifs. Une pièce par commande, en arrière-plan, avec un journal. Avant, vérifie avec `?lm=0`.
- 2 essais maximum par réglage, puis note le problème et avance.
- Ne déclare un défaut corrigé que si tu le vois corrigé sur une capture.
- Ne casse ni `localStorage` (`mas-provencal-v1…`), ni les collisions, ni la descente à la cave.
- Plafonds par vue : 700 000 triangles et 300 appels de dessin (`renderer.info`).

## Phase 1 — Bugs à corriger d'abord

1. **Chaises de la terrasse à l'envers** (`js/site.js`, table de 10 couverts). Les 10 chaises ont le dossier contre la table. Dans `chairRush`, le dossier est du côté −z local. Il faut donc `s > 0 ? 180 : 0` pour les deux rangées, et 90 / 270 au lieu de 270 / 90 pour les bouts de table. Contrôle aussi l'orientation de tous les autres sièges : bureaux, cuisine, salon d'extérieur, table de piscine. Les transats, eux, regardent bien la piscine : n'y touche pas.
2. **Objets qui arrivent en retard.** Juste après une arrivée dans la pièce, je n'ai vu ni les chaises de cuisine (3), ni les chevets de la suite (2), ni les armes de la vitrine (7), alors que leurs ombres précalculées étaient là. Cherche si c'est le chargement différé, le tri par pièce ou le niveau de détail. Charge à l'avance la pièce courante et ses voisines, et pendant la visite guidée les 3 arrêts suivants. Aucun meuble ne doit apparaître sous mes yeux.
3. **Jonctions mur et porte** (1, 4, 6). L'épaisseur du mur reste nue et blanche, le chambranle se réduit à deux baguettes fines, et on voit des fentes et des bords crénelés. Voir phase 2.
4. **Taches sombres** sur les murs : à droite de la hotte (3 et 4), autour du lit et des chevets (2 et 5), stries au plafond le long des poutres (1, 6).
5. Étends `tests/objets.mjs` : dossier de chaque chaise du côté opposé à sa table, et aucun jour de plus de 2 mm entre mur, chambranle et sol autour de chaque ouverture.

## Phase 2 — Portes et murs

**Portes intérieures : peintes, à moulures**, blanc cassé `#F1ECE1`, satinées. Sauge `#A9B39C` pour la cuisine et le bureau.
1. Vantail de 4 cm avec 2 ou 3 panneaux en vrai retrait et moulures profilées continues, d'onglet aux angles. Trois paumelles visibles, serrure, béquille en laiton brossé sur plaque ou rosace, jeu régulier de 3 mm.
2. **Encadrement complet** : un dormant qui couvre toute l'épaisseur du mur, une feuillure où le vantail vient buter, un chambranle mouluré de 8 cm de chaque côté, coupé d'onglet, et un seuil au changement de sol. Une seule fonction pour toutes les portes, calée sur l'épaisseur réelle du mur.
3. Plinthes arrêtées net contre le chambranle, sans traverser l'ouverture ni laisser de vide.
4. Portes ouvertes : elles se rangent contre le mur sans traverser un meuble ni boucher la vue de la pièce (6). Ouverture douce, avec un léger ralenti à la fin.
5. Porte d'entrée et portes de garage : planches de chêne massif, clous forgés, pentures et heurtoir en fer. Porte du bunker : simple, en bois, comme demandé au départ.

**Murs**
6. Peinture unie conservée, relief mat très fin. Angles propres, corniche discrète au plafond dans les pièces sans poutres, embrasures de fenêtres et tablettes nettes.
7. Même blanc dans toutes les pièces : pas de mur rosé dans la suite et gris dans la chambre d'à côté.
8. Un peu de matière sans surcharger : soubassement mouluré dans la suite parentale et le couloir du rez-de-chaussée, faïence avec joints fins dans la cuisine et les salles d'eau.

## Phase 3 — Sols et escaliers

**Sol : chêne clair à larges lames**
1. Lames de 18 à 22 cm, longueur variable, joints décalés, chanfrein très fin, teinte miel clair peu saturée. Le parquet actuel est trop orangé d'un côté et trop gris de l'autre. Textures Poly Haven à comparer : `laminate_floor_02`, `plank_flooring_04`, `oak_veneer_01` ; éclaircis si besoin et supprime la répétition visible.
2. Satiné avec reflet doux des fenêtres. Une seule teinte, sans zone grise ni violette à l'ombre (2, 5), et des lames continues d'une pièce à l'autre.
3. Pierre claire dans l'entrée et les salles d'eau, tomettes propres au cellier et à la cave, chevron clair au bureau. Raccords par seuil en laiton ou en bois.
4. Tapis avec épaisseur, bord fini et légère ombre, au lieu d'un rectangle plat.

**Escalier principal** (6)
5. Marches en chêne clair de 4 cm avec nez arrondi, contremarches blanches, limon découpé net, plafond rampant propre dessous.
6. Garde-corps en fer forgé : poteau de départ, barreaux fixés sur les marches, main courante arrondie et continue jusqu'à la mezzanine, sans trou ni croisement à la jonction.
7. **Escalier de cave** : pierre aux arêtes adoucies et légèrement usées, main courante murale, petites lumières basses le long des marches, mur en pierre éclairci. Garde les mêmes dimensions (`STAIRS`, `stairZ`) pour ne pas casser les collisions.

## Phase 4 — Cuisine et lits

**Cuisine : sauge claire et chêne**
1. Façades sauge claire `#AEB8A2` peintes et mates. Le vert actuel tire sur le kaki et le veinage du bois le salit.
2. Vrais meubles : façades séparées par des jeux de 3 mm, mélange de tiroirs et de portes, plinthe en retrait, côtés visibles finis, poignées en laiton alignées.
3. Plan de travail en pierre claire mate **continu** de 4 cm, bord arrondi. Supprime l'effet de grand carrelage sur l'îlot. Aucun marbre.
4. Îlot en chêne clair avec panneaux, débord pour les tabourets, prises discrètes. Tabourets nets en chêne : ceux d'aujourd'hui paraissent usés et fondus.
5. Évier en céramique avec bonde, robinet en laiton bien raccordé, piano de cuisson détaillé (grilles, boutons, hublot), hotte en enduit lisse avec bandeau de chêne, colonne four et réfrigérateur intégrés.
6. Quelques meubles hauts à portes vitrées à la place d'une partie des étagères. Éclairage chaud sous les étagères.

**Lits** (2 et 5) : ils font « boîte et drap raide ». Une nouvelle fonction pour tous.
7. Matelas et sommier distincts, cadre fin en chêne ou tapissé, tête de lit capitonnée à panneaux de proportion normale.
8. Couette gonflée avec plis irréguliers qui tombe naturellement, sans bord en vagues régulières. Drap rabattu en haut.
9. Vrais oreillers à coins souples : 4 pour le 180, 2 pour le 140, 1 ou 2 pour les 90, plus 1 ou 2 coussins. Plaid drapé qui épouse le lit, au lieu d'une plaque rigide.
10. Une palette par chambre : lin (suite), sauge (chambre 1), terracotta (chambre 2), lavande grisée (chambre 3), écru et olive (invité). Le lit du bunker reste sobre.

## Phase 5 — Visite du sous-sol, mobilier, sons

**Visite guidée** : le sous-sol passe d'environ 20 s à **45 à 50 s**. Le reste garde son rythme.
1. Escalier : descente régulière, regard vers le bas puis vers la cave (6 s).
2. Cave : vue d'ensemble, puis léger travelling sur le tonneau et les bouteilles (8 s). Arrêt face au casier, il pivote entièrement avant que la caméra avance (5 s).
3. Salle de garde : vue d'ensemble depuis l'entrée, mur d'armes, écrans de surveillance, puis couchettes et réserves (16 s, une légende par point).
4. Pas de tir : vue depuis les postes, puis vers la cible (10 s).
5. Pas de rendu des caméras de surveillance pendant la descente. Mets à jour le compteur de pièces et la barre de progression.

**Mobilier**, à petites doses, passages de 80 cm libres :
6. Suite parentale : 2 fauteuils autour du guéridon, aujourd'hui seul sur son tapis, commode, plante haute.
7. Couloirs, palier, cellier, lingerie, WC : un ou deux éléments utiles chacun (console, panier, étagère garnie, patères, miroir).
8. Terrasse et piscine : nappe ou chemin de table, vaisselle, bouts de canapé, plantes en pot, serviettes, grand panier.
9. Garage : si `assets/import/corvette.glb`, `defender.glb` ou `quad.glb` existent, remplace les véhicules actuels selon la phase 3 d'`AMELIORATIONS-5.md` (échelle, Corvette noire, crédits). De même pour `carabine.glb` et `fusil.glb`. Sinon, garde l'existant et passe.

**Sons d'ambiance**
10. Bouton son dans la barre, **coupé par défaut**, choix mémorisé. Sur iPhone, l'audio ne démarre qu'après un appui.
11. Dehors : cigales le jour, grillons le soir, vent léger, eau près de la piscine. Dedans : extérieur étouffé, feu près de la cheminée, réverbération discrète à la cave. Pas selon le sol, porte, casier secret.
12. Synthèse Web Audio, ou fichiers CC0 dont tu as vérifié la licence (2 Mo maximum au total, crédités). Volume bas, fondus d'une seconde entre les zones, silence quand l'onglet est caché.

## Phase 6 — Lumière et contrôle final

1. Relance le précalcul jour et soir pour toutes les pièces modifiées. Vérifie qu'il ne reste ni tache ni bande, et que les coins restent lisibles.
2. `tests/objets.mjs` une fois, puis `tests/escalier.mjs` avec `ALLERS=2 TOURS=1`.
3. Poids ajouté : 15 Mo maximum. Retire les fichiers devenus inutiles.
4. Refais les 8 cadrages de la planche et une vue de la table de terrasse, avant et après, dans `docs/passe-6/`. README à jour, GitHub Pages vérifié.
5. Termine par un tableau : chaque point corrigé ou non, durée de la visite et du sous-sol, ce qui a été abandonné, ce que je dois tester sur iPhone avec `?stats=1`.
