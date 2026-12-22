/**
 * theme.js · tema automático día/noche
 * ------------------------------------
 * Mismo criterio que la consola: 07:00–18:59 fondo claro, resto oscuro.
 * Se ejecuta antes del CSS para evitar el parpadeo de tema.
 */
(function () {
  'use strict';

  function themeForNow() {
    var h = new Date().getHours();
    return h >= 7 && h < 19 ? 'light' : 'dark';
  }

  function apply() {
    var theme = themeForNow();
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f3f6fb' : '#0b1219');
    return theme;
  }

  window.SecureDocTheme = { apply: apply };

  apply();
})();
