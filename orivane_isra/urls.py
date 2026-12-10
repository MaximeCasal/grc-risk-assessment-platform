from django.contrib import admin
from django.contrib.auth import views as auth_views
from django.urls import include, path
from django.views.generic import RedirectView

from assessments import views as assessment_views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("switch-user/", assessment_views.switch_user, name="switch_user"),
    path("connexion/", RedirectView.as_view(pattern_name="switch_user"), name="login"),
    path("deconnexion/", auth_views.LogoutView.as_view(), name="logout"),
    path("", include("assessments.urls")),
]
