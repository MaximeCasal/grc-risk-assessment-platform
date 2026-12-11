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

  const lab = document.querySelector('[data-dilution-lab]');
  if (lab) {
    const high = lab.querySelector('[data-lab-high]'), count = lab.querySelector('[data-lab-count]'), low = lab.querySelector('[data-lab-low]');
    const render = () => {
      const highValue = Number(high.value), lowValue = Number(low.value), countValue = Number(count.value);
      const mean = (highValue + (lowValue * countValue)) / (countValue + 1);
      lab.querySelector('[data-lab-high-output]').textContent = highValue;
      lab.querySelector('[data-lab-count-output]').textContent = countValue;
      lab.querySelector('[data-lab-low-output]').textContent = lowValue;
      lab.querySelector('[data-lab-mean]').textContent = mean.toLocaleString('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
      lab.querySelector('[data-lab-max]').textContent = highValue.toLocaleString('fr-FR', {minimumFractionDigits: 1});
      lab.querySelector('[data-lab-mean-bar]').style.width = `${mean * 20}%`;
      lab.querySelector('[data-lab-max-bar]').style.width = `${highValue * 20}%`;
      lab.querySelector('[data-lab-reading]').textContent = `Avec ${countValue} valeur${countValue > 1 ? 's' : ''} à ${lowValue}, la moyenne passe à ${mean.toFixed(1).replace('.', ',')} tandis que le maximum reste à ${highValue}. Le choix dépend de ce que l’indicateur doit représenter.`;
    };
    [high, count, low].forEach(input => input.addEventListener('input', render));
    lab.querySelector('[data-lab-reset]').addEventListener('click', () => { high.value = 5; count.value = 4; low.value = 1; render(); });
    render();
  }

  const unknownLab = document.querySelector('[data-unknown-lab]');
  if (unknownLab) {
    const explanations = {zero:'Une valeur zéro est une réponse numérique connue. Elle contribue au calcul lorsqu’elle est applicable.',unknown:'Une réponse inconnue signale une information à obtenir. Elle est exclue du calcul numérique et dégrade la complétude.',na:'Une réponse non applicable est exclue du calcul et de son dénominateur, à condition que sa justification soit cohérente avec le périmètre.'};
    $$('[data-unknown-state]', unknownLab).forEach(button => button.addEventListener('click', () => {
      $$('[data-unknown-state]', unknownLab).forEach(item => item.classList.toggle('active', item === button));
      unknownLab.querySelector('[data-unknown-explanation]').textContent = explanations[button.dataset.unknownState];
    }));
  }
})();
