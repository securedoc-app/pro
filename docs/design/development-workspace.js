(() => {
  'use strict';

  const stageButtons = Array.from(document.querySelectorAll('.stage-link[data-stage]'));
  const panels = Array.from(document.querySelectorAll('[data-panel]'));
  const inspectorPanels = Array.from(document.querySelectorAll('[data-inspector]'));
  const themeToggle = document.getElementById('theme-toggle');
  const root = document.documentElement;
  const live = document.getElementById('live-region');
  const mobileAction = document.getElementById('mobile-action');
  const mobileHint = document.getElementById('mobile-hint');
  const publishModal = document.getElementById('publish-modal');
  const publishDestination = document.getElementById('publish-destination');
  const publishCatalogNote = document.getElementById('publish-catalog-note');
  const catalogCheckbox = document.querySelector('[data-panel="ship"] .check-row input[type="checkbox"]');
  const toast = document.getElementById('toast');
  const contextToggle = document.getElementById('context-toggle');
  const inspector = document.getElementById('inspector');
  const deleteModal = document.getElementById('delete-modal');
  const deleteInput = document.getElementById('delete-name');
  const deleteConfirm = document.getElementById('delete-confirm');
  const destinationValue = document.getElementById('destination-value');
  const destinationStatus = document.getElementById('destination-status');
  const destinationRow = document.getElementById('destination-row');
  const destinationNote = document.getElementById('destination-note');
  const publishNote = document.getElementById('publish-note');
  const inspectorVisibility = document.getElementById('inspector-visibility');
  const inspectorCatalog = document.getElementById('inspector-catalog');
  const shipStatus = document.getElementById('ship-status');
  const launchStatus = document.getElementById('launch-status');
  const preflightStatus = document.getElementById('preflight-status');
  const preflightPending = document.getElementById('preflight-pending');
  const versionStatus = document.getElementById('version-v3-status');
  const sealState = document.getElementById('seal-state');
  const overviewPublication = document.getElementById('overview-publication');
  const codeReadinessCopy = document.getElementById('code-readiness-copy');
  const overviewPublicationCopy = document.getElementById('overview-publication-copy');
  const overviewPublicationStatus = document.getElementById('overview-publication-status');
  const nextMoveTitle = document.getElementById('next-move-title');
  const nextMoveCopy = document.getElementById('next-move-copy');
  const nextMoveLink = document.getElementById('next-move-link');
  const healthCopy = document.getElementById('health-copy');
  const healthAction = document.getElementById('health-action');
  const overviewScore = document.getElementById('overview-score');
  const overviewProgress = document.getElementById('overview-progress');
  const healthScore = document.getElementById('health-score');
  const healthBar = document.getElementById('health-bar');
  const metaVersion = document.getElementById('meta-version');
  const shipStageState = document.getElementById('ship-stage-state');
  const overviewPrimary = document.getElementById('overview-primary');
  const railVersion = document.getElementById('rail-version');
  const shipLede = document.getElementById('ship-lede');
  const versionLabel = document.getElementById('version-label');
  const saveShip = document.getElementById('save-ship');
  const versionV3Label = document.getElementById('version-v3-label');
  const versionMain = document.getElementById('version-main');
  const publishOpen = document.getElementById('open-publish');
  let published = false;
  let currentVersion = 3;
  let currentProjectName = 'Inventario de taller';
  let lastDialogOpener = null;

  const STAGES = {
    overview: {
      hash: 'resumen',
      label: 'Resumen',
      title: 'Resumen',
      primary: 'Preparar entrega',
      hint: 'Solo queda configurar la entrega',
      mobile: 'ship',
    },
    plan: {
      hash: 'planificar',
      label: 'Planificar',
      title: 'Planificar',
      primary: 'Ir a Construir',
      hint: 'Definición y decisiones completas',
      mobile: 'build',
    },
    build: {
      hash: 'construir',
      label: 'Construir',
      title: 'Construir',
      primary: 'Preparar entrega',
      hint: 'Código y prueba superados',
      mobile: 'ship',
    },
    ship: {
      hash: 'entregar',
      label: 'Entregar',
      title: 'Entregar',
      primary: 'Publicar v3',
      hint: 'Nada se publica hasta confirmar',
      mobile: 'publish',
    },
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function activeDialog() {
    if (deleteModal && !deleteModal.classList.contains('d-none')) return deleteModal;
    if (publishModal && !publishModal.classList.contains('d-none')) return publishModal;
    return null;
  }

  function setBackgroundInert(on) {
    ['.topbar', '.workspace', '.mobile-context-toggle', '.mobile-dock'].forEach((selector) => {
      const el = document.querySelector(selector);
      if (!el) return;
      if (on) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    });
    document.body.classList.toggle('modal-open', on);
  }

  function modalFocusables(modal) {
    if (!modal) return [];
    return Array.from(modal.querySelectorAll('button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.getClientRects().length > 0);
  }

  function openDialog(modal, opener) {
    if (!modal) return;
    lastDialogOpener = opener || document.activeElement;
    modal.classList.remove('d-none');
    setBackgroundInert(true);
    setTimeout(() => {
      const items = modalFocusables(modal);
      (items[0] || modal).focus();
    }, 30);
  }

  function closeDialog(modal) {
    if (!modal) return;
    modal.classList.add('d-none');
    setBackgroundInert(false);
    if (lastDialogOpener && lastDialogOpener.isConnected && !lastDialogOpener.disabled) {
      lastDialogOpener.focus();
    } else {
      const heading = document.querySelector('[data-panel]:not(.d-none) h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus();
      }
    }
  }

  function stageFromHash() {
    const key = String(location.hash || '').replace(/^#/, '');
    return Object.keys(STAGES).find((name) => STAGES[name].hash === key) || 'overview';
  }

  function notify(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('d-none');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.add('d-none'), 3600);
  }

  function toastElement() {
    return toast;
  }

  function showStage(name, options = {}) {
    if (!STAGES[name]) name = 'overview';
    panels.forEach((panel) => panel.classList.toggle('d-none', panel.dataset.panel !== name));
    inspectorPanels.forEach((panel) => panel.classList.toggle('d-none', panel.dataset.inspector !== name));
    const skipLink = document.querySelector('.skip-link');
  skipLink?.addEventListener('click', (event) => {
    event.preventDefault();
    const main = document.getElementById('stage') || document.getElementById('home-main');
    if (main) {
      main.setAttribute('tabindex', '-1');
      main.focus();
    }
  });

  stageButtons.forEach((button) => {
      const active = button.dataset.stage === name;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });

    const meta = STAGES[name];
    if (mobileAction) {
      mobileAction.textContent = published && name === 'ship' ? 'Publicado' : (name === 'ship' ? `Publicar v${currentVersion}` : meta.primary);
      mobileAction.disabled = published && name === 'ship';
      mobileAction.dataset.action = meta.mobile;
      mobileAction.dataset.stage = name;
    }
    if (mobileHint) mobileHint.textContent = meta.hint;
    if (live) live.textContent = `Etapa ${meta.label} abierta.`;

    if (options.push !== false && location.hash !== `#${meta.hash}`) {
      history.pushState({ stage: name }, '', `#${meta.hash}`);
    }
    document.title = `SecureDoc · ${meta.label} · Prototipo Fase 0`;

    if (options.focus) {
      const panel = panels.find((item) => item.dataset.panel === name);
      const heading = panel && panel.querySelector('h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }

    if (options.scroll !== false) {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  }

  const skipLink = document.querySelector('.skip-link');
  skipLink?.addEventListener('click', (event) => {
    event.preventDefault();
    const main = document.getElementById('stage') || document.getElementById('home-main');
    if (main) {
      main.setAttribute('tabindex', '-1');
      main.focus();
    }
  });

  stageButtons.forEach((button) => {
    button.addEventListener('click', () => showStage(button.dataset.stage, { push: true, focus: true }));
  });

  document.querySelectorAll('[data-jump]').forEach((button) => {
    button.addEventListener('click', () => showStage(button.dataset.jump, { push: true, focus: true }));
  });

  // La etapa vive en la URL: recarga, atrás/adelante y enlaces profundos.
  window.addEventListener('popstate', () => showStage(stageFromHash(), { push: false }));
  window.addEventListener('hashchange', () => showStage(stageFromHash(), { push: false }));
  const projectKey = new URLSearchParams(location.search).get('project') || 'inventario';
  const PROJECTS = {
    inventario: {
      name: 'Inventario de taller', code: 'SD-APP-042', version: 3, status: 'Borrador', published: false,
      summary: 'Control de stock, ubicaciones y movimientos para un taller pequeño.',
      brief: 'Controlar entradas y salidas del taller sin depender de hojas sueltas. Necesito saber qué hay, dónde está y quién lo movió.',
      short: 'Inventario', initials: 'IT', context: 'Taller · datos de prueba', slug: 'inventario-taller',
      labels: ['Entradas', 'Salidas', 'Stock'], kpis: ['24', '18', '126'],
      decisions: [['Stock', 'Por ubicación'], ['Movimientos', 'Con responsable'], ['Permisos', 'Solo tú']], entities: 4, screens: 5,
    },
    proveedores: {
      name: 'Catálogo de proveedores', code: 'SD-APP-039', version: 2, status: 'Publicado', published: true,
      summary: 'Contactos, categorías y condiciones comerciales en un solo expediente.',
      brief: 'Reunir proveedores, categorías y condiciones de compra para dejar de buscar datos en correos y hojas sueltas.',
      short: 'Proveedores', initials: 'CP', context: 'Compras · datos de prueba', slug: 'catalogo-proveedores',
      labels: ['Proveedores', 'Categorías', 'Activos'], kpis: ['42', '12', '8'],
      decisions: [['Proveedores', 'Con categoría'], ['Condiciones', 'Con vigencia'], ['Permisos', 'Solo tú']], entities: 3, screens: 4,
    },
    ruta: {
      name: 'Ruta de reparto', code: 'SD-APP-036', version: 1, status: 'Borrador', published: false,
      summary: 'Planificación diaria de entregas y paradas.',
      brief: 'Organizar las paradas del día y saber qué pedidos van en cada tramo de la ruta.',
      short: 'Ruta', initials: 'RT', context: 'Reparto · datos de prueba', slug: 'ruta-reparto',
      labels: ['Paradas', 'Entregas', 'Pendientes'], kpis: ['18', '6', '4'],
      decisions: [['Paradas', 'Por tramo'], ['Entregas', 'Con responsable'], ['Permisos', 'Solo tú']], entities: 3, screens: 4,
    },
  };
  const project = PROJECTS[projectKey] || PROJECTS.inventario;
  currentVersion = project.version;
  currentProjectName = project.name;
  let storedPublished = false;
  let storedDestination = 'self';
  try {
    storedPublished = localStorage.getItem(`sd-proto-published:${projectKey}`) === '1';
    storedDestination = localStorage.getItem(`sd-proto-destination:${projectKey}`) || 'self';
  } catch (error) { /* sin almacenamiento */ }
  published = !!project.published || storedPublished;
  if (storedDestination === 'catalog' && catalogCheckbox) catalogCheckbox.checked = true;
  document.querySelectorAll('[data-bind="name"]').forEach((el) => {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.value = project.name;
    else el.textContent = project.name;
  });
  document.querySelectorAll('[data-bind="code"]').forEach((el) => { el.textContent = `· ${project.code}`; });
  document.querySelectorAll('[data-bind="brief"]').forEach((el) => {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.value = project.brief;
    else el.textContent = project.brief;
  });
  document.querySelectorAll('[data-bind="summary"]').forEach((el) => { el.textContent = project.summary; });
  const projectCode = document.getElementById('project-code');
  if (projectCode) projectCode.textContent = `${project.code} · ${project.status}`;
  const metaCode = document.getElementById('meta-code');
  if (metaCode) metaCode.textContent = project.code;
  const metaVersionLabel = document.getElementById('meta-version');
  if (metaVersionLabel) metaVersionLabel.textContent = `${project.version} · ${project.status.toLowerCase()}`;
  const railVersionLabel = document.getElementById('rail-version');
  if (railVersionLabel) railVersionLabel.textContent = `v${project.version} · ${project.status.toLowerCase()}`;
  const versionSmall = document.getElementById('version-small');
  if (versionSmall) versionSmall.textContent = `${project.version} · ${project.slug}`;
  const publishVersion = document.getElementById('publish-version');
  if (publishVersion) publishVersion.textContent = project.version;
  if (publishOpen) publishOpen.textContent = `Publicar v${project.version}`;
  const previewName = document.getElementById('preview-name');
  if (previewName) previewName.textContent = project.short;
  const previewContext = document.getElementById('preview-context');
  if (previewContext) previewContext.textContent = project.context;
  const previewInitials = document.getElementById('preview-initials');
  if (previewInitials) previewInitials.textContent = project.initials;
  const previewUrl = document.getElementById('preview-url');
  if (previewUrl) previewUrl.textContent = project.slug;
  for (let i = 0; i < 3; i += 1) {
    const label = document.getElementById(`kpi-${i + 1}-label`);
    const value = document.getElementById(`kpi-${i + 1}-value`);
    if (label) label.textContent = project.labels[i];
    if (value) value.textContent = project.kpis[i];
  }
  for (let i = 0; i < 3; i += 1) {
    const label = document.getElementById(`decision-${i + 1}-label`);
    const value = document.getElementById(`decision-${i + 1}-value`);
    if (label) label.textContent = project.decisions[i][0];
    if (value) value.textContent = project.decisions[i][1];
  }
  const decisionScreens = document.getElementById('decision-4-value');
  if (decisionScreens) decisionScreens.textContent = project.screens;
  const entityCount = document.getElementById('plan-entity-count');
  const screenCount = document.getElementById('plan-screen-count');
  if (entityCount) entityCount.textContent = project.entities;
  if (screenCount) screenCount.textContent = project.screens;
  const buildLede = document.getElementById('build-lede');
  if (buildLede) buildLede.textContent = `El código y su prueba, juntos. La versión ${project.version} está lista para preparar la entrega.`;
  document.querySelector('.project-select')?.addEventListener('click', () => { location.href = 'development-home.html'; });

  const initialStage = stageFromHash();
  showStage(initialStage, { push: false, scroll: false });
  if (published) markPublished(true);
  if (!location.hash) history.replaceState({ stage: initialStage }, '', `#${STAGES[initialStage].hash}`);

  // Tema persistente y preferencia del sistema.
  function applyTheme(mode) {
    root.setAttribute('data-theme', mode);
    if (themeToggle) {
      const icon = themeToggle.querySelector('i');
      if (icon) icon.className = mode === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars';
      themeToggle.setAttribute('aria-label', mode === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
      themeToggle.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
    }
    try { localStorage.setItem('sd-proto-theme', mode); } catch (error) { /* sin almacenamiento */ }
  }

  let storedTheme = null;
  try { storedTheme = localStorage.getItem('sd-proto-theme'); } catch (error) { /* sin almacenamiento */ }
  applyTheme(storedTheme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }

  if (contextToggle && inspector) {
    contextToggle.addEventListener('click', () => {
      const open = inspector.classList.toggle('is-open');
      contextToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      contextToggle.firstChild.textContent = open ? 'Ocultar contexto y vista previa ' : 'Ver contexto y vista previa ';
    });
  }

  function destination() {
    return catalogCheckbox && catalogCheckbox.checked ? 'catalog' : 'self';
  }

  function destinationLabel() {
    return destination() === 'catalog' ? 'Catálogo SecureDoc' : 'Solo tu cuenta';
  }

  function syncDestination() {
    const catalog = destination() === 'catalog';
    if (published) {
      if (destinationValue) destinationValue.textContent = `${destinationLabel()} · confirmado`;
      if (destinationStatus) {
        destinationStatus.className = 'status-pill success';
        destinationStatus.textContent = 'Confirmado';
      }
    } else {
      if (destinationValue) destinationValue.textContent = `${destinationLabel()} · sin confirmar`;
      if (destinationStatus) {
        destinationStatus.className = 'status-pill warning';
        destinationStatus.textContent = 'Sin confirmar';
      }
    }
    if (inspectorVisibility) inspectorVisibility.textContent = catalog ? 'Catálogo' : 'Solo tú';
    if (inspectorCatalog) inspectorCatalog.textContent = catalog ? 'Sí' : 'No';
    if (publishDestination) publishDestination.textContent = destinationLabel();
    if (publishCatalogNote) {
      publishCatalogNote.textContent = catalog
        ? 'Visible para la comunidad. Podrás retirarla más adelante.'
        : 'No se comparte en el catálogo.';
    }
  }

  function openPublish() {
    if (!publishModal || published) return;
    syncDestination();
    openDialog(publishModal, publishOpen);
  }

  function closePublish() {
    closeDialog(publishModal);
  }

  function markPublished(silent) {
    published = true;
    const catalog = destination() === 'catalog';
    syncDestination();
    if (shipStatus) {
      shipStatus.className = 'status-pill success';
      shipStatus.textContent = `Publicado v${currentVersion}`;
    }
    if (launchStatus) {
      launchStatus.className = 'status-pill success';
      launchStatus.textContent = 'Publicado';
    }
    if (preflightStatus) {
      preflightStatus.className = 'status-pill success';
      preflightStatus.textContent = 'Completo';
    }
    if (preflightPending) {
      preflightPending.className = '';
      const icon = preflightPending.querySelector('i');
      const text = preflightPending.querySelector('span');
      if (icon) icon.className = 'bi bi-check2';
      if (text) text.textContent = 'Publicación confirmada';
    }
    if (versionStatus) {
      versionStatus.className = 'status-pill success';
      versionStatus.textContent = 'Publicada';
    }
    if (destinationRow) {
      const icon = destinationRow.querySelector('i');
      if (icon) icon.className = 'bi bi-check2';
    }
    if (destinationNote) destinationNote.textContent = catalog
      ? 'Versión publicada en el catálogo SecureDoc.'
      : 'Versión publicada solo en tu cuenta.';
    if (publishNote) {
      const text = publishNote.querySelector('span');
      if (text) text.textContent = 'Versión publicada. El borrador anterior permanece intacto.';
    }
    if (sealState) sealState.textContent = 'PUBLICADO';
    const seal = document.getElementById('seal');
    if (seal) seal.setAttribute('aria-label', `Versión ${currentVersion} publicada`);
    if (publishOpen) {
      publishOpen.textContent = 'Publicado';
      publishOpen.disabled = true;
    }
    if (mobileAction) {
      mobileAction.textContent = 'Publicado';
      mobileAction.disabled = true;
    }
    if (overviewPublication) {
      overviewPublication.classList.add('done');
      const icon = overviewPublication.querySelector('i');
      if (icon) icon.className = 'bi bi-check2';
    }
    if (overviewPublicationCopy) overviewPublicationCopy.textContent = `Versión ${currentVersion} publicada correctamente`;
    if (overviewPublicationStatus) {
      overviewPublicationStatus.className = 'status-pill success';
      overviewPublicationStatus.textContent = 'Publicado';
    }
    if (nextMoveTitle) nextMoveTitle.textContent = 'Entrega completada';
    if (nextMoveCopy) nextMoveCopy.textContent = `La versión ${currentVersion} ya está publicada en ${catalog ? 'el catálogo' : 'tu cuenta'}. Puedes abrirla o preparar una versión nueva.`;
    if (nextMoveLink) nextMoveLink.textContent = 'Ver publicación';
    if (healthCopy) healthCopy.textContent = 'El expediente está completo y publicado. No hay bloqueos pendientes.';
    if (healthAction) healthAction.textContent = 'Ver publicación';
    if (catalogCheckbox) catalogCheckbox.disabled = true;
    if (overviewScore) overviewScore.textContent = '5/5';
    if (overviewProgress) overviewProgress.style.width = '100%';
    if (healthScore) healthScore.textContent = '100%';
    if (healthBar) healthBar.style.width = '100%';
    if (metaVersion) metaVersion.textContent = `${currentVersion} · publicada`;
    if (shipStageState) {
      shipStageState.className = 'stage-state';
      shipStageState.textContent = '✓';
    }
    if (overviewPrimary) {
      overviewPrimary.textContent = 'Ver publicación';
      overviewPrimary.disabled = false;
    }
    if (railVersion) railVersion.textContent = `v${currentVersion} · publicada`;
    if (shipLede) shipLede.textContent = `Versión ${currentVersion} publicada en ${catalog ? 'el catálogo SecureDoc' : 'tu cuenta'}. El borrador anterior sigue intacto.`;
    if (versionLabel) versionLabel.textContent = 'Versión publicada';
    if (saveShip) saveShip.disabled = true;
    document.querySelectorAll('[data-ship-change]').forEach((button) => { button.disabled = true; });
    if (versionV3Label) versionV3Label.textContent = 'publicada';
    if (codeReadinessCopy) codeReadinessCopy.textContent = `Versión ${currentVersion} guardada`;
    if (versionMain) versionMain.textContent = `v${currentVersion}`;
    if (shipStatus) {
      shipStatus.setAttribute('tabindex', '-1');
      shipStatus.focus({ preventScroll: true });
    }
    try { localStorage.setItem(`sd-proto-published:${projectKey}`, '1'); localStorage.setItem(`sd-proto-destination:${projectKey}`, catalog ? 'catalog' : 'self'); } catch (error) { /* sin almacenamiento */ }
    if (!silent) notify(`v${currentVersion} publicada en ${catalog ? 'el catálogo' : 'tu cuenta'}.`);
  }

  publishOpen?.addEventListener('click', () => { if (!published) openPublish(); });
  catalogCheckbox?.addEventListener('change', syncDestination);
  syncDestination();
  document.getElementById('publish-cancel')?.addEventListener('click', closePublish);
  publishModal?.addEventListener('click', (event) => {
    if (event.target === publishModal) closePublish();
  });
  document.getElementById('publish-confirm')?.addEventListener('click', () => {
    closePublish();
    markPublished();
  });

  document.getElementById('preview-open')?.addEventListener('click', () => {
    notify('En la app real, esto abre la vista previa en una pestaña segura.');
  });

  function syncDelete() {
    if (!deleteConfirm || !deleteInput) return;
    deleteConfirm.disabled = deleteInput.value.trim() !== currentProjectName;
  }
  function openDelete() {
    if (!deleteModal) return;
    openDialog(deleteModal, document.getElementById('open-delete'));
    if (deleteInput) deleteInput.value = '';
    syncDelete();
  }
  function closeDelete() {
    closeDialog(deleteModal);
  }
  document.getElementById('open-delete')?.addEventListener('click', openDelete);
  deleteInput?.addEventListener('input', syncDelete);
  document.getElementById('delete-cancel')?.addEventListener('click', closeDelete);
  deleteModal?.addEventListener('click', (event) => {
    if (event.target === deleteModal) closeDelete();
  });
  deleteConfirm?.addEventListener('click', () => {
    closeDelete();
    notify('Eliminación simulada. En la app real se pediría confirmación al servidor.');
  });

  function runMobileAction() {
    const action = mobileAction?.dataset.action;
    if (action === 'publish') {
      openPublish();
      return;
    }
    showStage(action === 'build' ? 'build' : 'ship', { push: true, focus: true });
  }
  mobileAction?.addEventListener('click', runMobileAction);

  document.addEventListener('keydown', (event) => {
    const modal = activeDialog();
    if (!modal) return;
    if (event.key === 'Escape') {
      if (modal === deleteModal) closeDelete();
      else closePublish();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = modalFocusables(modal);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });
})();
