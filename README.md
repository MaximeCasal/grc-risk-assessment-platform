# Orivane — Portfolio personnel GRC et étude de cas ISRA

Site Django en français présentant une démarche personnelle autour des Information Security Risk Assessments. Orivane Distribution n’est pas un logiciel GRC : c’est l’entreprise fictive utilisée pour mettre cette réflexion à l’épreuve dans un environnement cohérent.

Le parcours public Atlas 2.5D est servi directement par Django à la racine `/`. Les données sont lues depuis la base configurée, sans export JavaScript figé. Les campagnes terminées, questionnaires soumis et conclusions validées alimentent le parcours. Les besoins et impacts métier, les écarts de contrôle techniques, les scénarios de risque et l’appréciation globale de l’analyste restent volontairement séparés.

## État actuel de la démonstration

La base `db.sqlite3` fournie contient les données de démonstration actuellement utilisées :

- 10 applications ;
- 10 campagnes terminées ;
- 20 questionnaires attribués ;
- 1 536 réponses ;
- 50 scénarios de risque ;
- 10 appréciations globales ;
- 3 comptes de démonstration internes.

Ces données sont conservées lors d’un lancement normal et lors de l’exécution de `python manage.py migrate`.

La base active `db.sqlite3` est volontairement incluse dans le dépôt afin qu’un recruteur puisse lancer le projet et examiner immédiatement les campagnes, réponses, calculs, scénarios et appréciations. Les anciennes bases `db.before-*.sqlite3` sont uniquement des points de restauration locaux et ne sont pas versionnées. Le fichier `.env`, l’environnement `.venv` et les caches restent également exclus du dépôt.

## Installation et lancement

Prérequis : Python 3.10 ou plus récent.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py runserver
```

Ouvrir ensuite :

- accueil du portfolio : `http://127.0.0.1:8000/` ;
- présentation de l’entreprise fictive : `http://127.0.0.1:8000/entreprise/` ;
- démarche personnelle et documentation : `http://127.0.0.1:8000/demarche/` ;
- cas pratique public en lecture seule : `http://127.0.0.1:8000/cas-pratique/` ;
- parcours guidé StockFlow : `http://127.0.0.1:8000/cas-pratique/parcours-guide/`.

Il ne faut pas exécuter `python manage.py seed_demo --confirm-reset` pour un lancement normal : cette commande réinitialise volontairement le référentiel et supprime les campagnes, attributions, réponses, demandes d’aide, scénarios et appréciations existants. Sans le drapeau explicite `--confirm-reset`, la commande refuse de s’exécuter.

Pour une base existante, ne lancez ni `seed_demo`, ni `bootstrap_demo`, ni une réinitialisation. Cette refonte ne modifie aucun modèle ni migration. Les pages métier historiques restent disponibles comme dossiers de consultation ou outils internes.

## Configuration

Django lit les variables du processus :

- `DJANGO_SECRET_KEY` ;
- `DJANGO_DEBUG` ;
- `DJANGO_ALLOWED_HOSTS` ;
- `DJANGO_SECURE_SSL_REDIRECT`.

Le projet peut démarrer localement avec les valeurs de développement définies dans `settings.py`. Pour une utilisation en production, fournir une clé secrète, définir `DJANGO_DEBUG=0`, configurer les hôtes autorisés et activer HTTPS.

Le fichier `.env` sert à l’environnement de développement configuré dans VS Code. Dans un terminal PowerShell indépendant, les variables nécessaires doivent être exportées dans le processus, par exemple :

```powershell
$env:DJANGO_SECRET_KEY="une-cle-secrete"
```

## Profils internes conservés

Le parcours public ne demande plus de choisir un personnage : il ouvre directement les dossiers en lecture seule. Les trois comptes de démonstration ci-dessous restent disponibles pour tester séparément les mécanismes historiques de rôles et les fonctions d’administration autorisées.

Seuls les trois comptes explicitement autorisés (`demo_dsi`, `demo_rssi`, `demo_grc`), qui possèdent un rôle applicatif et ne sont pas membres du personnel Django sont proposés. Un compte extérieur, inactif ou administratif ne peut donc pas être sélectionné par ce parcours.

| Profil technique | Personne | Fonction | Accès applicatif |
|---|---|---|---|
| `demo_dsi` | Claire Moreau | DSI | Analyste et regard métier |
| `demo_rssi` | Thomas Perrin | RSSI | Analyste et regard technique |
| `demo_grc` | Julie Bernard | Analyste sécurité et conformité | Analyste GRC |

## Parcours applicatif

1. Un analyste ouvre une application et crée une campagne ISRA.
2. Il attribue un questionnaire BO V4 à un Business Owner et/ou un questionnaire IT Application V4 à un responsable technique.
3. Le répondant complète, sauvegarde puis soumet son questionnaire. Une demande d’aide compte comme traitement de la question concernée.
4. Après soumission, l’analyste consulte les résultats, exporte le XLSX et documente les scénarios de risque.
5. L’enregistrement d’une appréciation globale fait automatiquement passer la campagne au statut « Terminée ».

Pour une même application, seule la campagne terminée ayant reçu l’appréciation la plus récente reste modifiable. Les campagnes terminées antérieures sont conservées en lecture seule. Une campagne terminée ne peut plus recevoir de nouvelle attribution, mais l’appréciation de la dernière campagne terminée peut être révisée sans écraser son historique.

## Questionnaires et calculs

### Business Owner V4

- 86 questions et 445 modalités ;
- références stables `Q-001` à `Q-086` ;
- source unique : `docs/sources/Orivane_Questionnaire_ISRA_BO_V4.pdf` ;
- modèle de calcul `BO_V4 4.0.0` ;
- maxima directs séparés pour B(C/I/D) et M(C/I/D) ;
- indicateur complémentaire M(D, 7 jours) ;
- aucune moyenne, pondération ou note de risque globale automatique.

Les conditions de visibilité sont : Q-015 après Q-014, Q-024 à Q-026 après Q-023, Q-059 et Q-060 après Q-058, et Q-072 après Q-071.

### IT Application

- 82 questions dans le questionnaire V4 attribuable ;
- 74 questions communes et 8 questions activées pour une solution sous maîtrise technique de l’entreprise ;
- indicateurs de faiblesse calculés par famille de contrôles ;
- le questionnaire IT Application V2 est conservé uniquement pour l’historique et n’est pas proposé lors d’une nouvelle attribution.

L’application ne calcule jamais automatiquement le niveau de risque global. Le niveau Faible, Modéré, Important ou Critique est choisi et justifié par l’analyste.

Voir également :

- `docs/METHODE_CALCUL.md` ;
- `docs/COUVERTURE_QUESTIONNAIRES.md`.

## Autorisations et conservation

- Un répondant ne voit que ses propres attributions.
- Les scores, résultats et exports sont réservés aux analystes.
- L’analyste ne peut consulter les réponses qu’après leur soumission.
- Un questionnaire soumis est verrouillé pour le répondant.
- Les réponses devenues hors périmètre restent dans le brouillon, puis sont retirées des données actives lors de la soumission.
- Les résultats BO et IT V4 soumis sont historisés avec la version du modèle de calcul.
- Les exports XLSX neutralisent les préfixes pouvant être interprétés comme des formules Excel.

## Déploiement sur Vercel

L’application est préparée pour un déploiement Vercel avec PostgreSQL, sans modification automatique des données pendant les builds. Le guide complet couvre la configuration, l’import sécurisé des données actuelles et la liaison avec le portfolio.

Voir [`docs/DEPLOYMENT_VERCEL.md`](docs/DEPLOYMENT_VERCEL.md).

## Commandes de gestion

Appliquer les évolutions de structure sans réinitialiser les données :

```powershell
python manage.py migrate
```

Synchroniser BO V4 dans une base existante :

```powershell
python manage.py install_bo_v4
```

Importer ou actualiser les cinq scénarios StockFlow dans sa campagne la plus récente :

```powershell
python manage.py import_stockflow_scenarios
```

Une campagne précise peut être ciblée avec `--campaign-id <id>`. La commande est idempotente pour les références `ISRA-SF-R01` à `ISRA-SF-R05`.

Réinitialisation destructive, à utiliser uniquement pour reconstruire volontairement une base vide de démonstration :

```powershell
python manage.py seed_demo --confirm-reset
```

## Architecture

- `orivane_isra/` : configuration Django, routes principales et sécurité ;
- `assessments/` : modèles, formulaires, vues, calculs, imports, commandes et tests ;
- `assessments/data/` : registres structurés et données versionnées ;
- `templates/` : pages Django, dont la documentation publique du projet ;
- `static/spatial/` : moteur de caméra et styles Atlas ;
- `assessments/spatial.py` : projection en lecture seule des campagnes depuis SQLite ou PostgreSQL ;
- `static/css/` et `static/js/` : ressources des dossiers détaillés et du workflow interne ;
- `docs/` : méthode, couverture et documents sources ;
- `db.sqlite3` : base actuelle de la démonstration.

## Tests et contrôles

```powershell
python manage.py check
python manage.py test
python manage.py check --deploy
```

La suite de tests couvre les fonctions historiques et le nouveau point d’entrée spatial. Elle couvre notamment les pages publiques du portfolio, leur accès sans sélection de profil, leur caractère non modifiable, les imports, les calculs BO et IT V4, les règles de visibilité, les permissions, la soumission, les instantanés de résultats, les exports XLSX, les scénarios, la clôture des campagnes, les protections contre une réinitialisation accidentelle, le mode de démonstration publique en lecture seule et la modification limitée à la dernière campagne terminée.

## Limites actuelles

- SQLite convient à cette démonstration locale, mais une base serveur est préférable pour un usage multi-utilisateur en production.
- Le sélecteur de profils sans mot de passe est conçu exclusivement pour cette démonstration de portfolio et ne constitue pas un mécanisme d’authentification destiné à une application de production.
- L’appréciation globale reste une décision manuelle de l’analyste.
- Les informations techniques ou organisationnelles non documentées doivent être considérées comme inconnues, et non comme absentes.
