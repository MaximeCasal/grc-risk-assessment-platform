(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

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

  document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeDrawer(); } });
})();
