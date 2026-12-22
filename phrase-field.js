/* Fallback de compatibilidad: si el navegador no soporta la máscara CSS,
   convierte el campo de frase en un campo de contraseña (siempre enmascarado). */
(() => {
  function apply() {
    try {
      if (window.CSS && CSS.supports && CSS.supports("-webkit-text-security", "disc")) return;
      document.querySelectorAll(".phrase-secret").forEach((el) => { if (el.type !== "password") el.type = "password"; });
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply); else apply();
})();
