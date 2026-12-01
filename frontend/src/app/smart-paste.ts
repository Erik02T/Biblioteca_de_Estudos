const BLOCK_TAGS = new Set([
  'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI',
  'BLOCKQUOTE', 'PRE', 'CODE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
  'HR', 'BR', 'STRONG', 'B', 'EM', 'I', 'S', 'DEL', 'U', 'A', 'SPAN',
]);

const FORBIDDEN_TAGS = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM',
  'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'NOSCRIPT',
]);

function safeHref(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function sanitizePastedHTML(html: string): string {
  const document = new DOMParser().parseFromString(html, 'text/html');

  for (const element of Array.from(document.body.querySelectorAll('*'))) {
    if (FORBIDDEN_TAGS.has(element.tagName)) {
      element.remove();
      continue;
    }

    if (!BLOCK_TAGS.has(element.tagName)) {
      element.replaceWith(...Array.from(element.childNodes));
      continue;
    }

    for (const attr of Array.from(element.attributes)) {
      if (element.tagName === 'A' && attr.name.toLowerCase() === 'href') {
        const safe = safeHref(attr.value);
        if (safe) {
          element.setAttribute('href', safe);
        } else {
          element.removeAttribute(attr.name);
        }
      } else {
        element.removeAttribute(attr.name);
      }
    }
  }

  return document.body.innerHTML;
}
