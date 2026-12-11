# Déploiement sur Vercel

Ce guide décrit le déploiement d’Orivane ISRA sur Vercel avec les données de démonstration actuelles. La base locale `db.sqlite3` reste la copie d’origine et n’est jamais utilisée comme stockage persistant par Vercel.

## Architecture de déploiement

- Vercel détecte Django grâce à `manage.py` et charge l’application WSGI.
- SQLite reste utilisé pour le développement local.
- PostgreSQL est utilisé automatiquement lorsque `DATABASE_URL` est défini.
- Vercel collecte les fichiers statiques et les distribue depuis son CDN.
- Les builds n’exécutent aucune migration et aucune commande de chargement de données.
- `assessments/data/demo_fixture.json` contient l’instantané portable des données actuelles.

## Création du projet

1. Publier le dépôt sur GitHub, GitLab ou Bitbucket.
2. Importer le dépôt dans Vercel.
3. Dans l’onglet **Storage**, ajouter une base PostgreSQL. Neon convient aux déploiements serverless et aux branches de prévisualisation.
4. Vérifier que l’intégration fournit `DATABASE_URL` et `DATABASE_URL_UNPOOLED`.

## Variables d’environnement

Configurer les variables suivantes dans le projet Vercel :

```text
DJANGO_SECRET_KEY=<une longue valeur aléatoire>
DJANGO_DEBUG=0
DJANGO_ALLOWED_HOSTS=.vercel.app,votre-domaine.fr
DJANGO_CSRF_TRUSTED_ORIGINS=https://votre-domaine.fr
DJANGO_SECURE_SSL_REDIRECT=1
PORTFOLIO_URL=https://votre-portfolio.fr
DJANGO_DEMO_READ_ONLY=1
```

`DATABASE_URL` et `DATABASE_URL_UNPOOLED` sont normalement ajoutées par l’intégration PostgreSQL et ne doivent pas être inscrites dans le dépôt.

## Initialisation unique de PostgreSQL (uniquement si la base est vide)

Pour une base déjà initialisée, conserver les variables existantes et redéployer le code sans lancer les commandes ci-dessous. Le parcours Atlas lit directement cette base.

Cette opération doit être exécutée une seule fois, sur une nouvelle base vide, avec la connexion directe :

```powershell
$env:DATABASE_URL=$env:DATABASE_URL_UNPOOLED
python manage.py migrate --noinput
python manage.py bootstrap_demo --confirm-empty-database
```

La première commande crée la structure Django dans la nouvelle base PostgreSQL. Elle ne cible pas `db.sqlite3` lorsque `DATABASE_URL` est défini.

La seconde charge exactement l’instantané de démonstration. Par sécurité, `bootstrap_demo` :

- refuse de s’exécuter sans `--confirm-empty-database` ;
- refuse toute base contenant déjà un utilisateur ou une application ;
- n’est jamais lancé automatiquement pendant un build Vercel.

Conserver `db.sqlite3` comme copie locale d’origine.

## Mode de démonstration publique

La valeur recommandée est :

```text
DJANGO_DEMO_READ_ONLY=1
```

Les visiteurs peuvent se connecter, naviguer dans les campagnes, consulter les résultats et utiliser les exports. Les requêtes modifiant les données sont bloquées. Utiliser `0` uniquement pour rendre le workflow partagé entièrement interactif.

Lorsque ce mode est actif, l’application renforce aussi la protection :

- les sessions d’authentification sont conservées dans des cookies signés plutôt que dans la table `django_session` ;
- la date `last_login` n’est pas mise à jour ;
- la connexion PostgreSQL impose `default_transaction_read_only=on`, ce qui bloque une écriture qui échapperait à la couche HTTP.

La version locale n’active pas ce mode par défaut. Chaque personne qui clone le dépôt travaille donc sur sa propre copie de `db.sqlite3`, sans toucher à la démonstration publique.

## Liaison avec le portfolio

Après le déploiement :

1. Ajouter éventuellement un domaine ou sous-domaine dans **Settings → Domains**.
2. Ajouter l’URL publique de l’application au projet présenté dans le portfolio.
3. Définir `PORTFOLIO_URL` pour afficher le lien « Retour au portfolio » dans Orivane ISRA.

## Vérification de production

Avant publication :

```powershell
$env:DJANGO_SECRET_KEY="une-cle-de-test-longue-et-aleatoire"
$env:DJANGO_DEBUG="0"
python manage.py check --deploy
```

Le déploiement peut ensuite être lancé depuis Vercel. Les redéploiements ultérieurs ne modifient pas la base de données.
