from .models import Application, ApplicationInterface

INTERFACES = [
    ("APP-005", "APP-001", "Commandes clients", "Comptes, opportunités et commandes validées", "Vente et facturation", "CRITICAL", "Temps réel"),
    ("APP-001", "APP-002", "Approvisionnements", "Articles, commandes fournisseurs et besoins de stock", "Achats et stocks", "CRITICAL", "Toutes les 15 minutes"),
    ("APP-002", "APP-003", "Ordres d’expédition", "Préparations, colis et adresses de livraison", "Logistique et transport", "CRITICAL", "Temps réel"),
    ("APP-003", "APP-001", "Confirmations de livraison", "Statuts, preuves de livraison et coûts de transport", "Livraison et facturation", "HIGH", "Temps réel"),
    ("APP-004", "APP-005", "Demandes clients", "Demandes, coordonnées et historique de service", "Relation client", "HIGH", "Temps réel"),
    ("APP-001", "APP-004", "Suivi de commande", "Commandes, factures et statuts de livraison", "Service client", "HIGH", "Toutes les 15 minutes"),
    ("APP-006", "APP-001", "Éléments de paie", "Données contractuelles et variables de paie", "Ressources humaines", "HIGH", "Mensuelle"),
    ("APP-007", "APP-003", "Alertes chaîne du froid", "Températures, incidents et lots concernés", "Qualité et transport", "CRITICAL", "Temps réel"),
    ("APP-008", "APP-001", "Identités et habilitations", "Comptes, rôles et droits d’accès", "Gestion des accès", "CRITICAL", "Temps réel"),
    ("APP-008", "APP-005", "Identités et habilitations", "Comptes et profils commerciaux", "Gestion des accès", "HIGH", "Temps réel"),
    ("APP-009", "APP-001", "Orchestration des flux", "Messages applicatifs et statuts d’intégration", "Intégration", "CRITICAL", "Temps réel"),
    ("APP-002", "APP-009", "Mouvements de stock", "Stocks, réservations et mouvements", "Intégration logistique", "HIGH", "Temps réel"),
    ("APP-001", "APP-010", "Données financières", "Écritures, budgets, marges et prévisions", "Pilotage financier", "CRITICAL", "Quotidienne"),
    ("APP-005", "APP-010", "Données commerciales", "Pipeline, ventes et activité clients", "Pilotage commercial", "HIGH", "Quotidienne"),
    ("APP-007", "APP-010", "Indicateurs qualité", "Incidents, conformité et traçabilité", "Pilotage qualité", "HIGH", "Quotidienne"),
]

def install_application_interfaces():
    applications = {app.code: app for app in Application.objects.all()}
    if not all(source in applications and target in applications for source, target, *_ in INTERFACES): return 0
    created = 0
    for source, target, flow_type, data, process, criticality, frequency in INTERFACES:
        _interface, was_created = ApplicationInterface.objects.update_or_create(
            source=applications[source], target=applications[target], flow_type=flow_type,
            defaults={"data_exchanged": data, "business_process": process, "criticality": criticality, "frequency": frequency, "dependency": f"{applications[target].name} dépend de la disponibilité et de l’intégrité de ce flux."},
        )
        created += int(was_created)
    return created
