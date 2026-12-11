from pathlib import Path

from django.contrib.auth.models import User
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from assessments.models import Application, Category, QuestionnaireTemplate
from assessments.interface_data import install_application_interfaces


FIXTURE_PATH = Path(__file__).resolve().parents[2] / "data" / "demo_fixture.json"


class Command(BaseCommand):
    help = "Charge la démonstration complète uniquement lorsque la base est vide."

    def add_arguments(self, parser):
        parser.add_argument(
            "--confirm-empty-database",
            action="store_true",
            help="Confirme le chargement initial dans une nouvelle base vide.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not options["confirm_empty_database"]:
            raise CommandError(
                "Initialisation refusée sans --confirm-empty-database."
            )
        if Application.objects.exists() or User.objects.exists():
            raise CommandError(
                "La base contient déjà des données : aucune modification effectuée."
            )
        if not FIXTURE_PATH.exists():
            raise FileNotFoundError(f"Fixture de démonstration absente : {FIXTURE_PATH}")
        # Some data migrations install questionnaire reference rows. On a truly
        # empty deployment they can safely be replaced by the versioned demo
        # snapshot, whose answers reference its explicit question identifiers.
        QuestionnaireTemplate.objects.all().delete()
        Category.objects.all().delete()
        call_command("loaddata", str(FIXTURE_PATH), verbosity=0)
        install_application_interfaces()
        self.stdout.write(self.style.SUCCESS("Démonstration Orivane chargée."))
