/* Componente compartido para los campos de frase maestra.
   Mantiene la frase enmascarada sin usar type=password cuando el navegador
   soporta la máscara CSS, y añade un ojo para revisar lo escrito. */
(() => {
  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';
  const canMask = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('-webkit-text-security', 'disc');

  function enhance() {
    document.querySelectorAll('.phrase-secret').forEach((input) => {
      if (input.dataset.phraseEye === '1') return;
      input.dataset.phraseEye = '1';
      let wrap = input.closest('.phrase-wrap');
      if (!wrap) {
        wrap = document.createElement('span');
        wrap.className = 'phrase-wrap';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);
      }
      if (canMask) {
        if (input.type !== 'text') input.type = 'text';
      } else if (input.type !== 'password') {
        input.type = 'password';
      }
      let btn = wrap.querySelector('button.eye');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'eye';
        btn.innerHTML = EYE;
        wrap.appendChild(btn);
      }
      const label = (visible) => (visible ? 'Ocultar frase' : 'Mostrar frase');
      const setVisible = (visible) => {
        if (canMask) input.classList.toggle('phrase-visible', visible);
        else input.type = visible ? 'text' : 'password';
        btn.innerHTML = visible ? EYE_OFF : EYE;
        btn.title = label(visible);
        btn.setAttribute('aria-label', label(visible));
        btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
      };
      btn.addEventListener('click', () => {
        const visible = canMask ? input.classList.contains('phrase-visible') : input.type === 'text';
        setVisible(!visible);
      });
      setVisible(false);
    });
  }

  window.PhraseField = { enhance };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enhance);
  else enhance();
})();
