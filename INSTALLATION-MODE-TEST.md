# Mode TEST de la tombola - CS Viriat

Ce correctif est un **ajout** au projet existant (pas une application autonome).

## 1. Copier les fichiers

Copiez les dossiers `src/` et `prisma/migrations/` du ZIP dans la racine `csv-site`, en conservant l'arborescence.

## 2. Modifier le schéma Prisma

Ouvrez `prisma/schema.prisma` et **ajoutez à la fin** le contenu du fichier `TEST-SCHEMA.prisma.txt`.
Ne remplacez surtout pas votre schéma actuel par ce fichier texte.

## 3. Contrôler la base cible avant de la modifier

Dans le terminal VS Code, dans `csv-site` :

```powershell
npx prisma validate
npx prisma migrate status
```

Assurez-vous que la base Neon ciblée est la bonne et réalisez une sauvegarde ou branche Neon si c'est une base utilisée en production.

## 4. Appliquer la nouvelle migration

Après sauvegarde et validation de la cible :

```powershell
npx prisma migrate deploy
npx prisma generate
```

Cette migration crée uniquement `RaffleTestSettings`, `RaffleTestParticipant` et `RaffleTestWin`.
Elle ne modifie pas les trois tables de tombola réelles.

## 5. Relancer et tester

```powershell
npm run dev
```

- Tableau d'administration du mode TEST : http://localhost:3000/espace-festivite/tombola/test
- Formulaire TEST : http://localhost:3000/espace-festivite/tombola/test/inscription

Connectez-vous avec un compte `admin` ou `festivite` du site.

Parcours : ouvrir les inscriptions TEST, inscrire des personnes ou en ajouter 8 fictives, essayer un doublon, fermer les inscriptions TEST, lancer un tirage, confirmer ou signaler l'absence, relancer pour le même numéro de lot, et enfin saisir `EFFACER TEST` pour nettoyer les simulations.

**Important** : la page publique `/tombola` reste fermée jusqu'au 23 décembre. Les participants réels ne sont pas utilisés dans les tests.

## Limites / suite

- La simulation utilise des données dédiées persistées dans Neon, même si le site Next.js n'est ouvert qu'en local.
- Elle nécessite une connexion organisateur. Le formulaire TEST ne peut pas être utilisé anonymement depuis un téléphone, contrairement au futur formulaire public.
- Le tirage reste simple visuellement : animations et design seront traités dans une étape ultérieure.
- La logique de tirage réelle actuelle mérite une correction avant le 23 décembre : son compteur de lots compte aussi les absences, alors que le mode TEST reprend correctement le même numéro de lot après absence.
