(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const views = $$('[data-view-panel]');
  const navItems = $$('.rail-item');
  const crumb = $('#crumb-current');
  const labels = { home: 'ESTUDIO', apps: 'APPS', docs: 'DOCUMENTOS', catalog: 'CATÁLOGO', activity: 'ACTIVIDAD', settings: 'CONFIGURACIÓN', app: 'INVENTARIO DE TALLER' };
  let currentView = 'home';
  let step = 1;

  function renderTimeline(name, version) {
    const timeline = $('#app-timeline');
    if (!timeline) return;
    const n = parseInt(String(version || '').replace(/\D/g, ''), 10);
    if (!n) {
      timeline.innerHTML = '<li class="timeline-empty"><span class="timeline-marker"></span><div class="timeline-date">SIN RELEASE</div><div class="timeline-body"><strong>Borrador</strong><p>Esta app todavía no tiene una versión publicada. El primer cambio debe partir de un borrador explícito.</p><span class="status status-neutral"><span></span>Sin release</span></div></li>';
      return;
    }
    const rows = [n, n - 1, n - 2].filter((v) => v > 0);
    timeline.innerHTML = rows.map((v, index) => `
      <li class="${index === 0 ? 'is-current' : ''}">
        <span class="timeline-marker"></span>
        <div class="timeline-date">${index === 0 ? '08 DIC · 18:40' : index === 1 ? '01 DIC · 12:10' : '22 NOV · 09:05'}</div>
        <div class="timeline-body"><strong>v${v}</strong><span class="mono">${name === 'Inventario de taller' ? ['8f2c1a7','7d1b9c2','3a90ee1'][index] : ['b2c3d4e','c3d4e5f','d4e5f6a'][index]}</span><p>${index === 0 ? 'Release publicada de ' + name + '.' : index === 1 ? 'Versión anterior de ' + name + '.' : 'Primera versión de ' + name + '.'}</p><span class="status ${index === 0 ? 'status-sage' : 'status-neutral'}"><span></span>${index === 0 ? 'Producción' : 'Archivada'}</span></div>
      </li>`).join('');
  }

  function renderVersions(name, version) {
    const table = $('#app-release-table');
    if (!table) return;
    const n = parseInt(String(version || '').replace(/\D/g, ''), 10);
    if (!n) {
      table.innerHTML = '<div><span>—</span><span>sin tag</span><span>borrador</span><span class="status status-neutral"><span></span>Sin release</span></div>';
      return;
    }
    const dates = ['08 dic 2026', '01 dic 2026', '22 nov 2026'];
    const hashes = name === 'Ruta de reparto' ? ['b2c3d4e', 'c3d4e5f', 'd4e5f6a'] : ['8f2c1a7', '7d1b9c2', '3a90ee1'];
    table.innerHTML = [n, n - 1, n - 2].filter((v) => v > 0).map((v, i) => `<div><span>v${v}</span><span>${hashes[i]}</span><span>${dates[i] || '—'}</span><span class="status ${i === 0 ? 'status-sage' : 'status-neutral'}"><span></span>${i === 0 ? 'Producción' : 'Archivada'}</span></div>`).join('');
  }

  function selectApp(row) {
    if (!row || !row.dataset.appName) return;
    const title = $('#app-title');
    const sub = $('.app-hero-copy .muted');
    const eyebrow = $('.app-hero-copy .eyebrow');
    const release = $('.app-hero-meta > div:nth-child(1) strong');
    const releaseSmall = $('.app-hero-meta > div:nth-child(1) small');
    const spec = $('.app-hero-meta > div:nth-child(2) strong');
    const status = $('.app-hero-meta > div:nth-child(3) strong');
    if (title) title.textContent = row.dataset.appName;
    if (sub) sub.textContent = row.dataset.appSub || '';
    if (eyebrow) eyebrow.textContent = 'APP ' + (row.dataset.appStatus || '').toUpperCase() + ' · SCHEMA ' + (row.dataset.appSchema || '—');
    if (release) release.textContent = row.dataset.appVersion || '—';
    if (releaseSmall) releaseSmall.textContent = row.dataset.appVersion === 'Sin release' ? 'sin tag' : (row.dataset.appName === 'Ruta de reparto' ? 'b2c3d4e' : '8f2c1a7');
    if (spec) spec.textContent = row.dataset.appVersion === 'Sin release' ? 'borrador' : '3 entidades';
    if (status) { status.textContent = row.dataset.appVersion === 'Sin release' ? 'Sin datos' : 'Compatibles'; status.classList.toggle('sage-text', row.dataset.appVersion !== 'Sin release'); }
    renderTimeline(row.dataset.appName, row.dataset.appVersion);
    renderVersions(row.dataset.appName, row.dataset.appVersion);
    const schema = document.getElementById('app-data-schema');
    const docs = document.getElementById('app-data-docs');
    if (schema) schema.textContent = row.dataset.appSchema || '—';
    if (docs) docs.textContent = row.dataset.appVersion === 'Sin release' ? '—' : (row.dataset.appName === 'Ruta de reparto' ? '842' : '1.284');
    labels.app = row.dataset.appName.toUpperCase();
    crumb.textContent = labels.app;
    ['definition', 'changes', 'publish'].forEach((name) => {
      const tab = $(`.tabs [data-app-tab="${name}"]`);
      if (!tab) return;
      const disabled = row.dataset.appName !== 'Inventario de taller';
      tab.disabled = disabled;
      tab.classList.toggle('is-disabled', disabled);
      tab.setAttribute('aria-disabled', String(disabled));
    });
    const active = $('.tabs .tab.is-active');
    if (active && active.disabled) {
      const overview = $('.tabs [data-app-tab="overview"]');
      if (overview) activateTab(overview, false);
    }
  }

  function showView(name, push) {
    if (name === 'app') name = 'app';
    const target = $(`[data-view-panel="${name}"]`);
    if (!target) return;
    currentView = name;
    views.forEach((view) => {
      const active = view.dataset.viewPanel === name;
      view.hidden = !active;
      view.classList.toggle('is-visible', active);
    });
    const navName = name === 'app' ? 'apps' : name;
    navItems.forEach((item) => item.classList.toggle('is-active', item.dataset.view === navName));
    if (crumb) crumb.textContent = labels[name] || name.toUpperCase();
    document.body.classList.remove('nav-open');
    document.body.classList.remove('mobile-nav-locked', 'mobile-search-open');
    if (typeof setMobileNav === 'function' && mobileQuery.matches) setMobileNav(false);
    const menu = $('.mobile-menu');
    if (menu) menu.setAttribute('aria-expanded', 'false');
    if (push !== false) { try { history.pushState({ view: name }, '', '#' + name); } catch (e) { /* file:// */ } }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const heading = target.querySelector('h1, h2');
    if (heading) heading.setAttribute('tabindex', '-1');
  }

  $$('.app-row[data-app-name]').forEach((row) => row.addEventListener('click', () => selectApp(row)));

  $$('[data-view]').forEach((el) => {
    el.addEventListener('click', (event) => {
      if (el.closest('#change-modal')) return;
      event.preventDefault();
      showView(el.dataset.view);
    });
  });

  const menu = $('.mobile-menu');
  const rail = $('.rail');
  const mobileQuery = window.matchMedia('(max-width: 760px)');
  function setMobileNav(open, moveFocus) {
    if (!rail || !menu) return;
    document.body.classList.toggle('nav-open', open);
    document.body.classList.toggle('mobile-nav-locked', open && mobileQuery.matches);
    menu.setAttribute('aria-expanded', String(open));
    if (mobileQuery.matches) {
      rail.inert = !open;
      rail.setAttribute('aria-hidden', String(!open));
    } else {
      rail.inert = false;
      rail.removeAttribute('aria-hidden');
    }
    if (moveFocus) {
      if (open) {
        const first = rail.querySelector('.rail-item');
        if (first) first.focus();
      } else menu.focus();
    }
  }
  if (menu) menu.addEventListener('click', () => setMobileNav(!document.body.classList.contains('nav-open'), true));
  const railClose = $('#rail-close');
  if (railClose) railClose.addEventListener('click', () => setMobileNav(false, true));
  function syncMobileNav() {
    if (!mobileQuery.matches) { document.body.classList.remove('nav-open', 'mobile-nav-locked'); if (rail) { rail.inert = false; rail.removeAttribute('aria-hidden'); } }
    else if (!document.body.classList.contains('nav-open')) { rail.inert = true; rail.setAttribute('aria-hidden', 'true'); }
  }
  mobileQuery.addEventListener('change', syncMobileNav);
  syncMobileNav();
  document.addEventListener('click', (event) => {
    if (document.body.classList.contains('nav-open') && !event.target.closest('.rail') && !event.target.closest('.mobile-menu')) setMobileNav(false);
  });

  const tabButtons = $$('.tabs [data-app-tab]');
  function activateTab(tab, focus) {
    const name = tab.dataset.appTab;
    tabButtons.forEach((other) => {
      const active = other === tab;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-selected', String(active));
      other.tabIndex = active ? 0 : -1;
    });
    $$('[data-tab-panel]').forEach((panel) => {
      const active = panel.dataset.tabPanel === name;
      panel.hidden = !active;
      panel.classList.toggle('is-visible', active);
    });
    if (focus) tab.focus();
  }
  $$('[data-app-tab]').forEach((trigger) => {
    if (trigger.closest('.tabs')) return;
    trigger.addEventListener('click', () => {
      const target = $(`.tabs [data-app-tab="${trigger.dataset.appTab}"]`);
      if (target) activateTab(target, false);
    });
  });

  tabButtons.forEach((tab, index) => {
    tab.tabIndex = tab.classList.contains('is-active') ? 0 : -1;
    tab.addEventListener('click', () => activateTab(tab, false));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      let nextIndex = index;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabButtons.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabButtons.length) % tabButtons.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabButtons.length - 1;
      activateTab(tabButtons[nextIndex], true);
    });
  });

  /* Tema de prototipo */
  const themeToggle = $('#theme-toggle');
  const themeKey = 'sd.structural.theme';
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    document.body.dataset.sdTheme = theme === 'night' ? 'dark' : 'light';
    document.documentElement.style.colorScheme = theme === 'night' ? 'dark' : 'light';
    if (themeToggle) themeToggle.setAttribute('aria-label', theme === 'night' ? 'Usar tema papel' : 'Usar tema noche');
    try { localStorage.setItem(themeKey, theme); } catch (e) { /* nada */ }
  }
  let savedTheme = 'paper';
  try { savedTheme = localStorage.getItem(themeKey) || 'paper'; } catch (e) { /* nada */ }
  applyTheme(savedTheme === 'night' ? 'night' : 'paper');
  if (themeToggle) themeToggle.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'night' ? 'paper' : 'night');
  });

  /* Estados de prototipo */
  const stateSelect = $('#state-select');
  const stateBanner = $('#state-banner');
  const stateCopy = $('#state-copy');
  const stateTitle = $('#state-title');
  const states = {
    normal: null,
    'github-down': ['GitHub no disponible', 'Mostrando el último snapshot firmado de v5. Las escrituras están en pausa.'],
    stale: ['Baseline desactualizado', 'La release v6 se publicó desde otra sesión. Este cambio debe rebasarse antes de continuar.'],
    migration: ['Migración requerida', 'Schema 3 → 4. La publicación espera una migración aprobada y un backup verificado.'],
    conflict: ['Conflicto de revisión', 'Otra sesión publicó v6. El lock de esta app está vencido; recarga el expediente.'],
    'no-releases': ['Sin releases', 'La app todavía no tiene un release; el cambio debe partir de un borrador explícito.'],
    incompatible: ['Datos incompatibles', 'Los datos locales no cumplen el schema del release. No se puede publicar sin migración o restore.'],
    'rollback-data': ['Rollback de datos', 'Restaurar datos exige ventana de freeze y backup verificado; el rollback de código no es suficiente.'],
    'no-workspace': ['Sin workspace', 'La GitHub App no está instalada. Puedes leer el último snapshot, pero no escribir.'],
  };
  function setState(name) {
    const state = states[name] || null;
    document.body.dataset.state = name;
    if (!state) { stateBanner.hidden = true; return; }
    stateTitle.textContent = state[0];
    stateCopy.textContent = state[1];
    stateBanner.hidden = false;
  }
  const stateSelectMobile = $('#state-select-mobile');
  function chooseState(name) {
    setState(name);
    if (stateSelect) stateSelect.value = name;
    if (stateSelectMobile) stateSelectMobile.value = name;
  }
  if (stateSelect) stateSelect.addEventListener('change', () => chooseState(stateSelect.value));
  if (stateSelectMobile) stateSelectMobile.addEventListener('change', () => chooseState(stateSelectMobile.value));
  $$('[data-clear-state]').forEach((button) => button.addEventListener('click', () => {
    chooseState('normal');
  }));
  setState('normal');

  /* Búsqueda global */
  const search = $('#global-search');
  const searchPop = $('#search-pop');
  const searchResults = $('#search-results');
  const searchEmpty = $('#search-empty');
  const searchCount = $('#search-count');
  function searchIndex() {
    const items = [];
    $$('.app-row').forEach((row) => {
      const title = row.querySelector('.app-main strong');
      if (title) items.push({ kind: 'APP', text: title.textContent, meta: row.querySelector('.app-main span')?.textContent || '', view: 'app', node: row });
    });
    $$('.doc-line').forEach((row) => {
      const title = row.querySelector('div strong') || row.querySelector('strong');
      if (title) items.push({ kind: 'DOC', text: title.textContent, meta: row.textContent.trim(), view: 'docs', node: row });
    });
    $$('.change-row').forEach((row) => {
      const title = row.querySelector('h3');
      if (title) items.push({ kind: 'CAMBIO', text: title.textContent, meta: 'cambio en curso', view: 'app', node: row, change: true });
    });
    $$('.catalog-item').forEach((row) => {
      const title = row.querySelector('h3');
      if (title) items.push({ kind: 'CATÁLOGO', text: title.textContent, meta: 'release pública', view: 'catalog', node: row });
    });
    return items;
  }
  const allSearchItems = searchIndex();
  function closeSearch() {
    searchPop.hidden = true;
    if (search) search.value = '';
  }
  function renderSearch() {
    if (!search) return;
    const q = search.value.trim().toLowerCase();
    if (!q) { searchPop.hidden = true; return; }
    const hits = allSearchItems.filter((item) => (item.text + ' ' + item.meta).toLowerCase().includes(q)).slice(0, 7);
    searchResults.replaceChildren();
    searchCount.textContent = hits.length + ' de ' + allSearchItems.length;
    searchEmpty.hidden = hits.length > 0;
    hits.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.innerHTML = `<span class="search-kind">${item.kind}</span><span><strong>${item.text}</strong><small>${item.meta.slice(0, 80)}</small></span><span>↗</span>`;
      button.addEventListener('click', () => {
        closeSearch();
        if (item.change) openChange('existing');
        else {
          if (item.node && item.node.matches('.app-row')) selectApp(item.node);
          showView(item.view);
        }
      });
      searchResults.append(button);
    });
    if (!hits.length) {
      const empty = document.createElement('p');
      empty.className = 'micro';
      empty.textContent = 'Sin resultados para «' + search.value.trim() + '».';
      searchResults.append(empty);
    }
    searchPop.hidden = false;
  }
  const mobileSearchToggle = $('#mobile-search-toggle');
  if (mobileSearchToggle) mobileSearchToggle.addEventListener('click', () => {
    const open = document.body.classList.toggle('mobile-search-open');
    mobileSearchToggle.setAttribute('aria-label', open ? 'Cerrar búsqueda' : 'Abrir búsqueda');
    if (open) setTimeout(() => search && search.focus(), 50);
  });
  if (search) {
    search.addEventListener('input', renderSearch);
    search.addEventListener('blur', () => setTimeout(() => { if (!search.value.trim()) document.body.classList.remove('mobile-search-open'); }, 150));
    search.addEventListener('focus', renderSearch);
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') { closeSearch(); search.blur(); }
    });
  }
  document.addEventListener('click', (event) => {
    if (searchPop && !searchPop.hidden && !event.target.closest('#search-pop') && !event.target.closest('.command')) closeSearch();
  });

  /* Acciones de prototipo */
  $$('[data-toast]').forEach((button) => button.addEventListener('click', () => toast(button.dataset.toast)));
  $$('[data-copy-prompt]').forEach((button) => button.addEventListener('click', async () => {
    const prompt = $('.prompt-card pre');
    const text = prompt ? prompt.textContent : '';
    try { await navigator.clipboard.writeText(text); toast('Prompt copiado al portapapeles.'); }
    catch (e) { toast('El navegador no permitió copiar; selecciona el texto manualmente.'); }
  }));

  /* Modal */
  const modal = $('#change-modal');
  const next = $('[data-change-next]');
  const back = $('[data-change-back]');
  const intent = $('#change-intent');
  const confirm = $('#change-confirm');
  let lastFocus = null;

  function setStep(nextStep) {
    step = Math.max(1, Math.min(4, nextStep));
    $$('.modal-step').forEach((panel) => panel.classList.toggle('is-visible', panel.dataset.step === String(step)));
    $$('[data-step-dot]').forEach((dot) => {
      const n = Number(dot.dataset.stepDot);
      dot.classList.toggle('is-active', n === step);
      dot.classList.toggle('done', n < step);
    });
    back.hidden = step === 1;
    next.innerHTML = step === 4 ? 'Crear release <span aria-hidden="true">↗</span>' : 'Continuar <span aria-hidden="true">↗</span>';
    if (step === 2) {
      // Pequeño foco editorial: el baseline es la pieza que el usuario debe mirar.
      const baseline = $('.baseline-card');
      if (baseline) baseline.classList.remove('is-pulsing');
      requestAnimationFrame(() => baseline && baseline.classList.add('is-pulsing'));
    }
  }

  const studio = $('.studio');

  function openChange(mode) {
    const state = document.body.dataset.state;
    if (state && state !== 'normal') {
      const messages = {
        'no-workspace': 'Conecta el workspace desde Configuración antes de cambiar una app.',
        conflict: 'Reconcilia el conflicto de revisión antes de abrir otro cambio.',
        incompatible: 'Los datos no son compatibles; resuelve el schema antes de cambiar.',
        'github-down': 'GitHub no está disponible. La escritura está en pausa hasta recuperar el snapshot.',
        stale: 'El baseline está desactualizado; rebasea antes de continuar.',
        migration: 'Hay una migración pendiente; termínala antes de abrir un cambio nuevo.',
        'no-releases': 'Esta app aún no tiene release; crea un borrador inicial primero.',
        'rollback-data': 'Un rollback de datos está en curso; espera a que termine.',
      };
      toast(messages[state] || 'Acción bloqueada por el estado actual.');
      return;
    }
    lastFocus = document.activeElement;
    if (confirm) confirm.checked = false;
    const proposal = $('#proposal-input');
    if (proposal && mode !== 'existing') proposal.value = '';
    if (studio) studio.inert = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const title = $('#change-modal-title');
    const eyebrow = $('.modal-top .eyebrow');
    const existing = mode === 'existing';
    if (title) title.textContent = existing ? 'Un cambio en curso.' : 'Un cambio, con su contexto.';
    if (eyebrow) eyebrow.textContent = existing ? 'CAMBIO ABIERTO · INVENTARIO DE TALLER' : 'NUEVO CAMBIO · INVENTARIO DE TALLER';
    setStep(existing ? 3 : 1);
    setTimeout(() => (existing ? next : intent) && (existing ? next : intent).focus(), 80);
  }

  function closeChange() {
    if (studio) studio.inert = false;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  $$('[data-open-change]').forEach((el) => el.addEventListener('click', () => openChange(el.dataset.changeMode || 'new')));
  $$('[data-open-change][role="button"]').forEach((el) => el.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openChange(el.dataset.changeMode || 'new'); } }));
  $$('[data-close-change]').forEach((el) => el.addEventListener('click', closeChange));
  next.addEventListener('click', () => {
    if (step === 1 && intent && !intent.value.trim()) {
      intent.focus();
      toast('Describe qué quieres cambiar antes de continuar.');
      return;
    }
    if (step === 4) {
      if (confirm && !confirm.checked) {
        confirm.focus();
        toast('Confirma la migración para crear el release.');
        return;
      }
      closeChange();
      toast('Release candidata v6 preparada. Migración schema 3 → 4 pendiente de aprobación.');
      return;
    }
    setStep(step + 1);
  });
  back.addEventListener('click', () => setStep(step - 1));
  modal.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusables = [...modal.querySelectorAll('button:not([hidden]), input:not([hidden]), textarea:not([hidden]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) closeChange();
    if (event.key === 'Escape' && document.body.classList.contains('nav-open')) setMobileNav(false);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      const search = $('#global-search');
      if (search) search.focus();
    }
  });

  $$('.choice').forEach((choice) => {
    choice.addEventListener('click', () => {
      const row = choice.parentElement;
      $$('.choice', row).forEach((other) => { other.classList.remove('is-selected'); other.setAttribute('aria-pressed', 'false'); });
      choice.classList.add('is-selected');
      choice.setAttribute('aria-pressed', 'true');
    });
  });

  let toastTimer;
  function toast(message) {
    const box = $('#toast');
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 4600);
  }

  $$('.choice').forEach((choice) => choice.setAttribute('aria-pressed', String(choice.classList.contains('is-selected'))));
  window.addEventListener('popstate', () => {
    const name = (location.hash || '').replace('#', '');
    if (!name) showView('home', false);
    else if (['app', 'apps', 'docs', 'catalog', 'activity', 'settings', 'home'].includes(name)) showView(name, false);
  });

  // Deep-link de prototipo: #app, #docs, #catalog.
  const initial = (location.hash || '').replace('#', '');
  if (['app', 'apps', 'docs', 'catalog', 'activity', 'settings'].includes(initial)) showView(initial, false);
  setStep(1);
})();
