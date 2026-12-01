/**
 * SecureDoc Móvil · Fase 1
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
    var q = normalize(state.query).trim();
    if (!q) return state.allApps.slice();
    var terms = q.split(/\s+/).filter(Boolean);
    return state.allApps.filter(function (app) {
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

  function appCard(app) {
    var card = document.createElement('article');
    card.className = 'app-card';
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
      toast('La ejecución de apps se habilitará en la Fase 2.');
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

    card.appendChild(body);
    return card;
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

  function renderApps() {
    var list = $('apps-list');
    var empty = $('apps-empty');
    var count = $('apps-count');
    if (!list) return;

    var apps = filteredApps();
    list.replaceChildren();

    if (count) {
      count.textContent =
        state.query
          ? apps.length + ' de ' + state.allApps.length
          : state.allApps.length + (state.allApps.length === 1 ? ' app' : ' apps');
    }

    if (!apps.length) {
      empty.classList.remove('d-none');
      var title = $('empty-title');
      var text = $('empty-text');
      if (title) {
        title.textContent = state.allApps.length
          ? 'Sin resultados'
          : 'No tienes apps publicadas';
      }
      if (text) {
        text.textContent = state.allApps.length
          ? 'Prueba con otro nombre o slug.'
          : 'Publica una app desde Desarrollo en SecureDoc web y aparecerá aquí.';
      }
    } else {
      empty.classList.add('d-none');
      apps.forEach(function (app) { list.appendChild(appCard(app)); });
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
            banner.textContent = 'Enlace directo a «' + target.name + '». La ejecución se habilitará en la Fase 2.';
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
      email: state.email,
      name: state.name,
      savedAt: new Date().toISOString(),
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
      if (!data.uid || !data.email) return null;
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
      });
    });
    return out;
  }

  function showCached(cache, notice) {
    state.usingCache = true;
    state.offline = true;
    state.uid = cache.uid;
    state.email = cache.email;
    state.name = cache.name || '';
    state.allApps = cachedApps(cache.apps);
    saveCache();
    var offline = $('offline-banner');
    if (offline) {
      offline.textContent = notice || 'Sin conexión. Mostrando la última lista guardada.';
      offline.classList.remove('d-none');
    }
    var sub = $('apps-sub');
    if (sub) sub.textContent = (state.name || state.email) + ' · última lista guardada';
    var logout = $('btn-logout');
    if (logout) logout.classList.remove('d-none');
    var foot = $('foot-state');
    if (foot) foot.textContent = 'Sin conexión · última lista';
    renderApps();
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

  function showLogin() {
    state.user = null;
    state.usingCache = false;
    state.offline = !navigator.onLine;
    state.allApps = [];
    var logout = $('btn-logout');
    if (logout) logout.classList.add('d-none');
    var offline = $('offline-banner');
    if (offline) offline.classList.add('d-none');
    var foot = $('foot-state');
    if (foot) foot.textContent = 'Fase 1 · lista de apps';
    setBusy(false);
    if (!navigator.onLine) {
      setLoginAlert('Sin conexión. Conéctate para iniciar sesión.');
    } else {
      setLoginAlert('');
    }
    showView('login-view');
  }

  function loadUser(user) {
    state.user = user;
    state.uid = user.uid;
    state.email = user.email || '';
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
        state.name = String(profile.name || '').trim();
        state.allApps = publishedApps(data.devProjects);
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
            (state.allApps.length === 1 ? ' app publicada' : ' apps publicadas');
        }
        var foot = $('foot-state');
        if (foot) foot.textContent = 'Conectado · ' + dateLabel(new Date().toISOString());
        saveCache();
        renderApps();
        showView('apps-view');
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
      clearCache();
      state.allApps = [];
      state.apps = [];
      state.uid = '';
      state.email = '';
      state.name = '';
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

  function initInstall() {
    var btn = $('btn-install');
    if (!btn || isStandalone()) return;
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      state.installPrompt = event;
      btn.classList.remove('d-none');
    });
    btn.addEventListener('click', function () {
      if (!state.installPrompt) {
        toast('Usa el menú de Chrome y elige «Instalar app» o «Añadir a pantalla de inicio».');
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
        state.query = search.value;
        renderApps();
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

    window.addEventListener('offline', function () {
      state.offline = true;
      var banner = $('offline-banner');
      if (banner) {
        banner.textContent = 'Sin conexión. Mostrando los datos disponibles.';
        banner.classList.remove('d-none');
      }
    });
    window.addEventListener('online', function () {
      state.offline = false;
      if (state.usingCache) {
        window.location.reload();
        return;
      }
      var banner = $('offline-banner');
      if (banner) banner.classList.add('d-none');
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
    wire();
    registerSW();
    initInstall();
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
