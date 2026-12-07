const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {assertFails, assertSucceeds, initializeTestEnvironment} = require('@firebase/rules-unit-testing');
const {doc, getDoc} = require('firebase/firestore');

async function main() {
  const environment = await initializeTestEnvironment({
    projectId: 'demo-belyft-course-content',
    firestore: {rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8')},
  });
  try {
    const cases = [
      {name: 'unauthenticated reader is denied', auth: null, moduleId: 'module-1', allowed: false},
      {name: 'Tier 1 can read Tier 1 content', auth: {subscriptionTier: 1}, moduleId: 'module-5', allowed: true},
      {name: 'Tier 1 cannot read Tier 2 content', auth: {subscriptionTier: 1}, moduleId: 'module-6', allowed: false},
      {name: 'Tier 2 can read Tier 2 content', auth: {subscriptionTier: 2}, moduleId: 'module-10', allowed: true},
      {name: 'Tier 2 cannot read Tier 3 content', auth: {subscriptionTier: 2}, moduleId: 'module-11', allowed: false},
      {name: 'Tier 3 can read translated Tier 3 content', auth: {subscriptionTier: 3}, moduleId: 'module-12', allowed: true},
      {name: 'Tier 2 cannot read Module 13 translations', auth: {subscriptionTier: 2}, moduleId: 'module-13', allowed: false},
      {name: 'Tier 3 can read Module 21 translations', auth: {subscriptionTier: 3}, moduleId: 'module-21', allowed: true},
      {name: 'Super admin can read protected translations', auth: {superAdmin: true}, moduleId: 'module-12', allowed: true},
    ];
    for (const scenario of cases) {
      const context = scenario.auth === null
        ? environment.unauthenticatedContext()
        : environment.authenticatedContext('rules-check-user', scenario.auth);
      const reference = doc(context.firestore(), 'modules', scenario.moduleId, 'units', 'unit-1', 'translations', 'en');
      if (scenario.allowed) await assertSucceeds(getDoc(reference), scenario.name);
      else await assertFails(getDoc(reference), scenario.name);
      console.log(`PASS ${scenario.name}`);
    }
  } finally {
    await environment.cleanup();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
