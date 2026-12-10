from django.apps import AppConfig
from django.conf import settings


def disable_last_login_updates():
    """Keep successful demo logins from writing to the auth_user table."""
    from django.contrib.auth.models import update_last_login
    from django.contrib.auth.signals import user_logged_in

    user_logged_in.disconnect(update_last_login, dispatch_uid="update_last_login")


class AssessmentsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'assessments'

    def ready(self):
        if settings.DEMO_READ_ONLY:
            disable_last_login_updates()
