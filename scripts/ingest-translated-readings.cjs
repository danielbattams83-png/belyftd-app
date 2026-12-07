#!/usr/bin/env node
/* Dry-run by default. Uploads only *_reading.md files to gated Firestore translations. */
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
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
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const sourceArg = args.find(arg => arg !== '--apply' && arg !== '--project');
const projectArg = args.indexOf('--project');
const projectId = projectArg >= 0 ? args[projectArg + 1] : process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'belyft-d-app';
if (!sourceArg) throw new Error('Usage: node scripts/ingest-translated-readings.cjs <folder-or-zip-folder> [--project project-id] [--apply]');
const source = path.resolve(sourceArg);

function excluded(relativePath) {
  return /(?:^|[/\\])qa_backtranslations(?:[/\\]|$)/i.test(relativePath) ||
    /(?:QA_summary_|proofread_changelog_)/i.test(path.basename(relativePath));
}
function zipMarkdown(zipPath) {
  return new Promise((resolve, reject) => {
    const found = [];
    yauzl.open(zipPath, {lazyEntries: true, autoClose: true, decodeStrings: true}, (error, zip) => {
      if (error) return reject(error);
      zip.readEntry();
      zip.on('entry', entry => {
        const name = entry.fileName.replace(/\\/g, '/');
        if (entry.fileName.endsWith('/') || !name.endsWith('_reading.md') || excluded(name) || name.split('/').includes('qa_backtranslations')) {
          zip.readEntry(); return;
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return reject(streamError);
          const chunks = [];
          stream.on('data', chunk => chunks.push(chunk));
          stream.on('error', reject);
          stream.on('end', () => { found.push({relativePath: `${path.basename(zipPath, '.zip')}/${name}`, bytes: Buffer.concat(chunks)}); zip.readEntry(); });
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
      } else if (entry.isFile() && entry.name.endsWith('_reading.md') && !excluded(full)) {
        found.push({relativePath: path.relative(root, full), bytes: await fs.promises.readFile(full)});
      }
    }
  }
  return found;
}
function titleFromFilename(filename) {
  return path.basename(filename).replace(/_reading\.md$/i, '')
    .replace(/^\s*\d+\s*[.)_-]*\s*/, '')
    .replace(/\s+\d+\s+pages?\s*$/i, '')
    .replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[-–—\s]+|[-–—\s]+$/g, '');
}
function parseRecord(file) {
  const parts = file.relativePath.replace(/\\/g, '/').split('/').filter(Boolean);
  if (parts.some(part => /^archive$/i.test(part))) return null;
  const moduleIndex = parts.findIndex(part => /^module-(0[1-9]|1[0-2])$/i.test(part));
  if (moduleIndex < 0) return null;
  const languageIndex = parts.findIndex((part, index) => index > moduleIndex && LANGUAGES[part]);
  if (languageIndex < 0) return null;
  const filename = parts.at(-1);
  const parent = parts.at(-2) || '';
  const numberMatch = /^(?:unit[- _]*)?(\d{1,3})(?=[ .)_-]|$)/i.exec(filename) || /^(?:unit[- _]*)?(\d{1,3})(?=[ .)_-]|$)/i.exec(parent);
  if (!numberMatch) throw new Error(`Could not determine unit order from path: ${file.relativePath}`);
  const unitNumber = Number(numberMatch[1]);
  if (unitNumber < 1) throw new Error(`Invalid unit number in ${file.relativePath}`);
  const language = LANGUAGES[parts[languageIndex]];
  const moduleNumber = Number(parts[moduleIndex].slice(7));
  let content = file.bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!content) throw new Error(`Empty reading file: ${file.relativePath}`);
  const firstLine = content.split('\n')[0].trim();
  let title = titleFromFilename(filename);
  if (/^#{1,3}\s+\S/.test(firstLine)) {
    title = firstLine.replace(/^#{1,3}\s+/, '').trim();
    content = content.slice(content.indexOf('\n') + 1).trim();
  } else if (firstLine.length <= 100 && !/[.!?:;]$/.test(firstLine) && content.includes('\n\n')) {
    title = firstLine;
    content = content.slice(content.indexOf('\n')).trim();
  }
  if (!content) throw new Error(`Reading body missing after title: ${file.relativePath}`);
  return {
    moduleId: `module-${moduleNumber}`, unitId: `unit-${unitNumber}`,
    moduleNumber, unitNumber, order: unitNumber,
    languageCode: language.code, languageLabel: language.label, languageFolder: parts[languageIndex],
    title, content, contentKind: 'reading', minTier: moduleNumber <= 5 ? 1 : moduleNumber <= 10 ? 2 : 3,
    sourceModuleFolder: `module-${String(moduleNumber).padStart(2, '0')}`,
    sourceFile: filename,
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
    if (unique.has(key)) throw new Error(`Duplicate translated reading for ${key}: ${record.sourceFile}`);
    unique.set(key, record);
  }
  if (!unique.size) throw new Error('No matching module-01 through module-12 *_reading.md files found.');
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
  console.log(`${unique.size} unit-language readings from ${files.length} eligible markdown files.`);
  for (const [key, count] of [...counts].sort(([a], [b]) => a.localeCompare(b))) console.log(`${key}: ${count}`);
  console.log(`${missing.length} missing language/unit pairs against English coverage.`);
  if (missing.length) console.log('First missing pairs: ' + missing.slice(0, 40).join(', '));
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
  const catalogRows = await firestoreRequest(token, ':runQuery', {structuredQuery: {from: [{collectionId: 'units', allDescendants: true}]}});
  const existingUnits = new Set((catalogRows || []).flatMap(row => {
    const match = row.document?.name?.match(/\/documents\/modules\/(module-[1-9][0-9]*)\/units\/(unit-[1-9][0-9]*)$/);
    return match ? [`${match[1]}/${match[2]}`] : [];
  }));
  const missingUnitRows = unitRows.filter(record => !existingUnits.has(`${record.moduleId}/${record.unitId}`));
  for (let offset = 0; offset < missingUnitRows.length; offset += batchLimit) {
    const writes = missingUnitRows.slice(offset, offset + batchLimit).map(record => ({
      update: {name: documentName(record.moduleId, record.unitId, 'en').replace(/\/translations\/en$/, ''), fields: firestoreFields({
        title: record.title, minTier: record.minTier, contentKind: 'reading', active: true,
        audioUrls: {}, videoUrls: {}, published: true,
      })},
      currentDocument: {exists: false},
    }));
    await commitWrites(token, writes);
  }
  if (missingUnitRows.length) console.log(`Created ${missingUnitRows.length} missing unit metadata documents without bundled reading text.`);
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
    for (const row of result || []) if (row.found?.fields && (row.found.fields.content || row.found.fields.textContent)) {
      throw new Error(`Base unit still contains public-reading fields: ${row.found.name}`);
    }
  }
  console.log(`Verified all ${rows.length} translations; removed legacy full-text fields from ${prunedUnits} base unit records.`);
  console.log(`Uploaded ${rows.length} translations to project ${projectId}.`);
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
