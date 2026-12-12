"""Read-only projection of the GRC work displayed by the spatial portfolio.

The portfolio deliberately consumes the same records as the assessment views.  It
does not recreate scores or invent presentation data: the browser only receives a
serialisable, read-only projection of the stored campaigns and snapshots.
"""
from django.db.models import Count

from .models import (
    Answer,
    Application,
    ApplicationInterface,
    Assignment,
    BOScoreSnapshot,
    Campaign,
    Choice,
    ITApplicationScoreSnapshot,
    Question,
    QuestionnaireTemplate,
    RiskConclusion,
    RiskScenario,
)


def spatial_data():
    apps = list(Application.objects.order_by('code').values())
    interfaces = list(ApplicationInterface.objects.values())
    campaigns = list(Campaign.objects.filter(status=Campaign.CLOSED).order_by('id').values())
    ids = [c['id'] for c in campaigns]
    assignments = list(
        Assignment.objects.filter(
            campaign_id__in=ids, status=Assignment.SUBMITTED
        ).select_related('template')
    )
    assignment_ids = [a.id for a in assignments]
    answers = list(
        Answer.objects.filter(assignment_id__in=assignment_ids)
        .select_related('question__section')
        .order_by('question__section__order', 'question__order')
    )
    choices = {}
    question_ids = {answer.question_id for answer in answers}
    for choice in Choice.objects.filter(question_id__in=question_ids):
        choices.setdefault(choice.question_id, []).append(choice)
    grouped = {}
    for answer in answers:
        q = answer.question
        question_choices = choices.get(q.id, [])
        selected = [
            option for option in question_choices
            if isinstance(answer.value, list) and option.value in answer.value
        ]
        projected = dict(
            reference=q.reference,
            text=q.text,
            section=q.section.title,
            value=answer.value,
            comment=answer.comment,
            labels=[
                option.label + (f" [{option.special}]" if option.special else "")
                for option in selected
            ],
        )
        # B04 is the documented, representative design example shown in the
        # main path.  Its complete metadata is useful there; repeating every
        # option of every question across 1,536 answers would needlessly make
        # the home response several megabytes larger.
        if q.reference == 'B04':
            projected.update(
                help_text=q.help_text,
                metric=q.metric,
                response_type=q.response_type,
                required=q.required,
                priority=q.priority,
                condition_question_ref=q.condition_question_ref,
                condition_excluded_values=q.condition_excluded_values,
                selected_scores=[
                    option.score for option in selected if option.score is not None
                ],
                choices=[
                    dict(
                        value=option.value,
                        label=option.label,
                        score=option.score,
                        special=option.special,
                        exclusive=option.exclusive,
                    )
                    for option in question_choices
                ],
            )
        grouped.setdefault(answer.assignment_id, []).append(projected)
    snapshots = {**dict(BOScoreSnapshot.objects.filter(assignment_id__in=assignment_ids).values_list('assignment_id','result')), **dict(ITApplicationScoreSnapshot.objects.filter(assignment_id__in=assignment_ids).values_list('assignment_id','result'))}
    by_campaign = {}
    for a in assignments:
        by_campaign.setdefault(a.campaign_id, []).append(dict(id=a.id, status=a.status, submitted_at=a.submitted_at, title=a.template.title, questionnaire_type=a.template.questionnaire_type, source_version=a.template.source_version, answers=grouped.get(a.id, []), snapshot=snapshots.get(a.id, {})))
    scenarios, conclusions = {}, {}
    for s in RiskScenario.objects.filter(campaign_id__in=ids).order_by('reference').values():
        scenarios.setdefault(s['campaign_id'], []).append(s)
    for c in RiskConclusion.objects.filter(campaign_id__in=ids, is_validated=True).order_by('created_at').values('campaign_id','level','justification','is_validated','created_at'):
        conclusions.setdefault(c['campaign_id'], []).append(c)
    for c in campaigns:
        c.update(assignments=by_campaign.get(c['id'], []), scenarios=scenarios.get(c['id'], []), conclusions=conclusions.get(c['id'], []))

    templates = list(
        QuestionnaireTemplate.objects.annotate(
            question_count=Count('sections__questions', distinct=True),
            section_count=Count('sections', distinct=True),
        )
        .order_by('questionnaire_type', 'source_version')
        .values(
            'code', 'title', 'questionnaire_type', 'source_version',
            'question_count', 'section_count',
        )
    )
    counts = {
        'applications': Application.objects.count(),
        'interfaces': ApplicationInterface.objects.count(),
        'campaigns': Campaign.objects.count(),
        'assignments': Assignment.objects.count(),
        'answers': Answer.objects.count(),
        'scenarios': RiskScenario.objects.count(),
        'conclusions': RiskConclusion.objects.filter(is_validated=True).count(),
        'questions': Question.objects.count(),
    }
    return dict(
        apps=apps,
        interfaces=interfaces,
        campaigns=campaigns,
        templates=templates,
        counts=counts,
    )
