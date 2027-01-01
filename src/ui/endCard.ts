/** The ending: a gentle summary, then either a little more time or goodnight. */

const catsPhrase = (n: number) => (n === 1 ? 'one cat' : `${n} cats`);

export function setupEnd(h: { moreTime(): void; newWalk(): void }) {
  const card = document.querySelector<HTMLElement>('#end')!;
  const title = card.querySelector<HTMLElement>('h2')!;
  const text = card.querySelector<HTMLElement>('p')!;
  const more = card.querySelector<HTMLButtonElement>('#more')!;
  const home = card.querySelector<HTMLButtonElement>('#home')!;
  const again = card.querySelector<HTMLButtonElement>('#again')!;

  more.addEventListener('click', h.moreTime);
  again.addEventListener('click', h.newWalk);
  home.addEventListener('click', () => {
    title.textContent = 'goodnight';
    text.textContent = 'See you next time. You can close this page now.';
    more.hidden = home.hidden = true;
    again.hidden = false;
    again.focus();
  });

  return {
    show(metres: number, cats: number) {
      title.textContent = "the light's fading";
      text.textContent = `You walked ${metres} m${cats ? ` and met ${catsPhrase(cats)}` : ''}. ` +
        (cats ? "They're curling up for the night." : 'The cats are already asleep.');
      more.hidden = home.hidden = false;
      again.hidden = true;
      card.hidden = false;
      requestAnimationFrame(() => card.classList.add('shown'));
    },
    hide() {
      card.classList.remove('shown');
      card.hidden = true;
    },
  };
}
