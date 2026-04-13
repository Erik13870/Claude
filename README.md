# Gestionnaire d'Agents IA

Application web locale pour créer, organiser et piloter vos agents IA.

## Fonctionnalités

- Créer / éditer / dupliquer / supprimer des agents
- Champs : nom, description, modèle, statut, prompt système, tags, température, tokens max, outils
- Filtres : recherche texte, statut, modèle
- Tri : récents, anciens, nom
- Statistiques en haut de page
- Import / export JSON
- Persistance locale via `localStorage` (aucune donnée envoyée à un serveur)
- 100 % statique (HTML + CSS + JS), aucun build requis

## Lancement

Ouvrir `index.html` dans un navigateur, ou servir le dossier avec un serveur statique :

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```

## Structure

- `index.html` — structure de la page
- `styles.css` — thème sombre moderne
- `app.js` — logique (CRUD, filtres, import/export)
