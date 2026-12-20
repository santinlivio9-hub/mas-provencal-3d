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

## Structure
- `index.html` : interface
- `js/main.js` : rendu, navigation, personnalisation · `house.js` : murs, toits, escaliers · `furn.js` : mobilier · `site.js` : jardin et paysage · `tex.js` : textures et matériaux · `models.js` : chargement des modèles 3D · `geo.js` : utilitaires
- `assets/tex` : textures PBR (WebP) · `assets/hdr` : panorama d'éclairage · `assets/models` : modèles GLB (compression meshopt)

Three.js 0.160 est chargé depuis cdn.jsdelivr.net (voir l'importmap dans `index.html`).
