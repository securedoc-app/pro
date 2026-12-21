(() => {
  const items = [
    ["Mis apps", "./home.html", "Ejecutar tus aplicaciones"],
    ["Documentos", "./documents.html", "Tus archivos en GitHub"],
    ["Crear vacía", "./create.html", "Estructura inicial en tu workspace"],
    ["Crear con IA", "./build.html", "Prompt para IA externa + HTML manual"],
    ["Mantenimiento", "./edit.html", "Lock, diff, apply y release"],
    ["Ejecutar", "./run.html", "Abrir una app con tus datos"],
    ["Datos", "./data.html", "Consultar una app a la vez"],
    ["Catálogo", "./catalog.html", "Importar apps compartidas"],
    ["Servicios", "./services.html", "Configurar tokens de servicios"],
    ["Estructura", "./structure.html", "Ver el mapa semántico"],
    ["Vincular tenant", "./tenant.html", "Completar GitHub + Firebase"],
    ["Migración legacy", "./migrate.html", "Copiar HTML central a tu workspace"],
    ["Cuenta", "./account.html", "Perfil, seguridad y administración"],
    ["Móvil Next", "./movil/", "PWA móvil instalable"],
    ["Soporte", "./support.html", "Chat privado con SecureDoc"],
    ["Consola antigua", "./legacy/", "Builder y desarrollo existente"]
  ];
  function addSkip() {
    if (document.querySelector(".skip")) return;
    const main = document.querySelector("main"); if (!main) return; main.id = main.id || "sd-main"; main.tabIndex = -1;
    const a = document.createElement("a"); a.className = "skip"; a.href = "#" + main.id; a.textContent = "Saltar al contenido"; document.body.prepend(a);
  }
  function addContext() {
    if (document.querySelector(".sd-context")) return;
    const labels = { home: "Mis apps", documents: "Documentos", create: "Crear app", build: "Desarrollar", edit: "Mantenimiento", run: "Ejecutar", data: "Datos", catalog: "Catálogo", services: "Servicios", structure: "Estructura", tenant: "Vincular tenant", migrate: "Migración legacy", account: "Cuenta", support: "Soporte", login: "Iniciar sesión" };
    const file = (location.pathname.split("/").pop() || "").replace(".html", "");
    const label = labels[file]; if (!label) return;
    const main = document.querySelector("main"); if (!main) return;
    const bar = document.createElement("nav"); bar.className = "sd-context"; bar.setAttribute("aria-label", "Contexto de navegación");
    bar.innerHTML = `<a class="context-brand" href="./home.html" aria-label="SecureDoc"><span class="brand-mark">S</span></a><a href="./menu.html">← Menú</a><span>·</span><strong>${label}</strong>`;
    main.insertBefore(bar, main.firstChild);
  }
  function build() {
    if (document.getElementById("sd-menu-root")) return;
    addSkip();
    addContext();
    const root = document.createElement("div");
    root.id = "sd-menu-root"; root.className = "sd-menu-root";
    root.innerHTML = `
      <button class="sd-menu-toggle" type="button" aria-expanded="false" aria-controls="sd-menu-panel">Menú <span>☰</span></button>
      <aside id="sd-menu-panel" class="sd-menu-panel" hidden aria-label="Menú de SecureDoc">
        <div class="sd-menu-head"><div><a class="brand-lockup sd-menu-brand" href="./home.html" aria-label="SecureDoc"><span class="brand-mark">S</span><span class="brand-type">SECUREDOC<span>/NEXT</span></span></a><p class="eyebrow">NAVEGACIÓN</p><h2>Navegar.</h2></div><button class="sd-menu-close" type="button" aria-label="Cerrar menú">×</button></div>
        <nav class="sd-menu-list">${items.map(([label, href, desc]) => { const active = href.split("/").pop() === (location.pathname.split("/").pop() || ""); return `<a href="${href}"${active ? ' class="is-active" aria-current="page"' : ""}><strong>${label}</strong><small>${desc}</small></a>`; }).join("")}</nav>
        <p class="sd-menu-foot">Tu GitHub. Tu Firebase. Tu espacio.</p>
      </aside>`;
    document.body.append(root);document.body.classList.add('sd-has-menu');
    const toggle = root.querySelector(".sd-menu-toggle"), panel = root.querySelector(".sd-menu-panel"), close = root.querySelector(".sd-menu-close");
    const set = (open) => { panel.hidden = !open; toggle.setAttribute("aria-expanded", String(open)); if (open) panel.querySelector("a")?.focus(); else toggle.focus(); };
    toggle.onclick = () => set(panel.hidden);
    close.onclick = () => set(false);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.hidden) set(false);
      if (e.key === "Tab" && !panel.hidden) {
        const f = [...panel.querySelectorAll("a,button,input,select,textarea,[tabindex]:not([tabindex='-1'])")].filter(x => !x.disabled && x.offsetParent !== null);
        if (!f.length) return; const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    document.addEventListener("click", (e) => { if (!root.contains(e.target) && !panel.hidden) set(false); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();

  if (document.getElementById("tenant-status")) {
    const loadScript = (src) => new Promise((resolve, reject) => {
      const s = document.createElement("script"); s.src = src; s.async = true;
      s.onload = resolve; s.onerror = reject; document.head.appendChild(s);
    });
    const start = async () => {
      try {
        if (!window.firebase) {
          await loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
          await loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
          await loadScript("./js/firebase-config.js");
        }
        if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
        firebase.auth().onAuthStateChanged(async (u) => {
          const el = document.getElementById("tenant-status");
          if (!u) { el.innerHTML = '<span>Sesión no iniciada.</span><a href="./tenant.html">Vincular tenant</a>'; return; }
          try {
            const r = await fetch("https://securedoc-broker.securedoc-app.workers.dev/v1/tenant", { headers: { Authorization: "Bearer " + await u.getIdToken() } });
            if (r.ok) { const t = await r.json(); el.innerHTML = '<span>Tenant activo · ' + t.githubOwner + '</span><a href="./structure.html">Ver estructura</a>'; }
            else { el.innerHTML = '<span>Tu cuenta aún no tiene tenant.</span><a href="./tenant.html">Completar vinculación</a>'; }
          } catch (e) { el.innerHTML = '<span>No se pudo verificar el tenant.</span><a href="./tenant.html">Abrir vinculación</a>'; }
        });
      } catch (e) {}
    };
    if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 1200);
  }


(() => {
  const file = (location.pathname.split("/").pop() || "").replace(".html", "");
  if (!file || file === "menu" || document.getElementById("sd-session")) return;
  const gates = {
    create: ["#create"],
    build: ["#create"],
    run: ["#run", "#release"],
    data: ["#open", "#query"],
    structure: ["#refresh"],
    tenant: ["#link"],
    services: ["#list button"],
    catalog: ["#list button"]
  };
  const main = document.querySelector("main"); if (!main) return;
  const banner = document.createElement("div");
  banner.id = "sd-session"; banner.className = "sd-session"; banner.hidden = true;
  banner.setAttribute("role", "status"); banner.setAttribute("aria-live", "polite");
  banner.innerHTML = '<div class="auth-gate-copy"><a class="brand-lockup" href="./login.html" aria-label="SecureDoc"><span class="brand-mark">S</span><span class="brand-type">SECUREDOC<span>/NEXT</span></span></a><p class="eyebrow">ACCESO PRIVADO</p><h2>Tu taller te espera.</h2><p class="muted">Inicia sesión para abrir tus apps, archivos y datos. Este módulo no muestra nada sin tu cuenta.</p><div class="auth-gate-actions"><a class="button button-ink" href="./login.html">Iniciar sesión</a><a class="button button-line" href="./tenant.html">Vincular tenant</a></div></div>';
  const context = main.querySelector(".sd-context");
  if (context) context.after(banner); else main.prepend(banner);
  const gate = (noUser) => {
    for (const sel of (gates[file] || [])) {
      for (const el of document.querySelectorAll(sel)) {
        if (el.tagName !== "BUTTON" && el.tagName !== "SELECT") continue;
        if (noUser) { el.dataset.sdGate = "1"; el.disabled = true; }
        else if (el.dataset.sdGate === "1") { delete el.dataset.sdGate; el.disabled = false; }
      }
    }
  };
  const apply = (noUser) => {
    if (noUser) { banner.hidden = false; gate(true); }
    else { banner.hidden = true; gate(false); }
    document.body.classList.toggle('sd-no-session', noUser);
    for (const el of main.children) {
      if (el === banner) continue;
      try { el.inert = noUser; } catch (e) {}
    }
  };
  let sessionTries = 0;
  const startSession = () => {
    try {
      if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) {
        firebase.auth().onAuthStateChanged((u) => apply(!u));
        return;
      }
    } catch (e) { /* seguimos esperando */ }
    if (sessionTries++ < 100) setTimeout(startSession, 50);
    else apply(true);
  };
  startSession();
})();
