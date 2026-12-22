// What you click carries on into the next page: its picture becomes the next sky, its words the next words.
// The names only last for one page change, so coming back finds the page as it was.
const changed: [HTMLElement, string][] = [];
const NAME = 'view-transition-name';
const undo = () => { while (changed.length) { const [el, was] = changed.pop()!; el.style.setProperty(NAME, was); } };
const give = (el: HTMLElement, name: string) => { changed.push([el, el.style.getPropertyValue(NAME)]); el.style.setProperty(NAME, name); };

/** Name each element for the coming change; whatever matches `quiet` gives its own name up. */
export function carry(names: Record<string, HTMLElement | null>, quiet = '') {
  undo();
  if (quiet) document.querySelectorAll<HTMLElement>(quiet).forEach((el) => give(el, 'none'));
  for (const [name, el] of Object.entries(names)) if (el) give(el, name);
}
addEventListener('pagehide', undo);
