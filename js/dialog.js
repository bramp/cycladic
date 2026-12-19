/* Modern <dialog> top-layer animation, light-dismiss fallback, and switch enhancement */

let supportsDisplayTransition;

export function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

export function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

export async function closeTopLayer(dialog) {
  if (!dialog || !dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

export function wireDialog(dialog, { onClose } = {}) {
  if (!dialog) return;

  // Route native cancel requests (Esc / closedby) through animated close helper
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayer(dialog);
  });

  // Always clear stale returnValue on close
  dialog.addEventListener('close', () => {
    dialog.removeAttribute('data-closing');
    dialog.returnValue = '';
    if (typeof onClose === 'function') onClose();
  });

  // Light-dismiss fallback for browsers without <dialog closedby> (e.g. Safari)
  if (dialog.getAttribute('closedby') === 'any' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) {
        closeTopLayer(dialog);
      }
      pressedOutside = false;
    });
  }
}

export function enhanceSwitches(root = document) {
  const hasNativeSwitch = 'switch' in HTMLInputElement.prototype;
  root.querySelectorAll('input[type="checkbox"][switch]').forEach((input) => {
    if (hasNativeSwitch) return;
    if (input.dataset.switchEnhanced === 'true') return;
    input.dataset.switchEnhanced = 'true';
    input.setAttribute('role', 'switch');
    input.classList.add('switch-fallback');
    input.setAttribute('aria-checked', String(input.checked));
    input.addEventListener('change', () => {
      input.setAttribute('aria-checked', String(input.checked));
    });
  });
}

export function setSwitchChecked(input, checked) {
  if (!input) return;
  input.checked = Boolean(checked);
  if (input.getAttribute('role') === 'switch') {
    input.setAttribute('aria-checked', String(Boolean(checked)));
  }
}
