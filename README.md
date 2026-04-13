# ElevenLabs Agent Manager

Dashboard web pour gérer vos agents **ElevenLabs Conversational AI** :

- Lister / créer / éditer / supprimer des agents (prompt, voix, langue, LLM, température)
- Déclencher des **appels sortants** via Twilio (numéros rattachés à ElevenLabs)
- Consulter l'historique des **conversations** avec transcript
- Parcourir la bibliothèque de **voix** (avec preview audio)
- Gérer les **numéros de téléphone**

L'application est un petit serveur Node.js (Express) qui proxifie l'API ElevenLabs
afin de ne **jamais exposer votre clé API** au navigateur.

## Prérequis

- Node.js ≥ 18
- Un compte ElevenLabs avec la fonctionnalité **Conversational AI** activée
- Pour les appels sortants : un numéro Twilio rattaché à votre compte ElevenLabs

## Installation

```bash
npm install
```

## Configuration

Deux options :

### Option A — Variable d'environnement
```bash
cp .env.example .env
# Éditer .env et renseigner ELEVENLABS_API_KEY
export ELEVENLABS_API_KEY=sk_...
npm start
```

### Option B — Par l'interface
```bash
npm start
```
Ouvrir http://localhost:3000 → la modale "Réglages" s'affiche automatiquement.
La clé sera stockée localement dans `./.data/config.json` (ignoré par git).

## Lancement

```bash
npm start         # production
npm run dev       # avec auto-reload (Node --watch)
```

Puis ouvrir <http://localhost:3000>.

## Endpoints API (proxy)

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/api/status` | État de la configuration |
| POST / DELETE | `/api/settings` | Enregistrer / supprimer la clé API |
| GET / POST | `/api/agents` | Lister / créer un agent |
| GET / PATCH / DELETE | `/api/agents/:id` | Détails / mettre à jour / supprimer |
| GET | `/api/voices` | Catalogue de voix |
| GET | `/api/phone-numbers` | Numéros rattachés |
| POST | `/api/calls/outbound` | Déclencher un appel (`agent_id`, `agent_phone_number_id`, `to_number`) |
| GET | `/api/conversations` | Historique |
| GET | `/api/conversations/:id` | Détail + transcript |
| ANY | `/api/proxy/v1/...` | Proxy brut (pour endpoints non-exposés) |

## Structure

```
.
├── server.js          # Backend Express + proxy sécurisé
├── package.json
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── .data/config.json  # (créé à la volée) clé API locale
```

## Sécurité

- La clé `xi-api-key` reste côté serveur, jamais envoyée au navigateur.
- Le dossier `.data/` et `.env` sont ignorés par git.
- Ne déployez pas l'app sur Internet sans authentification : l'UI permet de
  déclencher des appels facturés. Ajoutez un reverse proxy avec basic-auth ou
  un middleware d'auth avant toute exposition publique.

## Développements possibles

- Authentification multi-utilisateurs
- Webhook Twilio pour événements d'appels en temps réel
- Édition avancée des **tools** et **knowledge base** de l'agent
- Tableau de bord d'analytics (durée moyenne, taux de succès, etc.)
- Composant widget intégrable sur site web
