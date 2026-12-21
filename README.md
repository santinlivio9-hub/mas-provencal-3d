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
- **Visite guidée** (≈ 2 min 16, 31 arrêts numérotés « 7 / 31 ») : survol, allée d'oliviers, garage ; entrée, WC et vestiaire, couloir, bureau, suite parentale, dressing, salle d'eau ; salon cathédrale, cuisine, cellier, terrasse, piscine, pool house, home gym ; potager et verger ; mezzanine, chambres d'enfants 1-2-3, salle de bain, chambre d'invité et sa salle d'eau, lingerie ; escalier de cave, cave et casier pivotant, salle de garde, pas de tir ; coucher de soleil. Coupes en fondu entre zones éloignées. Pause par tap ou Espace, quitter par Échap.
- **Rendu** : définition jamais sous la résolution de l'écran, ×2 dès que l'image est immobile (netteté au repos) ; enduits, plafonds et poutres aux couleurs calmées ; brume sur les collines lointaines ; grappes de glycine en fleurs ; feu de cheminée discret le jour ; éclairage intérieur précalculé dans Blender (soleil, ciel, rebonds, lampes ; jour et soir fondus selon l'heure), ombres de contact sous les meubles et les modèles posés au sol (qualité standard), sols en parquet et pierre claire légèrement réfléchissants, vitrages côté soleil légèrement surexposés (suivent l'heure), cyprès en cartes alpha, lavande en touffes, herbe en relief qui ondule au vent (qualité haute, en visite), mobilier détaillé. Rendu « photo » (passe 3) : tone mapping AgX étalonné, exposition plus forte à l'intérieur avec adaptation douce (~1,5 s) en entrant et en sortant (les fenêtres blanchissent légèrement), enduit à la chaux blanc cassé chaud au relief léger, sauge / terracotta / lavande désaturées, rugosité texturée sur tous les matériaux unis, parquet légèrement réfléchissant, verre à reflet d'environnement (Fresnel), velours (sheen) sur les tissus, métaux PBR (laiton, acier, fer), voilages translucides au salon, dans les chambres et au gym, spots encastrés (cuisine, salon, couloir) allumés le soir, grain et vignettage légers (CSS, sans coût GPU), profondeur de champ légère en visite guidée (qualité haute uniquement).
- **Objets adoucis** (passe 4) : toutes les boîtes visibles (meubles, menuiseries, rebords) ont des arêtes arrondies jusqu'à 2 cm (au plus 30 % de l'épaisseur ; arêtes vives gardées sous 1,5 cm) ; canapés à accoudoirs roulés et coussins bombés ; deux modèles Poly Haven (CC0) qui collent au style, simplifiés et en KTX2 : fauteuil Louis XV *GreenChair_01* (suite parentale, chambre d'amis) et banquette gustavienne *painted_wooden_sofa* (mezzanine) ; portes intérieures à deux panneaux moulurés par face et béquilles coudées en laiton ; fenêtres à profils chanfreinés et crémone en laiton côté intérieur ; abat-jour diffusants (émission douce dans la trame du tissu, halo par le bloom en qualité haute). Enduit, joints de pierre et parquet gardent leurs cartes de normales photo (Poly Haven, 512 px en KTX2).
- **Performance** : textures KTX2 (repli WebP automatique), ombres légères en visite (1024 px sur mobile, zone ~12 m, recalculées après 2 m de déplacement, jamais sous terre), 4 lumières ponctuelles fixes déplacées sur les 4 lampes allumées les plus proches, mobilier affiché seulement sur le niveau courant à moins de 12 m, objets répétés en InstancedMesh (chaises, tabourets, plantes, livres, oliviers), petits objets sans ombre portée, modèles décoratifs lourds simplifiés, cyprès lointains très légers, oliviers à deux niveaux de détail (le détaillé seulement en qualité haute). La qualité passe seule en « standard » si l'appareil rame.
- **Stabilité (iPhone)** : tous les shaders sont compilés et les textures envoyées au GPU pendant l'écran de chargement (sous-sol compris) ; le nombre de lumières ne change jamais ; caméras de surveillance en images fixes (rendues au chargement, puis une vue toutes les 5 s seulement dans la salle de garde) ; affichage par niveau avec hystérésis dans l'escalier de cave ; en cas de perte du contexte WebGL, « Rechargement de la 3D… » puis retour dans la dernière pièce visitée.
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

Corrections de la passe 4 (phase 2) :
- **teinte orangée** : lightmaps stockées linéaires, balance des blancs neutre et désaturation au post-traitement ; à comparer avec `?lm=0` ;
- **coutures et bavures** : 8 px d'écart entre îlots d'UV (4 px de marge de chaque côté), dilatation de 16 px, un îlot par mur continu (les murs d'une pièce ne se touchent plus dans la carte), densité de texels égale sur tous les murs d'une même pièce, pas de mipmaps ; les fuites de lumière à travers les cloisons minces étaient dues aux mipmaps et aux îlots collés ;
- **taches sur les murs des pièces sombres** (salles de bain, WC, couloirs, éclairés seulement par quelques rebonds) : le bruit clairsemé du calcul devenait des taches au débruitage ; `post.py` mesure ce bruit et lisse chaque îlot séparément (flou gaussien normalisé dans l'îlot, donc sans bavure d'un mur sur l'autre) avant OpenImageDenoise ; `bake.py --mask-only` écrit les masques d'îlots (`out/raw/<pièce>_mask.npy`) en quelques minutes ;
- **parquet net** : la lightmap ne fait que multiplier l'éclairement, la texture du sol garde sa définition ;
- **sonde de lumière par pièce** : les meubles et modèles 3D reçoivent l'éclairement moyen précalculé de la pièce (une harmonique sphérique d'ordre 1 bâtie à partir du sol, du plafond et des quatre murs), en fondu d’environ 0,5 s en entrant ; la lumière hémisphérique du ciel est presque coupée à l'intérieur. Les ombres de contact restent sous les meubles.

Pourquoi pas xatlas : les surfaces des pièces sont des boîtes ; un dépliage déterministe (sol, plafond, murs déroulés par côté, faces arrière dans une bande morte) donne des cartes sans recouvrement, calculées en ~10 ms au chargement, sans livrer de données d'UV.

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

Poids des lightmaps : **11,5 Mo** pour 28 pièces × 2 jeux (jour, soir) depuis la passe 4 (14,9 Mo avant, avec mipmaps), sous la limite de 25 Mo.

À vérifier sur iPhone :
- fluidité réelle à l'intérieur (compteur avec `?stats=1`) comparée à `?lm=0` ;
- chargement des lightmaps KTX2 (pas de pièce noire ni de retour à l'éclairage temps réel) ;
- rendu AgX : murs ni gris ni trop pâles, fenêtres juste un peu brûlées ; `?tm=aces` pour comparer ;
- fondu jour / soir avec le curseur d'heure (pas de saut à 18-19 h) ;
- grain et vignettage discrets, coupés avec « Réduire les animations » ;
- profondeur de champ : seulement pendant la visite guidée en qualité haute (normalement absente sur iPhone) ;
- voilages et verre : pas de scintillement en bougeant.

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

## Structure
- `index.html` : interface · `css/ui.css` : système de design
- `js/main.js` : rendu, navigation, interface · `vitrine.js` : intro vitrine · `ui.js` : panneaux, retour tactile, progression du chargement · `look.js` : maquette blanche et couleurs calmées · `tour.js` : visite guidée · `lightmap.js` : éclairage précalculé (lightmaps Blender) · `bakeexport.js` : export pour le précalcul · `veg.js` : cyprès, lavande, herbe · `ktx.js` : chargeur KTX2 · `house.js` : murs, toits, escaliers · `furn.js` : mobilier · `site.js` : jardin et paysage · `tex.js` : textures et matériaux · `models.js` : chargement des modèles 3D · `geo.js` : utilitaires
- `assets/tex` : textures PBR (KTX2 + WebP) · `assets/hdr` : panorama d'éclairage · `assets/models` : modèles GLB (meshopt ; versions KTX2 dans `ktx2/`) · `assets/lightmaps` : éclairage précalculé (KTX2) · `tools/` : scripts de conversion et de précalcul (`tools/bake/`) · `docs/avant-apres` : captures avant / après

Three.js 0.160 et la police Cormorant Garamond (@fontsource) sont chargés depuis cdn.jsdelivr.net (voir `index.html`).
