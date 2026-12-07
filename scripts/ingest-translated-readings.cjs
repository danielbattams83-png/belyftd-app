#!/usr/bin/env node
/* Dry-run by default. Uploads learner reading sources to gated Firestore translations. */
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {isDeepStrictEqual} = require('node:util');
const yauzl = require('yauzl');

const LANGUAGES = {
  'english-master': {code: 'en', label: 'English'},
  'zh-Hans_Mandarin': {code: 'zh-CN', label: 'Mandarin'},
  'yue-Hant-HK_Cantonese': {code: 'yue-HK', label: 'Cantonese'},
  'sw_Swahili': {code: 'sw', label: 'Swahili'},
  'pt-BR_Portuguese': {code: 'pt-BR', label: 'Portuguese'},
  'es-419_Spanish': {code: 'es-419', label: 'Spanish'},
  'fr_French': {code: 'fr', label: 'French'},
  'pcm_Nigerian-Pidgin': {code: 'pcm', label: 'Nigerian Pidgin'},
  'id_Indonesian': {code: 'id', label: 'Indonesian'},
  'ms-MY_Malay': {code: 'ms-MY', label: 'Malaysian'},
  'ja_Japanese': {code: 'ja', label: 'Japanese'},
  'hi_Hindi': {code: 'hi', label: 'Hindi'},
  'ta_Tamil': {code: 'ta', label: 'Tamil'},
  'it_Italian': {code: 'it', label: 'Italian'},
  'el_Greek': {code: 'el', label: 'Greek'},
};
const LANGUAGE_ALIASES = {
  mandarin: LANGUAGES['zh-Hans_Mandarin'], cantonese: LANGUAGES['yue-Hant-HK_Cantonese'],
  swahili: LANGUAGES.sw_Swahili, portuguese: LANGUAGES['pt-BR_Portuguese'],
  spanish: LANGUAGES['es-419_Spanish'], french: LANGUAGES.fr_French,
  nigerian_pidgin: LANGUAGES['pcm_Nigerian-Pidgin'], indonesian: LANGUAGES.id_Indonesian,
  malay: LANGUAGES['ms-MY_Malay'], japanese: LANGUAGES.ja_Japanese,
  hindi: LANGUAGES.hi_Hindi, tamil: LANGUAGES.ta_Tamil, italian: LANGUAGES.it_Italian,
  greek: LANGUAGES.el_Greek,
};
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const sourceArg = args.find(arg => arg !== '--apply' && arg !== '--project');
const projectArg = args.indexOf('--project');
const projectId = projectArg >= 0 ? args[projectArg + 1] : process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'belyft-d-app';
if (!sourceArg) throw new Error('Usage: node scripts/ingest-translated-readings.cjs <folder-or-zip-folder> [--project project-id] [--apply]');
const source = path.resolve(sourceArg);

function excluded(relativePath) {
  return /(?:^|[/\\])qa_backtranslations(?:[/\\]|$)/i.test(relativePath) ||
    /^(?:desktop\.ini|\.DS_Store|QA_summary_|proofread_changelog_)/i.test(path.basename(relativePath));
}
const LANGUAGE_ALIAS_PATTERN = Object.keys(LANGUAGE_ALIASES).join('|');
function languageAliasFromFilename(filename) {
  return new RegExp(`^(${LANGUAGE_ALIAS_PATTERN})_translation_`, 'i').exec(filename)?.[1]?.toLowerCase() ||
    new RegExp(`_(${LANGUAGE_ALIAS_PATTERN})(?: \\(\\d+\\))?\\.md$`, 'i').exec(filename)?.[1]?.toLowerCase() || null;
}
function isModule13Translation(relativePath) {
  const normalized = relativePath.replace(/\\/g, '/');
  const filename = path.posix.basename(normalized).toLowerCase();
  return /(?:^|\/)unit-\d+\/[^/]+\.md$/i.test(normalized) && Boolean(languageAliasFromFilename(filename));
}
function isIngestiblePath(relativePath) {
  const normalized = relativePath.replace(/\\/g, '/');
  return !excluded(normalized) && (/_reading\.md$/i.test(normalized) ||
    /(?:^|\/)unit-\d+\/text\.json$/i.test(normalized) || isModule13Translation(normalized));
}
function zipMarkdown(zipPath) {
  return new Promise((resolve, reject) => {
    const found = [];
    yauzl.open(zipPath, {lazyEntries: true, autoClose: true, decodeStrings: true}, (error, zip) => {
      if (error) return reject(error);
      zip.readEntry();
      zip.on('entry', entry => {
        const name = entry.fileName.replace(/\\/g, '/');
        if (entry.fileName.endsWith('/') || !isIngestiblePath(name) || name.split('/').includes('qa_backtranslations')) {
          zip.readEntry(); return;
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return reject(streamError);
          const chunks = [];
          stream.on('data', chunk => chunks.push(chunk));
          stream.on('error', reject);
          stream.on('end', () => { found.push({relativePath: name, bytes: Buffer.concat(chunks)}); zip.readEntry(); });
        });
      });
      zip.on('end', () => resolve(found));
      zip.on('error', reject);
    });
  });
}
async function collectFiles(root) {
  const found = [];
  if ((await fs.promises.stat(root)).isFile() && root.toLowerCase().endsWith('.zip')) {
    const prefix = path.basename(root).replace(/\.zip$/i, '');
    return (await zipMarkdown(root)).map(file => ({...file, relativePath: `${prefix}/${file.relativePath}`}));
  }
  const stack = [root];
  while (stack.length) {
    const current = stack.pop();
    const entries = await fs.promises.readdir(current, {withFileTypes: true});
    for (const entry of entries) {
      if (excluded(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.zip')) {
        const zipped = await zipMarkdown(full);
        const archivePath = path.relative(root, full).replace(/\.zip$/i, '');
        for (const file of zipped) found.push({...file, relativePath: `${archivePath}/${file.relativePath}`});
      } else if (entry.isFile() && isIngestiblePath(full)) {
        found.push({relativePath: path.relative(root, full), bytes: await fs.promises.readFile(full)});
      }
    }
  }
  return found;
}
function titleFromFilename(filename) {
  return path.basename(filename).replace(/_reading\.md$/i, '').replace(/\.json$/i, '')
    .replace(/^\s*(?:Module[_ -]*\d+\s*[-_]\s*)?(?:Unit[_ -]*\d+\s*[-_]\s*)?\d*\s*[.)_-]*\s*/i, '')
    .replace(/\s+\d+\s+pages?\s*$/i, '')
    .replace(/\s*\(K\)/ig, '')
    .replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[-–—\s]+|[-–—\s]+$/g, '');
}
const PAGE_LABEL = '(?:pages?|p[a\u00e1]ginas?|pagine|seiten|\u{03C3}\u{03B5}\u{03BB}\u{03AF}\u{03B4}\u{03B5}\u{03C2}|\u{03C3}\u{03B5}\u{03BB}\u{03B9}\u{03B4}\u{03B5}\u{03C2}|\u{9875}|\u{9801}|\u{30DA}\u{30FC}\u{30B8}|\u{092A}\u{0943}\u{0937}\u{094D}\u{0920}|halaman|muka\\s+surat|lembar|ukurasa)';
const PAGE_COUNT_SUFFIX = new RegExp(String.raw`\s*(?:\u{5171}|\u{5168})?\s*(?:\u{7B2C}\s*)?\p{N}+(?:\s*(?:[-\u{2013}\u{2014}]|\u{53CA}\u{7B2C})\s*(?:\u{7B2C}\s*)?\p{N}+)?\s*${PAGE_LABEL}\s*$`, 'iu');
function cleanDisplayTitle(value) {
  return String(value || '').replace(/^\s*L\.?L\.?\s*/i, '')
    .replace(/[\u{FF08}(][^()\u{FF08}\u{FF09}]*\p{N}[^()\u{FF08}\u{FF09}]*[\u{FF09})]\s*$/u, '')
    .replace(PAGE_COUNT_SUFFIX, '')
    .replace(/\s*\(K\)\s*/ig, ' ').replace(/\s+/g, ' ').trim();
}
function parseRecord(file) {
  const parts = file.relativePath.replace(/\\/g, '/').split('/').filter(Boolean);
  if (parts.some(part => /^archive$/i.test(part))) return null;
  const moduleIndex = parts.findIndex(part => /^module-(\d{1,2})$/i.test(part) || /^(\d{1,2})\s*[-–—]/.test(part));
  if (moduleIndex < 0) return null;
  const languageIndex = parts.findIndex((part, index) => index > moduleIndex && LANGUAGES[part]);
  const filename = parts.at(-1);
  const parent = parts.at(-2) || '';
  const moduleMatch = /^module-(\d{1,2})$/i.exec(parts[moduleIndex]) || /^(\d{1,2})\s*[-–—]/.exec(parts[moduleIndex]);
  const moduleNumber = Number(moduleMatch[1]);
  let language = languageIndex >= 0 ? LANGUAGES[parts[languageIndex]] : null;
  if (!language && moduleNumber === 13) {
    const alias = languageAliasFromFilename(filename);
    language = alias ? LANGUAGE_ALIASES[alias] : null;
    if (filename.toLowerCase() === 'text.json') language = LANGUAGES['english-master'];
  }
  if (!language) return null;
  const numberMatch = /(?:^|[_ -])unit[_ -]*(\d{1,3})(?=[ .)_-]|$)/i.exec(filename) ||
    /^(\d{1,3})(?=[ .)_-]|$)/.exec(filename) || /unit[- _]*(\d{1,3})/i.exec(parent);
  if (!numberMatch) throw new Error(`Could not determine unit order from path: ${file.relativePath}`);
  const unitNumber = Number(numberMatch[1]);
  if (unitNumber < 1) throw new Error(`Invalid unit number in ${file.relativePath}`);
  if (filename.toLowerCase() === 'text.json') {
    const data = JSON.parse(file.bytes.toString('utf8').replace(/^\uFEFF/, ''));
    let content = typeof data.content === 'string' ? data.content.trim() : '';
    if (!content) throw new Error(`Reading body missing from ${file.relativePath}`);
    const firstLine = content.split('\n')[0].trim();
    if (/^L\.?L\.?\s+.+(?:\d+\s*(?:pages?|p[aá]ginas?|pagine|seiten|σελίδες|页|頁|ページ|पृष्ठ|halaman|muka\\s+surat|lembar|ukurasa))$/iu.test(firstLine) && content.includes('\n\n')) {
      content = content.slice(content.indexOf('\n') + 1).trim();
    }
    return {moduleId: `module-${moduleNumber}`, unitId: `unit-${unitNumber}`, moduleNumber, unitNumber,
      order: unitNumber, languageCode: language.code, languageLabel: language.label,
      languageFolder: 'english-master', title: cleanDisplayTitle(data.title || titleFromFilename(filename)), content,
      contentKind: 'reading', minTier: moduleNumber <= 5 ? 1 : moduleNumber <= 10 ? 2 : 3,
      sourceModuleFolder: `module-${String(moduleNumber).padStart(2, '0')}`,
      sourceFile: filename, sourcePriority: 2};
  }
  let content = file.bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!content) throw new Error(`Empty reading file: ${file.relativePath}`);
  const firstLine = content.split('\n')[0].trim();
  let title = titleFromFilename(filename);
  const markdownTitle = /^#{1,3}\s+(.+)$/.exec(firstLine) || /^\*\*(.+)\*\*\s*$/.exec(firstLine);
  if (markdownTitle) {
    title = markdownTitle[1].replace(/\*\*/g, '').trim();
    content = content.slice(content.indexOf('\n') + 1).trim();
  } else if (firstLine.length <= 100 && !/[.!?:;]$/.test(firstLine) && content.includes('\n\n')) {
    title = firstLine;
    content = content.slice(content.indexOf('\n')).trim();
  }
  if (!content) throw new Error(`Reading body missing after title: ${file.relativePath}`);
  title = cleanDisplayTitle(title);
  if (!title) throw new Error(`Reading title is empty after cleanup: ${file.relativePath}`);
  return {
    moduleId: `module-${moduleNumber}`, unitId: `unit-${unitNumber}`,
    moduleNumber, unitNumber, order: unitNumber,
    languageCode: language.code, languageLabel: language.label, languageFolder: languageIndex >= 0 ? parts[languageIndex] : language.code,
    title, content, contentKind: 'reading', minTier: moduleNumber <= 5 ? 1 : moduleNumber <= 10 ? 2 : 3,
    sourceModuleFolder: `module-${String(moduleNumber).padStart(2, '0')}`,
    sourceFile: filename, sourcePriority: /\(K\)/i.test(filename) ? 0 : 1,
  };
}
function firestoreValue(value) {
  if (typeof value === 'string') return {stringValue: value};
  if (typeof value === 'boolean') return {booleanValue: value};
  if (typeof value === 'number') return Number.isInteger(value) ? {integerValue: String(value)} : {doubleValue: value};
  if (Array.isArray(value)) return {arrayValue: {values: value.map(firestoreValue)}};
  if (value && typeof value === 'object') return {mapValue: {fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, firestoreValue(item)]))}};
  return {nullValue: null};
}
function firestoreFields(value) { return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, firestoreValue(item)])); }
function decodeString(document, field) { return document?.fields?.[field]?.stringValue; }
function documentName(moduleId, unitId, languageCode) {
  return `projects/${projectId}/databases/(default)/documents/modules/${moduleId}/units/${unitId}/translations/${languageCode}`;
}
async function firestoreRequest(token, suffix, body, method = 'POST') {
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents${suffix}`, {
    method,
    headers: {'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Firestore ${method} ${suffix} failed with HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
  if (response.status === 204) return null;
  if (suffix.endsWith(':batchGet')) {
    const text = await response.text();
    try { return JSON.parse(text); } catch {
      return text.trim().split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    }
  }
  return response.json();
}
async function commitWrites(token, writes) {
  const result = await firestoreRequest(token, ':commit', {writes});
  if (result?.writeResults?.length !== writes.length) throw new Error('Firestore commit returned an unexpected write count.');
}

(async () => {
  if (!fs.existsSync(source)) throw new Error(`Source does not exist: ${source}`);
  const files = await collectFiles(source);
  const records = files.map(parseRecord).filter(Boolean);
  const unique = new Map();
  for (const record of records) {
    const key = `${record.moduleId}/${record.unitId}/${record.languageCode}`;
    const previous = unique.get(key);
    if (previous && previous.sourcePriority === record.sourcePriority) {
      throw new Error(`Duplicate translated reading for ${key}: ${previous.sourceFile} and ${record.sourceFile}`);
    }
    if (!previous || record.sourcePriority > previous.sourcePriority) unique.set(key, record);
  }
  if (!unique.size) throw new Error('No matching course reading files found.');
  const dirtyTitles = [...unique.values()].filter(record => /[?(][^()??]*\p{N}[^()??]*[?)]\s*$/u.test(record.title) || PAGE_COUNT_SUFFIX.test(record.title));
  if (dirtyTitles.length) throw new Error(`Display titles still contain page-count suffixes: ${dirtyTitles.slice(0, 8).map(row => `${row.moduleId}/${row.unitId}/${row.languageCode}: ${row.title}`).join(' | ')}`);
  const english = new Map();
  for (const record of unique.values()) if (record.languageCode === 'en') {
    const key = `${record.moduleId}/${record.unitId}`;
    if (!english.has(record.moduleId)) english.set(record.moduleId, new Set());
    english.get(record.moduleId).add(record.unitId);
  }
  const languages = new Set([...unique.values()].map(record => record.languageCode));
  const missing = [];
  for (const [moduleId, units] of english) for (const languageCode of languages) {
    for (const unitId of units) if (!unique.has(`${moduleId}/${unitId}/${languageCode}`)) missing.push(`${moduleId}/${unitId}/${languageCode}`);
  }
  const counts = new Map();
  for (const record of unique.values()) {
    const key = `${record.sourceModuleFolder}/${record.languageFolder}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const coverage = new Map();
  for (const record of unique.values()) {
    if (!coverage.has(record.moduleId)) coverage.set(record.moduleId, {units: new Set(), languages: new Set()});
    coverage.get(record.moduleId).units.add(record.unitId);
    coverage.get(record.moduleId).languages.add(record.languageCode);
  }
  const coverageMissing = [];
  for (const [moduleId, {units, languages: moduleLanguages}] of coverage) {
    for (const languageCode of moduleLanguages) for (const unitId of units) {
      if (!unique.has(`${moduleId}/${unitId}/${languageCode}`)) coverageMissing.push(`${moduleId}/${unitId}/${languageCode}`);
    }
  }
  const catalogSnapshot = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/app/models/course-catalog.json'), 'utf8'));
  const catalogModules = catalogSnapshot.filter(module => {
    const number = Number(String(module.id).replace(/^module-/, ''));
    return number >= 13 && number <= 21 && coverage.has(module.id);
  });
  const catalogMissing = [];
  for (const module of catalogModules) for (const unit of module.units || []) {
    if (!unique.has(`${module.id}/${unit.id}/en`) && module.id === 'module-13') catalogMissing.push(`${module.id}/${unit.id}/en`);
    if (![...unique.values()].some(record => record.moduleId === module.id && record.unitId === unit.id)) {
      catalogMissing.push(`${module.id}/${unit.id}`);
    }
  }
  for (let moduleNumber = 13; moduleNumber <= 21; moduleNumber++) {
    if (!coverage.has(`module-${moduleNumber}`) || !catalogModules.some(module => module.id === `module-${moduleNumber}`)) {
      catalogMissing.push(`module-${moduleNumber}`);
    }
  }
  console.log(`${unique.size} unit-language readings parsed from ${files.length} eligible content files.`);
  for (const [key, count] of [...counts].sort(([a], [b]) => a.localeCompare(b))) console.log(`${key}: ${count}`);
  console.log(`${missing.length} missing language/unit pairs against English coverage; ${coverageMissing.length} module-language coverage gaps.`);
  if (catalogMissing.length) console.log('Catalog/source coverage gaps: ' + [...new Set(catalogMissing)].slice(0, 40).join(', '));
  if (coverageMissing.length) console.log('First module-language gaps: ' + coverageMissing.slice(0, 40).join(', '));
  if (missing.length) console.log('First missing pairs: ' + missing.slice(0, 40).join(', '));
  if (catalogMissing.length || coverageMissing.length || missing.length) {
    throw new Error('Source coverage is incomplete; no Firestore writes were made.');
  }
  if (!apply) { console.log('Dry run. Add --apply to upload.'); return; }

  const token = execSync('gcloud.cmd auth print-access-token --quiet', {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
  if (!token) throw new Error('gcloud returned an empty access token.');
  const batchLimit = 450;
  const rows = [...unique.values()];
  const unitMetadata = new Map();
  for (const record of rows) {
    const key = `${record.moduleId}/${record.unitId}`;
    if (!unitMetadata.has(key) || record.languageCode === 'en') unitMetadata.set(key, record);
  }
  const unitRows = [...unitMetadata.values()];
  const catalogByUnit = new Map(catalogSnapshot.flatMap(module => (module.units || []).map(unit => [`${module.id}/${unit.id}`, unit])));
  const catalogRows = await firestoreRequest(token, ':runQuery', {structuredQuery: {from: [{collectionId: 'units', allDescendants: true}]}});
  const existingUnits = new Set((catalogRows || []).flatMap(row => {
    const match = row.document?.name?.match(/\/documents\/modules\/(module-[1-9][0-9]*)\/units\/(unit-[1-9][0-9]*)$/);
    return match ? [`${match[1]}/${match[2]}`] : [];
  }));
  const missingUnitRows = unitRows.filter(record => !existingUnits.has(`${record.moduleId}/${record.unitId}`));
  for (let offset = 0; offset < missingUnitRows.length; offset += batchLimit) {
    const writes = missingUnitRows.slice(offset, offset + batchLimit).map(record => ({
      update: {name: documentName(record.moduleId, record.unitId, 'en').replace(/\/translations\/en$/, ''), fields: firestoreFields({
        title: catalogByUnit.get(`${record.moduleId}/${record.unitId}`)?.title || record.title,
        minTier: record.minTier, contentKind: 'reading', active: true,
        audioUrls: {}, videoUrls: {}, published: true,
      })},
      currentDocument: {exists: false},
    }));
    await commitWrites(token, writes);
  }
  if (missingUnitRows.length) console.log(`Created ${missingUnitRows.length} missing unit metadata documents without bundled reading text.`);
  for (let offset = 0; offset < unitRows.length; offset += 100) {
    const subset = unitRows.slice(offset, offset + 100);
    const result = await firestoreRequest(token, ':batchGet', {documents: subset.map(record =>
      documentName(record.moduleId, record.unitId, 'en').replace(/\/translations\/en$/, ''))});
    const documents = new Map((result || []).flatMap(row => row.found ? [[row.found.name, row.found]] : []));
    const writes = subset.flatMap(record => {
      const name = documentName(record.moduleId, record.unitId, 'en').replace(/\/translations\/en$/, '');
      const document = documents.get(name);
      if (!document) throw new Error(`Unit metadata document is missing: ${record.moduleId}/${record.unitId}`);
      const fields = {minTier: firestoreValue(record.minTier), contentKind: firestoreValue('reading')};
      const mask = Object.keys(fields).filter(field => JSON.stringify(document.fields?.[field]) !== JSON.stringify(fields[field]));
      return mask.length ? [{update: {name, fields}, updateMask: {fieldPaths: mask},
        ...(document.updateTime ? {currentDocument: {updateTime: document.updateTime}} : {})}] : [];
    });
    if (writes.length) await commitWrites(token, writes);
  }
  for (let offset = 0; offset < rows.length; offset += batchLimit) {
    const writes = rows.slice(offset, offset + batchLimit).map(record => ({
      update: {name: documentName(record.moduleId, record.unitId, record.languageCode),
        fields: firestoreFields({...record, updatedAt: new Date().toISOString()})},
    }));
    await commitWrites(token, writes);
    console.log(`Uploaded ${Math.min(offset + batchLimit, rows.length)} / ${rows.length}`);
  }
  for (let offset = 0; offset < rows.length; offset += 100) {
    const subset = rows.slice(offset, offset + 100);
    const result = await firestoreRequest(token, ':batchGet', {documents: subset.map(record => documentName(record.moduleId, record.unitId, record.languageCode))});
    const documents = new Map((result || []).flatMap(row => row.found ? [[row.found.name, row.found]] : []));
    subset.forEach((expected, index) => {
      const actual = documents.get(documentName(expected.moduleId, expected.unitId, expected.languageCode));
      if (decodeString(actual, 'content') !== expected.content || decodeString(actual, 'title') !== expected.title ||
        decodeString(actual, 'languageCode') !== expected.languageCode || actual?.fields?.minTier?.integerValue !== String(expected.minTier)) {
        throw new Error(`Firestore verification failed for ${expected.moduleId}/${expected.unitId}/${expected.languageCode}`);
      }
    });
  }
  let prunedUnits = 0;
  for (let offset = 0; offset < unitRows.length; offset += 100) {
    const subset = unitRows.slice(offset, offset + 100);
    const result = await firestoreRequest(token, ':batchGet', {documents: subset.map(record =>
      documentName(record.moduleId, record.unitId, 'en').replace(/\/translations\/en$/, ''))});
    const documents = (result || []).flatMap(row => row.found ? [row.found] : []);
    const writes = documents.flatMap(document => {
      const fields = document.fields || {};
      const fieldPaths = ['content', 'textContent'].filter(field => Object.hasOwn(fields, field));
      if (!fieldPaths.length) return [];
      prunedUnits++;
      const retainedFields = Object.fromEntries(Object.entries(fields).filter(([field]) => !fieldPaths.includes(field)));
      return [{update: {name: document.name, fields: retainedFields}, updateMask: {fieldPaths},
        ...(document.updateTime ? {currentDocument: {updateTime: document.updateTime}} : {})}];
    });
    if (writes.length) await commitWrites(token, writes);
  }
  for (let offset = 0; offset < unitRows.length; offset += 100) {
    const subset = unitRows.slice(offset, offset + 100);
    const result = await firestoreRequest(token, ':batchGet', {documents: subset.map(record =>
      documentName(record.moduleId, record.unitId, 'en').replace(/\/translations\/en$/, ''))});
    const documents = new Map((result || []).flatMap(row => row.found ? [[row.found.name, row.found]] : []));
    for (const expected of subset) {
      const name = documentName(expected.moduleId, expected.unitId, 'en').replace(/\/translations\/en$/, '');
      const fields = documents.get(name)?.fields;
      if (!fields) throw new Error(`Base unit metadata missing after import: ${expected.moduleId}/${expected.unitId}`);
      if (fields.content || fields.textContent) throw new Error(`Base unit still contains public-reading fields: ${name}`);
      if (fields.minTier?.integerValue !== String(expected.minTier) || fields.contentKind?.stringValue !== 'reading') {
        throw new Error(`Base unit tier/content metadata verification failed: ${expected.moduleId}/${expected.unitId}`);
      }
    }
  }
  for (const module of catalogModules) {
    const value = {title: module.title, supplemental: Boolean(module.supplemental), units: module.units.map(unit => ({
      id: unit.id, title: unit.title, hasText: Boolean(unit.hasText), hasMedia: Boolean(unit.hasMedia),
    }))};
    const fields = firestoreFields(value);
    const query = ['title', 'supplemental', 'units'].map(field => `updateMask.fieldPaths=${field}`).join('&');
    await firestoreRequest(token, `/moduleCatalog/${module.id}?${query}`, {fields}, 'PATCH');
    const stored = await firestoreRequest(token, `/moduleCatalog/${module.id}`, undefined, 'GET');
    for (const [field, expected] of Object.entries(fields)) {
      if (!isDeepStrictEqual(stored?.fields?.[field], expected)) {
        throw new Error(`Firestore catalog verification failed for ${module.id}.${field}`);
      }
    }
  }
  console.log(`Verified all ${rows.length} translations; removed legacy full-text fields from ${prunedUnits} base unit records.`);
  console.log(`Uploaded ${rows.length} translations and ${catalogModules.length} module catalog records to project ${projectId}.`);
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
