/** Reading-only cleanup. Never use narration scripts as the source of lesson text. */
export function cleanContent(text: string | null | undefined): string {
  if (!text) return '';
  const footerIndex = text.search(/\bmy\s+to[\s\-\u2010-\u2014]*do\s+list(?:\s+this\s+week)?\s*:|\bmy\s+goals\s+today\s+are\s*:|^\s*notes\s*:/im);
  let cleaned = footerIndex === -1 ? text : text.slice(0, footerIndex);
  cleaned = cleaned.replace(/[-_\u2013\u2014]{5,}/g, ' ')
    .replace(/https?:\/\/(?:www\.)?loom\.com\/[^\s]+/gi, ' ');
  while (/\[[^[\]]*\]/.test(cleaned)) cleaned = cleaned.replace(/\[[^[\]]*\]/g, ' ');
  return cleaned.replace(/\u00a0/g, ' ')
    .replace(/\b([A-Z])[ \t]*[-\u2013\u2014][ \t]*(?=\S)/g, '$1 - ')
    .replace(/\b([A-Z])(?=stands?\s+for\b)/g, '$1 - ')
    .replace(/[ \t]+/g, ' ').replace(/^[ \t]+|[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n').trim();
}

/** Remove localization export page-count suffixes while keeping the authored unit title intact. */
export function cleanUnitDisplayTitle(title: string | null | undefined): string {
  return (title ?? '')
    .replace(/^L\.L\.?\s+/i, '')
    .replace(/[\s\-–—_:]*(?:\d+\s+PAGES?|PAGES?\s+\d+|KURASA\s+\d+)\s*$/i, '')
    .trim();
}

/** Render the small, trusted markdown subset used by translated readings. Angular sanitizes the resulting HTML at the binding. */
export function renderReadingMarkdown(markdown: string | null | undefined): string {
  if (!markdown?.trim()) return '';
  const source = markdown.replace(/\[(?:tone\s*:[^\]]*|[^\]]*\btone)\](?!\()/gi, '')
    .replace(/\b([A-Z])[ \t]*[-\u2013\u2014][ \t]*(?=\S)/g, '$1 - ')
    .replace(/\b([A-Z])(?=stands?\s+for\b)/g, '$1 - ');
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const inline = (value: string) => escape(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
    .replace(/(?<!_)_([^_]+)_(?!_)/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const html: string[] = [];
  let paragraph: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  const flushParagraph = () => { if (paragraph.length) html.push(`<p>${inline(paragraph.join(' '))}</p>`); paragraph = []; };
  const closeList = () => { if (list) html.push(`</${list}>`); list = null; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushParagraph(); closeList(); continue; }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) { flushParagraph(); closeList(); const level = heading[1].length; html.push(`<h${level}>${inline(heading[2])}</h${level}>`); continue; }
    const unordered = /^[-*+]\s+(.+)$/.exec(line);
    const ordered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (unordered || ordered) {
      flushParagraph();
      const nextList = unordered ? 'ul' : 'ol';
      if (list !== nextList) { closeList(); list = nextList; html.push(`<${list}>`); }
      html.push(`<li>${inline((unordered ?? ordered)![1])}</li>`);
      continue;
    }
    closeList();
    if (/^\s*>/.test(raw)) { flushParagraph(); html.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`); continue; }
    if (/^([-*_])\1\1+\s*$/.test(line)) { flushParagraph(); closeList(); html.push('<hr>'); continue; }
    paragraph.push(line);
  }
  flushParagraph(); closeList();
  return html.join('\n');
}

const UNIT_HEADING = /^(?:unit|lesson|урок)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|первый|второй|третий|четв[её]ртый|пятый|шестой|седьмой|восьмой|девятый|десятый)(?=\s|[:.\-–—]|$)[:.\-–—]?\s*/i;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeHeading = (value: string): string =>
  cleanUnitDisplayTitle(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const stripTitlePrefix = (line: string, unitTitle: string): string => {
  const title = unitTitle.trim();
  if (!title) return line;
  return line.replace(new RegExp(`^${escapeRegExp(title)}(?:\\s*[:.\\-–—]\\s*|\\s*$)`, 'i'), '').trim();
};

/** Drop a leading unit number or title so a card preview starts in the lesson body. */
export function stripLeadingUnitHeading(text: string, unitTitle: string, unitNumber?: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const titleKey = normalizeHeading(unitTitle);
  const numberPattern = unitNumber ? new RegExp(`^(?:unit|lesson|урок)\\s+0*${escapeRegExp(unitNumber.replace(/^0+/, '') || unitNumber)}(?=\\s|[:.\\-–—]|$)`, 'i') : null;
  while (lines.length) {
    const line = lines[0].trim();
    if (!line) { lines.shift(); continue; }
    const withoutUnit = line.replace(UNIT_HEADING, '').trim();
    const hadUnitHeading = withoutUnit !== line || Boolean(numberPattern?.test(line));
    const candidate = hadUnitHeading ? withoutUnit : line;
    const candidateKey = normalizeHeading(candidate);
    if (hadUnitHeading || (titleKey && candidateKey === titleKey)) {
      const remainder = stripTitlePrefix(candidate, unitTitle);
      const laterBody = lines.slice(1).some(entry => entry.trim());
      if (hadUnitHeading && laterBody) { lines.shift(); continue; }
      if (remainder && normalizeHeading(remainder) !== titleKey) lines[0] = remainder;
      else lines.shift();
      continue;
    }
    const titled = stripTitlePrefix(line, unitTitle);
    if (titled !== line && titled) { lines[0] = titled; continue; }
    break;
  }
  return lines.join('\n').trim();
}

/** Clean ~max character excerpt from reading text, starting after any unit heading. */
export function readingExcerpt(text: string | null | undefined, unitTitle: string, unitNumber?: string, max = 160): string {
  const body = stripLeadingUnitHeading(cleanContent(text), unitTitle, unitNumber).replace(/\s+/g, ' ').trim();
  if (!body) return '';
  if (body.length <= max) return body;
  const sliced = body.slice(0, Math.max(1, max - 1));
  const cut = sliced.lastIndexOf(' ');
  return `${(cut >= Math.floor(max * 0.6) ? sliced.slice(0, cut) : sliced).trimEnd()}…`;
}

/** Unique fallback when a unit has no description or readable excerpt yet. */
export function unitTitlePreview(title: string): string {
  return title.trim();
}
