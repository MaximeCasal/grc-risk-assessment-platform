from django.contrib import messages
from django.conf import settings
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Max, OuterRef, Subquery
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST, require_safe
from .forms import AssignmentForm, CampaignForm, ConclusionForm, ScenarioForm
from .models import (Answer, Application, ApplicationInterface, Assignment, Campaign, Category, HelpRequest,
                     Question, QuestionnaireTemplate, RiskConclusion, RiskScenario,
                     UserRole)
from .services import (applicable_questions, build_export, calculate_results, is_analyst,
                       persist_bo_snapshot, persist_it_app_snapshot)


VEILLEUR_PERSONAS = {
    "demo_dsi": {
        "class_name": "La Stratège", "sigil": "S", "accent": "gold",
        "specialty": "Vision du réseau et continuité des opérations",
        "mission": "Relier les territoires, prioriser les expéditions et maintenir une vision d’ensemble.",
        "motto": "Aucun système ne tient seul.",
    },
    "demo_rssi": {
        "class_name": "La Sentinelle", "sigil": "V", "accent": "ember",
        "specialty": "Défenses, faiblesses et scénarios de menace",
        "mission": "Interroger les contrôles, révéler les angles morts et éprouver les défenses.",
        "motto": "Ce qui reste invisible demeure vulnérable.",
    },
    "demo_grc": {
        "class_name": "L’Arbitre", "sigil": "A", "accent": "sage",
        "specialty": "Preuves, décisions et mémoire du risque",
        "mission": "Rassembler les voix de l’expédition et documenter une appréciation défendable.",
        "motto": "La décision appartient à celle qui peut l’expliquer.",
    },
}


def _public_portfolio_context():
    latest_conclusion = RiskConclusion.objects.filter(
        campaign__application=OuterRef("pk"), is_validated=True
    ).order_by("-created_at", "-pk")
    applications = list(
        Application.objects.prefetch_related("campaigns").annotate(
            latest_risk_level=Subquery(latest_conclusion.values("level")[:1])
        ).order_by("code")
    )
    risk_labels = dict(RiskConclusion.LEVELS)
    for application in applications:
        application.latest_risk_label = risk_labels.get(
            application.latest_risk_level, "Non évaluée"
        )
    interfaces = list(
        ApplicationInterface.objects.select_related("source", "target")
    )
    return {
        "applications": applications,
        "interfaces": interfaces,
        "application_count": len(applications),
        "interface_count": len(interfaces),
        "campaign_count": Campaign.objects.count(),
        "assignment_count": Assignment.objects.filter(status=Assignment.SUBMITTED).count(),
        "scenario_count": RiskScenario.objects.count(),
        "conclusion_count": RiskConclusion.objects.filter(is_validated=True).count(),
        "portfolio_url": settings.PORTFOLIO_URL,
    }


@require_safe
def home(request):
    return render(request, "assessments/home.html", _public_portfolio_context())


@require_safe
def company(request):
    return render(request, "assessments/company.html", _public_portfolio_context())


@require_safe
def documentation(request):
    context = _public_portfolio_context()
    context.update({
        "bo_question_count": Question.objects.filter(
            section__template__code="ISRA-BO-V4"
        ).count(),
        "it_question_count": Question.objects.filter(
            section__template__code="ISRA-IT-APP-V4"
        ).count(),
    })
    return render(request, "assessments/documentation.html", context)


def _representative_campaign():
    campaign = (
        Campaign.objects.filter(application__code="APP-002", status=Campaign.CLOSED)
        .select_related("application")
        .prefetch_related("assignments__template", "scenarios", "conclusions")
        .order_by("-created_at", "-pk")
        .first()
    )
    if campaign is None:
        campaign = (
            Campaign.objects.filter(status=Campaign.CLOSED)
            .select_related("application")
            .prefetch_related("assignments__template", "scenarios", "conclusions")
            .order_by("-created_at", "-pk")
            .first()
        )
    return campaign


@require_safe
def case_study(request):
    context = _public_portfolio_context()
    context["representative_campaign"] = _representative_campaign()
    return render(request, "assessments/case_study.html", context)


@require_safe
def public_explore(request):
    context = _public_portfolio_context()
    context["campaigns"] = Campaign.objects.select_related("application").prefetch_related(
        "assignments", "scenarios", "conclusions"
    ).order_by("application__code", "-created_at")
    return render(request, "assessments/public_explore.html", context)


@require_safe
def public_application_detail(request, pk):
    app = get_object_or_404(
        Application.objects.prefetch_related("campaigns__conclusions"), pk=pk
    )
    latest = RiskConclusion.objects.filter(
        campaign__application=app, is_validated=True
    ).order_by("-created_at", "-pk").first()
    return render(request, "assessments/public_application_detail.html", {
        "app": app,
        "latest": latest,
        "outgoing_interfaces": app.outgoing_interfaces.select_related("target"),
        "incoming_interfaces": app.incoming_interfaces.select_related("source"),
    })


@require_safe
def public_campaign_detail(request, pk):
    campaign = get_object_or_404(
        Campaign.objects.select_related("application").prefetch_related(
            "assignments__template", "assignments__respondent", "scenarios",
            "conclusions__author"
        ),
        pk=pk,
    )
    assignments = list(campaign.assignments.all())
    _attach_assignment_summaries(assignments)
    return render(request, "assessments/public_campaign_detail.html", {
        "campaign": campaign,
        "assignments": assignments,
    })


@require_safe
def public_results(request, pk):
    assignment = get_object_or_404(
        Assignment.objects.select_related(
            "template", "respondent", "campaign__application"
        ),
        pk=pk,
        status=Assignment.SUBMITTED,
    )
    result_data = calculate_results(assignment)
    if assignment.template.questionnaire_type == QuestionnaireTemplate.BO:
        snapshot = getattr(assignment, "bo_score_snapshot", None)
        if snapshot:
            result_data["bo"] = snapshot.result
    return render(request, "assessments/public_results.html", {
        "assignment": assignment,
        "results": result_data,
    })


@require_safe
def guided_case(request):
    campaign = _representative_campaign()
    if campaign is None:
        return render(request, "assessments/guided_case.html", {"campaign": None})
    assignments = list(
        campaign.assignments.select_related("template", "respondent")
    )
    _attach_assignment_summaries(assignments)
    bo_assignment = next((a for a in assignments if a.template.questionnaire_type == QuestionnaireTemplate.BO), None)
    it_assignment = next((a for a in assignments if a.template.questionnaire_type == QuestionnaireTemplate.IT_APP), None)
    return render(request, "assessments/guided_case.html", {
        "campaign": campaign,
        "app": campaign.application,
        "bo_assignment": bo_assignment,
        "it_assignment": it_assignment,
        "interfaces": list(campaign.application.incoming_interfaces.select_related("source"))
                      + list(campaign.application.outgoing_interfaces.select_related("target")),
        "scenarios": campaign.scenarios.all(),
        "conclusions": campaign.conclusions.filter(is_validated=True).select_related("author"),
    })


def switch_user(request):
    allowed_usernames = tuple(VEILLEUR_PERSONAS)
    demo_users = list(
        User.objects.filter(
            username__in=allowed_usernames, is_active=True, is_staff=False,
            role_links__isnull=False,
        )
        .prefetch_related("role_links")
        .distinct()
    )
    persona_order = {"demo_dsi": 0, "demo_rssi": 1, "demo_grc": 2}
    profiles = []
    for user in demo_users:
        role = user.role_links.all()[0]
        profiles.append({
            "user": user,
            "role": role,
            "role_label": dict(UserRole.ROLES).get(role.role, role.role),
            "persona": VEILLEUR_PERSONAS[user.username],
        })
    profiles.sort(key=lambda profile: (
        persona_order.get(profile["user"].username, 99),
    ))

    if request.method == "POST":
        selected = next(
            (profile["user"] for profile in profiles
             if profile["user"].username == request.POST.get("username")),
            None,
        )
        if selected is None:
            messages.error(request, "Ce profil de démonstration n’est pas disponible.")
        else:
            login(request, selected)
            messages.success(
                request,
                f"Profil actif : {selected.get_full_name() or selected.username}.",
            )
            return redirect("dashboard")

    return render(request, "registration/switch_user.html", {"profiles": profiles})


def _latest_closed_campaign_id(application_id):
    return (
        Campaign.objects.filter(application_id=application_id, status=Campaign.CLOSED)
        .annotate(last_conclusion_at=Max("conclusions__created_at"))
        .order_by("-last_conclusion_at", "-created_at", "-pk")
        .values_list("pk", flat=True)
        .first()
    )


def _campaign_can_be_modified(campaign):
    return campaign.status != Campaign.CLOSED or (
        campaign.pk == _latest_closed_campaign_id(campaign.application_id)
    )


def _campaign_can_receive_conclusion(campaign):
    return campaign.status == Campaign.ACTIVE or (
        campaign.status == Campaign.CLOSED
        and campaign.pk == _latest_closed_campaign_id(campaign.application_id)
    )


# Presentation-only summaries used by the analyst tables.
def _attach_assignment_summaries(assignments):
    dimensions = (("C", "Confidentialité"), ("I", "Intégrité"), ("D", "Disponibilité"))
    for assignment in assignments:
        assignment.bo_summary = None
        assignment.it_summary = None
        if assignment.status != Assignment.SUBMITTED:
            continue
        if (
            assignment.template.questionnaire_type == QuestionnaireTemplate.BO
            and assignment.template.source_version == "V4"
        ):
            snapshot = getattr(assignment, "bo_score_snapshot", None)
            bo_result = snapshot.result if snapshot else calculate_results(assignment)["bo"]
            indicators = bo_result["indicators"]
            rows = []
            for dimension, label in dimensions:
                protection = indicators[f"B_{dimension}"]
                impact = indicators[f"M_{dimension}"]
                for item in (protection, impact):
                    item["color_level"] = (
                        "na" if item["value"] is None
                        else str(max(0, min(5, int(float(item["value"]) + 0.5))))
                    )
                rows.append({"label": label, "protection": protection, "impact": impact})
            assignment.bo_summary = {"rows": rows}
        elif (
            assignment.template.questionnaire_type == QuestionnaireTemplate.IT_APP
            and assignment.template.source_version == "V4"
        ):
            families = []
            for code, family in calculate_results(assignment)["it_app"]["families"].items():
                value = family["value"]
                family["color_level"] = (
                    "na" if value is None
                    else str(max(0, min(5, int(float(value) + 0.5))))
                )
                families.append({"code": code, **family})
            assignment.it_summary = {"families": families}
    return assignments


@login_required
def dashboard(request):
    analyst = is_analyst(request.user)
    if analyst:
        latest_conclusion = RiskConclusion.objects.filter(
            campaign__application=OuterRef("pk"), is_validated=True
        ).order_by("-created_at", "-pk")
        applications = list(
            Application.objects.prefetch_related("campaigns").annotate(
                latest_risk_level=Subquery(latest_conclusion.values("level")[:1])
            )
        )
        risk_labels = dict(RiskConclusion.LEVELS)
        for application in applications:
            application.latest_risk_label = risk_labels.get(
                application.latest_risk_level, "Non évaluée"
            )
        assignments = list(
            Assignment.objects.select_related("template", "respondent", "campaign__application")
        )
        _attach_assignment_summaries(assignments)
        submitted_count = sum(a.status == Assignment.SUBMITTED for a in assignments)
        interfaces = list(ApplicationInterface.objects.select_related("source", "target"))
        central_application = next((app for app in applications if app.code == "APP-001"), applications[0] if applications else None)
        metrics = {
            "applications": len(applications),
            "interfaces": len(interfaces),
            "active_campaigns": Campaign.objects.filter(status=Campaign.ACTIVE).count(),
            "pending_assignments": sum(a.status != Assignment.SUBMITTED for a in assignments),
            "submitted_count": submitted_count,
            "scenarios": RiskScenario.objects.count(),
        }
        return render(request, "assessments/dashboard.html", {
            "analyst": True, "applications": applications,
            "assignments": assignments,
            "help_requests": HelpRequest.objects.filter(resolved=False).select_related("assignment__template", "question", "author"),
            "templates": QuestionnaireTemplate.objects.prefetch_related("sections__questions"),
            "persona": VEILLEUR_PERSONAS.get(request.user.username, VEILLEUR_PERSONAS["demo_grc"]),
            "metrics": metrics, "interfaces": interfaces,
            "central_application": central_application,
        })
    return render(request, "assessments/dashboard.html", {
        "analyst": False,
        "assignments": request.user.questionnaires.select_related("template", "campaign__application"),
    })


@login_required
def application_detail(request, pk):
    app = get_object_or_404(Application.objects.prefetch_related("campaigns__conclusions"), pk=pk)
    if not is_analyst(request.user): raise PermissionDenied
    latest = RiskConclusion.objects.filter(
        campaign__application=app, is_validated=True
    ).order_by("-created_at", "-pk").first()
    campaigns = app.campaigns.all()
    territory_objectives = [
        {"label": "Ouvrir une expédition", "complete": campaigns.exists()},
        {"label": "Sceller les deux regards", "complete": Assignment.objects.filter(
            campaign__application=app, status=Assignment.SUBMITTED
        ).exists()},
        {"label": "Donner forme aux menaces", "complete": RiskScenario.objects.filter(
            campaign__application=app
        ).exists()},
        {"label": "Prononcer l’appréciation", "complete": latest is not None},
    ]
    territory_progress = sum(item["complete"] for item in territory_objectives) * 25
    return render(request, "assessments/application_detail.html", {
        "app": app, "latest": latest, "territory_objectives": territory_objectives,
        "territory_progress": territory_progress,
        "outgoing_interfaces": app.outgoing_interfaces.select_related("target"),
        "incoming_interfaces": app.incoming_interfaces.select_related("source"),
        "persona": VEILLEUR_PERSONAS.get(request.user.username, VEILLEUR_PERSONAS["demo_grc"]),
    })


@login_required
def campaign_create(request, application_id):
    if not is_analyst(request.user): raise PermissionDenied
    application = get_object_or_404(Application, pk=application_id)
    form = CampaignForm(request.POST or None, initial={"title": f"ISRA {application.name} {timezone.localdate().year}"})
    if request.method == "POST" and form.is_valid():
        campaign = form.save(commit=False)
        campaign.application = application
        campaign.created_by = request.user
        campaign.save()
        messages.success(request, "Évaluation ISRA créée. Vous pouvez maintenant attribuer les questionnaires.")
        return redirect("campaign_detail", pk=campaign.pk)
    return render(request, "assessments/form.html", {"form": form, "title": f"Nouvelle évaluation — {application.name}"})


@login_required
def campaign_edit(request, pk):
    if not is_analyst(request.user): raise PermissionDenied
    campaign = get_object_or_404(Campaign, pk=pk)
    if not _campaign_can_be_modified(campaign):
        raise PermissionDenied("Seule la dernière campagne terminée peut être modifiée.")
    form = CampaignForm(request.POST or None, instance=campaign)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Évaluation mise à jour.")
        return redirect("campaign_detail", pk=campaign.pk)
    return render(request, "assessments/form.html", {"form": form, "title": f"Modifier l’évaluation — {campaign.application.name}"})


@login_required
def campaign_detail(request, pk):
    campaign = get_object_or_404(Campaign.objects.select_related("application"), pk=pk)
    if not is_analyst(request.user): raise PermissionDenied
    assignments = list(campaign.assignments.select_related("template", "respondent", "campaign__application"))
    _attach_assignment_summaries(assignments)
    submitted_count = sum(a.status == Assignment.SUBMITTED for a in assignments)
    has_assignments = bool(assignments)
    has_submissions = submitted_count > 0
    has_scenarios = campaign.scenarios.exists()
    has_conclusion = campaign.conclusions.filter(is_validated=True).exists()
    expedition_stages = [
        {"label": "Périmètre", "detail": "Territoire identifié", "complete": True},
        {"label": "Équipe", "detail": f"{len(assignments)} questionnaire(s)", "complete": has_assignments},
        {"label": "Témoignages", "detail": f"{submitted_count} soumis", "complete": has_submissions},
        {"label": "Scénarios", "detail": "Menaces documentées", "complete": has_scenarios},
        {"label": "Conseil", "detail": "Appréciation rendue", "complete": has_conclusion},
    ]
    previous_complete = True
    for stage in expedition_stages:
        stage["unlocked"] = previous_complete
        stage["state"] = "complete" if stage["complete"] else ("active" if previous_complete else "locked")
        previous_complete = previous_complete and stage["complete"]
    expedition_progress = sum(stage["complete"] for stage in expedition_stages) * 20
    return render(request, "assessments/campaign_detail.html", {
        "campaign": campaign,
        "assignments": assignments,
        "can_modify_campaign": _campaign_can_be_modified(campaign),
        "can_assign": campaign.status == Campaign.ACTIVE,
        "can_conclude": _campaign_can_receive_conclusion(campaign),
        "expedition_stages": expedition_stages,
        "expedition_progress": expedition_progress,
        "evidence_count": submitted_count * 3 + campaign.scenarios.count(),
        "persona": VEILLEUR_PERSONAS.get(request.user.username, VEILLEUR_PERSONAS["demo_grc"]),
    })


@login_required
def campaign_assign(request, pk):
    if not is_analyst(request.user): raise PermissionDenied
    campaign = get_object_or_404(Campaign, pk=pk)
    if campaign.status != Campaign.ACTIVE:
        raise PermissionDenied("Une campagne terminée ne peut plus recevoir de questionnaire.")
    form = AssignmentForm(request.POST or None, campaign=campaign)
    if request.method == "POST" and form.is_valid():
        assignment = form.save()
        messages.success(request, f"{assignment.template.title} attribué à {assignment.respondent.get_full_name() or assignment.respondent.username}.")
        return redirect("campaign_detail", pk=campaign.pk)
    return render(request, "assessments/form.html", {"form": form, "title": f"Attribuer un questionnaire — {campaign.application.name}"})


def _owner_assignment(user, pk):
    assignment = get_object_or_404(Assignment.objects.select_related("template", "respondent"), pk=pk)
    if assignment.respondent_id != user.id: raise PermissionDenied
    return assignment


@login_required
@transaction.atomic
def questionnaire(request, pk):
    assignment = _owner_assignment(request.user, pk)
    if assignment.status == Assignment.SUBMITTED:
        messages.info(request, "Ce questionnaire a déjà été soumis à l’analyste GRC. Les résultats lui sont réservés.")
        return redirect("dashboard")
    categories = Category.objects.filter(questionnaire_type=assignment.template.questionnaire_type, is_common=False)
    if request.method == "POST":
        action = request.POST.get("action", "save")
        before_ids = {q.id for q in applicable_questions(assignment)}
        if "categories_present" in request.POST:
            chosen = categories.filter(id__in=request.POST.getlist("categories"))
            assignment.selected_categories.set(chosen)
        applicable = applicable_questions(assignment)
        app_ids = {q.id for q in applicable}
        excluded_answered = assignment.answers.filter(question_id__in=before_ids - app_ids).count()
        if excluded_answered:
            messages.warning(request, f"{excluded_answered} réponse(s) sont désormais hors périmètre. Elles restent dans le brouillon et seront supprimées lors de la soumission si la catégorie n’est pas réactivée.")
        previous_seen = set(assignment.seen_question_ids)
        assignment.added_question_ids = list(dict.fromkeys(assignment.added_question_ids + [q.id for q in applicable if q.id not in previous_seen]))
        assignment.seen_question_ids = list(previous_seen | app_ids)
        assignment.last_section = max(1, int(request.POST.get("last_section", assignment.last_section)))
        for q in applicable:
            key = f"q_{q.id}"
            if key not in request.POST and q.response_type != Question.MULTIPLE: continue
            values = request.POST.getlist(key)
            if q.response_type == Question.TEXT: values = [request.POST.get(key, "").strip()]
            if q.response_type == Question.MULTIPLE:
                selected = list(q.choices.filter(value__in=values))
                exclusive = [c for c in selected if c.exclusive]
                if exclusive and len(selected) > 1:
                    messages.error(request, f"{q.reference} : l’option « {exclusive[0].label} » est exclusive.")
                    return redirect("questionnaire", pk=pk)
            Answer.objects.update_or_create(assignment=assignment, question=q, defaults={"value": values, "comment": request.POST.get(f"comment_{q.id}", ""), "is_final": False})
        assignment.status = Assignment.IN_PROGRESS
        if action == "submit":
            applicable = applicable_questions(assignment)
            answer_map = {a.question_id: a for a in assignment.answers.filter(question_id__in=[q.id for q in applicable])}
            helped_ids = set(assignment.help_requests.filter(question_id__in=[q.id for q in applicable]).values_list("question_id", flat=True))
            missing = [q.reference for q in applicable if (q.id not in answer_map or not any(str(v).strip() for v in answer_map[q.id].value)) and q.id not in helped_ids]
            unjustified_na = []
            if (
                assignment.template.questionnaire_type == QuestionnaireTemplate.IT_APP
                and assignment.template.source_version == "V4"
            ):
                for q in applicable:
                    answer = answer_map.get(q.id)
                    if not answer or answer.comment.strip():
                        continue
                    if q.choices.filter(value__in=answer.value, special="NA").exists():
                        unjustified_na.append(q.reference)
            if missing:
                messages.error(request, "Soumission impossible. Réponses requises manquantes : " + ", ".join(missing))
            elif unjustified_na:
                messages.error(request, "Soumission impossible. Une justification est requise pour les réponses Non applicable : " + ", ".join(unjustified_na))
            else:
                for q in applicable:
                    if q.id in helped_ids and (q.id not in answer_map or not any(str(v).strip() for v in answer_map[q.id].value)):
                        answer, _created = Answer.objects.get_or_create(assignment=assignment, question=q, defaults={"value": []})
                        if not answer.comment:
                            answer.comment = "Question validée par une demande d’aide, sans réponse sélectionnée."
                            answer.save(update_fields=["comment"])
                assignment.answers.exclude(question_id__in=[q.id for q in applicable]).delete()
                assignment.answers.filter(question_id__in=[q.id for q in applicable]).update(is_final=True)
                assignment.status = Assignment.SUBMITTED; assignment.submitted_at = timezone.now()
                assignment.save()
                persist_bo_snapshot(assignment)
                persist_it_app_snapshot(assignment)
                messages.success(request, "Questionnaire soumis à l’analyste GRC. Les réponses sont maintenant verrouillées.")
                return redirect("dashboard")
        assignment.save()
        messages.success(request, "Brouillon enregistré.")
        return redirect("questionnaire", pk=pk)
    applicable = applicable_questions(assignment)
    if assignment.status == Assignment.NOT_STARTED and not settings.DEMO_READ_ONLY:
        assignment.seen_question_ids = [q.id for q in applicable]; assignment.save(update_fields=["seen_question_ids"])
    answer_map = {a.question_id: a for a in assignment.answers.all()}
    grouped = []
    added_ids = set(assignment.added_question_ids)
    for section in assignment.template.sections.all():
        questions = [q for q in applicable if q.section_id == section.id and q.id not in added_ids]
        if questions: grouped.append((section, questions))
    added = [q for q in applicable if q.id in added_ids]
    helped_ids = set(assignment.help_requests.values_list("question_id", flat=True))
    answered_ids = {
        question_id for question_id, answer in answer_map.items()
        if any(str(value).strip() for value in answer.value)
    }
    treated_count = len((answered_ids | helped_ids) & {q.id for q in applicable})
    question_count = len(applicable)
    progress_percent = round(100 * treated_count / question_count) if question_count else 0
    return render(request, "assessments/questionnaire.html", {"assignment": assignment, "categories": categories,
        "selected_ids": set(assignment.selected_categories.values_list("id", flat=True)), "grouped": grouped,
        "added": added, "answer_map": answer_map, "applicable": applicable, "helped_ids": helped_ids,
        "treated_count": treated_count, "question_count": question_count, "progress_percent": progress_percent})


@login_required
def results(request, pk):
    if not is_analyst(request.user): raise PermissionDenied("Les résultats sont réservés à l’analyste GRC.")
    assignment = get_object_or_404(Assignment.objects.select_related("template", "respondent", "campaign__application"), pk=pk)
    if assignment.status != Assignment.SUBMITTED: raise PermissionDenied("Les brouillons sont confidentiels jusqu’à la soumission.")
    return render(request, "assessments/results.html", {"assignment": assignment, "results": calculate_results(assignment)})


@login_required
def export_xlsx(request, pk):
    if not is_analyst(request.user): raise PermissionDenied("Les exports sont réservés à l’analyste GRC.")
    assignment = get_object_or_404(Assignment, pk=pk)
    if assignment.status != Assignment.SUBMITTED: raise PermissionDenied
    response = HttpResponse(build_export(assignment), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    response["Content-Disposition"] = f'attachment; filename="orivane-{assignment.pk}.xlsx"'
    response["X-Content-Type-Options"] = "nosniff"
    return response


@login_required
@require_POST
def request_help(request, pk, question_id):
    assignment = _owner_assignment(request.user, pk)
    if assignment.status == Assignment.SUBMITTED: raise PermissionDenied
    question = get_object_or_404(Question, pk=question_id, section__template=assignment.template)
    comment = request.POST.get("comment", "").strip() or "Demande d’aide sans commentaire."
    help_request = HelpRequest.objects.filter(assignment=assignment, question=question, author=request.user).order_by("-created_at").first()
    if help_request:
        help_request.comment = comment
        help_request.resolved = False
        help_request.save(update_fields=["comment", "resolved"])
    else:
        HelpRequest.objects.create(assignment=assignment, question=question, author=request.user, comment=comment)
    if assignment.status == Assignment.NOT_STARTED:
        assignment.status = Assignment.IN_PROGRESS
        assignment.save(update_fields=["status"])
    messages.success(request, "Demande d’aide transmise à l’analyste.")
    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return JsonResponse({"ok": True, "question_id": question.id})
    return redirect("questionnaire", pk=pk)


@login_required
def scenario_create(request, pk):
    if not is_analyst(request.user): raise PermissionDenied
    campaign = get_object_or_404(Campaign, pk=pk)
    if not _campaign_can_be_modified(campaign):
        raise PermissionDenied("Seule la dernière campagne terminée peut être modifiée.")
    form = ScenarioForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        obj = form.save(commit=False); obj.campaign = campaign; obj.created_by = request.user; obj.save()
        return redirect("campaign_detail", pk=campaign.pk)
    return render(request, "assessments/form.html", {"form": form, "title": "Scénario de risque"})


@login_required
def scenario_edit(request, pk):
    if not is_analyst(request.user): raise PermissionDenied
    scenario = get_object_or_404(RiskScenario.objects.select_related("campaign"), pk=pk)
    if not _campaign_can_be_modified(scenario.campaign):
        raise PermissionDenied("Seule la dernière campagne terminée peut être modifiée.")
    form = ScenarioForm(request.POST or None, instance=scenario)
    if request.method == "POST" and form.is_valid():
        form.save(); return redirect("campaign_detail", pk=scenario.campaign_id)
    return render(request, "assessments/form.html", {"form": form, "title": "Scénario de risque"})


@login_required
@require_POST
def scenario_delete(request, pk):
    if not is_analyst(request.user): raise PermissionDenied
    scenario = get_object_or_404(RiskScenario.objects.select_related("campaign"), pk=pk)
    if not _campaign_can_be_modified(scenario.campaign):
        raise PermissionDenied("Seule la dernière campagne terminée peut être modifiée.")
    campaign_id = scenario.campaign_id; scenario.delete()
    return redirect("campaign_detail", pk=campaign_id)


@login_required
@transaction.atomic
def conclusion_create(request, pk):
    if not is_analyst(request.user): raise PermissionDenied
    campaigns = Campaign.objects.select_for_update() if request.method == "POST" else Campaign.objects.all()
    campaign = get_object_or_404(campaigns, pk=pk)
    if not _campaign_can_receive_conclusion(campaign):
        raise PermissionDenied("Seule la dernière campagne terminée peut recevoir une appréciation révisée.")
    form = ConclusionForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        obj = form.save(commit=False); obj.campaign = campaign; obj.author = request.user; obj.save()
        if campaign.status != Campaign.CLOSED:
            campaign.status = Campaign.CLOSED
            campaign.save(update_fields=["status"])
        messages.success(request, "Appréciation enregistrée. La campagne est maintenant terminée.")
        return redirect("application_detail", pk=campaign.application_id)
    title = "Réviser l’appréciation globale" if campaign.status == Campaign.CLOSED else "Appréciation globale manuelle"
    return render(request, "assessments/form.html", {"form": form, "title": title})
