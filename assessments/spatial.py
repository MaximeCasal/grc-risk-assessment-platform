"""Read-only projection of completed assessments for the spatial portfolio."""
from .models import (Application, ApplicationInterface, Assignment, Campaign,
                     Answer, Choice, BOScoreSnapshot, ITApplicationScoreSnapshot)


def spatial_data():
    apps = list(Application.objects.order_by('code').values())
    interfaces = list(ApplicationInterface.objects.values())
    campaigns = list(Campaign.objects.filter(status=Campaign.CLOSED).order_by('id').values())
    ids = [c['id'] for c in campaigns]
    assignments = Assignment.objects.filter(campaign_id__in=ids, status=Assignment.SUBMITTED).select_related('template')
    assignment_ids = [a.id for a in assignments]
    answers = Answer.objects.filter(assignment_id__in=assignment_ids).select_related('question__section').order_by('question__section__order', 'question__order')
    choices = {}
    for choice in Choice.objects.filter(question_id__in=answers.values('question_id')):
        choices.setdefault(choice.question_id, []).append(choice)
    grouped = {}
    for answer in answers:
        q = answer.question
        labels = [o.label + (' [' + o.special + ']' if o.special else '') for o in choices.get(q.id, []) if isinstance(answer.value, list) and o.value in answer.value]
        grouped.setdefault(answer.assignment_id, []).append(dict(reference=q.reference, text=q.text, section=q.section.title, value=answer.value, comment=answer.comment, labels=labels))
    snapshots = {**dict(BOScoreSnapshot.objects.filter(assignment_id__in=assignment_ids).values_list('assignment_id','result')), **dict(ITApplicationScoreSnapshot.objects.filter(assignment_id__in=assignment_ids).values_list('assignment_id','result'))}
    by_campaign = {}
    for a in assignments:
        by_campaign.setdefault(a.campaign_id, []).append(dict(id=a.id, status=a.status, submitted_at=a.submitted_at, title=a.template.title, questionnaire_type=a.template.questionnaire_type, source_version=a.template.source_version, answers=grouped.get(a.id, []), snapshot=snapshots.get(a.id, {})))
    from .models import RiskScenario, RiskConclusion
    scenarios, conclusions = {}, {}
    for s in RiskScenario.objects.filter(campaign_id__in=ids).order_by('reference').values():
        scenarios.setdefault(s['campaign_id'], []).append(s)
    for c in RiskConclusion.objects.filter(campaign_id__in=ids, is_validated=True).order_by('created_at').values('campaign_id','level','justification','is_validated','created_at'):
        conclusions.setdefault(c['campaign_id'], []).append(c)
    for c in campaigns:
        c.update(assignments=by_campaign.get(c['id'], []), scenarios=scenarios.get(c['id'], []), conclusions=conclusions.get(c['id'], []))
    return dict(apps=apps, interfaces=interfaces, campaigns=campaigns)
