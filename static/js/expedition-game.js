(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Le cache retour/avant de Chrome restaure parfois le DOM avec le rideau
  // encore actif. Toute scène restaurée doit redevenir visible immédiatement.
  const revealScene = () => document.body.classList.remove('scene-leaving');
  revealScene();
  window.addEventListener('pageshow', revealScene);
  window.addEventListener('popstate', revealScene);

  document.querySelectorAll('a.scene-link').forEach(link => {
    link.addEventListener('click', event => {
      if (reducedMotion || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin) return;
      event.preventDefault();
      document.body.classList.add('scene-leaving');
      window.setTimeout(() => { window.location.assign(target.href); }, 360);
    });
  });

  const veil = document.querySelector('.drawer-veil');
  const closeDrawers = () => {
    document.querySelectorAll('.game-drawer.open').forEach(drawer => {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    });
    if (veil) veil.hidden = true;
    document.body.classList.remove('drawer-open');
  };
  document.querySelectorAll('[data-drawer-open]').forEach(button => button.addEventListener('click', () => {
    closeDrawers();
    const drawer = document.getElementById(`drawer-${button.dataset.drawerOpen}`);
    if (!drawer) return;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    if (veil) veil.hidden = false;
    document.body.classList.add('drawer-open');
    window.setTimeout(() => drawer.querySelector('button, a')?.focus(), 80);
  }));
  document.querySelectorAll('[data-drawer-close]').forEach(button => button.addEventListener('click', closeDrawers));

  document.querySelectorAll('[data-console-tab]').forEach(button => button.addEventListener('click', () => {
    const consoleRoot = button.closest('.briefing-console');
    consoleRoot.querySelectorAll('[data-console-tab]').forEach(item => item.classList.toggle('active', item === button));
    consoleRoot.querySelectorAll('[data-console-panel]').forEach(panel => {
      const active = panel.dataset.consolePanel === button.dataset.consoleTab;
      panel.hidden = !active;
      panel.classList.toggle('active', active);
    });
  }));

  const mission = document.querySelector('[data-mission-scene]');
  if (mission) {
    const steps = [...mission.querySelectorAll('[data-mission-step]')];
    const panels = [...mission.querySelectorAll('[data-mission-panel]')];
    const previous = mission.querySelector('[data-mission-prev]');
    const next = mission.querySelector('[data-mission-next]');
    const counter = mission.querySelector('[data-current-step]');
    let active = 1;
    const unlocked = steps.filter(step => !step.disabled).length;
    const show = value => {
      active = Math.max(1, Math.min(value, unlocked));
      steps.forEach((step, index) => step.classList.toggle('selected', index + 1 === active));
      panels.forEach((panel, index) => {
        const selected = index + 1 === active;
        panel.hidden = !selected;
        panel.classList.toggle('active', selected);
      });
      previous.disabled = active === 1;
      next.disabled = active === unlocked;
      counter.textContent = active;
    };
    steps.forEach((step, index) => step.addEventListener('click', () => show(index + 1)));
    previous.addEventListener('click', () => show(active - 1));
    next.addEventListener('click', () => show(active + 1));
    show(steps.findIndex(step => step.classList.contains('active')) + 1 || 1);
  }

  const fieldMission = document.querySelector('[data-field-mission]');
  if (fieldMission) {
    const rooms = [...fieldMission.querySelectorAll('[data-room]')];
    const markers = [...fieldMission.querySelectorAll('[data-room-target]')];
    const previous = fieldMission.querySelector('[data-room-prev]');
    const next = fieldMission.querySelector('[data-room-next]');
    const current = fieldMission.querySelector('[data-room-current]');
    const total = fieldMission.querySelector('[data-room-total]');
    const lastSection = fieldMission.querySelector('#last-section');
    let active = 0;
    const showRoom = index => {
      active = Math.max(0, Math.min(index, rooms.length - 1));
      rooms.forEach((room, roomIndex) => {
        const selected = roomIndex === active;
        room.hidden = !selected;
        room.classList.toggle('active', selected);
      });
      markers.forEach((marker, markerIndex) => {
        marker.classList.toggle('active', markerIndex === active);
        marker.classList.toggle('visited', markerIndex < active);
      });
      previous.disabled = active === 0;
      next.hidden = active === rooms.length - 1;
      current.textContent = active;
      total.textContent = Math.max(0, rooms.length - 1);
      const roomId = rooms[active].dataset.room;
      if (lastSection && /^\d+$/.test(roomId)) lastSection.value = roomId;
      document.querySelector('.room-stage')?.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    };
    markers.forEach((marker, index) => marker.addEventListener('click', () => showRoom(index)));
    previous.addEventListener('click', () => showRoom(active - 1));
    next.addEventListener('click', () => showRoom(active + 1));
    const start = markers.findIndex(marker => marker.dataset.roomTarget === fieldMission.dataset.startRoom);
    showRoom(start > 0 ? start : 0);
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeDrawers();
  });
})();
