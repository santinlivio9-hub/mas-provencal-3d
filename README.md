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
- **Vue maquette / Visiter** : orbite autour du mas, ou visite à hauteur d'yeux (joystick ou ZQSD/flèches, glisser pour regarder).
- **Déplacements** : inertie douce, balancement de marche désactivable (réglages), vitesse ×0,5 / ×1 / ×2 (bouton rond ou touches 1-2-3), tap sur le sol = marcher jusqu'au point (anneau de destination).
- **Pièces** : téléportation dans chaque pièce, mini-plan.
- **Heure** : soleil, ciel, éclairage intérieur ; la nuit : étoiles, lune, piscine éclairée. Bouton « Réinitialiser » (garde l'heure).
- **Visite guidée** (≈ 2 min 45) : survol, allée d'oliviers, rez-de-chaussée, terrasse et piscine, suite parentale, étage, cave et porte secrète, stand de tir, coucher de soleil. Pause par tap ou Espace, quitter par Échap.
- **Rendu** : éclairage intérieur précalculé (AO + lumière des fenêtres, généré au chargement), cyprès en cartes alpha, lavande en touffes, herbe en relief qui ondule au vent (qualité haute, en visite), mobilier détaillé (coussins, couettes drapées, portes de placard moulurées).
- **Performance** : textures KTX2 (repli WebP automatique), ombres légères en visite (1024 px sur mobile, zone ~12 m, recalculées après 2 m de déplacement), objets répétés en InstancedMesh, oliviers à deux niveaux de détail (le détaillé seulement en qualité haute). La qualité passe seule en « standard » si l'appareil rame.
- Les sauvegardes (`localStorage`, clés `mas-provencal-v1…`) restent compatibles avec les versions précédentes.

## Paramètres d'URL
| Paramètre | Effet |
|---|---|
| `?tour=1` | lance la visite guidée dès que les modèles sont chargés |
| `?cinema=1` | masque toute l'interface (captures vidéo) ; se combine : `?tour=1&cinema=1` |
| `?stats=1` | affiche images/s, appels de dessin, triangles, qualité, taille des ombres, textures KTX2 |
| `?ktx2=0` | désactive le KTX2 et charge les textures/modèles WebP d'origine |

## Conversion KTX2
Les fichiers `assets/tex/*.ktx2` et `assets/models/ktx2/*.glb` sont générés à partir des originaux (conservés comme repli) :

```bash
# prérequis : toktx 4.4 (KTX-Software) dans le PATH, Python 3 + Pillow, Node 18+
cd tools && npm install && ./convert-ktx2.sh
```

- couleur (`_diff`) : `toktx --t2 --encode etc1s --clevel 4 --qlevel 200 --genmipmap --assign_oetf srgb --lower_left_maps_to_s0t0`
- rugosité/AO : idem en `--qlevel 160 --assign_oetf linear`
- normales (`_nor`) : réduites à 512 px, `--encode uastc --uastc_quality 2 --uastc_rdo_l 4 --zcmp 22 --assign_oetf linear`
- modèles : `webp2png.mjs` (WebP → PNG, gltf-transform ne réencode pas le WebP) → `gltf-transform resize` (normales 512) → `uastc` (normales) → `etc1s --quality 180` (le reste) → `meshopt`

Le transcodeur Basis est chargé depuis jsdelivr (Three.js 0.160).

## Structure
- `index.html` : interface
- `js/main.js` : rendu, navigation, interface · `tour.js` : visite guidée · `bake.js` : éclairage précalculé · `veg.js` : cyprès, lavande, herbe · `ktx.js` : chargeur KTX2 · `house.js` : murs, toits, escaliers · `furn.js` : mobilier · `site.js` : jardin et paysage · `tex.js` : textures et matériaux · `models.js` : chargement des modèles 3D · `geo.js` : utilitaires
- `assets/tex` : textures PBR (KTX2 + WebP) · `assets/hdr` : panorama d'éclairage · `assets/models` : modèles GLB (meshopt ; versions KTX2 dans `ktx2/`) · `tools/` : scripts de conversion

Three.js 0.160 est chargé depuis cdn.jsdelivr.net (voir l'importmap dans `index.html`).
