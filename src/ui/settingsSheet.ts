/** The settings sheet: walk length, sunset, heaviness, and starting over. Every choice is a row of buttons. */
import { lengthsOffered, type Settings } from '../settings';

interface Hooks {
  get(): Settings;
  set(s: Settings): void;
  newWalk(): void;
  opened(): void;
  closed(): void;
}

export function setupSettings(h: Hooks) {
  const dialog = document.querySelector<HTMLDialogElement>('#settings')!;

  // the walk lengths come from settings.ts, so the page and the saved values never disagree
  const lengths = dialog.querySelector<HTMLElement>('#lengths')!;
  for (const l of lengthsOffered(import.meta.env.DEV)) {
    const label = document.createElement('label');
    label.className = 'chip';
    label.innerHTML = `<input type="radio" name="seconds" value="${l.seconds}"><span>${l.label}</span>`;
    lengths.append(label);
  }

  const radios = (name: string) => [...dialog.querySelectorAll<HTMLInputElement>(`input[name=${name}]`)];
  const show = () => {
    const s = h.get();
    for (const r of radios('seconds')) r.checked = Number(r.value) === s.seconds;
    for (const r of radios('dusk')) r.checked = (r.value === 'on') === s.dusk;
    for (const r of radios('heavy')) r.checked = (r.value === 'on') === s.heavy;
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

  for (const r of radios('seconds')) r.addEventListener('change', () => h.set({ ...h.get(), seconds: Number(r.value) }));
  for (const r of radios('dusk')) r.addEventListener('change', () => h.set({ ...h.get(), dusk: r.value === 'on' }));
  for (const r of radios('heavy')) r.addEventListener('change', () => h.set({ ...h.get(), heavy: r.value === 'on' }));

  dialog.querySelector('#new-walk')!.addEventListener('click', () => { h.newWalk(); dialog.close(); });
}
