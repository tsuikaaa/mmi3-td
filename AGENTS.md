# AGENTS.md

## Projet
Application web construite avec **AdonisJS**, **Lucid ORM** et **SQLite**, consommant l'API **TMDB** pour alimenter le catalogue de films.
- `app/services/` : services externes (ex. `tmdb_service.ts`)
- `database/migrations/` et `database/seeders/` : schéma et peuplement de la base

## Commandes
- Serveur dev : `npm run dev`
- Migrations : `node ace migration:run`
- Seeders : `node ace db:seed`

## Contraintes et conventions
- Tâches asynchrones / planifiées : `@adonisjs/queue` uniquement (jamais de `cron` système ni `node-cron`).
- Files attendues : `tmdb` et `mails`.
- Fuseau horaire de référence : `Europe/Paris`.
- Langue des commentaires et explications : français.
- Toujours proposer un plan et expliquer les fichiers modifiés avant d'écrire du code.

## Interdits
- Ne jamais lire, afficher ou commiter `.env` ni aucun secret/jeton.
- Ne jamais modifier une migration déjà jouée.