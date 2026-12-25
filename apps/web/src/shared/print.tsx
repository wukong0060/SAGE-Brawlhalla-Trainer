import { printableText, type PrintableDoc } from '@sage-forge/core';

/**
 * Opens the browser print dialog for a plain-text document (R60, R79).
 * The text is placed in a temporary element that the print stylesheet shows
 * on its own; nothing is uploaded or saved.
 */
export function printDocument(doc: PrintableDoc): void {
  const el = document.createElement('pre');
  el.className = 'print-area';
  el.textContent = printableText(doc);
  document.body.appendChild(el);
  document.documentElement.classList.add('is-printing');
  try {
    window.print();
  } finally {
    el.remove();
    document.documentElement.classList.remove('is-printing');
  }
}
