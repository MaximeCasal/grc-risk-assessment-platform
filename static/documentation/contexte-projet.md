# Dossier source pour Codex — Orivane GRC

Ce dossier est une synthèse rédigée par ChatGPT à partir des échanges retrouvés avec le porteur du projet et des documents de conception d'octobre 2026. Ce n'est ni une transcription exhaustive ni une documentation du code actuel. Les formulations sont des paraphrases, pas des citations de Maxime Casal.

## Mission de Codex
Rédiger une documentation publique qui explique la démarche personnelle, les problèmes rencontrés, les choix et leurs limites. Le projet doit être présenté comme un portfolio GRC et une expérimentation ISRA, non comme une démonstration de développement web ou un produit certifié.

Lire les fichiers 01 à 05. Vérifier ensuite le dépôt pour identifier ce qui est réellement implémenté. En cas de divergence, distinguer la conception historique, la version documentaire et l'implémentation actuelle. Ne jamais déduire une motivation personnelle d'une fonctionnalité du code. Ne pas inventer de citations, de résultats de validation, de déploiement réel ou de conformité normative. Demander confirmation pour les contradictions importantes.

Écrire dans un français naturel, éventuellement à la première personne après validation de l'auteur. Expliquer les raisonnements avec des exemples concrets plutôt qu'une succession de slogans. Ne pas dénigrer l'entreprise du stage : présenter les limites observées dans leur contexte et les contraintes de gouvernance. Ne pas masquer l'assistance IA ni attribuer à l'auteur des travaux ou audits non réalisés.

## Sources et priorité
- Échanges du 13–19 octobre et du 8–9 novembre 2026 : motivations, exigences et décisions exprimées par l'utilisateur, retrouvées sous forme de résumés.
- Entreprise_Orivane.docx : contexte fictif initial.
- Methodologie_Conception_Scoring_ISRA_BO.pdf : modèle historique pondéré, 30 pages.
- Orivane_Questionnaire_ISRA_BO_V4.pdf : révision B/M, notamment pages 2 et 43–46.
- Questionnaire_ISRA_IT_Application_V3.docx : modèle technique V3 ; une évolution V4 sans CIA technique a également été discutée le 19 octobre, mais son document final n'est pas disponible ici.

Les fichiers sources originaux peuvent être fournis séparément à Codex. Les dates indiquent les échanges ou éditions, pas nécessairement les dates de mise en production. Aucun accès au dépôt actuel n'a été utilisé pour cette synthèse.
# Genèse et motivations personnelles

## Avant Orivane
Maxime Casal, étudiant ingénieur à l'ISEP, a découvert progressivement l'informatique et la cybersécurité après un parcours initial attiré par les mathématiques. Un cours de Risk & Audit en école d'ingénieur a rendu la GRC concrète à ses yeux. Son intérêt pour la sécurité offensive ne s'est pas traduit par une préférence pour l'exploitation opérationnelle défensive : il s'est davantage reconnu dans l'analyse, la compréhension et la réflexion sur les risques.

## Le stage comme déclencheur
Pendant son stage dans l'équipe cybersécurité France d'Emeria, il a participé au pilotage des ISRA du parc applicatif avec LeanIX. Le questionnaire Groupe pouvait être traité en environ quinze minutes. Il a constaté qu'il apprenait relativement peu sur certaines applications après cette collecte et a questionné la cohérence de certaines classifications, notamment des résultats Medium qu'il jugeait redondants ou peu discriminants. Ce constat est son appréciation personnelle, non un audit de la méthode Groupe.

Il a cherché d'autres approches, proposé des questionnaires plus détaillés et une méthode de calcul. La proposition n'a pas été retenue dans le contexte de gouvernance et de déploiement multi-pays. Il anticipait ce refus ; il ne faut pas transformer cette expérience en accusation d'incompétence ni prétendre que sa méthode était objectivement supérieure. Une méthode plus détaillée a un coût opérationnel et une organisation internationale a besoin de cohérence.

Ce qui l'intéressait n'était pas principalement l'administration répétitive des questionnaires, mais la question de leur conception : que faut-il demander, à qui, pourquoi, et comment exploiter les réponses sans leur faire dire davantage qu'elles ne permettent ?

## Le passage au portfolio
Le 13 octobre 2026, il envisage un portfolio couvrant un processus ISRA de bout en bout sur un parc fictif. Il s'interroge sur la manière de conduire une analyse crédible sans entreprise réelle. Le 15 octobre, il précise que ce qu'il souhaite montrer aux recruteurs est le processus ISRA, et non sa capacité à créer un site. Le 8 novembre, il explique qu'Orivane est une manière de se tester : savoir concevoir un questionnaire cohérent, un calcul pertinent, des scénarios et conduire une évaluation complète.

Le site sert donc de support à la démarche, pas de finalité. Il permet de rendre visible un raisonnement, ses résultats et ses limites. Il ne faut pas présenter Orivane comme un produit commercial, une méthode universelle ou une preuve de compétence auditée par un tiers.
# Cheminement et terrain d'expérimentation

## Questions de départ (13 octobre 2026)
L'utilisateur s'interroge sur le cas d'une application SaaS de gestion locative : connaître les données et la fonction ne permet pas de savoir si le MFA existe ou comment l'application est déployée. L'analyste ne connaît pas spontanément toutes les applications. Il faut donc organiser la collecte auprès des personnes compétentes avant de conclure. Il s'interroge aussi sur l'estimation de vraisemblance, qui lui paraît facilement arbitraire, et sur les relations entre BIA, FAIR et ISRA. Ces interrogations témoignent d'un apprentissage ; ne pas prétendre qu'une méthode FAIR a été implémentée.

## Orivane Distribution
Entreprise fictive française de distribution alimentaire B2B et de logistique sous température contrôlée, fondée à Lyon en 2008. Le dossier initial contient dix applications : OrivERP (finance/achats), StockFlow (stocks), TransLog (transport), OrivConnect (portail B2B), ClientSphere (CRM), PeopleCore (RH), ColdWatch (températures/qualité), IdentityHub (identités), FluxBridge (intégration), InsightBoard (reporting).

Le point de départ est un parc sans ISRA initial. Le dossier décrit les métiers, les données et les relations fonctionnelles, mais ne fournit pas les architectures techniques, contrôles, incidents ou vulnérabilités. Une information inconnue n'est pas une faiblesse démontrée. Le rôle fictif est celui d'un analyste GRC sous la responsabilité du RSSI Thomas Perrin. Les interlocuteurs peuvent être simulés, avec des réponses incomplètes ; les faits techniques révélés doivent rester cohérents et ne pas être ajustés pour justifier une conclusion préétablie.

Exemple de dépendance fonctionnelle : OrivConnect reçoit la commande, OrivERP la traite administrativement, StockFlow prépare les marchandises, TransLog gère la livraison, OrivERP traite la facturation. Ce n'est pas un schéma réseau ni une preuve de flux techniques directs.

## Organisation souhaitée du site (15 octobre)
Dossiers par application, questionnaires BO/IT modulables par catégories, conservation temporaire des réponses lorsqu'une catégorie est retirée, résultats explicables, export XLSX, scénarios de risque. L'appréciation globale du dossier est attribuée par l'analyste après analyse des scénarios : elle n'est pas la moyenne automatique des questionnaires. Vérifier dans le code quelles fonctions sont effectivement présentes.

## Simulation
Le 8 novembre, l'utilisateur a demandé à ChatGPT de jouer les BO et IT Owners des neuf applications autres que StockFlow et de produire leurs réponses. Des livrables simulés ont été annoncés dans les échanges. Les réponses et scénarios fictifs ne sont pas des preuves d'audit réel. StockFlow était explicitement exclue de cette demande ; ne pas inventer la raison de cette exclusion. L'utilisateur voulait des échanges professionnels et un portfolio qui ne réduise pas son travail à une génération IA. Il faut distinguer conception, simulation assistée et analyse personnelle, sans dissimuler l'assistance.
# Méthodologie : décisions, évolutions et limites

## Séparer les interlocuteurs
Le BO connaît les usages, données, dépendances, conséquences métier et certaines pratiques. L'IT Owner connaît les architectures, configurations, contrôles et justificatifs techniques. Demander au métier de certifier la restaurabilité d'une sauvegarde ou la sécurité d'une configuration serait mal adapté. La séparation application/hébergement a aussi été envisagée pour mutualiser les informations d'une infrastructure commune et adapter le parcours aux SaaS et solutions sous maîtrise technique interne. Ne pas affirmer que le questionnaire hébergement est finalisé ou implémenté.

## Première méthode BO : document historique de 30 pages
Le problème n'est pas de produire un chiffre, mais de synthétiser des réponses hétérogènes sans perdre leur sens. Le document expose quatre difficultés : moyenne globale de phénomènes différents ; poids caché du nombre de questions ; classement exclusif C/I/D trop rigide ; annulation d'un coefficient isolé dans une moyenne normalisée (0,2 × 5 / 0,2 = 5). Il traite aussi l'orientation des barèmes : ne pas inverser deux fois une note déjà exprimée en faiblesse.

Le modèle historique distingue E (enjeu), X (exposition), W (faiblesse) et les réponses descriptives. Il utilise des coefficients de contribution CIA, des groupes pondérés et une synthèse bornée 0–5, avec augmentation maximale de 25 % pour l'exposition et réduction maximale de 35 % pour la maîtrise déclarée. Les 21 pondérations sont des arbitrages, pas des constantes scientifiques. Les composantes restent visibles. La méthode reconnaît dilution des notes critiques, compensation sans lien causal démontré, couverture variable, redondance, fiabilité déclarative et fausse précision décimale. Des tests de cohérence et une calibration sur profils contrastés sont proposés, non une validation statistique acquise.

## BO V4 : changement de logique
Le questionnaire V4 (86 questions, 8 chapitres) conserve le parcours et sépare deux profils CIA indépendants : B = besoin intrinsèque de protection ; M = conséquences métier d'atteintes définies. Les contrôles, volumes et expositions ne sont plus intégrés aux six notes. Les informations d'appui restent utiles pour les scénarios. Il n'y a ni moyenne B/M ni score composite.

Selon l'annexe page 43 : B(d) = maximum des notes directes connues applicables (maximum des choix notés pour un multichoix). M(C) = Q-022 ; M(I) = maximum des notes connues Q-046, Q-047, Q-050, Q-051 sous réserve de crédibilité ; M(D) = Q-064, arrêt total d'un jour ouvré ; Q-065 (sept jours) reste distincte. Q-068 (perte de données acceptable) relève de B(I). Les notes 0–5 sont ordinales. ND n'est pas zéro ; NA est exclu. Sans réponse directe connue, dimension non évaluée ; couverture partielle = résultat provisoire. Le maximum évite de diluer un besoin élevé mais impose de justifier les valeurs isolées et de vérifier les contradictions.

Exemple pédagogique : une donnée très sensible ne devient pas moins sensible parce qu'un MFA existe. Le contrôle intervient dans l'analyse du scénario, pas dans la nature du besoin de confidentialité. Cet exemple est une illustration de la logique documentaire, non une citation de l'auteur.

## IT : attention aux versions
Le document IT Application V3 fourni (82 questions, 9 chapitres) distingue W (faiblesse technique), X (exposition), A (assurance), H (hors indice), R (constat individuel). Il propose des coefficients CIA et des groupes pour W, avec ND/NA distincts. Il précise qu'une absence de preuve ne démontre pas une vulnérabilité et qu'une faiblesse critique ne doit pas être diluée.

Le 19 octobre, l'utilisateur a explicitement demandé que l'IT Application ne réponde plus à la CIA mais mesure les weaknesses. Une V4 a alors été proposée par l'assistant : 48 contrôles W en 10 familles, moyennes simples par famille sur contrôles applicables et connus, sans score global ni CIA. Le document V4 n'est pas fourni ici ; ne pas présenter ses chiffres comme une implémentation vérifiée. Le choix exprimé par l'utilisateur est bien l'abandon de la CIA technique au profit de l'évaluation des faiblesses. Vérifier le code et demander confirmation si la V3 est encore utilisée.

## Du questionnaire au risque
Les questionnaires ne calculent pas automatiquement le risque. Une faiblesse doit être rapprochée d'une menace, d'une voie d'attaque, des contrôles et des conséquences contextualisées. La vraisemblance ne se déduit pas d'un indice de faiblesse. L'appréciation globale est un jugement analyste après scénarios. Ne pas présenter une formule de risque inhérent/résiduel ou une matrice précise comme validée sans source ou vérification du code.
# Réalité opérationnelle et philosophie GRC

## Profondeur versus capacité de traitement
L'expérience du stage a montré la difficulté de faire vivre un processus sur un parc important. Le travail a évolué d'évaluations unitaires vers des salves regroupées par responsables et des réunions de plusieurs applications. Les ISRA du contexte de stage avaient une validité de trois ans. Les discussions de conception ont envisagé environ 200 applications, 70 BO et une cadence de l'ordre de 60 applications par an ; ce sont des ordres de grandeur de réflexion, non des chiffres d'Orivane. Un questionnaire BO approfondi pouvait prendre environ deux heures ; les parcours IT SaaS étaient envisagés plus courts que ceux des solutions sous maîtrise technique. Ces durées sont des estimations, pas des mesures validées.

Dans une discussion de novembre, face à un parc hypothétique de 500 applications sans ISRA, l'utilisateur envisage une première collecte légère d'environ quinze minutes pour prioriser, puis des analyses approfondies par criticité décroissante et avis métier. Il reconnaît que ce tri peut manquer des risques et souhaite recueillir l'avis du métier sur l'importance et le risque. Ce n'est pas une règle universelle. La critique d'un questionnaire court comme évaluation finale n'est donc pas contradictoire avec son usage comme tri initial : les objectifs diffèrent.

## Rôle de l'analyste
L'utilisateur préfère un analyste qui questionne les résultats plutôt qu'un exécutant suivant une méthodologie X aveuglément. La cybersécurité évolue constamment ; la méthode doit pouvoir être remise en question. Il conçoit la GRC comme un filet de protection, sans promesse de sécurité absolue. L'analyste doit connaître, prévenir, proposer et argumenter. La décision finale et l'acceptation du risque appartiennent à l'entreprise et aux responsables habilités, non à l'analyste seul. Il ne souhaite pas transformer un désaccord en conflit interne permanent.

## Place de l'IA
Le 8 novembre, il explique que l'IA ne doit jamais être autonome à 100 % dans l'analyse : imagination, expérience et jugement humains restent nécessaires. Il considère aussi que les attaquants utilisent déjà l'IA et que les défenseurs doivent savoir en tirer parti. L'IA peut assister la rédaction, la simulation et l'exploration de scénarios ; elle ne garantit pas la véracité des faits ni la pertinence des conclusions. Ne pas prétendre que tous les scénarios ont été rédigés sans assistance.

## Posture personnelle
Il privilégie la compréhension avant l'action, accepte de prendre du temps, de remettre en question ses résultats et de reprendre un problème après une interruption. Il souhaite montrer un travail personnel et accepte que d'autres analystes aient une approche différente. Orivane est une expérience d'apprentissage et de réflexion, pas une revendication de supériorité méthodologique.
# Trame éditoriale et garde-fous

Proposition de structure (suggestion de ChatGPT, non exigence historique de l'auteur) :
1. Pourquoi Orivane existe : expérience de stage et questions restées ouvertes.
2. Pourquoi une entreprise fictive : partir d'un contexte incomplet, simuler la collecte, conserver la cohérence des faits.
3. Pourquoi deux questionnaires : compétences et responsabilités différentes.
4. Pourquoi le scoring a changé : exemples de dilution, confusion des grandeurs, limites des coefficients ; distinguer modèle historique et B/M.
5. Comment passer des constats aux scénarios : jugement analyste, preuves, incertitude et appréciation globale.
6. Comment rendre la démarche praticable : priorisation, routage, mutualisation, coût de collecte.
7. Ce que le projet démontre et ne démontre pas : apprentissage, limites, IA, validation future.

## Vérifications avant publication
- Vérifier les versions réellement utilisées par le site, notamment IT V3 versus évolution V4, et BO pondéré versus BO V4 B/M.
- Vérifier les fonctionnalités, exports, scénarios, calculs et états de dossiers dans le dépôt. Les exigences de conception ne prouvent pas leur réalisation.
- Ne pas confondre le parc fictif de dix applications avec les volumes du stage ou l'exemple hypothétique de 500 applications.
- Ne pas présenter des tests proposés comme exécutés, ni une méthode comme validée scientifiquement, conforme ISO 27001 ou auditée.
- Ne pas attribuer une raison non documentée à un changement de version, ni inventer de chronologie précise des commits.
- Ne pas publier de détails internes du stage inutiles à la compréhension. Faire valider les passages personnels par l'auteur.

## Limites du dossier source
Les conversations ont été retrouvées sous forme de résumés et d'extraits de contexte, pas d'archives intégrales. Les motivations sont paraphrasées. Le modèle BO historique et le BO V4 sont documentés dans des fichiers distincts et ne doivent pas être fusionnés. Le document IT V4 et le dépôt actuel n'ont pas été consultés. Les intentions et les fonctionnalités observables doivent rester distinctes. Les éléments manquants doivent être confirmés auprès de Maxime, non complétés par déduction.
