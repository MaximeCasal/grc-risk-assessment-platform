from django.conf import settings
from django.contrib import messages
from django.http import JsonResponse
from django.shortcuts import redirect


class DemoReadOnlyMiddleware:
    """Protect a shared portfolio demo while keeping login and browsing available."""

    allowed_paths = {"/switch-user/", "/connexion/", "/deconnexion/"}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (
            settings.DEMO_READ_ONLY
            and request.method not in {"GET", "HEAD", "OPTIONS"}
            and request.path not in self.allowed_paths
        ):
            if request.headers.get("x-requested-with") == "XMLHttpRequest":
                return JsonResponse({"ok": False, "read_only": True}, status=403)
            messages.info(
                request,
                "Cette démonstration publique est en lecture seule. Les données restent intactes.",
            )
            return redirect(request.META.get("HTTP_REFERER") or "home")
        return self.get_response(request)
