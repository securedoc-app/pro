(() => {
  const items = [
    ["Crear app", "./create.html", "Crear una aplicación en tu workspace"],
    ["Mantenimiento", "./edit.html", "Lock, diff, apply y release"],
    ["Ejecutar", "./run.html", "Abrir una app con tus datos"],
    ["Datos", "./data.html", "Consultar una app a la vez"],
    ["Catálogo", "./catalog.html", "Importar apps compartidas"],
    ["Servicios", "./services.html", "Configurar tokens de servicios"],
    ["Estructura", "./structure.html", "Ver el mapa semántico"],
    ["Vincular tenant", "./tenant.html", "Completar GitHub + Firebase"],
    ["Consola antigua", "../", "Builder y desarrollo existente"]
  ];
  function build() {
    if (document.getElementById("sd-menu-root")) return;
    const root = document.createElement("div");
    root.id = "sd-menu-root"; root.className = "sd-menu-root";
    root.innerHTML = `
      <button class="sd-menu-toggle" type="button" aria-expanded="false" aria-controls="sd-menu-panel">Menú <span>☰</span></button>
      <aside id="sd-menu-panel" class="sd-menu-panel" hidden aria-label="Menú de SecureDoc">
        <div class="sd-menu-head"><div><p class="eyebrow">SECUREDOC NEXT</p><h2>Navegar.</h2></div><button class="sd-menu-close" type="button" aria-label="Cerrar menú">×</button></div>
        <nav class="sd-menu-list">${items.map(([label, href, desc]) => `<a href="${href}"><strong>${label}</strong><small>${desc}</small></a>`).join("")}</nav>
        <p class="sd-menu-foot">Tu GitHub. Tu Firebase. Tu espacio.</p>
      </aside>`;
    document.body.append(root);
    const toggle = root.querySelector(".sd-menu-toggle"), panel = root.querySelector(".sd-menu-panel"), close = root.querySelector(".sd-menu-close");
    const set = (open) => { panel.hidden = !open; toggle.setAttribute("aria-expanded", String(open)); if (open) panel.querySelector("a")?.focus(); else toggle.focus(); };
    toggle.onclick = () => set(panel.hidden);
    close.onclick = () => set(false);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) set(false); });
    document.addEventListener("click", (e) => { if (!root.contains(e.target) && !panel.hidden) set(false); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
