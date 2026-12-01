# Export CreativeIndex

Cette archive contient le code de l’application, ses ressources locales, les fonctions serveur et les migrations présentes dans le projet.

## Démarrage local
1. Installer Node.js et npm.
2. Exécuter `npm install` dans ce dossier.
3. Copier `.env.example` vers `.env` et renseigner la configuration publique de votre backend.
4. Exécuter `npm run dev`.

## Limites de cet export
- Ce ZIP n’est pas une sauvegarde des données hébergées dans Lovable Cloud : comptes utilisateurs, historique des analyses et fichiers téléversés dans le stockage distant ne sont pas inclus.
- Les secrets, dépendances installées, fichiers générés et historique Git sont exclus.
- Les fonctions serveur et migrations nécessitent un backend compatible et un déploiement distinct ; les secrets serveur doivent y être configurés séparément.
- Les guides README.md et SETUP.md d’origine sont conservés tels quels et peuvent décrire une ancienne version de l’application.
