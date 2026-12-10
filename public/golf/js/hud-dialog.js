// Keep keyboard navigation inside the current game sheet, including sheets that replace one another.
const interactive = 'button:not(:disabled), a[href], select:not(:disabled), input:not(:disabled), summary, [tabindex="0"]';

export function focusSheet(sheet, preferred) {
  const controls = [...sheet.querySelectorAll(interactive)].filter(el => el.getClientRects().length);
  const target = controls.includes(preferred) ? preferred
    : controls.find(el => el.matches('[data-initial-focus], button.primary')) ?? controls[0];
  (target ?? sheet).focus({ preventScroll: true });
}

export function presentSheet(overlay, sheet) {
  if (overlay.hidden) overlay._opener = document.activeElement;
  overlay.replaceChildren(sheet);
  overlay.hidden = false;
  const dialog = sheet.querySelector('[role="dialog"]') ?? sheet;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  const title = dialog.querySelector('h1, h2');
  if (title && !dialog.hasAttribute('aria-label')) {
    if (!title.id) title.id = overlay.parentElement.id + '-dialog-title';
    dialog.setAttribute('aria-labelledby', title.id);
  }
  const focusable = () => [...sheet.querySelectorAll(interactive)].filter(el => el.getClientRects().length);
  sheet.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.defaultPrevented) return;
    const controls = focusable();
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });
  focusSheet(sheet);
}

export function dismissSheet(overlay) {
  if (overlay.hidden) return;
  overlay.hidden = true;
  overlay.replaceChildren();
  const previous = overlay._opener;
  overlay._opener = null;
  if (previous?.isConnected && previous.getClientRects().length) previous.focus({ preventScroll: true });
}
