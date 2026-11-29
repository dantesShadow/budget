---
name: serve-analyses-mockups
description: Serve local HTML mockups and analysis assets from .analyses with Python's built-in HTTP server. Use when asked to preview, open, or serve a project mockup stored in .analyses.
---

# Servir les maquettes locales

Utiliser ce skill lorsqu'il faut prévisualiser une maquette du dépôt située dans `.analyses`.

Depuis la racine du dépôt, démarrer le serveur avec Python 3 :

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory .analyses
```

Le serveur reste actif dans le terminal. Ouvrir le fichier demandé en ajoutant son chemin relatif à `.analyses` à l'URL `http://127.0.0.1:8000/`. Par exemple :

```text
.analyses/issues13/maquette.html
http://127.0.0.1:8000/issues13/maquette.html
```

Si le port 8000 est déjà utilisé, choisir un autre port local libre et remplacer `8000` dans la commande et l'URL. Ne pas supprimer `--bind 127.0.0.1` ni servir la racine du dépôt : les analyses peuvent contenir des fichiers de travail qui ne sont pas destinés à être publiés. Arrêter le serveur avec `Ctrl+C`.

En démarrant le serveur pour l'utilisateur, confirmer qu'il répond sur l'URL de la maquette et lui transmettre cette URL ainsi que le moyen de l'arrêter.
