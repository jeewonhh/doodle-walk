/** The settings sheet: appearance and walk length (buttons), sunset and heaviness (switches), and starting over. */
import { APPEARANCES, lengthsOffered, type Appearance, type Settings } from '../settings';

interface Hooks {
  get(): Settings;
  set(s: Settings): void;
  newWalk(): void;
  opened(): void;
  closed(): void;
}

export function setupSettings(h: Hooks) {
  const dialog = document.querySelector<HTMLDialogElement>('#settings')!;

  // the choices come from settings.ts, so the page and the saved values never disagree
  const chips = (where: string, name: string, choices: readonly { value: string | number; label: string }[]) => {
    const box = dialog.querySelector<HTMLElement>(where)!;
    for (const c of choices) {
      const label = document.createElement('label');
      label.className = 'chip';
      label.innerHTML = `<input type="radio" name="${name}" value="${c.value}"><span>${c.label}</span>`;
      box.append(label);
    }
    return [...box.querySelectorAll<HTMLInputElement>('input')];
  };
  const lengthRadios = chips('#lengths', 'seconds', lengthsOffered(import.meta.env.DEV).map(l => ({ value: l.seconds, label: l.label })));
  const appearanceRadios = chips('#appearances', 'appearance', APPEARANCES);
  const dusk = dialog.querySelector<HTMLInputElement>('#dusk')!;
  const heavy = dialog.querySelector<HTMLInputElement>('#heavy')!;
  const show = () => {
    const s = h.get();
    for (const r of lengthRadios) r.checked = Number(r.value) === s.seconds;
    dusk.checked = s.dusk;
    heavy.checked = s.heavy;
    for (const r of appearanceRadios) r.checked = r.value === s.appearance;
  };

  document.querySelector('#open-settings')!.addEventListener('click', () => {
    show();
    dialog.showModal();
    h.opened();
  });
  dialog.addEventListener('close', h.closed);
  // a click on the dimmed area around the sheet lands on the dialog itself
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.querySelector('#done')!.addEventListener('click', () => dialog.close());

  for (const r of lengthRadios) r.addEventListener('change', () => h.set({ ...h.get(), seconds: Number(r.value) }));
  dusk.addEventListener('change', () => h.set({ ...h.get(), dusk: dusk.checked }));
  heavy.addEventListener('change', () => h.set({ ...h.get(), heavy: heavy.checked }));
  for (const r of appearanceRadios) r.addEventListener('change', () => h.set({ ...h.get(), appearance: r.value as Appearance }));

  dialog.querySelector('#new-walk')!.addEventListener('click', () => { h.newWalk(); dialog.close(); });
}
