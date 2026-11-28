# Le jeu de Mathilde

Projet de jeu de simulation pour navigateur. Le cahier des charges et les mécaniques seront définis à partir des exigences de Mathilde.

## État

Cette version est un **socle technique**, et non un jeu jouable : page d'accueil Vite, API Vercel et connexion serveur à Neon.

- Production : https://mathilde-simulation.vercel.app
- Test API / PostgreSQL : https://mathilde-simulation.vercel.app/api/health
- Vercel Project ID : `prj_UjBeCvPY5O71MfcAuE3NLsH0MVcL`
- Neon Project ID : `still-water-50057253`
- Neon database : `mathilde_simulation`

## Développement

```bash
npm install
npm run dev
npm run build
```

L'API `/api/health` fonctionne dans l'environnement Vercel si la variable privée `DATABASE_URL` est définie. Ne jamais placer cette variable dans le JavaScript du navigateur.

## Traçabilité Ralph Loop

La base Neon contient les tables : `project_config`, `source_requirements`, `requirements`, `acceptance_criteria`, `development_cycles`, `phase_events`, `planned_actions`, `executed_actions`, `test_results`, `issues`, `decisions`, `artifacts`, `project_checkpoints`, `cycle_leases`.

Le code du jeu se trouve dans ce dépôt public. L'historique des décisions et des tests se trouve dans Neon. Les secrets ne sont jamais publiés dans le dépôt.
