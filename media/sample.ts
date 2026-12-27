// Code samples of the catalog's languages, painted with token styles.
import { esc } from './dom.js';

/** The sample with its tokens marked; colors are added by `paintToken`. */
export function sampleHtml(lang: Language): string {
  const labels = new Map(lang.groups.flatMap((g) => g.items.map((i) => [i.id, i.label] as const)));
  return lang.sample
    .map((line) => {
      const html = line.replace(/⟦([^¦]*)¦([^⟧]*)⟧|([^⟦]+)/g, (_: string, id: string | undefined, text: string | undefined, plain: string | undefined) =>
        plain !== undefined ? esc(plain) : `<span class="tok" data-item="${esc(id ?? '')}" title="${esc(labels.get(id ?? '') ?? '')}">${esc(text ?? '')}</span>`
      );
      return `<div class="pl">${html || ' '}</div>`;
    })
    .join('');
}

export function paintToken(el: HTMLElement, style: TokenStyle | undefined): void {
  const set = style?.fontStyle ? style.fontStyle.split(/\s+/) : [];
  el.style.color = style?.fg ?? '';
  el.style.fontWeight = set.includes('bold') ? 'bold' : '';
  el.style.fontStyle = set.includes('italic') ? 'italic' : '';
  el.style.textDecoration = [set.includes('underline') ? 'underline' : '', set.includes('strikethrough') ? 'line-through' : ''].filter(Boolean).join(' ');
}
