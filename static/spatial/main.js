(() => {
  "use strict";

  const data = JSON.parse(document.querySelector("#orivane-data").textContent);
  const world = document.querySelector("#world");
  const viewport = document.querySelector("#viewport");
  const depth = document.querySelector("#depth");
  const map = document.querySelector("#map");
  const nav = document.querySelector("#nav");
  const back = document.querySelector("#back");
  const status = document.querySelector("#screenStatus");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const linearMode = matchMedia("(max-width: 760px)").matches;

  const escapeHtml = (value) => String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]),
  );
  const paragraphs = (value) => escapeHtml(value || "Non renseigné").replace(/\n+/g, "<br>");
  const format = (value, digits = 2) => value == null
    ? "Non évalué"
    : Number(value).toLocaleString("fr-FR", { maximumFractionDigits: digits });
  const riskLabels = {
    LOW: "Faible", MEDIUM: "Modéré", MODERATE: "Modéré", HIGH: "Important", CRITICAL: "Critique",
  };
  const application = (id) => data.apps.find((item) => item.id === id);
  const campaignFor = (appName) => data.campaigns.find((campaign) => application(campaign.application_id)?.name === appName);
  const assignmentOf = (campaign, type) => campaign?.assignments.find((item) => item.questionnaire_type === type);
  const indicators = (assignment) => Object.values(assignment?.snapshot?.indicators || {});
  const families = (assignment) => Object.values(assignment?.snapshot?.families || {});
  const conclusion = (campaign) => campaign?.conclusions.filter((item) => item.is_validated).at(-1);
  const riskLabel = (campaign) => riskLabels[conclusion(campaign)?.level] || "Non appréciée";
  const answerText = (answer) => answer?.labels?.length
    ? answer.labels.join(" ; ")
    : Array.isArray(answer?.value) ? answer.value.join(" ; ") : String(answer?.value ?? "Non renseigné");
  const scoreText = (choice) => choice.score == null ? (choice.special || "Information") : `${choice.score}/5`;
  const statusLabel = (value) => ({
    complete: "Consolidé",
    provisional: "À confirmer",
    unevaluated: "Non évalué",
    not_evaluated: "Non évalué",
  }[value] || "À examiner");
  const coverageLabel = (coverage) => {
    if (!coverage) return "—";
    return `${coverage.answered} réponse${coverage.answered > 1 ? "s" : ""} sur ${coverage.applicable}`;
  };
  const detailButton = (key, label) => `<button type="button" class="detail-button" data-open="${escapeHtml(key)}">${escapeHtml(label)}</button>`;
  const stat = (value, label) => `<div class="metric"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`;
  const table = (headings, rows, className = "") => `
    <div class="table-scroll"><table class="data-table ${className}">
      <thead><tr>${headings.map((heading) => `<th>${escapeHtml(heading)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;

  const stockFlow = data.apps.find((item) => item.name === "StockFlow");
  const stockFlowCampaign = campaignFor("StockFlow");
  const bo = assignmentOf(stockFlowCampaign, "BO");
  const it = assignmentOf(stockFlowCampaign, "IT_APP");

  if (!stockFlow || !stockFlowCampaign || !bo || !it) {
    world.innerHTML = `
      <section class="data-error">
        <p class="eyebrow">Données indisponibles</p>
        <h1>Le dossier StockFlow ne peut pas être construit.</h1>
        <p>La présentation attend une campagne clôturée comprenant les questionnaires BO et IT soumis.</p>
        <a href="/cas-pratique/explorer/">Consulter les campagnes disponibles</a>
      </section>`;
    return;
  }

  const b04 = it.answers.find((answer) => answer.reference === "B04");
  const referenceScenario = stockFlowCampaign.scenarios.find((scenario) => /\bB04\b/.test(scenario.references || ""))
    || stockFlowCampaign.scenarios[0];
  const stockFlowInterfaces = data.interfaces.filter(
    (flow) => flow.source_id === stockFlow.id || flow.target_id === stockFlow.id,
  );
  const directKnown = data.campaigns.reduce((sum, campaign) => sum + campaign.assignments.reduce(
    (assignmentSum, assignment) => assignmentSum + assignment.answers.filter(
      (answer) => !answer.labels.some((label) => /\[(ND|NA)\]/.test(label)),
    ).length,
    0,
  ), 0);
  const unknownAnswers = data.campaigns.reduce((sum, campaign) => sum + campaign.assignments.reduce(
    (assignmentSum, assignment) => assignmentSum + assignment.answers.filter(
      (answer) => answer.labels.some((label) => /\[ND\]/.test(label)),
    ).length,
    0,
  ), 0);

  function networkSvg() {
    const width = 720;
    const height = 330;
    const centre = { x: width / 2, y: height / 2 };
    const positions = new Map(data.apps.map((app, index) => {
      if (app.id === stockFlow.id) return [app.id, centre];
      const otherIndex = data.apps.filter((item) => item.id !== stockFlow.id).findIndex((item) => item.id === app.id);
      const angle = (-Math.PI / 2) + (otherIndex * Math.PI * 2 / (data.apps.length - 1));
      return [app.id, { x: centre.x + Math.cos(angle) * 275, y: centre.y + Math.sin(angle) * 125 }];
    }));
    const edges = data.interfaces.map((flow) => {
      const source = positions.get(flow.source_id);
      const target = positions.get(flow.target_id);
      if (!source || !target) return "";
      const relevant = flow.source_id === stockFlow.id || flow.target_id === stockFlow.id;
      return `<line class="${relevant ? "focus-edge" : ""}" x1="${source.x}" y1="${source.y}" x2="${target.x}" y2="${target.y}"><title>${escapeHtml(application(flow.source_id)?.name)} vers ${escapeHtml(application(flow.target_id)?.name)} : ${escapeHtml(flow.flow_type)}</title></line>`;
    }).join("");
    const nodes = data.apps.map((app) => {
      const position = positions.get(app.id);
      const focus = app.id === stockFlow.id;
      return `<g class="app-node ${focus ? "focus-node" : ""}" data-open="app:${app.id}" tabindex="0" role="button" aria-label="Consulter ${escapeHtml(app.name)}">
        <rect x="${position.x - 56}" y="${position.y - 22}" width="112" height="44" rx="4"></rect>
        <text x="${position.x}" y="${position.y + 5}" text-anchor="middle">${escapeHtml(app.name)}</text>
      </g>`;
    }).join("");
    return `<svg class="system-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="Cartographie des dix applications et de leurs quinze interfaces">${edges}${nodes}</svg>`;
  }

  function questionDocument(answer) {
    if (!answer) return `<p class="notice">La question représentative n’est pas présente dans cette campagne.</p>`;
    return `<article class="question-document">
      <header><span>${escapeHtml(answer.section)}</span><b>Questionnaire technique</b></header>
      <h3>${escapeHtml(answer.text)}</h3>
      <p class="question-help">${escapeHtml(answer.help_text)}</p>
      <ol class="choice-list">
        ${answer.choices.map((choice) => {
          const selected = Array.isArray(answer.value) && answer.value.includes(choice.value);
          return `<li class="${selected ? "selected" : ""}">
            <span class="choice-marker" aria-hidden="true"></span>
            <span>${escapeHtml(choice.label)}</span>
            <b>${escapeHtml(scoreText(choice))}</b>
            ${selected ? '<em>Réponse StockFlow</em>' : ""}
          </li>`;
        }).join("")}
      </ol>
    </article>`;
  }

  function indicatorRows(assignment) {
    return indicators(assignment).map((indicator) => [
      `<b>${escapeHtml(indicator.label)}</b>`,
      indicator.value == null ? "Non évalué" : `<strong>${format(indicator.value)} sur 5</strong>`,
      escapeHtml(statusLabel(indicator.status)),
      escapeHtml(coverageLabel(indicator.coverage)),
    ]);
  }

  function familyRows(assignment) {
    return families(assignment).map((family) => [
      `<b>${escapeHtml(family.name || family.label)}</b>`,
      family.value == null ? "Non évalué" : `<strong>${format(family.value)} sur 5</strong>`,
      escapeHtml(statusLabel(family.status)),
      escapeHtml(coverageLabel(family.coverage)),
    ]);
  }

  function campaignRows() {
    return data.campaigns.map((campaign) => {
      const app = application(campaign.application_id);
      const business = assignmentOf(campaign, "BO");
      const technical = assignmentOf(campaign, "IT_APP");
      const profile = indicators(business);
      const integrity = profile.find((item) => item.code === "B_I");
      const unknown = [...(business?.answers || []), ...(technical?.answers || [])].filter(
        (answer) => answer.labels.some((label) => /\[ND\]/.test(label)),
      ).length;
      return [
        `<b>${escapeHtml(app.name)}</b>`,
        integrity?.value == null ? "—" : `${format(integrity.value)}/5`,
        String(unknown),
        String(campaign.scenarios.length),
        `<span class="risk-tag risk-${escapeHtml(conclusion(campaign)?.level?.toLowerCase() || "none")}">${escapeHtml(riskLabel(campaign))}</span>`,
        detailButton(`campaign:${campaign.id}`, "Examiner"),
      ];
    });
  }

  const scenarioImpact = referenceScenario?.impact || "Non renseigné";
  const scenarioLikelihood = referenceScenario?.likelihood || "Non renseignée";
  const finalTemplates = data.templates.filter((template) => template.source_version === "V4");

  const spaces = [
    {
      title: "Bienvenue",
      chapter: "Introduction",
      className: "welcome-space",
      width: 900,
      html: `<div class="welcome-content">
        <p class="eyebrow">Portfolio personnel GRC · Maxime Casal</p>
        <h1>Bienvenue dans Orivane.</h1>
        <p class="lead">Orivane Distribution est une entreprise entièrement fictive, créée pour mettre à l’épreuve une démarche personnelle d’analyse des risques de sécurité.</p>
        <p>Vous allez parcourir la conception des questionnaires, les règles de calcul, une analyse complète de l’application StockFlow et les résultats obtenus sur dix campagnes simulées.</p>
        <p class="disclaimer">Les données et situations présentées ne proviennent pas d’un audit réel.</p>
        <button type="button" id="startProject" class="welcome-button">Découvrir le projet</button>
      </div>`,
    },
    {
      title: "Le projet",
      chapter: "Projet",
      className: "arrival-space",
      width: 1180,
      html: `<div class="arrival-grid">
        <div class="arrival-copy">
          <p class="eyebrow">Maxime Casal · Portfolio personnel GRC</p>
          <h1>Concevoir, appliquer et critiquer une démarche complète d’ISRA.</h1>
          <p class="lead">Orivane est une entreprise fictive utilisée pour éprouver une méthode personnelle d’analyse des risques sur un parc applicatif cohérent. Le sujet de ce portfolio est le raisonnement : des questionnaires jusqu’au jugement argumenté de l’analyste.</p>
          <p class="disclaimer">Données d’entreprise simulées · méthodes personnelles non normatives · résultats non issus d’un audit réel.</p>
        </div>
        <div class="evidence-preview">
          <p class="eyebrow">Un extrait réel, dès l’arrivée</p>
          <b>${escapeHtml(b04?.section)}</b>
          <p>${escapeHtml(b04?.text)}</p>
          <div class="preview-answer"><span>Réponse StockFlow</span><strong>${escapeHtml(answerText(b04))}</strong></div>
          <div class="preview-scenario"><span>Scénario associé par ses références</span><strong>${escapeHtml(referenceScenario?.title)}</strong><small>${escapeHtml(referenceScenario?.residual_risk)}</small></div>
        </div>
      </div>
      <div class="metric-strip">
        ${stat(data.counts.applications, "applications cartographiées")}
        ${stat(data.counts.answers.toLocaleString("fr-FR"), "réponses enregistrées")}
        ${stat(data.counts.scenarios, "scénarios analysés")}
        ${stat(data.counts.conclusions, "appréciations validées")}
      </div>`,
    },
    {
      title: "Pourquoi Orivane",
      chapter: "Projet",
      className: "origin-space",
      width: 1080,
      html: `<div class="editorial-columns">
        <div>
          <p class="eyebrow">Origine de la réflexion</p>
          <h2>Du passage de questionnaires à leur conception.</h2>
          <p class="lead">Pendant mon stage au sein de l’équipe cybersécurité France de Foncia/Emeria, j’ai participé à une campagne ISRA sur un parc applicatif important. Cette expérience m’a conduit à m’interroger sur la connaissance réellement produite par une évaluation courte.</p>
          <p>Je me suis progressivement davantage intéressé à la conception de la méthode qu’à la seule administration des questionnaires. Mes propositions n’ont pas été retenues dans le contexte de gouvernance du Groupe ; Orivane me permet de poursuivre cette réflexion dans un cadre personnel.</p>
          <p class="note">Les contraintes de temps, de volumétrie, de gouvernance et d’industrialisation sont légitimes. Le projet cherche à les rendre visibles, pas à critiquer une organisation.</p>
        </div>
        <div class="research-log">
          <p class="eyebrow">Question de recherche</p>
          <blockquote>Que sait-on réellement d’une application une fois son évaluation terminée ?</blockquote>
          <dl>
            <div><dt>Concevoir</dt><dd>Séparer les responsabilités métier et techniques.</dd></div>
            <div><dt>Formaliser</dt><dd>Rendre les règles de calcul explicites et discutables.</dd></div>
            <div><dt>Appliquer</dt><dd>Confronter la méthode à dix campagnes complètes.</dd></div>
            <div><dt>Critiquer</dt><dd>Documenter l’incertitude et les limites opérationnelles.</dd></div>
          </dl>
        </div>
      </div>`,
    },
    {
      title: "Le système étudié",
      chapter: "Conception",
      className: "map-space",
      width: 1200,
      html: `<header class="space-heading">
        <div><p class="eyebrow">Orivane Distribution · entreprise fictive</p><h2>Le risque se comprend dans un système de dépendances.</h2></div>
        <p>La cartographie pose le contexte avant l’évaluation. Elle montre les flux déclarés ; elle ne prouve pas à elle seule la propagation d’un incident.</p>
      </header>
      <div class="map-workbench">
        ${networkSvg()}
        <aside>
          <div class="metric-pair">${stat(data.apps.length, "applications")}${stat(data.interfaces.length, "interfaces")}</div>
          <h3>StockFlow au centre du cas</h3>
          <p>${escapeHtml(stockFlow.description)}</p>
          <h4>Flux directement liés</h4>
          <ul>${stockFlowInterfaces.map((flow) => `<li><b>${escapeHtml(application(flow.source_id)?.name)} / ${escapeHtml(application(flow.target_id)?.name)}</b><span>${escapeHtml(flow.flow_type)} · ${escapeHtml(flow.criticality)}</span></li>`).join("")}</ul>
          ${detailButton("network", "Cartographie détaillée")}
        </aside>
      </div>`,
    },
    {
      title: "Atelier des questionnaires",
      chapter: "Conception",
      className: "question-space",
      width: 1280,
      html: `<header class="space-heading">
        <div><p class="eyebrow">Conception documentaire</p><h2>Évaluer la couverture d’un contrôle, pas seulement son existence.</h2></div>
        <p>La question, ses modalités et son barème sont issus du questionnaire IT Application V4 réellement utilisé par la campagne StockFlow.</p>
      </header>
      <div class="question-workbench">
        ${questionDocument(b04)}
        <aside class="margin-notes">
          <article><b>Pourquoi cette formulation ?</b><p>Un MFA présent sur une partie des accès sensibles ne démontre pas une couverture complète. La modalité distingue l’existence du contrôle de son périmètre effectif.</p></article>
          <article><b>Responsabilités séparées</b><p>Le Business Owner décrit les besoins et conséquences métier. L’IT Owner décrit les contrôles, leur couverture et les écarts observés.</p></article>
          <article><b>Incertitude conservée</b><p>« Je ne sais pas » est une information manquante, jamais un zéro. Les réponses non applicables et les conditions non déclenchées sont exclues.</p></article>
          <article class="document-facts"><b>Questionnaires finaux</b>${finalTemplates.map((template) => `<span>${escapeHtml(template.questionnaire_type)} V4 <strong>${template.question_count} questions</strong></span>`).join("")}</article>
          ${detailButton(`assignment:${it.id}`, "Consulter les 82 réponses IT")}
        </aside>
      </div>`,
    },
    {
      title: "Laboratoire de calcul",
      chapter: "StockFlow",
      className: "math-space",
      width: 1180,
      html: `<header class="space-heading">
        <div><p class="eyebrow">Méthodologie personnelle · non normative</p><h2>Deux objets, deux règles d’agrégation.</h2></div>
        <p>Les calculs donnent une lecture structurée des réponses. Ils ne produisent jamais automatiquement un niveau de risque global.</p>
      </header>
      <div class="math-workbench">
        <section class="formula-sheet">
          <p class="formula-label">Business Owner V4</p>
          <div class="formula">B(d) = max(q<sub>1</sub>, …, q<sub>n</sub>)</div>
          <p>Le maximum conserve une exigence déterminante. Besoins <b>B(C/I/D)</b> et impacts <b>M(C/I/D)</b> restent deux profils indépendants.</p>
          <p class="formula-label">IT Application V4</p>
          <div class="formula">W(f) = Σ notes applicables / n</div>
          <p>La moyenne décrit les écarts d’une famille de contrôles. Il n’existe pas de score IT global.</p>
          <div class="calculation-rules"><span>ND ≠ 0</span><span>NA exclu</span><span>0 est une note valide</span><span>Risque = jugement humain</span></div>
        </section>
        <section class="math-lab" aria-label="Démonstration interactive de la moyenne et du maximum">
          <p class="eyebrow">Exemple pédagogique modifiable</p>
          <p>Quatre notes sur 5. Une valeur élevée peut être atténuée par la moyenne.</p>
          <div class="lab-controls">
            ${[5, 1, 1, 1].map((value, index) => `<label>Q${index + 1}<input type="range" min="0" max="5" value="${value}" data-lab-value><output>${value}</output></label>`).join("")}
          </div>
          <div class="lab-results"><div><span>Moyenne</span><strong id="meanResult">2</strong></div><div><span>Maximum</span><strong id="maxResult">5</strong></div></div>
          <p class="note">Cette démonstration explique un phénomène d’agrégation ; elle ne résume pas toute la méthode finale.</p>
        </section>
      </div>`,
    },
    {
      title: "Dossier StockFlow",
      chapter: "StockFlow",
      className: "dossier-space",
      width: 1280,
      html: `<header class="dossier-header">
        <div><p class="eyebrow">Cas principal · ${escapeHtml(stockFlow.code)}</p><h2>StockFlow</h2><p>${escapeHtml(stockFlow.description)}</p></div>
        <div class="risk-stamp"><span>Appréciation validée</span><strong>${escapeHtml(riskLabel(stockFlowCampaign))}</strong><small>Choisie et justifiée par l’analyste</small></div>
      </header>
      <div class="dossier-grid">
        <section><h3>Contexte opérationnel</h3><dl class="compact-dl"><div><dt>Responsable</dt><dd>${escapeHtml(stockFlow.business_owner_name)}</dd></div><div><dt>Utilisateurs</dt><dd>${escapeHtml(stockFlow.users)}</dd></div><div><dt>Données</dt><dd>${escapeHtml(stockFlow.data)}</dd></div><div><dt>Processus</dt><dd>${escapeHtml(stockFlow.relations)}</dd></div></dl></section>
        <section><h3>Profil métier</h3><p class="section-help">Les niveaux ci-dessous décrivent ce que le métier doit protéger et les conséquences possibles. Ils ne constituent pas un niveau de risque.</p>${table(["Dimension métier", "Niveau", "Fiabilité", "Réponses utilisées"], indicatorRows(bo), "compact-table")}</section>
        <section><h3>Écarts techniques par famille</h3><p class="section-help">Une valeur élevée signale davantage d’écarts déclarés dans la famille de contrôles concernée.</p>${table(["Famille de contrôles", "Niveau d’écart", "Fiabilité", "Réponses utilisées"], familyRows(it), "compact-table")}</section>
      </div>
      <div class="dossier-actions">${detailButton(`assignment:${bo.id}`, "Réponses métier complètes")}${detailButton(`assignment:${it.id}`, "Réponses techniques complètes")}${detailButton(`campaign:${stockFlowCampaign.id}`, "Dossier de campagne complet")}</div>`,
    },
    {
      title: "De la réponse au scénario",
      chapter: "StockFlow",
      className: "trace-space",
      width: 1320,
      html: `<header class="space-heading">
        <div><p class="eyebrow">Traçabilité documentée</p><h2>Une réponse devient un indice, pas une probabilité.</h2></div>
        <p>Le scénario cite explicitement cette réponse technique parmi ses sources. Ce lien documente le raisonnement, sans transformer automatiquement une réponse en probabilité.</p>
      </header>
      <div class="evidence-chain">
        <article class="chain-card source-card"><span>1 · Réponse technique</span><b>${escapeHtml(b04?.text)}</b><strong>${escapeHtml(answerText(b04))}</strong><small>Niveau d’écart déclaré : ${escapeHtml(b04?.selected_scores?.length ? Math.max(...b04.selected_scores) + " sur 5" : "non noté")}</small></article>
        <div class="chain-link"><span>interprétation</span></div>
        <article class="chain-card"><span>2 · Faiblesses retenues</span><p>${paragraphs(referenceScenario?.weaknesses)}</p></article>
        <div class="chain-link"><span>jugement</span></div>
        <article class="chain-card scenario-card"><span>3 · Scénario argumenté</span><b>${escapeHtml(referenceScenario?.title)}</b><p>${escapeHtml(referenceScenario?.feared_event)}</p><small>Sources examinées : questionnaires métier et technique.</small></article>
      </div>
      <div class="reasoning-strip"><div><span>Impact</span><strong>${escapeHtml(scenarioImpact)}</strong></div><div><span>Vraisemblance</span><strong>${escapeHtml(scenarioLikelihood)}</strong></div><div><span>Risque résiduel</span><strong>${escapeHtml(referenceScenario?.residual_risk)}</strong></div></div>`,
    },
    {
      title: "Scénario analysé",
      chapter: "Parc",
      className: "scenario-space",
      width: 1320,
      html: `<header class="scenario-heading"><div><p class="eyebrow">Scénario StockFlow complet</p><h2>${escapeHtml(referenceScenario?.title)}</h2></div><span class="risk-tag risk-high">${escapeHtml(referenceScenario?.residual_risk)}</span></header>
      <div class="scenario-wall">
        <article class="scenario-main"><h3>Situation étudiée</h3><p>${paragraphs(referenceScenario?.description)}</p><h3>Événement redouté</h3><p>${paragraphs(referenceScenario?.feared_event)}</p></article>
        <article><h3>Faiblesses / conditions</h3><p>${paragraphs(referenceScenario?.weaknesses)}</p></article>
        <article><h3>Mesures existantes</h3><p>${paragraphs(referenceScenario?.existing_measures)}</p></article>
        <article><h3>Justification de l’analyste</h3><p>${paragraphs(referenceScenario?.justification)}</p></article>
        <article><h3>Traitement proposé</h3><p>${paragraphs(referenceScenario?.treatment)}</p></article>
      </div>`,
    },
    {
      title: "Vue du parc",
      chapter: "Parc",
      className: "portfolio-space",
      width: 1180,
      html: `<header class="space-heading">
        <div><p class="eyebrow">Dix campagnes clôturées</p><h2>Comparer sans fabriquer un classement de risque.</h2></div>
        <p>Les colonnes conservent des grandeurs distinctes : besoin métier, informations inconnues, scénarios et appréciation humaine.</p>
      </header>
      <div class="portfolio-summary">${stat(data.counts.campaigns, "campagnes")}${stat(data.counts.assignments, "questionnaires soumis")}${stat(directKnown.toLocaleString("fr-FR"), "réponses connues")}${stat(unknownAnswers, "réponses ND")}</div>
      ${table(["Application", "Besoin d’intégrité", "ND", "Scénarios", "Appréciation", "Détail"], campaignRows(), "portfolio-table")}
      <p class="table-caption">Le besoin d’intégrité n’est ni une probabilité, ni un risque. Les appréciations sont enregistrées séparément par l’analyste.</p>`,
    },
    {
      title: "Regard critique",
      chapter: "Limites",
      className: "limits-space",
      width: 1180,
      html: `<header class="space-heading"><div><p class="eyebrow">Faisabilité opérationnelle</p><h2>Une méthode à éprouver, pas une vérité absolue.</h2></div><p>Le projet démontre une démarche complète sur des données simulées. Il ne démontre ni une validation scientifique, ni l’efficacité réelle des contrôles déclarés.</p></header>
      <div class="limits-matrix">
        <article><b>Charge</b><p>Des questionnaires longs améliorent la couverture, mais mobilisent davantage des interlocuteurs déjà sollicités.</p></article>
        <article><b>Déclaratif</b><p>Une réponse n’est pas une preuve. Les contrôles importants demandent une vérification documentaire ou technique.</p></article>
        <article><b>Calibration</b><p>Les barèmes personnels doivent être confrontés à des cas réels et réévalués dans le temps.</p></article>
        <article><b>Incertitude</b><p>ND, couverture partielle et confiance faible doivent rester visibles jusqu’à la décision.</p></article>
        <article><b>Dépendances</b><p>Une interface déclarée aide à enquêter ; elle ne suffit pas à prouver un scénario de propagation.</p></article>
        <article><b>Intelligence artificielle</b><p>Elle peut assister l’exploration, jamais remplacer la preuve, la responsabilité ou le jugement de l’analyste.</p></article>
      </div>
      <div class="scale-proposal"><div><p class="eyebrow">Proposition contextualisée · parc de 500 applications</p><h3>Triage léger, avis métier, puis ISRA détaillés.</h3></div><p><b>Avantage :</b> concentrer rapidement l’effort sur les situations prioritaires.<br><b>Risque :</b> écarter trop tôt une application importante. Le tri doit donc rester révisable et explicable.</p></div>
      <footer class="closing-note"><b>La GRC éclaire une décision et réduit le risque ; elle ne garantit pas une sécurité absolue.</b><div><a href="/documentation/">Examiner les documents sources</a><a href="/cas-pratique/explorer/">Explorer les dix campagnes</a></div></footer>`,
    },
  ];

  const coordinates = spaces.map((_, index) => [index * 1700, [0, -120, -180, 190, -120, 160, -170, 150, -100, 100, -130][index]]);
  const spaceElements = [];
  const svgNamespace = "http://www.w3.org/2000/svg";
  const ground = document.createElementNS(svgNamespace, "svg");
  ground.classList.add("ground");
  ground.setAttribute("aria-hidden", "true");
  world.append(ground);
  const route = coordinates.slice(1).map((point, index) => {
    const previous = coordinates[index];
    const middle = (point[0] - previous[0]) * 0.45;
    return `M${previous[0]} ${previous[1]} C${previous[0] + middle} ${previous[1]},${point[0] - middle} ${point[1]},${point[0]} ${point[1]}`;
  }).join(" ");
  ground.innerHTML = `<path class="route-shadow" d="${route}"></path><path class="route" d="${route}"></path>`;

  spaces.forEach((space, index) => {
    const section = document.createElement("section");
    section.className = `space ${space.className}`;
    section.dataset.index = String(index);
    section.id = `space-${index}`;
    section.setAttribute("aria-label", `${index + 1}. ${space.title}`);
    section.style.setProperty("--space-width", `${space.width}px`);
    section.style.left = `${coordinates[index][0]}px`;
    section.style.top = `${coordinates[index][1]}px`;
    section.innerHTML = `<div class="space-index"><span>${String(index).padStart(2, "0")}</span>${escapeHtml(space.chapter)}</div>${space.html}`;
    world.append(section);
    spaceElements.push(section);
  });

  depth.innerHTML = '<div class="far-grid"></div>';

  function appDetail(id) {
    const app = application(id);
    if (!app) return ["Application introuvable", ""];
    const flows = data.interfaces.filter((flow) => flow.source_id === id || flow.target_id === id);
    return [app.name, `<div class="detail-grid"><section><h3>Rôle et contexte</h3><p>${escapeHtml(app.description)}</p><dl class="compact-dl"><div><dt>Domaine</dt><dd>${escapeHtml(app.domain)}</dd></div><div><dt>Responsable</dt><dd>${escapeHtml(app.business_owner_name)}</dd></div><div><dt>Fonctions</dt><dd>${escapeHtml(app.functions)}</dd></div><div><dt>Utilisateurs</dt><dd>${escapeHtml(app.users)}</dd></div><div><dt>Données</dt><dd>${escapeHtml(app.data)}</dd></div></dl></section><section><h3>Interfaces (${flows.length})</h3>${table(["Source", "Cible", "Flux", "Criticité"], flows.map((flow) => [escapeHtml(application(flow.source_id)?.name), escapeHtml(application(flow.target_id)?.name), escapeHtml(flow.flow_type), escapeHtml(flow.criticality)]))}</section></div>`];
  }

  function assignmentDetail(id) {
    const campaign = data.campaigns.find((item) => item.assignments.some((assignment) => assignment.id === id));
    const assignment = campaign?.assignments.find((item) => item.id === id);
    if (!assignment) return ["Questionnaire introuvable", ""];
    const summary = assignment.questionnaire_type === "BO"
      ? table(["Dimension métier", "Niveau", "Fiabilité", "Réponses utilisées"], indicatorRows(assignment))
      : table(["Famille de contrôles", "Niveau d’écart", "Fiabilité", "Réponses utilisées"], familyRows(assignment));
    return [assignment.title, `<p class="detail-intro">${escapeHtml(application(campaign.application_id)?.name)} · ${assignment.answers.length} réponses enregistrées · version ${escapeHtml(assignment.snapshot.model_version || assignment.source_version)}</p>${summary}<label class="answer-search">Filtrer les réponses<input id="answerSearch" type="search" placeholder="Thème, question ou réponse"></label><div class="answer-list">${assignment.answers.map((answer) => `<article class="answer"><small>${escapeHtml(answer.section)}</small><h3>${escapeHtml(answer.text)}</h3><p><b>${escapeHtml(answerText(answer))}</b></p>${answer.comment ? `<p class="note">${escapeHtml(answer.comment)}</p>` : ""}</article>`).join("")}</div>`];
  }

  function campaignDetail(id) {
    const campaign = data.campaigns.find((item) => item.id === id);
    if (!campaign) return ["Campagne introuvable", ""];
    return [campaign.title, `<div class="detail-summary"><span>${escapeHtml(application(campaign.application_id)?.name)}</span><strong>${escapeHtml(riskLabel(campaign))}</strong><span>${campaign.scenarios.length} scénarios</span></div><div class="scenario-list">${campaign.scenarios.map((scenario) => `<details><summary>${escapeHtml(scenario.reference)} · ${escapeHtml(scenario.title)} <span>${escapeHtml(scenario.residual_risk)}</span></summary><div class="detail-grid"><section><h3>Événement redouté</h3><p>${paragraphs(scenario.feared_event)}</p><h3>Faiblesses</h3><p>${paragraphs(scenario.weaknesses)}</p></section><section><h3>Justification</h3><p>${paragraphs(scenario.justification)}</p><h3>Traitement</h3><p>${paragraphs(scenario.treatment)}</p></section></div></details>`).join("")}</div><h3>Appréciation globale enregistrée</h3>${campaign.conclusions.map((item) => `<blockquote><b>${escapeHtml(riskLabels[item.level] || item.level)}</b><p>${escapeHtml(item.justification)}</p></blockquote>`).join("")}`];
  }

  function detail(key) {
    const [type, rawId] = key.split(":");
    const id = Number(rawId);
    if (type === "app") return appDetail(id);
    if (type === "assignment") return assignmentDetail(id);
    if (type === "campaign") return campaignDetail(id);
    if (type === "network") return ["Cartographie applicative détaillée", `${networkSvg()}${table(["Source", "Cible", "Flux", "Données", "Criticité"], data.interfaces.map((flow) => [escapeHtml(application(flow.source_id)?.name), escapeHtml(application(flow.target_id)?.name), escapeHtml(flow.flow_type), escapeHtml(flow.data_exchanged), escapeHtml(flow.criticality)]))}`];
    return ["Détail indisponible", ""];
  }

  let target = 0;
  let current = 0;
  let detailPanel = null;
  let detailOrigin = 0;
  let lastMove = 0;
  let touchStart = null;
  const camera = { x: 0, y: 0, scale: 1, tilt: 0, yaw: 0 };

  function fit(index) {
    const width = spaces[index].width + 120;
    const height = (spaceElements[index]?.offsetHeight || 680) + 60;
    return Math.min((innerWidth - 80) / width, (innerHeight - 240) / height, 1);
  }

  function point(position) {
    const index = Math.min(spaces.length - 2, Math.floor(position));
    const fraction = position - index;
    const smooth = fraction * fraction * (3 - 2 * fraction);
    const from = coordinates[index];
    const to = coordinates[index + 1];
    return { x: from[0] + (to[0] - from[0]) * fraction, y: from[1] + (to[1] - from[1]) * smooth };
  }

  function updateNavigation(index) {
    document.querySelector("#positionLabel").textContent = `${index} / ${spaces.length - 1} · ${spaces[index].title}`;
    document.querySelector("#progressFill").style.width = `${index / (spaces.length - 1) * 100}%`;
    document.querySelector("#prevStep").disabled = index === 0;
    document.querySelector("#nextStep").disabled = index === spaces.length - 1;
    const chapterStarts = [1, 3, 5, 9, 10];
    document.querySelectorAll("#chapterNav button").forEach((button, buttonIndex) => {
      button.classList.toggle("active", index > 0 && index >= chapterStarts[buttonIndex] && index < (chapterStarts[buttonIndex + 1] ?? spaces.length));
    });
    document.querySelectorAll("#navItems button").forEach((button, buttonIndex) => button.classList.toggle("active", buttonIndex === index));
  }

  function renderMap() {
    const index = Math.round(current);
    const scaleX = (x) => 12 + x / coordinates.at(-1)[0] * 256;
    const scaleY = (y) => 42 + y / 12;
    map.innerHTML = `<small>${escapeHtml(spaces[index].title)}</small><svg viewBox="0 0 280 88" aria-label="Carte du parcours">${coordinates.slice(1).map((coordinate, itemIndex) => `<line x1="${scaleX(coordinates[itemIndex][0])}" y1="${scaleY(coordinates[itemIndex][1])}" x2="${scaleX(coordinate[0])}" y2="${scaleY(coordinate[1])}"></line>`).join("")}${coordinates.map((coordinate, coordinateIndex) => `<circle data-jump="${coordinateIndex}" cx="${scaleX(coordinate[0])}" cy="${scaleY(coordinate[1])}" r="${coordinateIndex === index ? 5 : 3}" class="${coordinateIndex === index ? "active" : ""}"><title>${escapeHtml(spaces[coordinateIndex].title)}</title></circle>`).join("")}</svg><small>${index} / ${spaces.length - 1}</small>`;
  }

  function tick() {
    if (linearMode) return;
    const easing = reducedMotion ? 1 : 0.1;
    current += (target - current) * easing;
    if (Math.abs(target - current) < 0.0001) current = target;
    const position = detailPanel ? { x: coordinates[detailOrigin][0], y: coordinates[detailOrigin][1] + 900 } : point(current);
    const index = Math.round(current);
    const desired = {
      x: position.x,
      y: position.y,
      scale: detailPanel ? Math.min((innerWidth - 80) / 1120, (innerHeight - 150) / 760, 1) : fit(index),
      tilt: detailPanel ? 0 : 4 + Math.sin(current * 0.8) * 2,
      yaw: detailPanel ? 0 : Math.sin(current * 0.65) * 2,
    };
    Object.keys(camera).forEach((key) => { camera[key] += (desired[key] - camera[key]) * easing; });
    world.style.transform = `rotateX(${camera.tilt}deg) rotateY(${camera.yaw}deg) scale(${camera.scale}) translate3d(${-camera.x}px, ${-camera.y}px, 0)`;
    spaceElements.forEach((element, elementIndex) => {
      const distance = Math.abs(elementIndex - current);
      const opacity = detailPanel ? 0 : Math.max(0, 1 - distance * 1.55);
      element.style.opacity = String(opacity);
      element.style.visibility = opacity < 0.02 ? "hidden" : "visible";
      element.inert = Boolean(detailPanel) || distance > 0.4;
    });
    document.body.classList.toggle("moving", performance.now() - lastMove < 450 && !detailPanel);
    updateNavigation(index);
    renderMap();
    requestAnimationFrame(tick);
  }

  function announce(index) {
    status.textContent = `${spaces[index].title}, étape ${index} sur ${spaces.length - 1}`;
  }

  function jump(index, shouldFocus = false) {
    const bounded = Math.max(0, Math.min(spaces.length - 1, index));
    if (detailPanel) closeDetail();
    target = bounded;
    lastMove = performance.now();
    announce(bounded);
    if (linearMode) {
      spaceElements[bounded].scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      current = bounded;
      updateNavigation(bounded);
    } else if (shouldFocus) {
      spaceElements[bounded].setAttribute("tabindex", "-1");
      setTimeout(() => spaceElements[bounded].focus({ preventScroll: true }), reducedMotion ? 0 : 450);
    }
  }

  function move(delta) {
    if (detailPanel || !nav.hidden) return;
    target = Math.max(0, Math.min(spaces.length - 1, target + delta));
    lastMove = performance.now();
  }

  function openDetail(key) {
    const [title, html] = detail(key);
    detailOrigin = Math.round(target);
    detailPanel = document.createElement("article");
    detailPanel.id = "detailPanel";
    detailPanel.className = "detail-panel";
    detailPanel.style.left = `${coordinates[detailOrigin][0]}px`;
    detailPanel.style.top = `${coordinates[detailOrigin][1] + 900}px`;
    detailPanel.innerHTML = `<p class="eyebrow">Approfondissement facultatif · lecture seule</p><h2 tabindex="-1">${escapeHtml(title)}</h2>${html}<footer>Fin de l’approfondissement. Reprenez le parcours pour continuer.</footer>`;
    world.append(detailPanel);
    back.hidden = false;
    document.body.classList.add("detail-open");
    detailPanel.querySelector("h2").focus({ preventScroll: true });
    detailPanel.querySelector("#answerSearch")?.addEventListener("input", (event) => {
      const search = event.target.value.toLocaleLowerCase("fr");
      detailPanel.querySelectorAll(".answer").forEach((answer) => {
        answer.hidden = !answer.textContent.toLocaleLowerCase("fr").includes(search);
      });
    });
  }

  function closeDetail() {
    if (!detailPanel) return;
    detailPanel.remove();
    detailPanel = null;
    back.hidden = true;
    document.body.classList.remove("detail-open");
    target = detailOrigin;
    spaceElements[detailOrigin].querySelector("[data-open]")?.focus({ preventScroll: true });
  }

  world.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open]");
    if (trigger) openDetail(trigger.dataset.open);
  });
  world.addEventListener("keydown", (event) => {
    const trigger = event.target.closest(".app-node[data-open]");
    if (trigger && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openDetail(trigger.dataset.open);
    }
  });
  back.addEventListener("click", closeDetail);

  const labInputs = [...document.querySelectorAll("[data-lab-value]")];
  function updateLab() {
    const values = labInputs.map((input) => Number(input.value));
    labInputs.forEach((input) => { input.nextElementSibling.value = input.value; });
    document.querySelector("#meanResult").textContent = format(values.reduce((sum, value) => sum + value, 0) / values.length);
    document.querySelector("#maxResult").textContent = String(Math.max(...values));
  }
  labInputs.forEach((input) => input.addEventListener("input", updateLab));
  updateLab();

  if (!linearMode) {
    viewport.addEventListener("wheel", (event) => {
      const verticalReadingArea = event.target.closest(".scenario-wall article, .chain-card, #detailPanel");
      if (detailPanel || verticalReadingArea || !nav.hidden || event.target.matches("input")) return;
      event.preventDefault();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      move(delta / 650);
    }, { passive: false });
    viewport.addEventListener("touchstart", (event) => {
      if (!detailPanel) touchStart = [event.touches[0].clientX, event.touches[0].clientY];
    }, { passive: true });
    viewport.addEventListener("touchmove", (event) => {
      if (!touchStart || detailPanel) return;
      const x = event.touches[0].clientX;
      const y = event.touches[0].clientY;
      move((Math.abs(x - touchStart[0]) > Math.abs(y - touchStart[1]) ? touchStart[0] - x : touchStart[1] - y) / 280);
      touchStart = [x, y];
      event.preventDefault();
    }, { passive: false });
    viewport.addEventListener("touchend", () => { touchStart = null; });
  } else {
    document.body.classList.add("linear-mode");
    spaceElements.forEach((element) => { element.inert = false; });
  }

  const menuButton = document.querySelector("#menuButton");
  function toggleMenu(open) {
    nav.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    if (open) document.querySelector("#closeMenu").focus();
    else menuButton.focus();
  }
  menuButton.addEventListener("click", () => toggleMenu(nav.hidden));
  document.querySelector("#closeMenu").addEventListener("click", () => toggleMenu(false));
  document.querySelector("#navItems").innerHTML = spaces.map((space, index) => `<button type="button" data-index="${index}"><span>${String(index).padStart(2, "0")}</span>${escapeHtml(space.title)}</button>`).join("");
  document.querySelector("#navItems").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-index]");
    if (button) {
      toggleMenu(false);
      jump(Number(button.dataset.index), true);
    }
  });
  document.querySelector("#chapterNav").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-go]");
    if (button) jump(Number(button.dataset.go), true);
  });
  document.querySelector("#startProject").addEventListener("click", () => jump(1, true));
  document.querySelector("#homeBrand").addEventListener("click", () => jump(0, true));
  document.querySelector("#prevStep").addEventListener("click", () => jump(Math.round(target) - 1, true));
  document.querySelector("#nextStep").addEventListener("click", () => jump(Math.round(target) + 1, true));
  document.querySelector("#mapToggle").addEventListener("click", () => {
    map.hidden = !map.hidden;
    document.querySelector("#mapToggle").setAttribute("aria-expanded", String(!map.hidden));
  });
  map.addEventListener("click", (event) => {
    if (event.target.dataset.jump != null) jump(Number(event.target.dataset.jump), true);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!nav.hidden) toggleMenu(false);
      else closeDetail();
      return;
    }
    if (linearMode || detailPanel || !nav.hidden || event.target.matches("input, summary")) return;
    if (["ArrowRight", "ArrowDown", "PageDown", "ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) {
      event.preventDefault();
      move(["ArrowRight", "ArrowDown", "PageDown"].includes(event.key) ? 0.75 : -0.75);
    }
  });

  const returnLinks = [document.querySelector("#documentationLink"), document.querySelector("#campaignLink")];
  returnLinks.forEach((link) => link.addEventListener("click", () => sessionStorage.setItem("orivane-return-step", String(Math.round(target)))));
  const savedStep = Number(sessionStorage.getItem("orivane-return-step"));
  sessionStorage.removeItem("orivane-return-step");
  if (Number.isFinite(savedStep)) target = Math.max(0, Math.min(spaces.length - 1, savedStep));

  updateNavigation(Math.round(target));
  renderMap();
  if (!linearMode) tick();
})();
