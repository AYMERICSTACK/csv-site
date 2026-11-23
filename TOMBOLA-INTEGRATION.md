# Tombola de Noël — ajout au site CS Viriat

## Installation

1. Sauvegarder votre base PostgreSQL et faire une branche Git avant de déployer.
2. Copier les fichiers du projet dans le dépôt existant (sans remplacer ses variables d'environnement).
3. Installer les dépendances habituelles du site (`npm ci`), puis lancer `npx prisma migrate deploy` sur la base cible.
4. Lancer `npx prisma generate`, `npm run build`, puis déployer avec votre procédure existante.
5. La page invitée est `/tombola`, et l'administration est `/espace-festivite/tombola` (rôles `admin` et `festivite`).

## Fonctionnement

Les inscriptions sont fermées par défaut et n'ouvrent que sur décision d'un organisateur **le 23 décembre 2026 en Europe/Paris**. La fermeture est manuelle. Les tirages ne peuvent être lancés que ce jour-là et lorsque les inscriptions sont fermées. Un gagnant doit être confirmé présent ou déclaré absent avant le tirage suivant. Un participant déjà tiré (y compris absent) n'est plus éligible. 50 tirages maximum par défaut : attention, les absents consomment un numéro de tirage, à ajuster si nécessaire avant le jour J.

## Limites à traiter avant utilisation publique

- Absence d'anti-abus avancé / limitation de débit par IP : à ajouter côté hébergement, idéalement CAPTCHA et rate limiting.
- Les homonymes sont bloqués automatiquement. Prévoir une procédure d'arbitrage sur place.
- Le tirage est persisté mais sans animation d'écran géant ; à ajouter si souhaité.
- Tester la concurrence entre inscriptions, les droits d'accès et les migrations sur une base de préproduction.
- Prévoir un texte RGPD avec responsable de traitement et délai d'effacement des noms, puis une purge après l'événement.
- Ne pas déployer sans validation et sauvegarde de la base.
