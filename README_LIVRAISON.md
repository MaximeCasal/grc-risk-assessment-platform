# Orivane — livraison

Depuis le dossier contenant manage.py, activer votre environnement virtuel puis installer les dépendances (`pip install -r requirements.txt`) si nécessaire. Lancer `python manage.py runserver 8001` et ouvrir http://127.0.0.1:8001/. Ne pas réinitialiser la base. La base SQLite livrée est celle du projet précédent, inchangée. Si votre base de production est externe, conserver sa configuration et ses données.

Le parcours reprend l’aperçu Ma démarche, avec données Django dynamiques. La documentation est accessible depuis le header, hors carte. Les trois derniers fichiers transmis sont les références finales, indépendamment de leur numéro de version. Les autres fichiers sont complémentaires. Les originaux ne sont pas retouchés ; la refonte graphique documentaire reste à réaliser. Les noms publics sont harmonisés.

Pour Vercel, conserver les variables de connexion existantes et suivre docs/DEPLOYMENT_VERCEL.md. Aucun changement de modèle ni migration introduit.
