(() => {
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const orgButtons = $$('[data-org-target]');
  const orgPanels = $$('[data-org-panel]');
  orgButtons.forEach(button => button.addEventListener('click', () => {
    orgButtons.forEach(item => item.classList.toggle('active', item === button));
    orgPanels.forEach(panel => { panel.hidden = panel.id !== button.dataset.orgTarget; });
  }));

  const guided = document.querySelector('[data-guided-case]');
  if (guided) {
    const panels = $$('[data-guided-panel]', guided), targets = $$('[data-guided-target]', guided);
    const previous = guided.querySelector('[data-guided-prev]'), next = guided.querySelector('[data-guided-next]');
    const current = guided.querySelector('[data-guided-current]'), progress = guided.querySelector('[data-guided-progress]');
    let active = 0;
    const show = index => {
      active = Math.max(0, Math.min(index, panels.length - 1));
      panels.forEach((panel, i) => { panel.hidden = i !== active; });
      targets.forEach((button, i) => button.classList.toggle('active', i === active));
      previous.disabled = active === 0;
      next.textContent = active === panels.length - 1 ? 'Explorer librement' : 'Étape suivante';
      current.textContent = String(active + 1);
      progress.style.width = `${((active + 1) / panels.length) * 100}%`;
      window.scrollTo({top: 0, behavior: 'smooth'});
    };
    targets.forEach(button => button.addEventListener('click', () => show(Number(button.dataset.guidedTarget))));
    previous.addEventListener('click', () => show(active - 1));
    next.addEventListener('click', () => active === panels.length - 1 ? window.location.assign('/cas-pratique/explorer/') : show(active + 1));
    show(0);
  }

  const search = document.querySelector('[data-public-answer-search]');
  if (search) search.addEventListener('input', () => {
    const term = search.value.trim().toLocaleLowerCase('fr');
    $$('[data-public-answer]').forEach(card => { card.hidden = Boolean(term) && !card.dataset.search.includes(term); });
  });
})();
