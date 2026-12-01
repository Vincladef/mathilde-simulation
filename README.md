# Les Tilleuls : le jeu de Mathilde

Prototype expérimental de simulation de vie pour navigateur, conçu à partir du cahier des charges de Mathilde. Il s'agit d'une **première tranche jouable** et non du jeu final : la ville ouverte réaliste, les constructions détaillées, les générations et les comportements sociaux complexes restent à développer.

## Jouer

Site de production : https://mathilde-simulation.vercel.app

Sur ordinateur :
- **Cliquez au sol** pour déplacer Léa.
- **Faites glisser** sur la scène pour tourner la caméra ; utilisez la molette pour zoomer.
- **Cliquez sur un voisin** ou sur son nom à droite, puis choisissez « Discuter » : Léa se rapproche de lui et les relations ainsi que les souvenirs évoluent.
- Observez les trois voisins autonomes, qui se déplacent et cherchent à satisfaire des besoins simples.
- Réglez la simulation sur **Pause**, **1×** ou **3×**.
- **Sauvegarder** conserve la partie dans le navigateur ; l'enregistrement automatique intervient toutes les quinze secondes.

Les besoins, la durée simulée, les relations et les événements affichés sont dérivés de l'état réel du moteur src/simulation.js.

## Développer

Commandes : npm install ; npm run dev ; npm run test ; npm run build.

La construction de production exécute les tests Node du moteur, puis Vite.

- src/simulation.js : simulation déterministe testable, sans dépendance au rendu
- src/isometric.js et src/isometric-art.js : quartier isométrique 2.5D dessiné sur Canvas et interactions souris
- src/main.js : interface, boucle d'animation, sauvegarde locale
- src/style.css : présentation responsive
- test/simulation.test.js : tests du noyau

## Limites de cette version

- Les bâtiments sont des éléments géométriques sans intérieur visitable.
- Les décors et les avatars sont des illustrations originales dessinées par le moteur isométrique.
- Les trajectoires ignorent encore les collisions avec les maisons ; une navigation adaptée est nécessaire.
- Les souvenirs sont stockés mais n'influencent pas encore les choix de l'IA.
- Les interactions sociales et les besoins restent simplifiés.
- Il n'y a pas de maladie, de système familial, de création de bâtiments ou de monde vaste.
- La sauvegarde en localStorage n'est pas partagée entre appareils.

## Services

- Vercel : prj_UjBeCvPY5O71MfcAuE3NLsH0MVcL
- Neon : projet still-water-50057253, base mathilde_simulation
- Vérification serveur PostgreSQL : https://mathilde-simulation.vercel.app/api/health

La base Neon héberge la mémoire de l'équipe de développement et les critères de Mathilde. La simulation jouable se sauvegarde actuellement **localement** dans le navigateur, et non dans Neon. La variable privée DATABASE_URL doit rester côté serveur.

## Ralph Loop

Une activation = un rôle unique : **Stratège → Développeur → Inspecteur**, sur des activations distinctes. Les missions, commits, rapports et transmissions sont archivés dans Neon ; la progression est déterminée par les tours validés dans agent_turns.
