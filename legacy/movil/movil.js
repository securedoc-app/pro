/**
 * SecureDoc Móvil · Fase 3
 * ------------------------
 * PWA instalable para Android: login con Firebase Auth y lista de las apps
 * publicadas del usuario (propias e importadas). La ejecución de apps, la
 * frase maestra y la biometría llegan en las siguientes fases.
 *
 * No hay CRUD ni acceso directo a datos de apps. Solo se lee el documento
 * users/{uid} (metadatos) y se cachea la lista mínima para abrir sin red.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var CACHE_KEY = 'sd.movil.cache.v1';
  var CACHE_VERSION = 1;
  var state = {
    auth: null,
    db: null,
    user: null,
    uid: '',
    email: '',
    name: '',
    allApps: [],
    apps: [],
    query: '',
    requestedSlug: '',
    deepHandled: false,
    usingCache: false,
    offline: false,
    loading: false,
    installPrompt: null,
    toastTimer: null,
    userDoc: null,
    projects: [],
    passphrase: '',
    gh: null,
    fb: null,
    runner: null,
    runnerSeq: 0,
    runnerApp: null,
    pendingApp: null,
    unlockBusy: false,
    confirmResolve: null,
    viewMode: 'grid',
    favOnly: false,
    filterEpoch: 0,
    isAdmin: false,
    appsRendered: false,
    biometricSupported: false,
    webauthnBusy: false,
    bioPrompted: false,
    biometricFailures: 0,
    biometricUnsupported: false,
    lockedNotice: false,
    unlockOpener: null,
    confirmOpener: null,
    runnerOpener: null,
    runnerSuspended: false,
    catalogList: [],
    catalogLoaded: false,
    catalogBusy: false,
    catalogQuery: '',
    catalogOpener: null,
  };

  /* ------------------------------- utilidades ------------------------------ */
  function showView(id) {
    ['login-view', 'loading-view', 'apps-view', 'error-view'].forEach(function (v) {
      var el = $(v);
      if (el) el.classList.toggle('d-none', v !== id);
    });
  }

  function setLoginAlert(msg) {
    var box = $('login-alert');
    if (!box) return;
    box.textContent = msg || '';
    box.classList.toggle('d-none', !msg);
  }

  function setError(msg) {
    var el = $('error-text');
    if (el) el.textContent = msg || 'Error desconocido.';
    showView('error-view');
    var logout = $('btn-logout');
    if (logout) logout.classList.remove('d-none');
  }

  function toast(msg) {
    var box = $('toast');
    if (!box) return;
    box.textContent = msg;
    box.classList.remove('d-none');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      box.classList.add('d-none');
    }, 3800);
  }

  function normalize(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }

  function toDate(value) {
    if (!value) return null;
    try {
      if (typeof value.toDate === 'function') return value.toDate();
      var d = new Date(value);
      return isNaN(d.getTime()) ? null : d;
    } catch (e) {
      return null;
    }
  }

  function dateLabel(value) {
    var d = toDate(value);
    if (!d) return '';
    try {
      return new Intl.DateTimeFormat('es', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(d);
    } catch (e) {
      return d.toLocaleDateString();
    }
  }

  function appSlug(app) {
    return String((app && (app.slug || app.id)) || '').trim();
  }

  function publicApp(p) {
    var prod = p && p.env && p.env.prod;
    if (!prod || typeof prod !== 'object') return null;
    var name = String(p.name || p.slug || p.id || '').trim();
    if (!name) return null;
    var icon = p.icon && typeof p.icon === 'object' ? p.icon : null;
    var source = p.source && typeof p.source === 'object' ? p.source : null;
    return {
      id: String(p.id || appSlug(p)),
      slug: appSlug(p),
      name: name,
      brief: String(p.brief || (p.builder && p.builder.brief) || '').trim(),
      imported: !!p.imported,
      status: String(p.status || 'published'),
      version: Number(prod.version) || 1,
      publishedAt: prod.publishedAt || null,
      createdAt: p.createdAt || null,
      lastUsedAt: p.lastUsedAt || null,
      icon: icon,
      source: source,
      catalog: p.catalog && p.catalog.id ? { id: p.catalog.id, version: p.catalog.version || 1 } : null,
      favorito: !!p.favorito,
    };
  }

  function publishedApps(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (p) {
      var app = publicApp(p);
      if (!app) return;
      out.push(app);
    });
    out.sort(function (a, b) {
      var ta = toDate(a.lastUsedAt || a.publishedAt || a.createdAt);
      var tb = toDate(b.lastUsedAt || b.publishedAt || b.createdAt);
      var da = ta ? ta.getTime() : 0;
      var db = tb ? tb.getTime() : 0;
      if (db !== da) return db - da;
      return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    });
    return out;
  }

  function filteredApps() {
    var base = state.favOnly
      ? state.allApps.filter(function (app) { return !!app.favorito; })
      : state.allApps.slice();
    var q = normalize(state.query).trim();
    if (!q) return base;
    var terms = q.split(/\s+/).filter(Boolean);
    return base.filter(function (app) {
      var hay = normalize(
        app.name + ' ' + app.slug + ' ' + app.brief + ' ' +
        (app.imported ? 'importada' : 'personal') +
        (app.catalog ? ' catalogo' : ''),
      );
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
  }

  /* -------------------------------- tarjetas ------------------------------- */
  function iconNode(app) {
    var box = document.createElement('span');
    box.className = 'app-icon';
    box.setAttribute('aria-hidden', 'true');
    var icon = app.icon;
    if (icon && icon.type === 'emoji' && icon.value) {
      box.textContent = String(icon.value).slice(0, 8);
    } else {
      box.textContent = initials(app.name);
    }
    return box;
  }

  function badge(text, extra) {
    var b = document.createElement('span');
    b.className = 'badge' + (extra ? ' ' + extra : '');
    b.textContent = text;
    return b;
  }

  function favoriteCount() {
    return state.allApps.filter(function (a) { return !!a.favorito; }).length;
  }

  function toneClass(app) {
    var text = String((app && (app.slug || app.id)) || '');
    var hash = 0;
    for (var i = 0; i < text.length; i++) hash = ((hash * 31) + text.charCodeAt(i)) >>> 0;
    return 'tone-' + (hash % 5);
  }

  function starButton(app, extra) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'app-star' + (extra ? ' ' + extra : '');
    btn.textContent = app.favorito ? '★' : '☆';
    btn.title = app.favorito ? 'Quitar ' + app.name + ' de favoritas' : 'Marcar ' + app.name + ' como favorita';
    btn.setAttribute('aria-label', btn.title);
    btn.setAttribute('aria-pressed', app.favorito ? 'true' : 'false');
    if (state.usingCache || !state.userDoc || !navigator.onLine) {
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
      btn.title = 'Conéctate para cambiar tus favoritas';
    }
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      toggleFavorite(app, btn);
    });
    return btn;
  }

  function syncAppsTools() {
    var favBtn = $('btn-fav-filter');
    var favCountEl = $('fav-count');
    var favs = favoriteCount();
    if (favBtn) {
      favBtn.classList.toggle('is-active', state.favOnly);
      favBtn.setAttribute('aria-pressed', state.favOnly ? 'true' : 'false');
    }
    if (favCountEl) favCountEl.textContent = String(favs);
    document.querySelectorAll('[data-apps-view]').forEach(function (btn) {
      var active = btn.getAttribute('data-apps-view') === state.viewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function restoreFavoriteFocus(hadFocus, slug) {
    if (!hadFocus) return;
    var list = $('apps-list');
    var next = list && list.querySelector('[data-slug="' + cssEscape(slug) + '"] .app-star');
    if (next) next.focus();
    else {
      var filter = $('btn-fav-filter');
      if (filter) filter.focus();
    }
  }

  function paintStar(btn, app) {
    if (!btn) return;
    btn.textContent = app.favorito ? '★' : '☆';
    btn.title = app.favorito ? 'Quitar ' + app.name + ' de favoritas' : 'Marcar ' + app.name + ' como favorita';
    btn.setAttribute('aria-label', btn.title);
    btn.setAttribute('aria-pressed', app.favorito ? 'true' : 'false');
    btn.classList.remove('is-pop');
    // Reinicia la animación sin re-renderizar toda la rejilla.
    void btn.offsetWidth;
    btn.classList.add('is-pop');
  }

  async function toggleFavorite(app, btn) {
    if (!state.userDoc || !state.db || state.usingCache) {
      toast('Conéctate para cambiar tus favoritas.');
      return;
    }
    var project = findProject(app);
    if (!project) return;
    var hadFocus = !!(btn && document.activeElement === btn);
    var previous = !!project.favorito;
    project.favorito = !previous;
    app.favorito = !previous;
    var mustRender = state.favOnly;
    if (mustRender) {
      renderApps({ animate: false });
      restoreFavoriteFocus(hadFocus, app.slug);
    } else {
      paintStar(btn, app);
      syncAppsTools();
    }
    saveCache();
    try {
      var ref = state.db.collection('users').doc(state.uid);
      // Transacción: se relee el documento para no pisar cambios hechos desde
      // la consola u otro dispositivo. Firestore no actualiza elementos de un
      // array por índice, así que se reescribe la lista fresca, mutando solo
      // el campo favorito del proyecto elegido.
      await state.db.runTransaction(async function (tx) {
        var snap = await tx.get(ref);
        if (!snap || !snap.exists) throw new Error('No se encontró tu cuenta.');
        var data = snap.data() || {};
        var fresh = Array.isArray(data.devProjects) ? data.devProjects.slice() : [];
        var at = -1;
        for (var i = 0; i < fresh.length; i++) {
          var p = fresh[i];
          if (p && (p.id === project.id || p.slug === project.slug)) {
            at = i;
            break;
          }
        }
        if (at < 0) throw new Error('La app ya no existe en tu cuenta.');
        fresh[at] = Object.assign({}, fresh[at], { favorito: !previous });
        tx.update(ref, {
          devProjects: fresh,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
      });
      if (state.userDoc) state.userDoc.devProjects = state.projects;
    } catch (e) {
      project.favorito = previous;
      app.favorito = previous;
      if (mustRender) {
        renderApps({ animate: false });
      } else {
        paintStar(btn, app);
        syncAppsTools();
      }
      saveCache();
      toast('No se pudo actualizar favorita: ' + ((e && e.message) || e));
    }
  }

  function setFavOnly(value) {
    hideDeepBanner();
    state.filterEpoch += 1;
    state.favOnly = !!value;
    renderApps({ animate: true });
    saveCache();
    if (!state.userDoc || !state.db || state.usingCache) return;
    state.userDoc.profile = Object.assign({}, state.userDoc.profile, {
      appsFavOnly: !!value,
    });
    state.db
      .collection('users')
      .doc(state.uid)
      .update({
        'profile.appsFavOnly': !!value,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      })
      .catch(function (e) {
        toast('No se pudo guardar la preferencia de favoritas: ' + ((e && e.message) || e));
      });
  }

  function setViewMode(mode) {
    if (mode !== 'grid' && mode !== 'list') return;
    state.viewMode = mode;
    try { localStorage.setItem('securedoc:apps-view', mode); } catch (e) { /* nada */ }
    renderApps({ animate: true });
  }

  function appTile(app, index) {
    var card = document.createElement('article');
    card.className = 'app-tile ' + toneClass(app);
    card.dataset.slug = app.slug;
    card.setAttribute('aria-label', app.name);
    card.style.animationDelay = Math.min(index || 0, 12) * 28 + 'ms';

    var main = document.createElement('button');
    main.type = 'button';
    main.className = 'app-tile-main';
    main.setAttribute('aria-label', 'Abrir ' + app.name);

    var ico = iconNode(app);
    ico.classList.add('app-icon-tile');

    var copy = document.createElement('span');
    copy.className = 'app-tile-copy';
    var name = document.createElement('span');
    name.className = 'app-tile-name';
    name.textContent = app.name;
    name.title = app.name;
    var meta = document.createElement('span');
    meta.className = 'app-tile-meta';
    meta.textContent =
      (app.imported ? 'Importada' : 'Personal') + ' · v' + app.version;
    copy.append(name, meta);

    var cta = document.createElement('span');
    cta.className = 'app-tile-cta';
    cta.setAttribute('aria-hidden', 'true');
    cta.textContent = '→';

    main.append(ico, copy, cta);
    main.addEventListener('click', function () { openApp(app); });
    card.append(main, starButton(app, 'app-star-grid'));
    var catalogRow = catalogActions(app);
    if (catalogRow) card.append(catalogRow);
    return card;
  }

  function appCard(app) {
    var card = document.createElement('article');
    card.className = 'app-card ' + toneClass(app);
    card.dataset.slug = app.slug;
    card.setAttribute('aria-label', app.name);

    card.appendChild(iconNode(app));

    var body = document.createElement('div');
    body.className = 'app-body';

    var top = document.createElement('div');
    top.className = 'app-topline';
    var title = document.createElement('h2');
    title.className = 'app-name';
    title.textContent = app.name;
    top.appendChild(title);
    top.appendChild(starButton(app, 'app-star-list'));
    body.appendChild(top);

    if (app.brief) {
      var desc = document.createElement('p');
      desc.className = 'app-desc';
      desc.textContent = app.brief;
      body.appendChild(desc);
    }

    var badges = document.createElement('div');
    badges.className = 'badges';
    badges.appendChild(
      app.imported ? badge('Importada', 'badge-imported') : badge('Personal', 'badge-personal'),
    );
    badges.appendChild(badge('v' + app.version));
    if (app.status === 'modified') badges.appendChild(badge('Cambios sin publicar', 'badge-warn'));
    if (app.catalog) badges.appendChild(badge('En catálogo'));
    body.appendChild(badges);

    var meta = document.createElement('div');
    meta.className = 'app-meta';
    var published = dateLabel(app.publishedAt);
    if (published) {
      var spanP = document.createElement('span');
      spanP.textContent = 'Publicada ' + published;
      meta.appendChild(spanP);
    }
    if (app.imported && app.source) {
      var spanS = document.createElement('span');
      var fromCatalog = app.source.kind === 'catalog';
      spanS.textContent =
        (fromCatalog ? 'Del catálogo' : 'Copia importada') +
        (fromCatalog && app.source.authorAlias ? ' · ' + app.source.authorAlias : '');
      meta.appendChild(spanS);
    }
    if (app.slug) {
      var spanG = document.createElement('span');
      spanG.textContent = app.slug;
      meta.appendChild(spanG);
    }
    if (meta.children.length) body.appendChild(meta);

    var actions = document.createElement('div');
    actions.className = 'app-actions';
    var open = document.createElement('button');
    open.type = 'button';
    open.className = 'app-open';
    open.textContent = 'Abrir';
    open.setAttribute('aria-label', 'Abrir ' + app.name);
    open.addEventListener('click', function () {
      openApp(app);
    });
    actions.appendChild(open);

    var share = document.createElement('button');
    share.type = 'button';
    share.className = 'app-link';
    share.textContent = 'Copiar enlace';
    share.setAttribute('aria-label', 'Copiar enlace directo a ' + app.name);
    share.addEventListener('click', function () {
      copyText(deepLink(app.slug));
    });
    actions.appendChild(share);
    body.appendChild(actions);

    var catalogRow = catalogActions(app);
    if (catalogRow) body.appendChild(catalogRow);

    card.appendChild(body);
    return card;
  }

  function hideDeepBanner() {
    var banner = $('deep-banner');
    if (!banner) return;
    banner.textContent = '';
    banner.classList.add('d-none');
  }

  function deepLink(slug) {
    var u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('app', slug);
    return u.toString();
  }

  function copyText(text) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast('Enlace copiado.');
      } catch (e) {
        toast('No se pudo copiar el enlace.');
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('Enlace copiado.');
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function renderApps(opts) {
    var list = $('apps-list');
    var empty = $('apps-empty');
    var count = $('apps-count');
    if (!list) return;

    var total = state.allApps.length;
    var favs = favoriteCount();

    var apps = filteredApps();
    var animate = !state.appsRendered || !!(opts && opts.animate);
    state.appsRendered = true;
    syncAppsTools();
    list.className =
      'apps-grid' +
      (state.viewMode === 'list' ? ' is-list' : '') +
      (animate ? ' is-entering' : '');
    list.replaceChildren();

    if (count) {
      count.textContent =
        state.query || state.favOnly
          ? apps.length + ' de ' + total
          : total + (total === 1 ? ' app' : ' apps');
    }
    var status = $('apps-status');
    if (status) {
      status.textContent = apps.length
        ? apps.length + (apps.length === 1 ? ' aplicación' : ' aplicaciones') +
          (state.query || state.favOnly ? ' con los filtros actuales' : '')
        : 'Sin aplicaciones que mostrar';
    }

    var clear = $('empty-clear');
    var web = $('empty-web');

    if (!apps.length) {
      empty.classList.remove('d-none');
      var title = $('empty-title');
      var text = $('empty-text');
      if (!total) {
        if (title) title.textContent = 'No tienes apps publicadas';
        if (text) text.textContent = 'Publica una app desde Desarrollo en SecureDoc web y aparecerá aquí.';
        if (clear) clear.classList.add('d-none');
        if (web) web.classList.remove('d-none');
      } else if (state.favOnly && favs === 0) {
        if (title) title.textContent = 'Aún no tienes favoritas';
        if (text) text.textContent = 'Marca la estrella de una app para tenerla siempre a mano.';
        if (clear) {
          clear.textContent = 'Ver todas';
          clear.classList.remove('d-none');
        }
        if (web) web.classList.add('d-none');
      } else {
        if (title) title.textContent = 'Sin resultados';
        if (text) text.textContent = 'Prueba con otro nombre, slug o quita el filtro de favoritas.';
        if (clear) {
          clear.textContent = 'Limpiar filtros';
          clear.classList.remove('d-none');
        }
        if (web) web.classList.add('d-none');
      }
    } else {
      empty.classList.add('d-none');
      apps.forEach(function (app, index) {
        list.appendChild(state.viewMode === 'list' ? appCard(app) : appTile(app, index));
      });
    }

    if (!state.deepHandled) {
      state.deepHandled = true;
      var banner = $('deep-banner');
      if (state.requestedSlug) {
        var target = state.allApps.filter(function (a) { return a.slug === state.requestedSlug; })[0];
        if (target) {
          var card = list.querySelector('[data-slug="' + cssEscape(target.slug) + '"]');
          if (card) {
            card.classList.add('is-focused');
            setTimeout(function () {
              try { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
            }, 80);
          }
          if (banner) {
            if (card) {
              banner.textContent = 'Enlace directo a «' + target.name + '». Toca Abrir para desbloquearla y ejecutarla.';
            } else if (state.favOnly) {
              banner.replaceChildren();
              var text = document.createElement('span');
              text.textContent = 'Enlace directo a «' + target.name + '». No está en Favoritas. ';
              var showAll = document.createElement('button');
              showAll.type = 'button';
              showAll.className = 'link-button';
              showAll.textContent = 'Ver todas';
              showAll.addEventListener('click', function () {
                hideDeepBanner();
                setFavOnly(false);
                setTimeout(function () {
                  var found = list.querySelector('[data-slug="' + cssEscape(target.slug) + '"]');
                  if (found) {
                    try { found.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
                  }
                }, 40);
              });
              banner.append(text, showAll);
            } else {
              banner.textContent = 'Enlace directo a «' + target.name + '». La app no coincide con la búsqueda actual.';
            }
            banner.classList.remove('d-none');
          }
        } else if (banner) {
          banner.textContent = 'La app «' + state.requestedSlug + '» no está publicada o no existe.';
          banner.classList.remove('d-none');
        }
      }
    }
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, '\\$&');
  }

  /* -------------------------------- caché --------------------------------- */
  function cachePayload() {
    return {
      v: CACHE_VERSION,
      uid: state.uid,
      name: state.name,
      savedAt: new Date().toISOString(),
      favOnly: state.favOnly,
      apps: state.allApps,
    };
  }

  function saveCache() {
    if (!state.uid) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cachePayload()));
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.v !== CACHE_VERSION || !Array.isArray(data.apps)) return null;
      if (!data.uid) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function clearCache() {
    try { localStorage.removeItem(CACHE_KEY); } catch (e) { /* nada */ }
  }

  function cachedApps(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (a) {
      if (!a || !a.slug || !a.name) return;
      out.push({
        id: String(a.id || a.slug),
        slug: String(a.slug),
        name: String(a.name),
        brief: String(a.brief || ''),
        imported: !!a.imported,
        status: String(a.status || 'published'),
        version: Number(a.version) || 1,
        publishedAt: a.publishedAt || null,
        createdAt: a.createdAt || null,
        lastUsedAt: a.lastUsedAt || null,
        icon: a.icon && typeof a.icon === 'object' ? a.icon : null,
        source: a.source && typeof a.source === 'object' ? a.source : null,
        catalog: a.catalog && a.catalog.id ? { id: a.catalog.id, version: a.catalog.version || 1 } : null,
        favorito: !!a.favorito,
      });
    });
    return out;
  }

  function showCached(cache, notice) {
    state.usingCache = true;
    state.offline = true;
    state.uid = cache.uid;
    state.email = cache.email || '';
    state.name = cache.name || '';
    state.allApps = cachedApps(cache.apps);
    state.appsRendered = false;
    state.favOnly = !!cache.favOnly && state.allApps.some(function (a) { return !!a.favorito; });
    saveCache();
    var saved = dateLabel(cache.savedAt);
    var offline = $('offline-banner');
    if (offline) {
      offline.textContent =
        (notice || 'Sin conexión. Mostrando la última lista guardada.') +
        (saved ? ' Guardada el ' + saved + '.' : '');
      offline.classList.remove('d-none');
    }
    var sub = $('apps-sub');
    if (sub) {
      sub.textContent =
        (state.name ? state.name + ' · ' : '') +
        'última lista guardada' +
        (saved ? ' · ' + saved : '');
    }
    var logout = $('btn-logout');
    if (logout) logout.classList.remove('d-none');
    var foot = $('foot-state');
    if (foot) foot.textContent = 'Sin conexión · última lista';
    renderApps();
    maybeShowIOSInstallHint();
    showView('apps-view');
  }

  /* -------------------------------- sesión -------------------------------- */
  function setBusy(busy) {
    state.loading = !!busy;
    var btn = $('btn-login');
    if (btn) {
      btn.disabled = !!busy;
      btn.textContent = busy ? 'Entrando…' : 'Entrar';
    }
  }

  function authMessage(err) {
    var code = String((err && err.code) || '');
    if (code === 'auth/invalid-email') return 'El correo no tiene un formato válido.';
    if (
      code === 'auth/user-not-found' ||
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/invalid-login-credentials'
    ) {
      return 'Correo o contraseña incorrectos.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.';
    }
    if (code === 'auth/network-request-failed') {
      return 'No se pudo contactar con el servidor. Revisa tu conexión.';
    }
    if (code === 'auth/user-disabled') return 'Esta cuenta está deshabilitada.';
    if (code === 'auth/configuration-not-found') {
      return 'Falta activar el acceso por correo y contraseña en el proyecto Firebase.';
    }
    return 'No se pudo iniciar sesión. ' + ((err && err.message) || 'Inténtalo de nuevo.');
  }

  function stopCommunity() {
    if (window.Community && typeof window.Community.stop === 'function') {
      try { window.Community.stop(); } catch (e) { /* sin chat */ }
    }
  }

  function hideCommunity() {
    if (window.Community && typeof window.Community.hide === 'function') {
      try { window.Community.hide(); } catch (e) { /* sin chat */ }
    }
  }

  function showCommunity() {
    if (window.Community && typeof window.Community.show === 'function') {
      try { window.Community.show(); } catch (e) { /* sin chat */ }
    }
  }

  function startCommunity() {
    if (!window.Community || !state.user || !state.userDoc) return;
    try {
      window.Community.start({
        user: state.user,
        profile: state.userDoc.profile || {},
        db: state.db,
        isAdmin: !!state.isAdmin,
      });
      showCommunity();
    } catch (e) { /* el chat no debe bloquear el lanzador */ }
  }

  function resolveAdmin(user) {
    var email = String((user && user.email) || '').toLowerCase();
    if (!user || !user.emailVerified || !email) return Promise.resolve(false);
    if (email === 'suarezfco65@gmail.com') return Promise.resolve(true);
    if (!state.db) return Promise.resolve(false);
    return state.db
      .collection('admins')
      .doc(email)
      .get()
      .then(function (snap) {
        return !!(snap && snap.exists && snap.data() && snap.data().role === 'admin');
      })
      .catch(function () { return false; });
  }

  function showLogin() {
    closeRunner(true);
    closeCatalog();
    stopCommunity();
    state.isAdmin = false;
    state.user = null;
    state.userDoc = null;
    state.projects = [];
    state.passphrase = '';
    state.gh = null;
    state.fb = null;
    state.usingCache = false;
    state.offline = !navigator.onLine;
    state.allApps = [];
    state.favOnly = false;
    state.biometricFailures = 0;
    saveBiometricFailures();
    updateSecurityUi();
    refreshUnlockBiometric();
    var logout = $('btn-logout');
    if (logout) logout.classList.add('d-none');
    var offline = $('offline-banner');
    if (offline) offline.classList.add('d-none');
    var foot = $('foot-state');
    if (foot) foot.textContent = 'Fase 3 · lanzador';
    setBusy(false);
    if (!navigator.onLine) {
      setLoginAlert('Sin conexión. Conéctate para iniciar sesión.');
    } else {
      setLoginAlert('');
    }
    showView('login-view');
  }

  function loadUser(user) {
    var filterEpoch = state.filterEpoch;
    state.user = user;
    state.isAdmin = false;
    state.uid = user.uid;
    state.email = user.email || '';
    state.bioPrompted = false;
    state.lockedNotice = false;
    state.passphrase = '';
    state.gh = null;
    state.fb = null;
    var storedBio = readBiometric();
    if (
      storedBio &&
      ((storedBio.uid && storedBio.uid !== user.uid) ||
        (storedBio.email && storedBio.email !== state.email.toLowerCase()))
    ) {
      clearBiometric();
    }
    updateSecurityUi();
    state.userDoc = null;
    state.projects = [];
    state.usingCache = false;
    state.offline = false;
    var offline = $('offline-banner');
    if (offline) offline.classList.add('d-none');
    var logout = $('btn-logout');
    if (logout) logout.classList.remove('d-none');
    var loadingText = $('loading-text');
    if (loadingText) loadingText.textContent = 'Cargando tus aplicaciones…';
    showView('loading-view');

    return state.db
      .collection('users')
      .doc(user.uid)
      .get()
      .then(function (snap) {
        if (!snap || !snap.exists) {
          throw new Error('No se encontró tu documento de SecureDoc. Abre la consola web una vez para completar tu cuenta.');
        }
        var data = snap.data() || {};
        var profile = data.profile || {};
        state.userDoc = data;
        state.projects = Array.isArray(data.devProjects) ? data.devProjects : [];
        state.name = String(profile.name || '').trim();
        state.allApps = publishedApps(data.devProjects);
        // Si la preferencia de favoritas está activa pero no hay ninguna,
        // no dejamos la pantalla vacía: mostramos todas. Es importante para
        // usuarios nuevos que acaban de importar su primera app.
        if (filterEpoch === state.filterEpoch) {
          state.favOnly = !!profile.appsFavOnly && state.allApps.some(function (a) { return !!a.favorito; });
        }
        state.appsRendered = false;
        state.query = '';
        var search = $('search');
        if (search) search.value = '';
        var sub = $('apps-sub');
        if (sub) {
          sub.textContent =
            (state.name ? state.name + ' · ' : '') +
            state.email +
            ' · ' +
            state.allApps.length +
            (state.allApps.length === 1 ? ' app' : ' apps');
        }
        var foot = $('foot-state');
        if (foot) foot.textContent = 'Conectado · ' + dateLabel(new Date().toISOString());
        saveCache();
        renderApps();
        maybeShowIOSInstallHint();
        showView('apps-view');
        return resolveAdmin(user).then(function (isAdmin) {
          state.isAdmin = isAdmin;
          startCommunity();
        });
      })
      .catch(function (err) {
        var cache = readCache();
        if (cache && cache.uid === user.uid) {
          showCached(cache, 'No se pudo actualizar la lista. Mostrando la última copia guardada.');
          toast('No se pudo actualizar: ' + ((err && err.message) || err));
        } else {
          setError(
            (err && err.message) ||
              'No se pudieron cargar tus apps. Revisa tu conexión e inténtalo de nuevo.',
          );
        }
      });
  }

  function signIn(event) {
    if (event) event.preventDefault();
    setLoginAlert('');
    var emailEl = $('login-email');
    var passEl = $('login-password');
    var email = emailEl ? emailEl.value.trim() : '';
    var pass = passEl ? passEl.value : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLoginAlert('Escribe un correo válido.');
      if (emailEl) emailEl.focus();
      return;
    }
    if (!pass) {
      setLoginAlert('Escribe tu contraseña.');
      if (passEl) passEl.focus();
      return;
    }
    if (!state.auth) {
      setLoginAlert('Firebase no está disponible. Revisa tu conexión y vuelve a cargar la app.');
      return;
    }
    setBusy(true);
    state.auth.signInWithEmailAndPassword(email, pass).catch(function (err) {
      setBusy(false);
      setLoginAlert(authMessage(err));
    });
  }

  function signOut() {
    var done = function () {
      closeRunner(true);
      clearCache();
      state.allApps = [];
      state.apps = [];
      state.uid = '';
      state.email = '';
      state.name = '';
      state.userDoc = null;
      state.projects = [];
      state.favOnly = false;
      state.passphrase = '';
      state.gh = null;
      state.fb = null;
      if (typeof UserFirebase !== 'undefined' && typeof UserFirebase.teardown === 'function') {
        try {
          var teardown = UserFirebase.teardown();
          if (teardown && typeof teardown.catch === 'function') teardown.catch(function () {});
        } catch (e) { /* sin sesión de usuario */ }
      }
      clearBiometric();
      state.deepHandled = false;
      var pass = $('login-password');
      if (pass) {
        pass.value = '';
        pass.type = 'password';
      }
      var toggle = $('btn-password');
      if (toggle) {
        toggle.textContent = 'Ver';
        toggle.setAttribute('aria-pressed', 'false');
        toggle.setAttribute('aria-label', 'Mostrar contraseña');
      }
      showLogin();
    };
    if (state.auth && state.user) {
      state.auth.signOut().then(done).catch(function () { done(); });
    } else {
      done();
    }
  }

  function resetPassword() {
    var emailEl = $('login-email');
    var email = emailEl ? emailEl.value.trim() : '';
    if (!email) {
      setLoginAlert('Escribe tu correo arriba y vuelve a pulsar «Olvidaste tu contraseña».');
      if (emailEl) emailEl.focus();
      return;
    }
    if (!state.auth) {
      setLoginAlert('Firebase no está disponible. Revisa tu conexión.');
      return;
    }
    setLoginAlert('');
    state.auth.sendPasswordResetEmail(email).then(function () {
      toast('Si el correo existe, te enviamos un enlace para restablecer la contraseña.');
    }).catch(function (err) {
      setLoginAlert(authMessage(err));
    });
  }

  /* --------------------------- Fase 2: ejecución --------------------------- */
  function projectBySlug(slug) {
    var target = String(slug || '');
    var list = state.projects || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p && String(p.slug || p.id || '') === target) return p;
    }
    return null;
  }

  function findProject(app) {
    if (!app) return null;
    var list = state.projects || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p && (p.id === app.id || p.slug === app.slug)) return p;
    }
    return null;
  }

  function appCollection(slug) {
    return 'app-' + slug;
  }

  function libraryVersions() {
    var out = {};
    var libs = state.userDoc && Array.isArray(state.userDoc.libraries)
      ? state.userDoc.libraries
      : [];
    libs.forEach(function (lib) {
      if (lib && lib.slug && lib.status !== 'draft') {
        out[lib.slug] = lib.version || 1;
      }
    });
    return out;
  }

  function getDb() {
    if (!state.fb) throw new Error('Falta la configuración de Firebase del usuario.');
    return state.fb.owner
      ? UserFirebase.session(state.fb)
      : UserFirebase.connect(state.fb);
  }

  function showRunner(app, project) {
    state.runnerOpener = document.activeElement;
    var title = $('runner-title');
    var sub = $('runner-sub');
    if (title) title.textContent = app.name;
    if (sub) {
      sub.textContent =
        (app.imported ? 'Importada · ' : '') +
        'datos reales · v' + (app.version || 1);
    }
    var frame = $('runner-frame');
    if (frame) {
      frame.removeAttribute('srcdoc');
      try { frame.src = 'about:blank'; } catch (e) { /* nada */ }
    }
    var net = $('runner-net');
    if (net) {
      net.textContent = '';
      net.classList.add('d-none');
    }
    hideRunnerError();
    var status = $('runner-status');
    if (status) status.classList.remove('d-none');
    var view = $('runner-view');
    if (view) view.classList.remove('d-none');
    document.body.classList.add('runner-open');
    var back = $('runner-back');
    if (back) setTimeout(function () { try { back.focus(); } catch (e) {} }, 0);
    try {
      history.pushState(
        { sdRunner: true, app: app.slug },
        '',
        '?app=' + encodeURIComponent(app.slug),
      );
    } catch (e) { /* historial no disponible */ }
  }

  function runnerIsOpen() {
    var view = $('runner-view');
    return !!(view && !view.classList.contains('d-none'));
  }

  function closeRunner(fromPop) {
    state.runnerSuspended = false;
    state.runnerSeq += 1;
    if (state.runner) {
      try { state.runner.destroy(); } catch (e) { /* nada */ }
      state.runner = null;
    }
    state.runnerApp = null;
    var frame = $('runner-frame');
    if (frame) {
      frame.removeAttribute('srcdoc');
      try { frame.src = 'about:blank'; } catch (e) { /* nada */ }
    }
    var status = $('runner-status');
    if (status) status.classList.add('d-none');
    var net = $('runner-net');
    if (net) net.classList.add('d-none');
    hideRunnerError();
    var view = $('runner-view');
    if (view) view.classList.add('d-none');
    document.body.classList.remove('runner-open');
    var opener = state.runnerOpener;
    state.runnerOpener = null;
    restoreFocus(opener);
    if (!fromPop) {
      if (history.state && history.state.sdRunner) {
        history.back();
      } else {
        try { history.replaceState({}, '', location.pathname); } catch (e) { /* nada */ }
      }
    }
  }

  function backFromRunner() {
    // Cierra de inmediato; closeRunner se encarga de restaurar el historial.
    closeRunner(false);
  }

  function showRunnerError(err) {
    var msg = err && err.message ? err.message : String(err || 'Error desconocido.');
    var el = $('runner-error-text');
    if (el) el.textContent = msg;
    var box = $('runner-error');
    if (box) box.classList.remove('d-none');
    var status = $('runner-status');
    if (status) status.classList.add('d-none');
  }

  function hideRunnerError() {
    var box = $('runner-error');
    if (box) box.classList.add('d-none');
  }

  function showRunnerNet(info) {
    var box = $('runner-net');
    if (!box) return;
    var method = (info && info.method) || 'GET';
    var url = (info && info.url) || '(dirección dinámica)';
    box.textContent =
      'La app hizo una petición de red (' + method + ') a: ' + url +
      '. Solo continúa si reconoces el destino.';
    box.classList.remove('d-none');
  }

  async function loadProjectHtml(project) {
    if (!state.db || !state.uid || !project || !project.id) {
      throw new Error('No se pudo localizar el proyecto.');
    }
    try {
      var snap = await state.db
        .collection('users')
        .doc(state.uid)
        .collection('projectHtml')
        .doc(project.id)
        .get();
      if (snap && snap.exists) {
        var data = snap.data() || {};
        if (data.prodHtml) return data.prodHtml;
      }
    } catch (e) { /* seguimos con el fallback */ }
    var legacy =
      project.env && project.env.prod && project.env.prod.html
        ? project.env.prod.html
        : '';
    if (legacy) return legacy;
    try {
      if (!state.auth || !state.auth.currentUser) return '';
      var token = await state.auth.currentUser.getIdToken();
      var r = await fetch(
        'https://securedoc-broker.securedoc-app.workers.dev/v1/workspaces/' +
          encodeURIComponent(project.id) +
          '/file?path=' +
          encodeURIComponent('apps/' + project.id + '/src/index.html'),
        { headers: { Authorization: 'Bearer ' + token } },
      );
      if (!r.ok) return '';
      var d = await r.json();
      return typeof d.content === 'string' ? d.content : '';
    } catch (e) {
      return '';
    }
  }

  /* ------------------------------- catálogo ------------------------------- */
  function looksLikeHtmlApp(html) {
    var text = String(html || '');
    return /<html[\s>]/i.test(text) || /<!doctype/i.test(text) || /<body[\s>]/i.test(text);
  }

  function isCatalogProject(project) {
    return !!(project && project.source && project.source.kind === 'catalog' && project.source.catalogId);
  }

  function appSlugify(name) {
    return String(name == null ? '' : name)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  function uniqueProjectSlug(name) {
    var base = appSlugify(name) || 'app';
    var used = {};
    state.projects.forEach(function (p) {
      if (p && p.slug) used[p.slug] = true;
    });
    var slug = base;
    var n = 2;
    while (used[slug]) {
      slug = (base + '-' + n).slice(0, 60);
      n += 1;
    }
    return slug;
  }

  function stripProjectsHtml(list) {
    return (Array.isArray(list) ? list : []).map(function (p) {
      var copy = JSON.parse(JSON.stringify(p || {}));
      if (copy.env) {
        if (copy.env.draft && typeof copy.env.draft === 'object') copy.env.draft.html = '';
        if (copy.env.prod && typeof copy.env.prod === 'object') copy.env.prod.html = '';
      }
      return copy;
    });
  }

  function writeProjectHtml(project, html, isNew) {
    var data = {
      prodHtml: String(html || ''),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    };
    if (isNew) data.draftHtml = '';
    return state.db
      .collection('users')
      .doc(state.uid)
      .collection('projectHtml')
      .doc(project.id)
      .set(data, { merge: true });
  }

  function writeProjectsRoot(next) {
    return state.db
      .collection('users')
      .doc(state.uid)
      .update({
        devProjects: stripProjectsHtml(next),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
  }

  function applyProjects(next) {
    state.projects = next;
    if (state.userDoc) state.userDoc.devProjects = next;
    state.allApps = publishedApps(next);
    state.appsRendered = false;
    saveCache();
    renderApps();
  }

  function catalogRawUrl(entry, ref) {
    var src = entry && entry.source;
    if (!src || !src.owner || !src.repo) return '';
    if (window.GitHubAPI && typeof window.GitHubAPI.rawUrl === 'function') {
      return window.GitHubAPI.rawUrl(src.owner, src.repo, ref, src.path);
    }
    return 'https://raw.githubusercontent.com/' + src.owner + '/' + src.repo + '/' + ref + '/' + src.path;
  }

  function catalogFingerprintMatches(entry, html) {
    if (!entry || !entry.sha256 || typeof AppCrypto === 'undefined' ||
        typeof AppCrypto.contentFingerprint !== 'function') {
      return Promise.resolve(true);
    }
    return AppCrypto.contentFingerprint(html || '').then(function (fp) {
      var sizeOk = entry.sizeBytes == null || fp.sizeBytes === Number(entry.sizeBytes);
      return fp.sha256 === String(entry.sha256) && sizeOk;
    }).catch(function () { return false; });
  }

  function getCatalogHtml(entry) {
    var candidates = [];
    if (entry && entry.html) candidates.push(String(entry.html));
    var src = entry && entry.source;
    if (src && src.owner && src.repo && src.path) {
      var branch = src.branch || 'main';
      var commit = entry.sourceCommit && /^[0-9a-f]{7,40}$/i.test(String(entry.sourceCommit))
        ? String(entry.sourceCommit)
        : '';
      var refs = [];
      if (commit) refs.push(commit);
      if (refs.indexOf(branch) < 0) refs.push(branch);
      return refs.reduce(function (chain, ref) {
        return chain.then(function (done) {
          if (done) return done;
          var base = catalogRawUrl(entry, ref);
          if (!base) return null;
          var url = base + '?v=' + encodeURIComponent(String(entry.version || entry.sha256 || '')) + '&t=' + Date.now();
          return fetch(url, { cache: 'no-store' }).then(function (res) {
            if (!res || !res.ok) return null;
            return res.text().then(function (text) {
              return text ? catalogFingerprintMatches(entry, text).then(function (ok) { return ok ? text : null; }) : null;
            });
          }).catch(function () { return null; });
        });
      }, Promise.resolve(null)).then(function (html) {
        if (html) return html;
        if (entry && entry.id) return getCatalogLegacyHtml(entry).then(function (legacy) {
          if (legacy) return legacy;
          throw new Error(entry.sha256 ? '__STALE__' : '__GONE__');
        });
        throw new Error(entry && entry.sha256 ? '__STALE__' : '__GONE__');
      });
    }
    if (entry && entry.id) {
      return getCatalogLegacyHtml(entry).then(function (html) {
        if (html) return html;
        throw new Error('__GONE__');
      });
    }
    throw new Error('__GONE__');
  }

  function getCatalogLegacyHtml(entry) {
    return state.db.collection('catalog').doc(entry.id).collection('full').doc('data').get()
      .then(function (snap) {
        if (!snap.exists) return '';
        var html = String((snap.data() || {}).html || '');
        return html ? catalogFingerprintMatches(entry, html).then(function (ok) { return ok ? html : ''; }) : '';
      })
      .catch(function () { return ''; });
  }

  function catalogSource(entry) {
    var now = new Date().toISOString();
    return {
      kind: 'catalog',
      catalogId: entry.id,
      catalogVersion: Number(entry.version) || 1,
      catalogCommit: entry.sourceCommit || '',
      authorAlias: entry.authorAlias || '',
      importedAt: now,
      snapshotAt: now,
      updatable: true,
    };
  }

  function openCatalog() {
    if (!navigator.onLine || state.usingCache) {
      toast('Necesitas conexión para explorar el catálogo.');
      return;
    }
    state.catalogOpener = document.activeElement;
    var box = $('catalog-modal');
    if (!box) return;
    box.classList.remove('d-none');
    syncModalInert();
    var input = $('catalog-search');
    if (input) input.value = state.catalogQuery || '';
    setTimeout(function () {
      var close = $('catalog-close');
      if (close) close.focus();
    }, 40);
    if (!state.catalogLoaded) loadCatalog();
    else renderCatalog();
  }

  function closeCatalog() {
    var box = $('catalog-modal');
    if (!box) return;
    box.classList.add('d-none');
    syncModalInert();
    restoreFocus(state.catalogOpener);
    state.catalogOpener = null;
  }

  function loadCatalog() {
    if (state.catalogBusy) return;
    state.catalogBusy = true;
    state.catalogLoaded = false;
    var loading = $('catalog-loading');
    var empty = $('catalog-empty');
    var noresults = $('catalog-noresults');
    if (loading) loading.classList.remove('d-none');
    if (empty) empty.classList.add('d-none');
    if (noresults) noresults.classList.add('d-none');
    state.db.collection('catalog').orderBy('publishedAt', 'desc').limit(500).get()
      .then(function (snap) {
        state.catalogList = [];
        snap.forEach(function (doc) {
          state.catalogList.push(Object.assign({ id: doc.id }, doc.data() || {}));
        });
        state.catalogLoaded = true;
        renderCatalog();
      })
      .catch(function (e) {
        toast('No se pudo cargar el catálogo: ' + ((e && e.message) || e));
        if (empty) {
          empty.textContent = 'No se pudo cargar el catálogo. Inténtalo de nuevo.';
          empty.classList.remove('d-none');
        }
      })
      .then(function () {
        state.catalogBusy = false;
        if (loading) loading.classList.add('d-none');
      });
  }

  function installedCatalogProject(entry) {
    return state.projects.filter(function (p) {
      return isCatalogProject(p) && p.source.catalogId === entry.id;
    })[0] || null;
  }

  function renderCatalog() {
    var list = $('catalog-list');
    if (!list) return;
    list.replaceChildren();
    var loading = $('catalog-loading');
    var empty = $('catalog-empty');
    var noresults = $('catalog-noresults');
    if (loading) loading.classList.add('d-none');
    var words = String(state.catalogQuery || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    var items = state.catalogList.filter(function (entry) {
      if (!words.length) return true;
      var hay = ((entry.name || '') + ' ' + (entry.brief || '') + ' ' + (entry.authorAlias || '')).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
    if (empty) empty.classList.toggle('d-none', !!(state.catalogList.length || !state.catalogLoaded));
    if (noresults) noresults.classList.toggle('d-none', !(state.catalogLoaded && state.catalogList.length && words.length && !items.length));
    items.forEach(function (entry) {
      var installed = installedCatalogProject(entry);
      var current = installed ? Number(installed.source.catalogVersion) || 0 : 0;
      var version = Number(entry.version) || 1;
      var card = document.createElement('article');
      card.className = 'catalog-item';
      var head = document.createElement('div');
      head.className = 'catalog-item-head';
      var title = document.createElement('h3');
      title.className = 'catalog-item-name';
      title.textContent = entry.name || '(sin nombre)';
      head.appendChild(title);
      card.appendChild(head);
      var meta = document.createElement('p');
      meta.className = 'catalog-item-meta';
      meta.textContent = 'por ' + (entry.authorAlias || 'anónimo') + ' · v' + version +
        (entry.publishedAt ? ' · ' + dateLabel(entry.publishedAt) : '');
      card.appendChild(meta);
      if (entry.brief) {
        var brief = document.createElement('p');
        brief.className = 'catalog-item-brief';
        brief.textContent = entry.brief;
        card.appendChild(brief);
      }
      var action = document.createElement('button');
      action.type = 'button';
      action.className = 'btn btn-sm btn-primary catalog-item-action';
      if (installed && current >= version) {
        action.textContent = 'Instalada';
        action.disabled = true;
        action.classList.add('is-installed');
      } else if (installed) {
        action.textContent = 'Actualizar';
        action.classList.add('is-update');
      } else {
        action.textContent = 'Añadir';
      }
      action.addEventListener('click', function () {
        if (action.disabled) return;
        if (installed) updateCatalogProject(installed, entry, action);
        else addCatalogEntry(entry, action);
      });
      card.appendChild(action);
      list.appendChild(card);
    });
  }

  function catalogBusyButton(button, text) {
    if (!button) return;
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.disabled = true;
    button.textContent = text;
  }

  function catalogRestoreButton(button) {
    if (!button) return;
    button.disabled = false;
    button.textContent = button.dataset.label || 'Añadir';
    delete button.dataset.label;
  }

  function addCatalogEntry(entry, button) {
    if (!state.userDoc || !state.db) {
      toast('Inicia sesión con conexión para añadir apps.');
      return;
    }
    catalogBusyButton(button, 'Añadiendo…');
    getCatalogHtml(entry).then(function (html) {
      if (!looksLikeHtmlApp(html)) throw new Error('El catálogo devolvió un contenido que no parece una app.');
      var now = new Date().toISOString();
      var project = {
        id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        name: String(entry.name || 'App del catálogo').slice(0, 80),
        slug: uniqueProjectSlug(entry.name),
        brief: String(entry.brief || '').slice(0, 240),
        collection: 'app-' + uniqueProjectSlug(entry.name),
        imported: true,
        source: catalogSource(entry),
        env: {
          draft: { html: '', updatedAt: now },
          prod: { html: html, version: 1, publishedAt: now },
        },
        status: 'published',
        createdAt: now,
        favorito: false,
      };
      var next = state.projects.concat([project]);
      return writeProjectHtml(project, html, true).then(function () {
        return writeProjectsRoot(next).then(function () {
          state.filterEpoch += 1;
          state.favOnly = false;
          state.query = '';
          var search = $('search');
          if (search) search.value = '';
          applyProjects(next);
          saveCache();
          renderCatalog();
          toast('«' + project.name + '» añadida desde el catálogo.');
        });
      });
    }).catch(function (e) {
      catalogRestoreButton(button);
      toast(
        e && e.message === '__STALE__'
          ? 'El catálogo cambió mientras se añadía. Vuelve a intentarlo.'
          : 'No se pudo añadir la app: ' + ((e && e.message) || e),
      );
    });
  }

  function updateCatalogProject(project, entry, button) {
    if (!isCatalogProject(project)) {
      toast('Solo se pueden actualizar apps que vienen del catálogo.');
      return;
    }
    catalogBusyButton(button, 'Actualizando…');
    var load = entry ? Promise.resolve(entry) : state.db.collection('catalog').doc(project.source.catalogId).get()
      .then(function (snap) {
        if (!snap.exists) throw new Error('__GONE__');
        return Object.assign({ id: snap.id }, snap.data() || {});
      });
    load.then(function (fresh) {
      var version = Number(fresh.version) || 1;
      if (version <= (Number(project.source.catalogVersion) || 0)) {
        throw new Error('__CURRENT__');
      }
      return getCatalogHtml(fresh).then(function (html) {
        if (!looksLikeHtmlApp(html)) throw new Error('El catálogo devolvió un contenido que no parece una app.');
        var now = new Date().toISOString();
        var next = state.projects.map(function (p) {
          if (!p || p.id !== project.id) return p;
          var source = Object.assign({}, p.source || {}, catalogSource(fresh));
          var patch = {
            env: Object.assign({}, p.env, {
              prod: { html: html, version: ((p.env && p.env.prod && p.env.prod.version) || 1) + 1, publishedAt: now },
            }),
            source: source,
          };
          if (fresh.brief) patch.brief = String(fresh.brief).slice(0, 240);
          return Object.assign({}, p, patch);
        });
        return writeProjectHtml(project, html, false).then(function () {
          return writeProjectsRoot(next).then(function () {
            applyProjects(next);
            renderCatalog();
            toast('«' + project.name + '» actualizada desde el catálogo.');
          });
        });
      });
    }).catch(function (e) {
      catalogRestoreButton(button);
      if (e && e.message === '__CURRENT__') toast('Ya tienes la última versión del catálogo.');
      else if (e && e.message === '__GONE__') toast('La entrada ya no está disponible en el catálogo. Conservas tu copia.');
      else toast('No se pudo actualizar: ' + ((e && e.message) || e));
    });
  }

  function removeCatalogProject(project) {
    if (!isCatalogProject(project)) {
      toast('Solo se pueden quitar apps que vienen del catálogo.');
      return;
    }
    confirmAction({
      title: 'Quitar app del catálogo',
      message: '¿Quitar «' + project.name + '» del lanzador?\n\nTus datos en la base de datos no se borran; podrás volver a añadirla desde el catálogo.',
      ok: 'Quitar',
      cancel: 'Cancelar',
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      var next = state.projects.filter(function (p) { return p && p.id !== project.id; });
      writeProjectsRoot(next).then(function () {
        return state.db.collection('users').doc(state.uid).collection('projectHtml').doc(project.id).delete()
          .catch(function () { /* el HTML huérfano no bloquea */ });
      }).then(function () {
        state.filterEpoch += 1;
        applyProjects(next);
        toast('App quitada del lanzador. Tus datos siguen intactos.');
      }).catch(function (e) {
        toast('No se pudo quitar: ' + ((e && e.message) || e));
      });
    });
  }

  function catalogActions(app) {
    var raw = state.projects.filter(function (p) { return p && p.id === app.id; })[0];
    if (!isCatalogProject(raw)) return null;
    var row = document.createElement('div');
    row.className = 'app-catalog-actions';
    var update = document.createElement('button');
    update.type = 'button';
    update.className = 'btn btn-sm btn-ghost';
    update.textContent = 'Actualizar';
    update.addEventListener('click', function (ev) {
      ev.stopPropagation();
      updateCatalogProject(raw);
    });
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-sm btn-danger';
    remove.textContent = 'Quitar';
    remove.addEventListener('click', function (ev) {
      ev.stopPropagation();
      removeCatalogProject(raw);
    });
    row.append(update, remove);
    return row;
  }

  function openApp(app) {
    if (!navigator.onLine || state.usingCache) {
      toast('Necesitas conexión para desbloquear y abrir una aplicación.');
      return;
    }
    if (!state.userDoc) {
      toast('Inicia sesión con conexión para abrir tus aplicaciones.');
      return;
    }
    if (!state.passphrase) {
      openUnlock(app);
      return;
    }
    runApp(app);
  }

  function modalIsOpen(id) {
    var el = $(id);
    return !!(el && !el.classList.contains('d-none'));
  }

  function syncModalInert() {
    var open = modalIsOpen('unlock-modal') || modalIsOpen('confirm-modal') || modalIsOpen('catalog-modal');
    ['.app-shell', '.foot', '.skip-link', '.runner-view'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      if (open) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
    document.body.classList.toggle('modal-open', open);
  }

  function restoreFocus(el) {
    if (!el || !el.isConnected) return;
    setTimeout(function () {
      try { el.focus(); } catch (e) { /* nada */ }
    }, 0);
  }

  function activeModal() {
    if (modalIsOpen('confirm-modal')) return $('confirm-modal');
    if (modalIsOpen('unlock-modal')) return $('unlock-modal');
    if (modalIsOpen('catalog-modal')) return $('catalog-modal');
    return null;
  }

  function modalFocusables(modal) {
    if (!modal) return [];
    return Array.prototype.filter.call(
      modal.querySelectorAll('button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
      function (el) { return el.getClientRects().length > 0; },
    );
  }

  function openUnlock(app) {
    state.unlockOpener = document.activeElement;
    state.pendingApp = app;
    var name = $('unlock-app');
    if (name) name.textContent = app.name;
    var input = $('unlock-phrase');
    if (input) input.value = '';
    setUnlockError('');
    setUnlockBusy(false);
    renderUnlockMode();
    var box = $('unlock-modal');
    if (box) box.classList.remove('d-none');
    syncModalInert();
    var canUse =
      !!readBiometric() &&
      state.biometricSupported &&
      state.biometricFailures < BIOMETRIC_MAX_FAILURES;
    if (canUse) {
      // Sin preguntar: si hay biometría configurada, se activa de inmediato.
      var card = box && box.querySelector('.modal-card');
      if (card) { try { card.focus(); } catch (e) {} }
      biometricUnlock();
    } else {
      var phraseVisible = !readBiometric() || !state.biometricSupported ||
        state.biometricFailures >= BIOMETRIC_MAX_FAILURES;
      setTimeout(function () {
        if (!modalIsOpen('unlock-modal')) return;
        // No robamos el foco si el usuario (o un test) ya enfocó un control
        // del propio modal durante estos milisegundos iniciales.
        var active = document.activeElement;
        if (active && box && box.contains(active)) return;
        if (phraseVisible && input) input.focus();
        else {
          var close = $('unlock-close');
          if (close) close.focus();
        }
      }, 50);
    }
  }

  function closeUnlock(force) {
    if (state.unlockBusy && !force) return;
    var box = $('unlock-modal');
    if (box) box.classList.add('d-none');
    var input = $('unlock-phrase');
    if (input) {
      input.value = '';
      input.type = 'password';
    }
    var eye = $('unlock-eye');
    if (eye) {
      eye.textContent = 'Ver';
      eye.setAttribute('aria-pressed', 'false');
      eye.setAttribute('aria-label', 'Mostrar frase');
    }
    state.pendingApp = null;
    syncModalInert();
    var opener = state.unlockOpener;
    state.unlockOpener = null;
    restoreFocus(opener);
  }

  function setUnlockError(msg) {
    var box = $('unlock-error');
    if (!box) return;
    box.textContent = msg || '';
    box.classList.toggle('d-none', !msg);
  }

  function setUnlockBusy(busy) {
    state.unlockBusy = !!busy;
    var input = $('unlock-phrase');
    var submit = $('unlock-submit');
    var close = $('unlock-close');
    var cancel = $('unlock-cancel');
    if (input) input.disabled = !!busy;
    if (submit) {
      submit.disabled = !!busy;
      submit.textContent = busy ? 'Desbloqueando…' : 'Desbloquear';
    }
    if (close) close.disabled = !!busy;
    if (cancel) cancel.disabled = !!busy;
    var retry = $('unlock-biometric-retry');
    if (retry) retry.disabled = !!busy;
    var removeBio = $('unlock-remove-biometric');
    if (removeBio) removeBio.disabled = !!busy;
  }

  async function submitUnlock() {
    if (state.unlockBusy) return;
    var phraseEl = $('unlock-phrase');
    var phrase = phraseEl ? phraseEl.value : '';
    if (!phrase) {
      setUnlockError('Escribe tu frase maestra.');
      if (phraseEl) phraseEl.focus();
      return;
    }
    if (typeof AppCrypto === 'undefined' || typeof AppCrypto.verifyPassphrase !== 'function') {
      setUnlockError('El módulo de cifrado no está disponible. Recarga la app.');
      return;
    }
    if (!state.userDoc) {
      setUnlockError('No se pudo cargar tu cuenta. Vuelve a iniciar sesión.');
      return;
    }
    var intended = state.pendingApp;
    setUnlockError('');
    setUnlockBusy(true);
    try {
      var ok = await AppCrypto.verifyPassphrase(phrase, state.userDoc);
      if (!ok) {
        setUnlockError('Frase maestra incorrecta.');
        return;
      }
      state.gh = await AppCrypto.decryptObject(
        phrase,
        state.userDoc,
        state.userDoc.github,
      );
      state.fb = await AppCrypto.decryptObject(
        phrase,
        state.userDoc,
        state.userDoc.firebase,
      );
      state.passphrase = phrase;
      state.biometricFailures = 0;
      saveBiometricFailures();
      updateSecurityUi();
      var app = state.pendingApp;
      if (document.visibilityState === 'hidden' || app !== intended) {
        lockSession(false);
        return;
      }
      closeUnlock(true);
      showCommunity();
      if (document.visibilityState === 'hidden') {
        lockSession(false);
        return;
      }
      await maybeEnrollBiometric(phrase);
      if (!state.passphrase) return;
      if (document.visibilityState === 'hidden') {
        lockSession(false);
        return;
      }
      if (app) runApp(app);
    } catch (e) {
      setUnlockError(
        'No se pudo desbloquear: ' +
          ((e && e.message) || e) +
          '. Revisa tu frase y que la cuenta esté completa.',
      );
    } finally {
      setUnlockBusy(false);
    }
  }

  function confirmAction(opts) {
    opts = opts || {};
    if (state.confirmResolve) {
      try { state.confirmResolve(false); } catch (e) { /* nada */ }
      state.confirmResolve = null;
    }
    return new Promise(function (resolve) {
      state.confirmResolve = resolve;
      state.confirmOpener = document.activeElement;
      var title = $('confirm-title');
      var message = $('confirm-message');
      var ok = $('confirm-ok');
      var cancel = $('confirm-cancel');
      if (title) title.textContent = opts.title || 'Confirmar';
      if (message) message.textContent = opts.message || '';
      if (ok) {
        ok.textContent = opts.ok || 'Continuar';
        ok.className = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary');
      }
      if (cancel) cancel.textContent = opts.cancel || 'Cancelar';
      var box = $('confirm-modal');
      if (box) box.classList.remove('d-none');
      syncModalInert();
      setTimeout(function () {
        if (ok) ok.focus();
      }, 40);
    });
  }

  function settleConfirm(value) {
    var resolve = state.confirmResolve;
    state.confirmResolve = null;
    var box = $('confirm-modal');
    if (box) box.classList.add('d-none');
    syncModalInert();
    var opener = state.confirmOpener;
    state.confirmOpener = null;
    restoreFocus(opener);
    if (resolve) resolve(!!value);
  }

  async function saveServiceTokenField(id, entry) {
    var update = {
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    };
    if (/^[A-Za-z0-9_-]+$/.test(String(id))) {
      update['serviceTokens.' + id] = entry;
    } else {
      var map = Object.assign({}, state.userDoc.serviceTokens || {});
      map[id] = entry;
      update.serviceTokens = map;
    }
    await state.db.collection('users').doc(state.uid).update(update);
    state.userDoc.serviceTokens = Object.assign(
      {},
      state.userDoc.serviceTokens || {},
      { [id]: entry },
    );
  }

  function makeFilesBridge(slug) {
    if (!slug || !state.gh || !state.gh.token) return undefined;
    return {
      appSlug: slug,
      getToken: function () { return (state.gh && state.gh.token) || ''; },
      getRepos: function () {
        return (state.userDoc && state.userDoc.fileRepos) || [];
      },
      saveRepos: async function (list) {
        await state.db.collection('users').doc(state.uid).update({
          fileRepos: list,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
        state.userDoc.fileRepos = list;
      },
      confirmCreateRepo: async function (info) {
        var name = (info && info.name) || '';
        return await confirmAction({
          title: 'Crear repositorio de archivos',
          message:
            'La app «' + slug + '» quiere crear su repositorio privado «' +
            name + '» en tu GitHub. Solo podrá leer y escribir en él. ¿Quieres crearlo?',
          ok: 'Crear repositorio',
        });
      },
    };
  }

  function makeDbBridge(slug) {
    var self = projectBySlug(slug);
    if (!self) return undefined;
    function declared() {
      var spec = self.builder && self.builder.spec;
      var list = spec && Array.isArray(spec.appsVinculadas) ? spec.appsVinculadas : [];
      return list
        .map(function (s) { return String(s || '').trim(); })
        .filter(function (s) { return s && s !== slug && projectBySlug(s); });
    }
    function findTarget(id) {
      return projectBySlug(id);
    }
    return {
      getApps: function () {
        var out = declared().map(function (s) {
          var t = findTarget(s);
          return { id: s, name: (t && t.name) || s, mine: false };
        });
        out.push({ id: slug, name: self.name || slug, mine: true });
        return out;
      },
      resolve: function (appId) {
        var id = String(appId || '').trim();
        if (!id) return null;
        if (id === slug) return { collection: appCollection(slug), self: true };
        if (declared().indexOf(id) < 0) return null;
        return { collection: appCollection(id), self: false };
      },
      confirmAccess: async function (appId) {
        var id = String(appId || '').trim();
        if (!id || declared().indexOf(id) < 0) return false;
        var grants = (state.userDoc && state.userDoc.dbGrants) || {};
        var key = slug + '->' + id;
        if (grants[key] === true) return true;
        var target = findTarget(id);
        var ok = await confirmAction({
          title: 'Compartir datos entre apps',
          message:
            '«' + (self.name || slug) + '» quiere leer y escribir en los datos de «' +
            ((target && target.name) || id) +
            '». Podrá consultar y añadir o actualizar registros, pero no borrarlos. ¿Autorizas este acceso?',
          ok: 'Autorizar',
        });
        if (!ok) return false;
        var next = Object.assign({}, grants);
        next[key] = true;
        try {
          await state.db.collection('users').doc(state.uid).update({
            dbGrants: next,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
        } catch (e) {
          /* se autoriza igualmente en esta sesión */
        }
        state.userDoc.dbGrants = next;
        return true;
      },
    };
  }

  function makeServiceBridge(declared) {
    if (typeof Connections === 'undefined') return undefined;
    async function resolveService(name) {
      var catalog = (state.userDoc && state.userDoc.serviceCatalog) || [];
      var rec = null;
      for (var i = 0; i < catalog.length; i++) {
        var s = catalog[i];
        if (s && (String(s.name) === String(name) || String(s.slug) === String(name))) {
          rec = s;
          break;
        }
      }
      if (!rec) return null;
      var host = '';
      try { host = Connections.hostOf(rec.url); } catch (e) { host = ''; }
      if (!host) return null;
      var tokens = (state.userDoc && state.userDoc.serviceTokens) || {};
      var meta = tokens[rec.id] || {};
      var token = null;
      if (rec.tokenIn !== 'none') {
        if (!meta.enc) {
          toast(
            'El servicio «' + (rec.label || rec.name) +
              '» no tiene token. Configúralo en SecureDoc web.',
          );
          return null;
        }
        if (meta.expiresAt && meta.expiresAt !== 'none') {
          var exp = new Date(meta.expiresAt + 'T23:59:59');
          if (!isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
            toast('El token de «' + (rec.label || rec.name) + '» está vencido.');
            return null;
          }
        }
        try {
          var dec = await AppCrypto.decryptObject(
            state.passphrase,
            state.userDoc,
            meta.enc,
          );
          token = dec && dec.t;
        } catch (e) {
          toast('No se pudo descifrar el token de «' + (rec.label || rec.name) + '».');
          return null;
        }
        if (!token) return null;
      }
      if (meta.confirmedHost !== host) {
        var ok = await confirmAction({
          title: 'Confirmar servidor',
          message:
            'La app usará el servicio «' + (rec.label || rec.name) +
            '» en el servidor ' + host + '. ¿Autorizas conectarte a ese destino?',
          ok: 'Autorizar',
        });
        if (!ok) return null;
        var entry = Object.assign({}, meta, { confirmedHost: host });
        try {
          await saveServiceTokenField(rec.id, entry);
        } catch (e) {
          /* se usa en esta sesión aunque no se recuerde */
        }
        meta = entry;
      }
      var conn = {
        url: rec.url,
        tokenIn: rec.tokenIn || 'header',
        confirmedHost: host,
        decl: rec.decl && typeof rec.decl === 'object' ? rec.decl : null,
      };
      if (rec.tokenIn !== 'none') {
        conn.token = token;
        if (rec.tokenIn === 'query') {
          conn.tokenParam = rec.tokenParam;
        } else {
          conn.headerName = rec.tokenParam;
          conn.scheme =
            rec.scheme != null
              ? rec.scheme
              : String(rec.tokenParam || '').toLowerCase() === 'authorization'
                ? 'Bearer'
                : '';
        }
        if (meta.expiresAt && meta.expiresAt !== 'none') conn.expiresAt = meta.expiresAt;
      }
      return conn;
    }
    return {
      declared: declared,
      get: resolveService,
      onNeeded: function (name, reason) {
        toast(
          reason === 'expired'
            ? 'El servicio «' + name + '» necesita un token nuevo en tu Catálogo de Servicios.'
            : 'La app pidió el servicio «' + name + '», pero no está configurado en SecureDoc web.',
        );
      },
      onRejected: function (name, info) {
        toast(
          'El servicio «' + name + '» rechazó el token' +
            (info && info.status ? ' (HTTP ' + info.status + ')' : '') + '.',
        );
      },
      confirmLink: async function (info) {
        return await confirmAction({
          title: 'Abrir enlace externo',
          message:
            'La app quiere abrir ' + (info && info.url) +
            ' (' + ((info && info.host) || 'sitio externo') + '). Ábrelo solo si reconoces el destino.',
          ok: 'Abrir enlace',
        });
      },
      confirmWrite: async function (info) {
        return await confirmAction({
          title: 'Confirmar escritura',
          message:
            'La app quiere hacer una operación ' +
            ((info && info.method) || 'POST') + ' en ' +
            ((info && (info.label || info.host)) || 'un servicio externo') +
            '. Esta operación puede cambiar información. ¿La autorizas?',
          ok: 'Sí, continuar',
          danger: true,
        });
      },
      openUrl: function (url) {
        window.open(url, '_blank', 'noopener');
      },
    };
  }

  async function runApp(app) {
    var project = findProject(app);
    if (!project) {
      toast('No se encontró la definición de esta app.');
      return;
    }
    var slug = String(project.slug || project.id || '');
    if (!slug) {
      toast('Esta app no tiene un identificador válido.');
      return;
    }
    var seq = (state.runnerSeq += 1);
    showRunner(app, project);
    try {
      if (typeof AppRunner === 'undefined') {
        throw new Error('El motor de ejecución no está disponible.');
      }
      if (typeof UserFirebase === 'undefined') {
        throw new Error('La conexión con el Firebase del usuario no está disponible.');
      }
      if (!state.gh || !state.fb) {
        throw new Error('No se pudieron descifrar las credenciales de la cuenta.');
      }
      var html = await loadProjectHtml(project);
      if (seq !== state.runnerSeq) return;
      if (!html || !String(html).trim()) {
        throw new Error('Esta app no tiene una versión publicada disponible.');
      }
      var connOpts;
      if (typeof Connections !== 'undefined') {
        var decl = Connections.extractDeclaration(html);
        if (decl.found && !decl.ok) {
          toast(
            'La app declara servicios con errores y no se activarán: ' +
              (decl.errors && decl.errors[0] ? decl.errors[0] : 'revisa la declaración.'),
          );
        } else if (decl.found && decl.value && decl.value.length) {
          connOpts = makeServiceBridge(decl.value);
        }
      }
      var runner = AppRunner.open({
        iframe: $('runner-frame'),
        html: html,
        url:
          project.source && project.source.kind === 'url' &&
          /^https:\/\//i.test(String(project.source.url || ''))
            ? String(project.source.url)
            : '',
        collection: appCollection(slug),
        appName: app.name,
        getDb: getDb,
        libVersions: libraryVersions(),
        connections: connOpts,
        files: makeFilesBridge(slug),
        db: makeDbBridge(slug),
        onNetworkRequest: app.imported
          ? function (info) { showRunnerNet(info); }
          : undefined,
      });
      if (seq !== state.runnerSeq) {
        try { runner.destroy(); } catch (e) { /* nada */ }
        return;
      }
      state.runner = runner;
      state.runnerApp = app;
      var status = $('runner-status');
      if (status) status.classList.add('d-none');
      hideRunnerError();
    } catch (e) {
      if (seq === state.runnerSeq) showRunnerError(e);
    }
  }

  /* ------------------------ Fase 3: biometría y bloqueo ------------------------ */
  var BIOMETRIC_KEY = 'sd.movil.biometric.v1';
  var BIOMETRIC_FAIL_KEY = 'sd.movil.biofail.v1';
  var BIOMETRIC_MAX_FAILURES = 4;

  function randomBytes(n) {
    var out = new Uint8Array(n);
    crypto.getRandomValues(out);
    return out;
  }

  function bytesToB64(value) {
    var bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64ToBytes(value) {
    var bin = atob(String(value || ''));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function readBiometric() {
    try {
      var raw = localStorage.getItem(BIOMETRIC_KEY);
      if (!raw) return null;
      var bio = JSON.parse(raw);
      if (
        !bio ||
        bio.v !== 1 ||
        !bio.credentialId ||
        !bio.salt ||
        !bio.iv ||
        !bio.data
      ) {
        return null;
      }
      return bio;
    } catch (e) {
      return null;
    }
  }

  function readBiometricFailures() {
    try {
      var n = Number(localStorage.getItem(BIOMETRIC_FAIL_KEY));
      if (!isFinite(n) || n < 0) return 0;
      return Math.min(Math.floor(n), BIOMETRIC_MAX_FAILURES);
    } catch (e) {
      return 0;
    }
  }

  function saveBiometricFailures() {
    try {
      if (state.biometricFailures > 0) {
        localStorage.setItem(BIOMETRIC_FAIL_KEY, String(state.biometricFailures));
      } else {
        localStorage.removeItem(BIOMETRIC_FAIL_KEY);
      }
    } catch (e) { /* nada */ }
  }

  function clearBiometric() {
    try { localStorage.removeItem(BIOMETRIC_KEY); } catch (e) { /* nada */ }
    state.biometricFailures = 0;
    saveBiometricFailures();
    refreshUnlockBiometric();
    updateSecurityUi();
  }

  function updateSecurityUi() {
    var lock = $('btn-lock');
    if (lock) lock.classList.toggle('d-none', !state.passphrase);
    var enable = $('btn-enable-bio');
    if (enable) {
      var canEnable = !!(
        state.passphrase &&
        state.biometricSupported &&
        !state.biometricUnsupported &&
        !readBiometric()
      );
      enable.classList.toggle('d-none', !canEnable);
    }
  }

  function renderUnlockMode() {
    var bio = readBiometric();
    var canUse = !!(bio && state.biometricSupported);
    var failures = state.biometricFailures;
    var phrase = !canUse || failures >= BIOMETRIC_MAX_FAILURES;
    var panel = $('unlock-biometric-panel');
    var phraseBox = $('unlock-phrase-box');
    var divider = $('unlock-divider');
    var remove = $('unlock-remove-biometric');
    var retry = $('unlock-biometric-retry');
    var status = $('unlock-biometric-status');
    var submit = $('unlock-submit');
    var note = $('unlock-bio-note');
    if (note) {
      var noteText = '';
      if (state.biometricUnsupported && isIOS()) {
        noteText =
          'En iPhone/iPad, la biometría no está disponible en este navegador. Usa tu frase maestra.';
      } else if (state.biometricUnsupported) {
        noteText =
          'La biometría no está disponible en este navegador. Usa tu frase maestra.';
      } else if (isIOS() && phrase) {
        noteText =
          'En iPhone/iPad, si la biometría no está disponible, usa tu frase maestra.';
      }
      note.textContent = noteText;
      note.classList.toggle('d-none', !noteText);
    }
    if (panel) panel.classList.toggle('d-none', !canUse || phrase);
    if (phraseBox) phraseBox.classList.toggle('d-none', !phrase);
    if (divider) divider.classList.toggle('d-none', !(phrase && canUse));
    if (remove) remove.classList.toggle('d-none', !bio);
    if (retry) {
      retry.classList.toggle(
        'd-none',
        !(canUse && !phrase && failures > 0),
      );
    }
    if (submit) submit.classList.toggle('d-none', !phrase);
    if (status) {
      if (state.webauthnBusy) status.textContent = 'Esperando huella o rostro…';
      else if (failures >= BIOMETRIC_MAX_FAILURES && canUse) {
        status.textContent = 'No se reconoció. Usa tu frase maestra.';
      } else if (failures > 0 && !phrase) {
        status.textContent =
          'No se reconoció. Inténtalo de nuevo (' +
          failures +
          ' de ' +
          BIOMETRIC_MAX_FAILURES +
          ').';
      } else {
        status.textContent = 'Esperando huella o rostro…';
      }
    }
    var sub = $('unlock-sub');
    var strong = $('unlock-app');
    if (sub && strong) {
      var prefix =
        canUse && !phrase
          ? 'Usa tu huella o rostro para abrir '
          : 'Introduce tu frase maestra para abrir ';
      sub.replaceChildren(document.createTextNode(prefix), strong);
    }
  }

  function refreshUnlockBiometric() {
    renderUnlockMode();
  }

  async function detectBiometricSupport() {
    state.biometricSupported = false;
    try {
      if (
        window.PublicKeyCredential &&
        navigator.credentials &&
        crypto &&
        crypto.subtle &&
        typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
      ) {
        state.biometricSupported =
          await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      }
    } catch (e) {
      state.biometricSupported = false;
    }
    state.biometricUnsupported = !state.biometricSupported;
    var modal = $('unlock-modal');
    if (modal && !modal.classList.contains('d-none')) {
      // Si el modal ya está abierto, no cambiamos de modo ni lanzamos un
      // prompt sorpresa mientras el usuario escribe: se conserva lo mostrado.
      updateSecurityUi();
      return;
    }
    refreshUnlockBiometric();
    updateSecurityUi();
  }

  function lockSession(notify) {
    var hadSecrets = !!(state.passphrase || state.gh || state.fb || state.runner);
    hideCommunity();
    closeUnlock(true);
    var confirm = $('confirm-modal');
    if (confirm && !confirm.classList.contains('d-none')) settleConfirm(false);
    state.passphrase = '';
    state.gh = null;
    state.fb = null;
    if (state.runner || state.runnerApp) {
      closeRunner(true);
      try { history.replaceState({}, '', location.pathname); } catch (e) { /* nada */ }
    }
    if (typeof UserFirebase !== 'undefined' && typeof UserFirebase.teardown === 'function') {
      try {
        var teardown = UserFirebase.teardown();
        if (teardown && typeof teardown.catch === 'function') teardown.catch(function () {});
      } catch (e) { /* sin sesión de usuario */ }
    }
    updateSecurityUi();
    refreshUnlockBiometric();
    if (hadSecrets) {
      if (notify) {
        toast('Sesión bloqueada. Vuelve a desbloquear para abrir apps.');
      } else {
        state.lockedNotice = true;
      }
    }
  }

  function prfFromCredential(credential) {
    var ext = credential && typeof credential.getClientExtensionResults === 'function'
      ? credential.getClientExtensionResults()
      : {};
    var prf = ext && ext.prf;
    if (prf && prf.enabled === false) {
      throw new Error('El autenticador no admite la extensión PRF.');
    }
    var out = prf && prf.results && prf.results.first;
    return out ? new Uint8Array(out) : null;
  }

  async function getPrfAssertion(credentialIdB64, saltB64) {
    if (!navigator.credentials || typeof navigator.credentials.get !== 'function') {
      throw new Error('Este navegador no permite autenticación WebAuthn.');
    }
    var assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        timeout: 60000,
        allowCredentials: [
          {
            type: 'public-key',
            id: b64ToBytes(credentialIdB64),
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        extensions: {
          prf: { eval: { first: b64ToBytes(saltB64) } },
        },
      },
    });
    if (!assertion) throw new Error('No se obtuvo una aserción WebAuthn.');
    var prf = prfFromCredential(assertion);
    if (!prf) throw new Error('El autenticador no devolvió la clave PRF.');
    return prf;
  }

  async function enrollBiometric(phrase) {
    if (!state.biometricSupported) {
      throw new Error('Este dispositivo no tiene un autenticador de plataforma disponible.');
    }
    if (!state.userDoc || !state.email) {
      throw new Error('No se pudo identificar la cuenta.');
    }
    state.webauthnBusy = true;
    try {
      var salt = randomBytes(32);
      var credential = await navigator.credentials.create({
        publicKey: {
          challenge: randomBytes(32),
          rp: { name: 'SecureDoc Móvil' },
          user: {
            id: randomBytes(16),
            name: state.email,
            displayName: state.name || state.email,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred',
          },
          timeout: 60000,
          attestation: 'none',
          extensions: {
            prf: { eval: { first: salt } },
          },
        },
      });
      if (!credential || !credential.rawId) {
        throw new Error('No se pudo crear la credencial biométrica.');
      }
      var credentialId = bytesToB64(credential.rawId);
      var prf = prfFromCredential(credential);
      if (!prf) {
        // Algunos autenticadores solo entregan PRF en la aserción, no al crear.
        prf = await getPrfAssertion(credentialId, bytesToB64(salt));
      }
      var wrapped = await wrapPhrase(prf, phrase, credentialId);
      var bio = {
        v: 1,
        credentialId: credentialId,
        salt: bytesToB64(salt),
        iv: wrapped.iv,
        data: wrapped.data,
        uid: state.uid,
        email: String(state.email || '').toLowerCase(),
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem(BIOMETRIC_KEY, JSON.stringify(bio));
      state.biometricUnsupported = false;
      updateSecurityUi();
      refreshUnlockBiometric();
      toast('Desbloqueo con huella o rostro activado.');
      return true;
    } finally {
      state.webauthnBusy = false;
    }
  }

  async function biometricUnlock() {
    if (state.webauthnBusy || state.unlockBusy) return;
    var bio = readBiometric();
    var canUse = !!(bio && state.biometricSupported);
    if (!canUse || state.biometricFailures >= BIOMETRIC_MAX_FAILURES) {
      state.biometricFailures = BIOMETRIC_MAX_FAILURES;
      saveBiometricFailures();
      renderUnlockMode();
      var fallbackInput = $('unlock-phrase');
      if (fallbackInput) fallbackInput.focus();
      return;
    }
    var app = state.pendingApp;
    var intended = app;
    setUnlockError('');
    setUnlockBusy(true);
    state.webauthnBusy = true;
    renderUnlockMode();
    try {
      var prf = await getPrfAssertion(bio.credentialId, bio.salt);
      var phrase = await unwrapPhrase(prf, bio);
      var ok = await AppCrypto.verifyPassphrase(phrase, state.userDoc);
      if (!ok) {
        clearBiometric();
        state.biometricFailures = BIOMETRIC_MAX_FAILURES;
        saveBiometricFailures();
        throw new Error('La frase guardada ya no es válida. Usa tu frase maestra.');
      }
      state.gh = await AppCrypto.decryptObject(
        phrase,
        state.userDoc,
        state.userDoc.github,
      );
      state.fb = await AppCrypto.decryptObject(
        phrase,
        state.userDoc,
        state.userDoc.firebase,
      );
      state.passphrase = phrase;
      state.biometricFailures = 0;
      saveBiometricFailures();
      if (document.visibilityState === 'hidden' || state.pendingApp !== intended) {
        lockSession(false);
        return;
      }
      closeUnlock(true);
      updateSecurityUi();
      showCommunity();
      if (app) runApp(app);
    } catch (e) {
      var isCancel =
        e && (e.name === 'NotAllowedError' || e.name === 'AbortError');
      if (isCancel) {
        state.biometricFailures += 1;
        saveBiometricFailures();
        if (state.biometricFailures >= BIOMETRIC_MAX_FAILURES) {
          state.biometricFailures = BIOMETRIC_MAX_FAILURES;
          saveBiometricFailures();
          setUnlockError(
            'No se reconoció la huella o el rostro ' + BIOMETRIC_MAX_FAILURES + ' veces. Usa tu frase maestra.',
          );
        } else {
          setUnlockError(
            'No se reconoció. Inténtalo de nuevo (' +
              state.biometricFailures +
              ' de ' +
              BIOMETRIC_MAX_FAILURES +
              ').',
          );
        }
      } else {
        // Un fallo técnico (autenticador eliminado, PRF no disponible, etc.)
        // no debe encerrar al usuario: se abre el respaldo por frase.
        state.biometricFailures = BIOMETRIC_MAX_FAILURES;
        saveBiometricFailures();
        setUnlockError(
          'No se pudo usar la biometría: ' +
            ((e && e.message) || e) +
            '. Usa tu frase maestra.',
        );
      }
    } finally {
      state.webauthnBusy = false;
      setUnlockBusy(false);
      renderUnlockMode();
      var modal = $('unlock-modal');
      var modalOpen = !!(modal && !modal.classList.contains('d-none'));
      var phraseNow = !readBiometric() || !state.biometricSupported ||
        state.biometricFailures >= BIOMETRIC_MAX_FAILURES;
      if (modalOpen && phraseNow) {
        var inputNow = $('unlock-phrase');
        if (inputNow) setTimeout(function () { try { inputNow.focus(); } catch (e) {} }, 0);
      } else if (modalOpen) {
        var retry = $('unlock-biometric-retry');
        if (retry) setTimeout(function () { try { retry.focus(); } catch (e) {} }, 0);
      }
    }
  }

  async function maybeEnrollBiometric(phrase, force) {
    if (!phrase || readBiometric() || state.webauthnBusy) return;
    if (!force && state.biometricUnsupported) return;
    // En iOS no forzamos un prompt biométrico que puede no existir; el
    // usuario puede intentarlo explícitamente desde «Huella».
    if (isIOS() && !force) return;
    if (!force && state.bioPrompted) return;
    state.bioPrompted = true;
    await detectBiometricSupport();
    if (!state.biometricSupported) return;
    var ok = await confirmAction({
      title: 'Activar desbloqueo biométrico',
      message:
        'La huella o el rostro no guardan tu frase. Desbloquean una copia cifrada de la frase con una clave del autenticador; si falla, siempre puedes usar la frase maestra. ¿Quieres activarlo en este dispositivo?',
      ok: 'Activar huella',
    });
    if (!ok) return;
    try {
      await enrollBiometric(phrase);
    } catch (e) {
      var cancelled = e && e.name === 'NotAllowedError';
      if (!cancelled) {
        state.biometricUnsupported = true;
        updateSecurityUi();
        refreshUnlockBiometric();
      }
      toast(
        (isIOS()
          ? 'La biometría no está disponible en este navegador de iPhone/iPad. Usa tu frase maestra.'
          : 'No se pudo activar el desbloqueo biométrico: ' +
            ((e && e.message) || e) +
            ' Puedes seguir usando tu frase maestra.'),
      );
    }
  }

  async function wrapPhrase(prf, phrase, credentialId) {
    var key = await crypto.subtle.importKey(
      'raw',
      prf,
      { name: 'AES-GCM' },
      false,
      ['encrypt'],
    );
    var iv = randomBytes(12);
    var aad = new TextEncoder().encode('SecureDocMovil:v1:' + credentialId);
    var cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv, additionalData: aad },
      key,
      new TextEncoder().encode(phrase),
    );
    return { iv: bytesToB64(iv), data: bytesToB64(cipher) };
  }

  async function unwrapPhrase(prf, bio) {
    var key = await crypto.subtle.importKey(
      'raw',
      prf,
      { name: 'AES-GCM' },
      false,
      ['decrypt'],
    );
    var aad = new TextEncoder().encode('SecureDocMovil:v1:' + bio.credentialId);
    var plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: b64ToBytes(bio.iv),
        additionalData: aad,
      },
      key,
      b64ToBytes(bio.data),
    );
    return new TextDecoder().decode(plain);
  }

  /* ------------------------------- Firebase ------------------------------- */
  function initFirebase() {
    if (!window.firebase || !window.FIREBASE_CONFIG) return false;
    try {
      if (!firebase.apps || !firebase.apps.length) {
        firebase.initializeApp(window.FIREBASE_CONFIG);
      }
      state.auth = firebase.auth();
      state.db = firebase.firestore();
      if (
        state.auth.setPersistence &&
        firebase.auth.Auth &&
        firebase.auth.Auth.Persistence
      ) {
        state.auth
          .setPersistence(firebase.auth.Auth.Persistence.LOCAL)
          .catch(function () { /* persistencia no disponible */ });
      }
      return true;
    } catch (e) {
      console.error('Firebase no disponible:', e);
      return false;
    }
  }

  /* --------------------------- PWA / instalación --------------------------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function (e) {
      console.warn('No se pudo registrar el service worker:', e);
    });
  }

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIOS() {
    var ua = navigator.userAgent || '';
    return (
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  }

  function isIOSSafari() {
    var ua = navigator.userAgent || '';
    return isIOS() && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  }

  function openInstallHelp() {
    var message;
    if (isIOS()) {
      message = isIOSSafari()
        ? 'Para instalar SecureDoc en iPhone o iPad:\n\n' +
          '1. Toca el botón Compartir (el cuadrado con la flecha hacia arriba).\n' +
          '2. Elige «Añadir a pantalla de inicio».\n' +
          '3. Confirma con «Añadir».\n\n' +
          'Se abrirá como una app, sin pasar por la App Store.'
        : 'En iPhone o iPad, abre esta página en Safari.\n\n' +
          'Después toca Compartir → «Añadir a pantalla de inicio».\n\n' +
          'Chrome, Firefox y otros navegadores de iOS no pueden instalar PWAs.';
    } else {
      message =
        'Usa el menú del navegador y elige «Instalar app» o ' +
        '«Añadir a pantalla de inicio».';
    }
    confirmAction({
      title: isIOS() ? 'Instalar en iPhone o iPad' : 'Instalar SecureDoc',
      message: message,
      ok: 'Entendido',
      cancel: 'Cerrar',
    });
  }

  function maybeShowIOSInstallHint() {
    var banner = $('ios-install-banner');
    if (!banner) return;
    if (isStandalone()) {
      banner.classList.add('d-none');
      return;
    }
    try {
      if (localStorage.getItem('sd.movil.ios-install-dismissed') === '1') {
        banner.classList.add('d-none');
        return;
      }
    } catch (e) { /* sin almacenamiento */ }
    // También se ofrece en Android/escritorio: tras rechazar el diálogo
    // nativo, Chrome puede tardar en volver a mostrarlo. Este aviso y el
    // botón de la barra mantienen la instalación accesible.
    banner.classList.remove('d-none');
  }

  function initInstall() {
    var btn = $('btn-install');
    if (!btn) return;

    var loginInstall = $('btn-ios-install-login');

    // iOS no dispara beforeinstallprompt: se explica el flujo de Safari.
    if (isIOS()) {
      if (isStandalone()) {
        btn.classList.add('d-none');
        if (loginInstall) loginInstall.classList.add('d-none');
        return;
      }
      btn.classList.remove('d-none');
      btn.title = 'Cómo instalar en iPhone o iPad';
      btn.setAttribute('aria-label', 'Cómo instalar en iPhone o iPad');
      btn.addEventListener('click', openInstallHelp);
      if (loginInstall) {
        loginInstall.classList.remove('d-none');
        loginInstall.addEventListener('click', openInstallHelp);
      }
      maybeShowIOSInstallHint();
      return;
    }
    if (loginInstall) loginInstall.classList.add('d-none');

    if (isStandalone()) {
      btn.classList.add('d-none');
      return;
    }
    // Chrome puede no volver a emitir beforeinstallprompt después de que el
    // usuario rechaza el diálogo. El acceso a instalar debe seguir visible:
    // si no hay prompt nativo, el botón explica cómo hacerlo desde el menú.
    btn.classList.remove('d-none');
    btn.title = 'Instalar SecureDoc';
    btn.setAttribute('aria-label', 'Instalar SecureDoc');
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      state.installPrompt = event;
      btn.classList.remove('d-none');
    });
    btn.addEventListener('click', function () {
      if (!state.installPrompt) {
        openInstallHelp();
        return;
      }
      var prompt = state.installPrompt;
      state.installPrompt = null;
      prompt.prompt();
      prompt.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          btn.classList.add('d-none');
          toast('SecureDoc se está instalando.');
        }
      }).catch(function () {});
    });
    window.addEventListener('appinstalled', function () {
      btn.classList.add('d-none');
      state.installPrompt = null;
      toast('SecureDoc Móvil instalado.');
    });
  }

  /* -------------------------------- eventos ------------------------------- */
  function wire() {
    var form = $('login-form');
    if (form) form.addEventListener('submit', signIn);
    var toggle = $('btn-password');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var pass = $('login-password');
        if (!pass) return;
        var show = pass.type === 'password';
        pass.type = show ? 'text' : 'password';
        toggle.textContent = show ? 'Ocultar' : 'Ver';
        toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
        toggle.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      });
    }
    var forgot = $('btn-forgot');
    if (forgot) forgot.addEventListener('click', resetPassword);
    var logout = $('btn-logout');
    if (logout) logout.addEventListener('click', signOut);
    var catalogBtn = $('btn-catalog');
    if (catalogBtn) catalogBtn.addEventListener('click', openCatalog);
    var catalogClose = $('catalog-close');
    if (catalogClose) catalogClose.addEventListener('click', closeCatalog);
    var catalogSearch = $('catalog-search');
    if (catalogSearch) catalogSearch.addEventListener('input', function () {
      state.catalogQuery = catalogSearch.value || '';
      renderCatalog();
    });
    var catalogModal = $('catalog-modal');
    if (catalogModal) catalogModal.addEventListener('click', function (ev) {
      if (ev.target === catalogModal) closeCatalog();
    });
    var refresh = $('btn-refresh');
    if (refresh) {
      refresh.addEventListener('click', function () {
        if (state.user) loadUser(state.user);
        else if (state.usingCache) window.location.reload();
      });
    }
    var search = $('search');
    if (search) {
      search.addEventListener('input', function () {
        state.filterEpoch += 1;
        state.query = search.value;
        hideDeepBanner();
        renderApps();
      });
    }
    var favFilter = $('btn-fav-filter');
    if (favFilter) {
      favFilter.addEventListener('click', function () {
        setFavOnly(!state.favOnly);
      });
    }
    document.querySelectorAll('[data-apps-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setViewMode(btn.getAttribute('data-apps-view'));
      });
    });
    var emptyClear = $('empty-clear');
    if (emptyClear) {
      emptyClear.addEventListener('click', function () {
        state.filterEpoch += 1;
        state.query = '';
        var input = $('search');
        if (input) input.value = '';
        state.favOnly = false;
        saveCache();
        renderApps();
        if (state.userDoc && state.db && !state.usingCache) {
          state.userDoc.profile = Object.assign({}, state.userDoc.profile, {
            appsFavOnly: false,
          });
          state.db
            .collection('users')
            .doc(state.uid)
            .update({
              'profile.appsFavOnly': false,
              updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            })
            .catch(function (e) {
              toast('No se pudo guardar la preferencia de favoritas: ' + ((e && e.message) || e));
            });
        }
      });
    }
    var retry = $('btn-retry');
    if (retry) {
      retry.addEventListener('click', function () {
        if (state.user) loadUser(state.user);
        else window.location.reload();
      });
    }
    var errorLogout = $('btn-error-logout');
    if (errorLogout) errorLogout.addEventListener('click', signOut);

    var unlockSubmit = $('unlock-submit');
    if (unlockSubmit) unlockSubmit.addEventListener('click', submitUnlock);
    var unlockClose = $('unlock-close');
    if (unlockClose) unlockClose.addEventListener('click', closeUnlock);
    var unlockCancel = $('unlock-cancel');
    if (unlockCancel) unlockCancel.addEventListener('click', closeUnlock);
    var unlockEye = $('unlock-eye');
    if (unlockEye) {
      unlockEye.addEventListener('click', function () {
        var input = $('unlock-phrase');
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        unlockEye.textContent = show ? 'Ocultar' : 'Ver';
        unlockEye.setAttribute('aria-pressed', show ? 'true' : 'false');
        unlockEye.setAttribute('aria-label', show ? 'Ocultar frase' : 'Mostrar frase');
      });
    }
    var unlockPhrase = $('unlock-phrase');
    if (unlockPhrase) {
      unlockPhrase.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          submitUnlock();
        }
      });
    }
    var unlockBox = $('unlock-modal');
    if (unlockBox) {
      unlockBox.addEventListener('click', function (ev) {
        if (ev.target === unlockBox && !state.unlockBusy) closeUnlock();
      });
    }

    var confirmOk = $('confirm-ok');
    if (confirmOk) confirmOk.addEventListener('click', function () { settleConfirm(true); });
    var confirmCancel = $('confirm-cancel');
    if (confirmCancel) confirmCancel.addEventListener('click', function () { settleConfirm(false); });
    var confirmBox = $('confirm-modal');
    if (confirmBox) {
      confirmBox.addEventListener('click', function (ev) {
        if (ev.target === confirmBox) settleConfirm(false);
      });
    }

    var lockBtn = $('btn-lock');
    if (lockBtn) lockBtn.addEventListener('click', function () { lockSession(true); });
    var enableBio = $('btn-enable-bio');
    if (enableBio) {
      enableBio.addEventListener('click', function () {
        if (state.passphrase) maybeEnrollBiometric(state.passphrase, true);
      });
    }
    var bioRetry = $('unlock-biometric-retry');
    if (bioRetry) bioRetry.addEventListener('click', biometricUnlock);
    var bioRemove = $('unlock-remove-biometric');
    if (bioRemove) {
      bioRemove.addEventListener('click', function () {
        clearBiometric();
        setUnlockError('Desbloqueo biométrico eliminado de este dispositivo.');
      });
    }

    var iosHelp = $('btn-ios-help');
    if (iosHelp) iosHelp.addEventListener('click', openInstallHelp);
    var iosDismiss = $('btn-ios-dismiss');
    if (iosDismiss) {
      iosDismiss.addEventListener('click', function () {
        var banner = $('ios-install-banner');
        if (banner) banner.classList.add('d-none');
        try { localStorage.setItem('sd.movil.ios-install-dismissed', '1'); } catch (e) { /* nada */ }
      });
    }

    var runnerBack = $('runner-back');
    if (runnerBack) runnerBack.addEventListener('click', backFromRunner);
    var runnerClose = $('runner-close');
    if (runnerClose) runnerClose.addEventListener('click', backFromRunner);
    var runnerErrBack = $('runner-error-back');
    if (runnerErrBack) runnerErrBack.addEventListener('click', backFromRunner);
    window.addEventListener('popstate', function () {
      var view = $('runner-view');
      if (view && !view.classList.contains('d-none')) closeRunner(true);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        if (state.webauthnBusy) return;
        // Mirar un dato en otra app del teléfono no debe destruir el runner
        // ni perder el estado de la app interna. El bloqueo manual sigue
        // cerrando la app y limpiando credenciales.
        if (runnerIsOpen()) {
          state.runnerSuspended = true;
          return;
        }
        lockSession(false);
      } else if (state.runnerSuspended) {
        state.runnerSuspended = false;
      } else if (state.lockedNotice) {
        state.lockedNotice = false;
        toast('Sesión bloqueada. Vuelve a desbloquear para abrir apps.');
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Tab') {
        var modal = activeModal();
        if (!modal) return;
        var items = modalFocusables(modal);
        if (!items.length) return;
        var first = items[0];
        var last = items[items.length - 1];
        var active = document.activeElement;
        if (ev.shiftKey && (active === first || !modal.contains(active))) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && (active === last || !modal.contains(active))) {
          ev.preventDefault();
          first.focus();
        }
        return;
      }
      if (ev.key !== 'Escape') return;
      var confirm = $('confirm-modal');
      if (confirm && !confirm.classList.contains('d-none')) {
        settleConfirm(false);
        return;
      }
      var unlock = $('unlock-modal');
      if (unlock && !unlock.classList.contains('d-none') && !state.unlockBusy) closeUnlock();
      var catalog = $('catalog-modal');
      if (catalog && !catalog.classList.contains('d-none')) closeCatalog();
    });

    window.addEventListener('offline', function () {
      state.offline = true;
      var banner = $('offline-banner');
      if (banner) {
        banner.textContent = 'Sin conexión. Mostrando los datos disponibles.';
        banner.classList.remove('d-none');
      }
      renderApps({ animate: false });
    });
    window.addEventListener('online', function () {
      state.offline = false;
      if (state.usingCache) {
        window.location.reload();
        return;
      }
      var banner = $('offline-banner');
      if (banner) banner.classList.add('d-none');
      renderApps({ animate: false });
    });
  }

  function readDeepLink() {
    try {
      var params = new URLSearchParams(window.location.search);
      state.requestedSlug = String(params.get('app') || '').trim();
    } catch (e) {
      state.requestedSlug = '';
    }
  }

  function boot() {
    readDeepLink();
    state.biometricFailures = readBiometricFailures();
    try {
      var savedView = localStorage.getItem('securedoc:apps-view');
      if (savedView === 'grid' || savedView === 'list') state.viewMode = savedView;
    } catch (e) { /* sin almacenamiento */ }
    wire();
    registerSW();
    initInstall();
    updateSecurityUi();
    detectBiometricSupport();
    if (window.SecureDocTheme && typeof window.SecureDocTheme.apply === 'function') {
      window.SecureDocTheme.apply();
      setInterval(function () { window.SecureDocTheme.apply(); }, 60000);
    }

    if (!initFirebase()) {
      var cache = readCache();
      if (cache) {
        showCached(cache, 'Firebase no está disponible. Mostrando la última lista guardada.');
      } else {
        setLoginAlert('No se pudo cargar Firebase. Revisa tu conexión y vuelve a abrir la app.');
        showView('login-view');
      }
      return;
    }

    // No mostrar el formulario de acceso mientras Firebase restaura la
    // sesión persistida: si el usuario ya entró, irá directo a sus apps.
    var authLoading = $('loading-text');
    if (authLoading) authLoading.textContent = 'Comprobando sesión…';
    showView('loading-view');
    state.auth.onAuthStateChanged(function (user) {
      if (user) {
        loadUser(user);
      } else if (!navigator.onLine) {
        var cache = readCache();
        if (cache) showCached(cache, 'Sin conexión. Mostrando la última lista guardada.');
        else showLogin();
      } else {
        showLogin();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
