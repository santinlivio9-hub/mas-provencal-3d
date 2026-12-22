# Mas provençal 3D

Maquette 3D interactive d'un mas provençal (Three.js, sans étape de build).

## Lancer en local
Les modules JavaScript ne marchent pas en ouvrant `index.html` directement : il faut un petit serveur.

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Mettre en ligne (GitHub Pages)
1. Créer un dépôt public, y pousser tout le dossier (branche `main`).
2. Settings > Pages > Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
3. Le site est servi à `https://<utilisateur>.github.io/<depot>/`.

En ligne : https://santinlivio9-hub.github.io/mas-provencal-3d/

## Fonctionnalités
- **Interface** (passe 4) : style studio d'architecture, système de design dans `css/ui.css` (encre `#1d1b18`, blanc cassé `#f7f4ee`, pierre `#d9cbb4`, accent unique olive `#6f7a4f` ; titres Cormorant Garamond, texte Inter ; rayons 14 px / pilules ; grille de 4 px ; transitions 200–300 ms, courbe `cubic-bezier(.2,.8,.2,1)`, coupées par « Réduire les animations »). Écran de chargement sur une image fixe du mas au coucher du soleil (lent zoom avant), barre de progression fine calculée sur les octets réellement reçus (textures, panorama, lightmaps) et étape en cours, fondu de 0,8 s vers la 3D au même cadrage. Barre d'outils flottante en verre dépoli (icônes SVG en ligne, style Lucide, libellés, « Visite guidée » en bouton principal, zones tactiles ≥ 44 px, léger enfoncement et vibration courte à l'appui là où c'est possible). Panneaux Pièces (vignettes par niveau), Heure et Réglages en feuilles qui montent du bas, à fermer en glissant vers le bas. Visite guidée : nom de la pièce en bas à gauche, boutons Pause / Passer / Quitter en pilules, fine barre de progression, mini-plan en verre.
- **Intro « vitrine »** (au chargement, rejouable dans Réglages › Présentation) : page de présentation façon plaquette d'architecte, pilotée par le défilement. Ouverture sur le mas au soir (titre, surface, chambres, niveaux, piscine), puis la maquette en plâtre blanc vue de dessus, qui prend ses vraies matières en défilant, puis salon, cuisine, terrasse, piscine, suite parentale et cave, chaque plan avec une carte en verre dépoli. Fondus clairs entre les plans. À la fin : « Visiter librement », « Visite guidée » ou « Vue maquette » ; « Passer l'intro » à tout moment.
- **Vue maquette / Visiter** : orbite autour du mas, ou visite à hauteur d'yeux (joystick ou ZQSD/flèches, glisser pour regarder).
- **Déplacements** : inertie douce, balancement de marche désactivable (réglages), vitesse ×0,5 / ×1 / ×2 (bouton rond ou touches 1-2-3), tap sur le sol = marcher jusqu'au point (anneau de destination).
- **Pièces** : téléportation dans chaque pièce, mini-plan.
- **Heure** : soleil, ciel, éclairage intérieur ; la nuit : étoiles, lune, piscine éclairée. Bouton « Réinitialiser » (garde l'heure).
- **Visite guidée** (≈ 3 min 18, 37 arrêts numérotés « 7 / 37 », dont 48,6 s au sous-sol) : survol, allée d'oliviers, garage ; entrée, WC et vestiaire, couloir, bureau, suite parentale, dressing, salle d'eau ; salon cathédrale, cuisine, cellier, terrasse, piscine, pool house, home gym ; potager et verger ; mezzanine, chambres d'enfants 1-2-3, salle de bain, chambre d'invité et sa salle d'eau, lingerie ; escalier de cave, cave et casier pivotant, salle de garde, pas de tir ; coucher de soleil. Coupes en fondu entre zones éloignées. Pause par tap ou Espace, quitter par Échap.
- **Rendu** : définition jamais sous la résolution de l'écran, ×2 dès que l'image est immobile (netteté au repos) ; enduits, plafonds et poutres aux couleurs calmées ; brume sur les collines lointaines ; grappes de glycine en fleurs ; feu de cheminée discret le jour ; éclairage intérieur précalculé dans Blender (soleil, ciel, rebonds, lampes ; jour et soir fondus selon l'heure), ombres de contact sous les meubles et les modèles posés au sol (qualité standard), sols en parquet et pierre claire légèrement réfléchissants, vitrages côté soleil légèrement surexposés (suivent l'heure), cyprès en cartes alpha, lavande en touffes, herbe en relief qui ondule au vent (qualité haute, en visite), mobilier détaillé. Rendu « photo » (passe 3) : tone mapping AgX étalonné, exposition plus forte à l'intérieur avec adaptation douce (~1,5 s) en entrant et en sortant (les fenêtres blanchissent légèrement), enduit à la chaux blanc cassé chaud au relief léger, sauge / terracotta / lavande désaturées, rugosité texturée sur tous les matériaux unis, parquet légèrement réfléchissant, verre à reflet d'environnement (Fresnel), velours (sheen) sur les tissus, métaux PBR (laiton, acier, fer), voilages translucides au salon, dans les chambres et au gym, spots encastrés (cuisine, salon, couloir) allumés le soir, grain et vignettage légers (CSS, sans coût GPU), profondeur de champ légère en visite guidée (qualité haute uniquement).
- **Objets adoucis** (passe 4) : toutes les boîtes visibles (meubles, menuiseries, rebords) ont des arêtes arrondies jusqu'à 2 cm (au plus 30 % de l'épaisseur ; arêtes vives gardées sous 1,5 cm) ; canapés à accoudoirs roulés et coussins bombés ; deux modèles Poly Haven (CC0) qui collent au style, simplifiés et en KTX2 : fauteuil Louis XV *GreenChair_01* (suite parentale, chambre d'amis) et banquette gustavienne *painted_wooden_sofa* (mezzanine) ; portes intérieures à deux panneaux moulurés par face et béquilles coudées en laiton ; fenêtres à profils chanfreinés et crémone en laiton côté intérieur ; abat-jour diffusants (émission douce dans la trame du tissu, halo par le bloom en qualité haute). Enduit, joints de pierre et parquet gardent leurs cartes de normales photo (Poly Haven, 512 px en KTX2).
- **Performance** : textures KTX2 (repli WebP automatique), ombres légères en visite (1024 px sur mobile, zone ~12 m, recalculées après 2 m de déplacement, jamais sous terre), 4 lumières ponctuelles fixes déplacées sur les 4 lampes allumées les plus proches, mobilier affiché seulement sur le niveau courant à moins de 12 m, objets répétés en InstancedMesh (chaises, tabourets, plantes, livres, oliviers), petits objets sans ombre portée, modèles décoratifs lourds simplifiés, cyprès lointains très légers, oliviers à deux niveaux de détail (le détaillé seulement en qualité haute). La qualité passe seule en « standard » si l'appareil rame.
- **Stabilité (iPhone)** : tous les shaders sont compilés et les textures envoyées au GPU pendant l'écran de chargement (sous-sol compris) ; le nombre de lumières ne change jamais ; caméras de surveillance en images fixes (rendues au chargement, puis une seule fois chacune en salle de garde si l'heure a changé ou si des modèles sont arrivés depuis) ; affichage par niveau avec hystérésis dans l'escalier de cave ; en cas de perte du contexte WebGL, « Rechargement de la 3D… » puis retour dans la dernière pièce visitée.
- **Maison habitée** (passe 5) : murs en peinture mate unie (blanc chaud, un mur d'accent par pièce au plus), voilages à vrais plis, tableaux et affiches originaux dessinés au chargement (`js/decor.js`), coins lecture, chambres d'enfants à thème ; garage avec coupé noir, voiture sous bâche, quad et atelier ; bunker refait (`js/bunker.js`) : mur vitré, vidéosurveillance, couchettes, kitchenette, pas de tir.
- **Portes et murs** (passe 6, `js/menuiserie.js`) : une seule fonction pour les 18 portes intérieures, calée sur l'épaisseur réelle du mur (dormant, feuillure, chambranle mouluré de 8 cm coupé d'onglet, paumelles, béquille sur plaque, jeu de 3 mm) ; blanc cassé, sauge pour la cuisine et le bureau, bois brut au bunker. Le champ `d: [côté, gonds, angle]` de chaque porte (`js/house.js`) la range contre un mur libre. Entrée et garage en planches de chêne cloutées. Plinthes, corniches, soubassements (suite, couloir), ébrasements et faïence : un seul objet par matériau et par niveau.
- **Sols et escaliers** (passe 6, `js/escaliers.js`, `tools/sols.py`) : chêne clair en lames de 18 à 22 cm continu d'une pièce à l'autre, chevron, tomettes hexagonales et pierre claire, générés avec chanfreins et raccords invisibles ; seuils en laiton ou en bois. Escalier à limon en crémaillère, barreaux scellés sur les marches, main courante d'un seul tenant du rez-de-chaussée au tour de la trémie ; escalier de cave en pierre usée avec veilleuses.
- **Cuisine et lits** (passe 6, `js/cuisine.js`, `js/lits.js`) : linéaires décrits par une liste d'éléments (`run(g, x0, [[largeur, type]…])` : porte, tiroirs, sous-évier, four, colonne), jeux de 3 mm, plan de pierre d'un seul tenant, piano, hotte, meubles vitrés, réglettes sous les étagères. Une seule fonction `bed()` pour les cinq lits : sommier, matelas, couette à plis irréguliers, drap rabattu, plaid qui suit la couette, oreillers ; une palette par chambre.
- **Passe 6, avant / après** : neuf cadrages dans `docs/passe-6/` (lumière recalculée le jour et le soir pour les 28 pièces, 64 échantillons, 9,9 Mo).
- **Sons d'ambiance** (passe 6, `js/sons.js`) : bouton « Son » dans la barre et dans la visite, coupé par défaut, choix mémorisé (`mas-provencal-v1…-son`). Tout est synthétisé avec Web Audio (0 fichier, 0 licence) : cigales le jour, grillons le soir, vent, eau près du bassin, feu près de la cheminée, gouttes et réverbération à la cave, pas selon le sol, portes, casier secret. Fondus d'environ une seconde entre les zones, extérieur filtré à 620 Hz derrière les murs, silence quand l'onglet est caché.
- **Chargement des meubles** (passe 6) : la pièce courante, ses voisines et les 3 prochains arrêts de la visite se chargent en premier ; en arrivant dans une pièce incomplète, l'image reste noire jusqu'à ce que ses meubles soient tous là (8 s au plus).
- **Jardin** (passe 5, `js/garden.js`) : tout le feuillage en cartes alpha sur une seule planche (cyprès, fruitiers, lavande, arbustes, glycine, vigne), allée sinueuse bordée de pierre et de lavande, potager à quatre carrés, transats et parasols, caustiques légères, pool house équipé.
- Les sauvegardes (`localStorage`, clés `mas-provencal-v1…`) restent compatibles avec les versions précédentes.

## Paramètres d'URL
| Paramètre | Effet |
|---|---|
| `?tour=1` | lance la visite guidée dès que les modèles sont chargés |
| `?cinema=1` | masque toute l'interface (captures vidéo) ; se combine : `?tour=1&cinema=1` |
| `?stats=1` | affiche images/s, appels de dessin, triangles, qualité, taille des ombres, textures KTX2 |
| `?ktx2=0` | désactive le KTX2 et charge les textures/modèles WebP d'origine |
| `?intro=0` | démarre sans l'intro vitrine |
| `?tm=aces` | ancien tone mapping ACES (comparaison) ; réglage fin AgX `?agx=saturation,contraste,exposition` (défaut `1.2,1.45,1.2`) · `?expo=1.12` : surexposition intérieure |
| `?lm=0` | sans lightmaps (éclairage intérieur temps réel, comme avant) |
| `?still=0` | désactive la netteté au repos (mesures de fluidité) |
| `?perf=0` | sans les optimisations de la passe 4 (regroupements, niveaux de détail, imposteurs, culling par pièce) |

## Conversion KTX2
Les fichiers `assets/tex/*.ktx2` et `assets/models/ktx2/*.glb` sont générés à partir des originaux (conservés comme repli) :

```bash
# prérequis : toktx 4.4 (KTX-Software) dans le PATH, Python 3 + Pillow, Node 18+
cd tools && npm install && ./convert-ktx2.sh
```

- couleur (`_diff`) : `toktx --t2 --encode etc1s --clevel 4 --qlevel 200 --genmipmap --assign_oetf srgb --lower_left_maps_to_s0t0`
- rugosité/AO : idem en `--qlevel 160 --assign_oetf linear`
- normales (`_nor`) : réduites à 512 px, `--encode uastc --uastc_quality 2 --uastc_rdo_l 4 --zcmp 22 --assign_oetf linear`
- modèles : `webp2png.mjs` (WebP → PNG, gltf-transform ne réencode pas le WebP) → `gltf-transform resize` (normales 512) → `uastc` (normales) → `etc1s --quality 180` (le reste) → `simplify --error 0.002` pour les objets décoratifs les plus lourds (bougeoir, plantes, livres, lanterne…, liste dans le script) → `meshopt`

Le transcodeur Basis est chargé depuis jsdelivr (Three.js 0.160).

## Éclairage précalculé (lightmaps Blender)
L'éclairage des pièces (soleil, ciel, rebonds, lampes) est calculé dans Blender (Cycles) et chargé en KTX2 : `assets/lightmaps/<pièce>_day.ktx2` (15 h) et `<pièce>_eve.ktx2` (21 h, lampes allumées), + `manifest.json`. Le curseur d'heure fond entre les deux jeux. À l'intérieur, le soleil temps réel et le calcul des ombres sont coupés (la lumière est dans les cartes) ; dehors, rien ne change. Si les cartes ne se chargent pas (ou avec `?lm=0`), l'éclairage temps réel d'avant reste actif.

Relancer le précalcul (après une modification des murs, des fenêtres ou du mobilier) :

```bash
# prérequis : Blender 4.2 officiel (blender.org : la version des paquets Linux n'a pas OpenImageDenoise),
# oidnDenoise (github.com/RenderKit/oidn, releases), toktx 4.x (KTX-Software), Node 18+ et Playwright (tests/),
# Python 3 + numpy + Pillow ; le site servi en local (python3 -m http.server 8000)
BLENDER=/chemin/blender OIDN=/chemin/oidnDenoise TOKTX=/chemin/toktx tools/bake/run.sh
# options : SAMPLES=64 (défaut) · ROOMS=salon,cuisine (seulement ces pièces, puis post.py refait le manifeste)
```

1. `export.mjs` ouvre le site avec `?bake=export` et récupère la maison en GLB (`tools/bake/out/`, ~80 Mo, non versionné) : sols, murs et plafonds de chaque pièce avec leur second jeu d'UV (celui que `js/lightmap.js` recalcule à l'identique dans le site), et tout le reste fusionné par couleur comme obstacle (portes cuites ouvertes, verre et abat-jour exclus).
2. `bake.py` (Blender, Cycles CPU) : soleil à la position de 15 h, ciel HDRI *dry_orchard_meadow* (Poly Haven, CC0, téléchargé dans `tools/bake/cache/`, soleil de l'image écrêté), lampes intérieures, spots et feu de cheminée le soir ; une image par pièce (1024 px, 512 px sous 15 m²), éclairement diffus seul (sans la couleur des surfaces) ; cuisson sans marge puis bords comblés par dilatation numpy (Blender cuit objet par objet : une marge écraserait les texels du mur voisin) ; à la fin, moyenne de l'éclairement par face (sol, plafond, chaque mur) pour la sonde de lumière de la pièce.
3. `post.py` : débruitage OpenImageDenoise (filtre `RTLightmap`, fait pour les cartes d'éclairement ; il n'accepte pas les passes albédo / normales), balance des blancs neutre (jour ×1, soir ramené vers le neutre) et désaturation par texel (la teinte orangée venait du ciel et des rebonds sur l'enduit chaud), exposition par pièce (75 % de l'écart entre pièces compensé, comme un photographe), codage √ sur 8 bits, KTX2 UASTC + zstd sans mipmaps (les mipmaps mélangeaient les îlots voisins), manifeste avec les sondes de lumière.

Durée mesurée (4 cœurs, 64 échantillons) : export ~2 min (page comprise ~5 min), cuisson ~26 min par jeu (~55 s par pièce, ~15 s pour les petites), post-traitement ~2 min, soit **~1 h** au total (1 h 40 en passe 4, la machine faisant autre chose en même temps).

Passe 5 : la scène compte 2,6 M de triangles d’obstacles ; les surfaces d’une pièce sont cuites en un seul objet (résultat identique, scène chargée une seule fois). Pour aller plus vite, lancer 3 pièces en parallèle avec un dossier `--out` par processus.

Corrections de la passe 4 (phase 2) :
- **teinte orangée** : lightmaps stockées linéaires, balance des blancs neutre et désaturation au post-traitement ; à comparer avec `?lm=0` ;
- **coutures et bavures** : 8 px d'écart entre îlots d'UV (4 px de marge de chaque côté), dilatation de 16 px, un îlot par mur continu (les murs d'une pièce ne se touchent plus dans la carte), densité de texels égale sur tous les murs d'une même pièce, pas de mipmaps ; les fuites de lumière à travers les cloisons minces étaient dues aux mipmaps et aux îlots collés ;
- **taches sur les murs des pièces sombres** (salles de bain, WC, couloirs, éclairés seulement par quelques rebonds) : le bruit clairsemé du calcul devenait des taches au débruitage ; `post.py` mesure ce bruit et lisse chaque îlot séparément (flou gaussien normalisé dans l'îlot, donc sans bavure d'un mur sur l'autre) avant OpenImageDenoise, puis refait la marge autour des ouvertures (sinon rayures dans les tableaux de fenêtres) ; `bake.py --mask-only` écrit les masques d'îlots (`out/raw/<pièce>_mask.npy`) en quelques minutes ;
- **parquet net** : la lightmap ne fait que multiplier l'éclairement, la texture du sol garde sa définition ;
- **sonde de lumière par pièce** : les meubles et modèles 3D reçoivent l'éclairement moyen précalculé de la pièce (une harmonique sphérique d'ordre 1 bâtie à partir du sol, du plafond et des quatre murs), en fondu d’environ 0,5 s en entrant ; la lumière hémisphérique du ciel est presque coupée à l'intérieur. Les ombres de contact restent sous les meubles.

Pourquoi pas xatlas : les surfaces des pièces sont des boîtes ; un dépliage déterministe (sol, plafond, murs déroulés par côté, faces arrière dans une bande morte) donne des cartes sans recouvrement, calculées en ~10 ms au chargement, sans livrer de données d'UV.

## Avant / après (passe 5)

Captures 15 h, même cadrage, dans `docs/passe-5/` : [cuisine](docs/passe-5/01-cuisine.jpg) · [cave](docs/passe-5/02-cave.jpg) · [entrée](docs/passe-5/03-entree.jpg) · [chambre d'enfant 1](docs/passe-5/04-chambre-1.jpg) · [salon](docs/passe-5/05-salon.jpg) · [bureau](docs/passe-5/06-bureau.jpg) · [garage](docs/passe-5/07-garage.jpg) · [salle de garde](docs/passe-5/08-salle-de-garde.jpg) · [mezzanine](docs/passe-5/09-mezzanine.jpg) · [piscine](docs/passe-5/10-piscine.jpg) · [verger](docs/passe-5/11-verger.jpg) · [façade nord](docs/passe-5/12-facade-nord.jpg) · [allée](docs/passe-5/13-allee.jpg). « Avant » = commit 1aa2329.

## Avant / après (passe 4)

Captures 390×844, 15 h, même cadrage : [salon](docs/avant-apres/passe4/salon.jpg) · [cuisine](docs/avant-apres/passe4/cuisine.jpg) · [suite parentale](docs/avant-apres/passe4/suite.jpg) · [salle de bain](docs/avant-apres/passe4/sdb.jpg) · [home gym](docs/avant-apres/passe4/gym.jpg) · [extérieur, piscine](docs/avant-apres/passe4/piscine.jpg). « Avant » = fin de la passe 4, phase 1 (commit 3433092) ; « après » = lumière corrigée, objets adoucis et allègement (phases 2 à 4).

## Avant / après (passe 3)

Captures 390×844, 15 h, même cadrage : [salon](docs/avant-apres/salon.jpg) · [cuisine](docs/avant-apres/cuisine.jpg) · [suite parentale](docs/avant-apres/suite.jpg) · [salle de bain](docs/avant-apres/sdb.jpg) · [home gym](docs/avant-apres/gym.jpg) · [extérieur, piscine](docs/avant-apres/piscine.jpg). « Avant » = version d'avant la passe 3 (commit 404af2c).

Fluidité mesurée en vue mobile 390×844 sous Chromium avec rendu logiciel (SwiftShader, sans GPU), images par seconde, avant / après les lightmaps (phase 2) :

| Vue | Avant | Après |
|---|---|---|
| Salon (15 h) | 1,49 | 1,47 |
| Suite parentale | 3,37 | 3,29 |
| Chambre 1 | 2,96 | 3,31 |
| Cuisine | 2,86 | 3,28 |
| Salon (nuit) | 1,41 | 1,47 |
| Marche à l'intérieur | 2,90 | 3,05 (pire image 1,2 s → 0,8 s) |

Le rendu logiciel est limité par le nombre de triangles (~3 M dans le salon), pas par l'éclairage : le gain y reste faible (+5 à +15 % dans les pièces moyennes). Sur un vrai GPU, la suppression des ombres temps réel et de la plupart des lampes à l'intérieur pèse davantage : à mesurer sur téléphone.

Poids des lightmaps : **10,4 Mo** pour 28 pièces × 2 jeux (jour, soir) depuis la passe 4 (14,9 Mo avant, avec mipmaps), sous la limite de 25 Mo.

## Performance (passe 4, phase 4)

Mesure : vue mobile 390×844, 15 h, Chromium + SwiftShader ; dans chaque pièce, caméra au point d'arrivée, pire cas sur 4 directions ; seule la passe principale est comptée (`renderer.info` sans la passe d'ombres). « Avant » = `?perf=0` (rendu de la phase 3 sans les optimisations). En gras : au-dessus des objectifs (250 appels, 600 k triangles).

| Pièce | Appels avant | Appels après | Triangles avant | Triangles après |
|---|---|---|---|---|
| Garage | 2418 | 177 | 2,98 M | 168 k |
| Cuisine | 808 | 216 | 2,77 M | 388 k |
| Cellier | 2421 | 208 | 3,08 M | 280 k |
| WC et vestiaire | 1901 | 214 | 3,01 M | 404 k |
| Entrée | 936 | **279** | 3,06 M | 471 k |
| Salon | 738 | 248 | 2,92 M | 545 k |
| Couloir | 726 | **261** | 3,31 M | **610 k** |
| Bureau | 1339 | 213 | 3,32 M | 378 k |
| Suite parentale | 1008 | 216 | 1,54 M | 339 k |
| Dressing | 2398 | 206 | 3,19 M | 298 k |
| Salle d'eau parentale | 2381 | 215 | 3,17 M | 301 k |
| Home gym | 1728 | **302** | 1,80 M | 342 k |
| Chambre enfant 1 | 978 | 189 | 1,36 M | 292 k |
| Chambre enfant 2 | 808 | 169 | 1,38 M | 347 k |
| Couloir étage | 831 | 172 | 2,77 M | 426 k |
| Chambre enfant 3 | 1208 | 203 | 1,44 M | 210 k |
| Salle de bain | 1016 | 173 | 1,41 M | 254 k |
| WC étage | 848 | 166 | 2,87 M | 372 k |
| Mezzanine | 1505 | **253** | 2,82 M | 442 k |
| Chambre invité | 1170 | 193 | 1,68 M | 191 k |
| Palier | 1025 | 178 | 1,42 M | 298 k |
| Lingerie | 1085 | 170 | 1,42 M | 275 k |
| Salle d'eau invité | 1256 | 184 | 1,44 M | 184 k |
| Escalier cave | 492 | 82 | 624 k | 68 k |
| Cave à vin | 518 | 95 | 696 k | 63 k |
| Salle de garde | 856 | 120 | 663 k | 104 k |
| Sas acoustique | 440 | 105 | 351 k | 101 k |
| Pas de tir | 489 | 128 | 296 k | 52 k |

Objectifs tenus dans 27 pièces sur 28 pour les triangles (couloir du rez-de-chaussée : 610 k, vue sur le jardin) et 24 sur 28 pour les appels (entrée 279, home gym 302, couloir 261, mezzanine 253).

L'objectif de 250 appels est indicatif (jusqu'à 300 environ, c'est accepté).

**Limite connue** : le tri par pièce ne garde que la pièce courante et ses voisines directes. Depuis l'étage (couloir, salle de bain), ce qui se voit deux ouvertures plus loin, comme le séjour en contrebas, peut manquer ; les chiffres ci-dessus en profitent en partie. `?perf=0` affiche tout.

Les 20 objets les plus lourds vus du salon, avant : feuillage des oliviers `island_tree_01` (275,6 k triangles, 13 copies), végétation instanciée (142,2 k, 79 copies), branches d'oliviers (125,8 k), massifs (122,4 k, 340 copies), feuillage `island_tree_02` (114,4 k), boules de buis (104 k, 1 300 copies)… ; après : tuiles de végétation proches (52,6 k et 47,7 k), canapé d'angle (28,3 k), lustre `Chandelier_03` (24,8 k), panier en osier (16,7 k)… (liste complète : `tests/perf.cjs`).

Ce qui a été fait :
- **regroupement** de la géométrie fixe par pièce et par matériau (escaliers, garde-corps, vantaux de portes, charpente, fenêtres regroupées par façade) et instanciation des objets répétés, regroupés par pièce ;
- **verre sans transmission** : les matériaux `KHR_materials_transmission` (bouteilles, lustres, lanterne) obligeaient Three.js à redessiner toute la scène opaque une 2e fois ; ils passent en verre transparent simple (le salon passe de 1,05 M à 545 k triangles) ;
- **niveaux de détail** : 2 niveaux pour les oliviers (bascule à 22 m), petits objets décoratifs (< 35 cm) masqués au-delà de 6 m, végétation instanciée découpée en tuiles de 12 m avec une version simplifiée au-delà de 8 m ;
- **imposteurs** : au-delà de 25 m (14 m depuis l'intérieur), arbres et plantes remplacés par deux plans croisés rendus au chargement (couleur seule, éclairée ensuite par la scène) ;
- **culling par pièce** : depuis une pièce, seuls cette pièce, les pièces reliées par une ouverture et celles visibles à travers une baie sont dessinées (murs, plafonds, mobilier) ;
- **résolution dynamique** : si les images/s baissent, l'occlusion ambiante puis le bloom et la profondeur de champ sont coupés d'abord, la résolution ne baisse qu'ensuite ; tout revient au-dessus de 55 i/s ;
- modèles KTX2 simplifiés (`gltf-transform simplify`) : plantes en pot, encyclopédies, caméra de surveillance.

`?perf=0` revient au rendu d'avant (sans ces optimisations) pour comparer.

Passe 5 : objets fixes du jardin et des toits fusionnés par matériau ; à plus de 7 m de la maison, les pièces sont remplacées par une masse sombre derrière les vitres (éclairée le soir) et les portes extérieures par un objet par matériau.

À vérifier sur iPhone (passe 5), avec `?stats=1` :
- images par seconde dans l'allée, au salon, à la cuisine, au garage, en salle de garde et à la piscine ;
- en approchant de la maison (7 m), le passage de la masse sombre aux vraies pièces ne doit pas se remarquer ;
- descente à la cave, puis bunker : pas de rechargement, images des caméras correctes ;
- vitrine et écrans du bunker : pas de scintillement.

À vérifier sur iPhone (passe 4) :
- visite guidée complète avec `?stats=1` : au moins 45 i/s, noter le minimum et les pièces où ça baisse ; comparer avec `?perf=0` ;
- pas de « pop » gênant quand les arbres passent en imposteurs (25 m) ni quand les petits objets apparaissent (6 m) ;
- depuis le couloir de l'étage et la salle de bain, regarder vers le séjour : sols ou murs manquants (limite connue, comparer avec `?perf=0`) ;
- en passant une porte : pas de pièce voisine vide ou de mur manquant pendant une fraction de seconde (culling par pièce) ;
- verres des lustres et bouteilles : transparence correcte, sans scintillement ;
- murs des salles de bain, WC et couloirs : lumière douce, sans taches ni coutures ;
- interface : barre d'outils, feuilles du bas, légendes de la visite, zones tactiles (390×844 et iPhone plus grand).

À vérifier sur iPhone (passes précédentes) :
- fluidité réelle à l'intérieur (compteur avec `?stats=1`) comparée à `?lm=0` ;
- chargement des lightmaps KTX2 (pas de pièce noire ni de retour à l'éclairage temps réel) ;
- rendu AgX : murs ni gris ni trop pâles, fenêtres juste un peu brûlées ; `?tm=aces` pour comparer ;
- fondu jour / soir avec le curseur d'heure (pas de saut à 18-19 h) ;
- grain et vignettage discrets, coupés avec « Réduire les animations » ;
- profondeur de champ : seulement pendant la visite guidée en qualité haute (normalement absente sur iPhone) ;
- voilages et verre : pas de scintillement en bougeant.

## Captures de l'interface

- Mobile (390×844) : [chargement](docs/interface/mobile-chargement.jpg) · [accueil](docs/interface/mobile-accueil.jpg) · [maquette](docs/interface/mobile-maquette.jpg) · [pieces](docs/interface/mobile-pieces.jpg) · [heure](docs/interface/mobile-heure.jpg) · [reglages](docs/interface/mobile-reglages.jpg) · [visite](docs/interface/mobile-visite.jpg) · [visite guidee](docs/interface/mobile-visite-guidee.jpg)
- Ordinateur (1440×900) : [chargement](docs/interface/ordinateur-chargement.jpg) · [accueil](docs/interface/ordinateur-accueil.jpg) · [maquette](docs/interface/ordinateur-maquette.jpg) · [pieces](docs/interface/ordinateur-pieces.jpg) · [heure](docs/interface/ordinateur-heure.jpg) · [reglages](docs/interface/ordinateur-reglages.jpg) · [visite](docs/interface/ordinateur-visite.jpg) · [visite guidee](docs/interface/ordinateur-visite-guidee.jpg)

## Images de l'interface

L'image d'accueil (`assets/ui/loading-*.webp`, premier plan de l'intro, ~145 Ko), les vignettes des pièces (`assets/ui/rooms/*.webp`, 320 × 200) et les octets attendus au chargement (`assets/ui/preload.json`) sont générés depuis la scène :

```bash
python3 -m http.server 8000 &          # le site servi en local
node tools/ui/shots.mjs http://localhost:8000/ all     # ou preload | loading | rooms (~25 min sans GPU)
python3 tools/ui/webp.py                # PNG -> WebP (Pillow)
```

À refaire après un changement de cadrage de l'intro, des pièces ou des textures/lightmaps (sinon la barre de progression reste juste à quelques pour cent près).

## Test de stabilité
`tests/escalier.mjs` (Playwright) : 10 allers-retours dans l'escalier de cave, jonction des deux escaliers, 3 visites guidées accélérées ; vérifie l'absence d'erreur console, de perte du contexte WebGL, de position invalide, d'oscillation de l'affichage, et qu'aucune caméra de surveillance n'est rendue dans l'escalier ou en visite guidée.

```bash
python3 -m http.server 8000          # à la racine du site
cd tests && npm install && npm run escalier
# options : ALLERS=3 TOURS=1 BASE=http://localhost:8000
```

`tests/objets.mjs` : parcourt la scène sans rendu et liste les modèles demandés mais absents, les objets sans appui (plus de 2 cm), les géométries qui traversent le mur d'une pièce voisine et les faces superposées. Les exceptions sont justifiées dans le fichier.

## Structure
- `index.html` : interface · `css/ui.css` : système de design
- `js/main.js` : rendu, navigation, interface · `sons.js` : sons d'ambiance · `vitrine.js` : intro vitrine · `ui.js` : panneaux, retour tactile, progression du chargement · `look.js` : maquette blanche et couleurs calmées · `tour.js` : visite guidée · `lightmap.js` : éclairage précalculé (lightmaps Blender) · `bakeexport.js` : export pour le précalcul · `veg.js` : cyprès, lavande, herbe · `ktx.js` : chargeur KTX2 · `house.js` : murs, toits, escaliers · `furn.js` : mobilier · `site.js` : jardin et paysage · `tex.js` : textures et matériaux · `models.js` : chargement des modèles 3D · `geo.js` : utilitaires · `garden.js` : feuillages, allée, potager, mobilier de jardin · `decor.js` : décoration des pièces · `bunker.js` : bunker et pas de tir
- `assets/tex` : textures PBR (KTX2 + WebP) · `assets/hdr` : panorama d'éclairage · `assets/models` : modèles GLB (meshopt ; versions KTX2 dans `ktx2/`) · `assets/lightmaps` : éclairage précalculé (KTX2) · `tools/` : scripts de conversion et de précalcul (`tools/bake/`) · `docs/avant-apres`, `docs/passe-5` : captures avant / après
- `tools/import-model.mjs` : importe et allège un modèle brut · `tools/leger.mjs` : allège un modèle déjà compressé

Three.js 0.160 et la police Cormorant Garamond (@fontsource) sont chargés depuis cdn.jsdelivr.net (voir `index.html`).
