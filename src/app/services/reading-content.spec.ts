import {describe, expect, it} from 'vitest';
import {cleanContent, cleanUnitDisplayTitle, readingExcerpt, renderReadingMarkdown, stripLeadingUnitHeading} from './reading-content';

describe('reading text sanitizer', () => {
  it('strips localized page-count suffixes from unit display titles', () => {
    expect(cleanUnitDisplayTitle('Unit 4: Finding Hope KURASA 2')).toBe('Unit 4: Finding Hope');
    expect(cleanUnitDisplayTitle('Unit 4: Finding Hope 2 PAGES')).toBe('Unit 4: Finding Hope');
    expect(cleanUnitDisplayTitle('Unit 4: Finding Hope 3 pages')).toBe('Unit 4: Finding Hope');
    expect(cleanUnitDisplayTitle('Unit 4: Finding Hope')).toBe('Unit 4: Finding Hope');
    expect(cleanUnitDisplayTitle('L.L 唔好做影印本（XEROX）')).toBe('唔好做影印本（XEROX）');
  });
  it('cuts worksheet footers while preserving the lesson before them', () => {
    for (const footer of ['My to do list:', 'My TO-DO LIST this week:', 'My Goals today are:', 'Notes:']) {
      expect(cleanContent(`Read this.\n${footer}\nhttps://www.loom.com/share/example\n-----`)).toBe('Read this.');
    }
  });
  it('removes response rules and Loom links without merging words', () => {
    expect(cleanContent('Keep-----these_____words.\nhttps://loom.com/share/example')).toBe('Keep these words.');
    expect(cleanContent('Keep self-belief and notes about progress.')).toBe('Keep self-belief and notes about progress.');
  });
  it('removes direction tags without merging surrounding words', () => {
    expect(cleanContent('  [Tone: Warm, conversational] Hello[warm tone]world  ')).toBe('Hello world');
    expect(cleanContent('[Tone: warm\nand slow] Keep going.')).toBe('Keep going.');
    expect(cleanContent('Keep [nested [tone]] going.')).toBe('Keep going.');
  });
  it('preserves acronym separators and fixes known merged acronym artifacts', () => {
    expect(cleanContent('H-stands for hope. Hstands for hope.')).toBe('H - stands for hope. H - stands for hope.');
    expect(cleanContent('H - Having hope\n\nKeep self-belief.')).toBe('H - Having hope\n\nKeep self-belief.');
  });
  it('handles absent input and is idempotent', () => {
    expect(cleanContent(undefined)).toBe('');
    const cleaned = cleanContent('[warm] H- Hope\n\nRead this.');
    expect(cleanContent(cleaned)).toBe(cleaned);
  });
  it('renders reading headings, paragraphs, and lists while escaping raw HTML', () => {
    const html = renderReadingMarkdown('# Hope\n\nKeep going.\n\n- Notice progress\n- <script>alert(1)</script>');
    expect(html).toContain('<h1>Hope</h1>');
    expect(html).toContain('<p>Keep going.</p>');
    expect(html).toContain('<li>Notice progress</li>');
    expect(html).toContain('<li>&lt;script&gt;alert(1)&lt;/script&gt;</li>');
  });
  it('renders only web links from markdown link syntax', () => {
    expect(renderReadingMarkdown('[read](https://example.org/path)')).toContain('<a href="https://example.org/path" target="_blank" rel="noopener noreferrer">read</a>');
    expect(renderReadingMarkdown('[unsafe](javascript:alert(1))')).not.toContain('<a ');
  });
  it('strips a leading unit heading so the excerpt starts in the body', () => {
    expect(stripLeadingUnitHeading('Unit one: Mindset.\n\nYour mindset is the invisible force.', 'Mindset', '1'))
      .toBe('Your mindset is the invisible force.');
    expect(stripLeadingUnitHeading('Урок первый: Твоё «зачем».\n\nЧто бы мы ни думали о себе.', 'Why?', '1'))
      .toBe('Что бы мы ни думали о себе.');
    expect(stripLeadingUnitHeading('Unit two: As a Man Thinks. Proverbs twenty-three, verse seven.', 'As a Man Thinks', '2'))
      .toBe('Proverbs twenty-three, verse seven.');
    expect(readingExcerpt('Unit 1: Why?\n\nNo matter what we may think of ourselves there is something unique and different about each of us.', 'Why?', '1', 80))
      .toMatch(/^No matter what we may think/);
  });
});
