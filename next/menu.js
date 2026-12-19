(() => {
  const items = [
    ["Crear vacía", "./create.html", "Estructura inicial en tu workspace"],
    ["Crear desde HTML", "./build.html", "Prompt manual + HTML a tu workspace"],
    ["Mantenimiento", "./edit.html", "Lock, diff, apply y release"],
    ["Ejecutar", "./run.html", "Abrir una app con tus datos"],
    ["Datos", "./data.html", "Consultar una app a la vez"],
    ["Catálogo", "./catalog.html", "Importar apps compartidas"],
    ["Servicios", "./services.html", "Configurar tokens de servicios"],
    ["Estructura", "./structure.html", "Ver el mapa semántico"],
    ["Vincular tenant", "./tenant.html", "Completar GitHub + Firebase"],
    ["Consola antigua", "../", "Builder y desarrollo existente"]
  ];
  function addSkip() {
    if (document.querySelector(".skip")) return;
    const main = document.querySelector("main"); if (!main) return; main.id = main.id || "sd-main"; main.tabIndex = -1;
    const a = document.createElement("a"); a.className = "skip"; a.href = "#" + main.id; a.textContent = "Saltar al contenido"; document.body.prepend(a);
  }
  function addContext() {
    if (document.querySelector(".sd-context")) return;
    const labels = { create: "Crear app", build: "Desarrollar", edit: "Mantenimiento", run: "Ejecutar", data: "Datos", catalog: "Catálogo", services: "Servicios", structure: "Estructura", tenant: "Vincular tenant" };
    const file = (location.pathname.split("/").pop() || "").replace(".html", "");
    const label = labels[file]; if (!label) return;
    const main = document.querySelector("main"); if (!main) return;
    const bar = document.createElement("nav"); bar.className = "sd-context"; bar.setAttribute("aria-label", "Contexto de navegación");
    bar.innerHTML = `<a href="./menu.html">← Menú</a><span>·</span><strong>${label}</strong>`;
    main.parentNode.insertBefore(bar, main);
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
        <div class="sd-menu-head"><div><p class="eyebrow">SECUREDOC NEXT</p><h2>Navegar.</h2></div><button class="sd-menu-close" type="button" aria-label="Cerrar menú">×</button></div>
        <nav class="sd-menu-list">${items.map(([label, href, desc]) => { const active = href.split("/").pop() === (location.pathname.split("/").pop() || ""); return `<a href="${href}"${active ? ' class="is-active" aria-current="page"' : ""}><strong>${label}</strong><small>${desc}</small></a>`; }).join("")}</nav>
        <p class="sd-menu-foot">Tu GitHub. Tu Firebase. Tu espacio.</p>
      </aside>`;
    document.body.append(root);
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
          await loadScript("../js/firebase-config.js");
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
