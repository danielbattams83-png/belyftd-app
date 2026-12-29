#!/usr/bin/env node
// Dry-run by default. Merges Russian Tier 1 reading text into existing translations/ru docs.
// Usage: node scripts/ingest-ru-tier1-text.mjs [--apply]
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const {applicationDefault, initializeApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = path.join(ROOT, 'tts-scripts', 'ru');
const apply = process.argv.includes('--apply');
const MODULE_UNITS = {1: 9, 2: 5, 3: 9, 4: 7, 5: 10};

function parseReading(text, file) {
  const content = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!content) throw new Error(`Empty reading file: ${file}`);
  const newline = content.indexOf('\n');
  const title = (newline >= 0 ? content.slice(0, newline) : content).trim();
  const body = (newline >= 0 ? content.slice(newline + 1) : '').trim();
  if (!title || !body) throw new Error(`Reading title or body missing: ${file}`);
  return {title, content: body};
}

const records = [];
for (const [moduleNumber, unitCount] of Object.entries(MODULE_UNITS)) {
  for (let unitNumber = 1; unitNumber <= unitCount; unitNumber++) {
    const file = `mod${String(moduleNumber).padStart(2, '0')}-unit${String(unitNumber).padStart(2, '0')}.txt`;
    const sourceFile = path.join(SOURCE_DIR, file);
    const parsed = parseReading(await fs.readFile(sourceFile, 'utf8'), file);
    records.push({
      moduleId: `module-${moduleNumber}`,
      unitId: `unit-${unitNumber}`,
      languageCode: 'ru',
      languageLabel: 'Russian',
      sourceFile: file,
      title: parsed.title,
      content: parsed.content,
      contentKind: 'reading',
      minTier: 1,
    });
  }
}

if (records.length !== 40) throw new Error(`Expected 40 Russian readings, found ${records.length}.`);

initializeApp({credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || 'belyft-d-app'});
const db = getFirestore();

const sample = records[0];
console.log(`Parsed ${records.length} Russian Tier 1 readings from tts-scripts/ru.`);
console.log('Sample payload:', JSON.stringify({
  path: `modules/${sample.moduleId}/units/${sample.unitId}/translations/ru`,
  merge: true,
  fields: {
    title: sample.title,
    contentPreview: sample.content.slice(0, 120),
    contentChars: sample.content.length,
    contentKind: sample.contentKind,
    languageCode: sample.languageCode,
    languageLabel: sample.languageLabel,
    minTier: sample.minTier,
    sourceFile: sample.sourceFile,
  },
}, null, 2));

let missingDocs = 0;
let existingReading = 0;
let preservedAudio = 0;
for (const record of records) {
  const ref = db.doc(`modules/${record.moduleId}/units/${record.unitId}/translations/ru`);
  const snap = await ref.get();
  if (!snap.exists) missingDocs++;
  const data = snap.data() || {};
  if (data.contentKind === 'reading' && typeof data.content === 'string' && data.content.trim()) existingReading++;
  if (data.audioUrl) preservedAudio++;
  if (apply) {
    await ref.set({
      title: record.title,
      content: record.content,
      contentKind: record.contentKind,
      languageCode: record.languageCode,
      languageLabel: record.languageLabel,
      minTier: record.minTier,
      sourceFile: record.sourceFile,
      updatedAt: new Date().toISOString(),
    }, {merge: true});
  }
}

console.log(`Existing ru docs: ${40 - missingDocs}/40; already had reading text: ${existingReading}; audioUrl present: ${preservedAudio}.`);
if (!apply) {
  console.log('Dry run. Add --apply to merge reading fields without touching audio metadata.');
} else {
  console.log(`Merged reading text into ${records.length} translations/ru documents.`);
}
