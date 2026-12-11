(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const tour = $('[data-product-tour]');
  if (tour) {
    const steps = [
      ['Vue d’ensemble', 'Les indicateurs résument le portefeuille, les évaluations actives et les actions en attente.'],
      ['Cartographie', 'La carte montre les applications et leurs dépendances. Cliquez sur un nœud ou un flux pour afficher son détail.'],
      ['Évaluations', 'Chaque évaluation regroupe son périmètre, ses participants, les questionnaires, les scénarios et la conclusion.'],
      ['Questionnaires', 'Les répondants peuvent sauvegarder leur progression et demander de l’aide sur une question.'],
      ['Documentation et aide', 'La documentation explique la méthode. Le bouton Aide permet de relancer ce guide à tout moment.'],
    ];
    let index = 0;
    const title = $('[data-tour-title]', tour), text = $('[data-tour-text]', tour);
    const count = $('[data-tour-count]', tour), progress = $('[data-tour-progress]', tour);
    const next = $('[data-tour-next]', tour);
    const render = () => {
      title.textContent = steps[index][0]; text.textContent = steps[index][1];
      count.textContent = `${index + 1} / ${steps.length}`;
      progress.style.width = `${((index + 1) / steps.length) * 100}%`;
      next.textContent = index === steps.length - 1 ? 'Terminer' : 'Suivant';
    };
    const open = () => { index = 0; render(); tour.hidden = false; tour.setAttribute('aria-hidden', 'false'); next.focus(); };
    const close = complete => { tour.hidden = true; tour.setAttribute('aria-hidden', 'true'); if (complete) localStorage.setItem('orivane-tour-complete', '1'); };
    $$('[data-tour-start]').forEach(button => button.addEventListener('click', open));
    $$('[data-tour-close],[data-tour-skip]', tour).forEach(button => button.addEventListener('click', () => close(true)));
    next.addEventListener('click', () => { if (index === steps.length - 1) close(true); else { index += 1; render(); } });
    if (!localStorage.getItem('orivane-tour-complete') && document.querySelector('.dashboard-page')) window.setTimeout(open, 450);
  }

  const detailPanel = $('.map-details');
  $$('[data-app-card]').forEach(button => button.addEventListener('click', () => {
    $$('.application-node').forEach(node => node.classList.toggle('selected', node === button));
    $$('.map-detail-card', detailPanel).forEach(card => card.hidden = card.id !== button.dataset.appCard);
    $('.map-detail-placeholder', detailPanel)?.setAttribute('hidden', '');
  }));

  const drawer = $('[data-interface-drawer]'), overlay = $('.drawer-overlay');
  const closeDrawer = () => { if (!drawer) return; drawer.hidden = true; drawer.setAttribute('aria-hidden', 'true'); overlay.hidden = true; };
  $$('[data-interface-detail]').forEach(button => button.addEventListener('click', () => {
    const fields = ['source','target','flow','data','process','criticality','frequency','dependency'];
    fields.forEach(field => { const target = drawer.querySelector(`[data-detail-${field}]`); if (target) target.textContent = button.dataset[field] || 'Non renseigné'; });
    drawer.hidden = false; drawer.setAttribute('aria-hidden', 'false'); overlay.hidden = false; $('[data-interface-close]', drawer).focus();
  }));
  $$('[data-interface-close]').forEach(button => button.addEventListener('click', closeDrawer));

  const applicationModal = $('[data-application-modal]');
  if (applicationModal) {
    const panels = $$('[data-home-app-panel]', applicationModal);
    let opener = null;
    const closeApplicationModal = () => {
      if (applicationModal.open) applicationModal.close();
    };
    $$('[data-home-app-open]').forEach(button => button.addEventListener('click', () => {
      const activePanel = panels.find(panel => panel.id === button.dataset.homeAppOpen);
      if (!activePanel) return;
      opener = button;
      panels.forEach(panel => { panel.hidden = panel !== activePanel; });
      applicationModal.setAttribute('aria-labelledby', activePanel.querySelector('h2').id);
      applicationModal.showModal();
    }));
    $$('[data-home-app-close]', applicationModal).forEach(button => button.addEventListener('click', closeApplicationModal));
    applicationModal.addEventListener('click', event => {
      if (event.target === applicationModal) closeApplicationModal();
    });
    applicationModal.addEventListener('close', () => {
      if (opener) opener.focus();
    });
  }

  const questionnaire = $('[data-questionnaire]');
  if (questionnaire) {
    const panels = $$('[data-section-panel]', questionnaire), buttons = $$('[data-section-target]', questionnaire);
    const previous = $('[data-section-prev]', questionnaire), nextButton = $('[data-section-next]', questionnaire);
    const current = $('[data-section-current]', questionnaire), total = $('[data-section-total]', questionnaire), last = $('#last-section', questionnaire);
    let active = 0;
    const show = value => {
      active = Math.max(0, Math.min(value, panels.length - 1));
      panels.forEach((panel, i) => { panel.hidden = i !== active; panel.classList.toggle('active', i === active); });
      buttons.forEach((button, i) => button.classList.toggle('active', i === active));
      previous.disabled = active === 0; nextButton.hidden = active === panels.length - 1;
      current.textContent = active; total.textContent = panels.length - 1;
      const key = panels[active].dataset.sectionPanel; if (/^\d+$/.test(key)) last.value = key;
      window.scrollTo({top: 0, behavior: 'smooth'});
    };
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
    previous.addEventListener('click', () => show(active - 1)); nextButton.addEventListener('click', () => show(active + 1));
    const start = buttons.findIndex(button => button.dataset.sectionTarget === questionnaire.dataset.startSection); show(start > 0 ? start : 0);
  }

  document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeDrawer(); if (tour && !tour.hidden) tour.hidden = true; } });
})();
