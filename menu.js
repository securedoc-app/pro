(() => {
  const API = 'https://securedoc-broker.securedoc-app.workers.dev';
  function applyTheme(theme) { if (theme !== 'dark' && theme !== 'paper') return; try { document.documentElement.setAttribute('data-theme', theme); if (document.body) document.body.setAttribute('data-theme', theme); localStorage.setItem('sd.theme', theme); } catch (e) {} }
  try { applyTheme(localStorage.getItem('sd.theme')); } catch (e) {}
  const groups = [
    { title: "APLICACIONES", items: [["Mis apps", "./home.html", "Ejecutar tus aplicaciones"], ["Ejecutar", "./run.html", "Abrir una app con tus datos"], ["Catálogo", "./catalog.html", "Importar apps compartidas"]] },
    { title: "ARCHIVOS", items: [["Documentos", "./documents.html", "Tus archivos en GitHub"]] },
    { title: "DESARROLLO", items: [["Crear app con IA", "./build.html", "Prompt para IA externa"], ["Mantenimiento", "./build.html?maintain=1", "Actualizar funcionalidad y script con IA"], ["Librerías", "./libraries.html", "Catálogo central compartido"], ["Datos", "./data.html", "Consultar una app a la vez"]] },
    { title: "CUENTA", items: [["Cuenta", "./account.html", "Perfil, seguridad y administración"], ["Móvil Next", "./movil/", "PWA móvil instalable"], ["Soporte", "./support.html", "Chat privado con SecureDoc"]] },
    { title: "AVANZADO", advanced: true, items: [["Servicios", "./services.html", "Configurar tokens de servicios"], ["Archivos", "./edit.html", "Editor manual, lock y release"], ["Estructura", "./structure.html", "Ver el mapa semántico"], ["Vincular tenant", "./tenant.html", "Completar GitHub + Firebase"], ["Migración legacy", "./migrate.html", "Copiar HTML central a tu workspace"], ["Consola antigua", "./legacy/", "Consola heredada durante la migración"]] }
  ];
  const helpByPage = {
    home: { title: "Mis apps", bullets: ["Abre una app con «Abrir»; la estrella la guarda en favoritas.", "Busca por nombre, brief o slug y ordena por recientes o nombre.", "Crea una app con IA o importa una desde el Catálogo."], manual: "./docs/manual_ejecucion.html" },
    documents: { title: "Documentos", bullets: ["Tus documentos viven en tu GitHub; SecureDoc no guarda copias.", "Crea un repositorio, sube archivos y compártelos desde aquí.", "Lo que gestionas en Archivos pertenece a tu espacio, no al centro."], manual: "./docs/manual_archivos.html" },
    run: { title: "Ejecutar", bullets: ["La frase maestra se pide una vez por pestaña; «Bloquear» la olvida.", "La app corre aislada y sus hosts externos piden permiso una vez.", "Usa «Crear release» solo cuando quieras publicar una versión."], manual: "./docs/manual_ejecucion.html" },
    account: { title: "Cuenta", bullets: ["Aquí cambias perfil, frase maestra y permisos de red.", "Los permisos se recuerdan por cuenta; puedes revocarlos aquí.", "«Salir» cierra la sesión; el candado solo olvida la frase."], manual: "./docs/manual_configuracion.html" },
    catalog: { title: "Catálogo", bullets: ["Importa apps compartidas y actualiza las que ya importaste.", "Las apps importadas conservan su origen y su autor.", "Tus datos se guardan en tu Firebase, no en el catálogo."], manual: "./docs/manual_ejecucion.html" },
    build: { title: "Crear app con IA", bullets: ["Fase 1: analiza el alcance con tu IA y pega la definición funcional en JSON.", "Fase 2: copia el prompt de app con esa definición y pega el HTML.", "No se envía nada a una IA desde SecureDoc. La vista previa te deja revisar."], manual: "./docs/manual_desarrollo.html" },
    edit: { title: "Archivos avanzados", bullets: ["Editor manual de archivos con lock, diff, apply y release.", "Un release privado queda en tu GitHub; publicar lo lleva al catálogo.", "Para cambios de funcionalidad usa Mantenimiento, que trabaja en dos fases con IA."], manual: "./docs/manual_desarrollo.html" },
    data: { title: "Datos", bullets: ["Consulta una app a la vez con tu frase maestra.", "Los datos se leen desde tu Firebase, no desde el centro.", "El acceso se puede exportar o importar como respaldo."], manual: "./docs/manual_ejecucion.html" },
    services: { title: "Servicios", bullets: ["Configura los servicios externos y sus tokens.", "Los tokens se cifran con tu frase maestra.", "No compartas tokens ni los publiques en el catálogo."], manual: "./docs/manual_configuracion.html" },
    structure: { title: "Estructura", bullets: ["Consulta el mapa semántico de una app.", "Es una herramienta técnica; no cambia tus datos.", "Lo usarás sobre todo al mantener una app."], manual: "./docs/manual_desarrollo.html" },
    tenant: { title: "Vincular tenant", bullets: ["Une tu GitHub, tu workspace y tu Firebase.", "Verifica GitHub con OAuth y escribe tu frase maestra.", "La frase se usa solo en tu navegador."], manual: "./docs/manual_configuracion.html" },
    migrate: { title: "Migración legacy", bullets: ["Copia el HTML de la consola anterior a tu workspace.", "Verifica la migración antes de retirar la copia central.", "Escribe RETIRAR solo cuando ya tengas una copia válida."], manual: "./docs/manual_configuracion.html" },
    support: { title: "Soporte", bullets: ["Habla con SecureDoc desde este chat privado.", "No compartas contraseñas, frases maestras ni tokens.", "Las incidencias de acceso se pueden revisar desde aquí."], manual: "./docs/manual_configuracion.html" },
    libraries: { title: "Librerías", bullets: ["Solo administradores pueden publicar en el catálogo central.", "Cada publicación crea una versión y conserva el código en el repositorio compartido.", "Las apps resuelven las librerías por su slug y versión."], manual: "./docs/manual_desarrollo.html" },
    history: { title: "Historial", bullets: ["Lista los commits de la app con su definición y archivos.", "Restaurar crea un commit nuevo; no borra el historial.", "No toca los datos de la app, el catálogo ni las versiones publicadas."], manual: "./docs/manual_desarrollo.html" },
    menu: { title: "Todos los módulos", bullets: ["Aquí están todas las secciones agrupadas.", "Lo técnico y lo transitorio está en «Avanzado».", "El uso diario empieza en Mis apps y Documentos."], manual: "./docs/manual_ejecucion.html" }
  };
  function addSkip() {
    if (document.querySelector(".skip")) return;
    const main = document.querySelector("main"); if (!main) return; main.id = main.id || "sd-main"; main.tabIndex = -1;
    const a = document.createElement("a"); a.className = "skip"; a.href = "#" + main.id; a.textContent = "Saltar al contenido"; document.body.prepend(a);
  }
  function pageMark() {
    const hero = document.querySelector('.page-hero'); if (!hero || hero.querySelector('.page-mark')) return;
    const seed = [...(location.pathname.split('/').pop() || 'home')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'page-mark'); svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('aria-hidden', 'true');
    const circles = [0, 1, 2].map(i => { const r = 18 + ((seed >> (i * 2)) % 4) * 9; const rot = (seed % (360)) + i * 47; const x = 60 + Math.round(Math.cos((rot * Math.PI) / 180) * (12 + i * 7)); const y = 60 + Math.round(Math.sin((rot * Math.PI) / 180) * (12 + i * 7)); return `<circle cx="${x}" cy="${y}" r="${r}" class="ink"/>`; }).join('');
    const nodes = [0, 1, 2, 3].map(i => { const a = (seed + i * 83) % 360; return `<circle cx="${60 + Math.round(Math.cos((a * Math.PI) / 180) * 38)}" cy="${60 + Math.round(Math.sin((a * Math.PI) / 180) * 38)}" r="2" class="node"/>`; }).join('');
    svg.innerHTML = `<path d="M60 5 L113 60 L60 115 L7 60 Z" class="ink"/>${circles}${nodes}<path d="M30 ${45 + (seed % 20)} C50 20 70 90 90 ${45 + (seed % 25)}" class="ink"/>`;
    hero.append(svg);
  }
  function currentFile() { return (location.pathname.split("/").pop() || "home.html"); }
  function isActive(href) { const target = href.split("/").pop(); return target && target === currentFile(); }
  function navHtml() {
    return groups.map((g) => {
      const active = g.items.some(([, href]) => isActive(href));
      const links = g.items.map(([label, href, desc]) => `<a href="${href}"${isActive(href) ? ' class="is-active" aria-current="page"' : ""}><strong>${label}</strong><small>${desc}</small></a>`).join("");
      if (g.advanced) return `<details class="sd-nav-advanced"${active ? " open" : ""}><summary>${g.title}</summary>${links}</details>`;
      return `<div class="sd-nav-group"><p class="sd-nav-label">${g.title}</p>${links}</div>`;
    }).join("");
  }
  function build() {
    if (document.getElementById("sd-menu-root")) return;
    pageMark(); addSkip();
    const root = document.createElement("div");
    root.id = "sd-menu-root"; root.className = "sd-menu-root";
    root.innerHTML = `
      <aside class="sd-sidebar" aria-label="Navegación principal">
        <a class="brand-lockup" href="./home.html" aria-label="SecureDoc"><span class="brand-mark">S</span><span class="brand-type">SECUREDOC<span>/NEXT</span></span></a>
        <button class="sd-help-open sd-help-side" type="button" aria-label="Ayuda de esta pantalla"><span class="sd-help-mark">?</span> Ayuda</button>
        <nav class="sd-nav" aria-label="Secciones">${navHtml()}</nav>
        <div class="sd-session-box sd-side-session" hidden>
          <img class="sd-session-avatar" alt="" hidden><span class="sd-session-email"></span>
          <div class="sd-session-actions"><button class="sd-lock sd-session-visible" type="button" title="Bloquear la frase en esta pestaña">Bloquear</button><button class="sd-side-logout sd-logout sd-session-visible" type="button">Salir</button></div>
        </div>
      </aside>
      <div class="sd-mobilebar"><a class="brand-lockup" href="./home.html" aria-label="SecureDoc"><span class="brand-mark">S</span><span class="brand-type">SECUREDOC<span>/NEXT</span></span></a><div class="sd-mobilebar-actions"><button class="sd-help-open sd-help-icon" type="button" aria-label="Ayuda de esta pantalla">?</button><button class="sd-session-logout sd-logout sd-session-visible" type="button" aria-label="Cerrar sesión" hidden>Salir</button></div></div>
      <nav class="sd-bottomnav" aria-label="Navegación móvil">
        <a href="./home.html"${currentFile() === "home.html" ? ' class="is-active" aria-current="page"' : ""}><span>Apps</span></a>
        <a href="./documents.html"${currentFile() === "documents.html" ? ' class="is-active" aria-current="page"' : ""}><span>Archivos</span></a>
        <a href="./account.html"${currentFile() === "account.html" ? ' class="is-active" aria-current="page"' : ""}><span>Cuenta</span></a>
        <button id="sd-more" type="button" aria-expanded="false" aria-controls="sd-drawer"><span>Más</span></button>
      </nav>
      <div class="sd-drawer-scrim" id="sd-drawer-scrim" hidden></div>
      <aside class="sd-drawer" id="sd-drawer" hidden aria-label="Más navegación">
        <div class="sd-menu-head"><div><a class="brand-lockup sd-menu-brand" href="./home.html" aria-label="SecureDoc"><span class="brand-mark">S</span><span class="brand-type">SECUREDOC<span>/NEXT</span></span></a><p class="eyebrow">NAVEGACIÓN</p><h2>Más.</h2></div><button class="sd-drawer-close sd-menu-close" type="button" aria-label="Cerrar menú">×</button></div>
        <button class="sd-help-open sd-help-side" type="button" aria-label="Ayuda de esta pantalla"><span class="sd-help-mark">?</span> Ayuda</button>
        <nav class="sd-nav" aria-label="Secciones">${navHtml()}</nav>
        <div class="sd-session-box" hidden><img class="sd-session-avatar" alt="" hidden><span class="sd-session-email"></span><div class="sd-session-actions"><button class="sd-lock sd-session-visible" type="button" title="Bloquear la frase en esta pestaña">Bloquear</button><button class="sd-drawer-logout sd-logout sd-session-visible" type="button">Salir</button></div></div>
      </aside>
      <dialog id="sd-help" class="release-dialog" aria-labelledby="sd-help-title">
        <p class="eyebrow">AYUDA DE ESTA PANTALLA</p>
        <h2 id="sd-help-title"></h2>
        <ul class="sd-help-bullets" id="sd-help-list"></ul>
        <p class="micro" id="sd-help-more" hidden><a href="#" target="_blank" rel="noopener">Ver manual completo</a></p>
        <div class="release-actions"><button class="button button-ink" id="sd-help-close" type="button">Entendido</button></div>
      </dialog>`;
    document.body.append(root); document.body.classList.add("sd-has-menu");
    const drawer = root.querySelector("#sd-drawer"), scrim = root.querySelector("#sd-drawer-scrim"), more = root.querySelector("#sd-more"), close = root.querySelector(".sd-drawer-close");
    const setDrawer = (open) => { drawer.hidden = !open; scrim.hidden = !open; more.setAttribute("aria-expanded", String(open)); if (open) drawer.querySelector("a")?.focus(); else more.focus(); };
    more.onclick = () => setDrawer(drawer.hidden); close.onclick = () => setDrawer(false); scrim.onclick = () => setDrawer(false);
    const helpDialog = root.querySelector("#sd-help"), helpTitle = root.querySelector("#sd-help-title"), helpList = root.querySelector("#sd-help-list"), helpMore = root.querySelector("#sd-help-more"), helpLink = helpMore && helpMore.querySelector("a");
    const openHelp = () => {
      const key = currentFile().replace(/\.html$/, "");
      const h = helpByPage[key] || { title: "Ayuda", bullets: ["Usa la navegación lateral para moverte por la aplicación.", "El botón «Salir» cierra tu sesión; «Bloquear» solo olvida la frase.", "Si algo no responde, recarga o vuelve a iniciar sesión."], manual: "./docs/manual_configuracion.html" };
      helpTitle.textContent = h.title;
      helpList.replaceChildren(...h.bullets.map((txt) => { const li = document.createElement("li"); li.textContent = txt; return li; }));
      if (helpMore && helpLink) { helpMore.hidden = !h.manual; if (h.manual) helpLink.href = h.manual; }
      helpDialog.showModal();
    };
    root.querySelectorAll(".sd-help-open").forEach((b) => { b.onclick = openHelp; });
    const helpClose = root.querySelector("#sd-help-close"); if (helpClose) helpClose.onclick = () => helpDialog.close();
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drawer.hidden) setDrawer(false); });
    const ghKeys = ["sd_github_user_token", "sd_github_user_token_exp", "sd_github_user_login", "sd_github_user_uid"];
    const clearPhraseOnly = async (all) => {
      document.querySelectorAll("input.phrase-secret").forEach((i) => { try { i.value = ""; } catch (e) {} });
      try { if (window.PhraseVault && typeof PhraseVault[all ? "clearAll" : "clearLocal"] === "function") await PhraseVault[all ? "clearAll" : "clearLocal"](); else sessionStorage.removeItem("sd.phrase.vault"); } catch (e) { try { sessionStorage.removeItem("sd.phrase.vault"); } catch (e2) {} }
    };
    const clearGitSession = () => { ghKeys.forEach((k) => { try { sessionStorage.removeItem(k); } catch (e) {} }); };
    let lastUid = "";
    const wireSession = (() => {
      let tries = 0;
      return () => {
        try {
          if (window.firebase && firebase.apps && firebase.apps.length && firebase.auth) {
            const auth = firebase.auth();
            auth.onAuthStateChanged(async (u) => {
              const uid = u ? u.uid : "";
              if (!u || (lastUid && lastUid !== uid)) { clearPhraseOnly(true); clearGitSession(); }
              lastUid = uid;
              root.querySelectorAll(".sd-session-visible").forEach((b) => { b.hidden = !u; });
              root.querySelectorAll(".sd-session-box").forEach((b) => { b.hidden = !u; });
              root.querySelectorAll(".sd-session-email").forEach((e) => { e.textContent = u ? ("Sesión · " + (u.email || "—")) : ""; });
              if (!u) { root.querySelectorAll(".sd-session-avatar").forEach((img) => { img.removeAttribute("src"); img.hidden = true; }); return; }
              try {
                const r = await fetch(API + "/v1/account", { headers: { Authorization: "Bearer " + await u.getIdToken() } });
                if (!r.ok || !auth.currentUser || auth.currentUser.uid !== uid) return;
                const a = await r.json();
                const p = a.profile || {};
                if (p.theme) applyTheme(p.theme);
                const av = p.avatarDataUrl || "";
                root.querySelectorAll(".sd-session-avatar").forEach((img) => { if (av) { img.src = av; img.hidden = false; } else { img.removeAttribute("src"); img.hidden = true; } });
              } catch (e) {}
            });
            root.querySelectorAll(".sd-logout").forEach((b) => { b.onclick = async () => { await clearPhraseOnly(true); clearGitSession(); try { await auth.signOut(); } catch (e) {} location.href = "./login.html"; }; });
            root.querySelectorAll(".sd-lock").forEach((b) => { b.onclick = async () => { await clearPhraseOnly(false); const block = document.querySelector("#block"); if (block) block.click(); }; });
            return;
          }
        } catch (e) {}
        if (tries++ < 100) setTimeout(wireSession, 50);
      };
    })();
    wireSession();
    if (document.querySelector(".sd-drawer")) { document.addEventListener("click", (e) => { if (!drawer.hidden && root.contains(e.target) && !drawer.contains(e.target) && !more.contains(e.target)) setDrawer(false); }); }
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
  banner.innerHTML = '<div class="auth-gate"><a class="brand-lockup" href="./login.html" aria-label="SecureDoc"><span class="brand-mark">S</span><span class="brand-type">SECUREDOC<span>/NEXT</span></span></a><p class="eyebrow">ACCESO PRIVADO</p><h2>Tu taller te espera.</h2><p class="muted">Inicia sesión para abrir tus apps, archivos y datos. Este módulo no muestra nada sin tu cuenta.</p><div class="auth-gate-actions"><a class="button button-ink" href="./login.html">Iniciar sesión</a><a class="button button-line" href="./tenant.html">Vincular tenant</a></div></div>';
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
