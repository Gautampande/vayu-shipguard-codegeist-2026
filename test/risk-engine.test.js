import test from 'node:test';
import assert from 'node:assert/strict';
import { assessRelease } from '../src/risk-engine.js';

test('blocks a retry-sensitive production pipeline without idempotency or rollback evidence', () => {
  const result = assessRelease({
    summary: 'Change customer revenue DAG',
    description: 'Production Airflow DAG must be rerun after partial failure.',
    labels: ['data-pipeline', 'production'],
    comments: [],
    links: [{ key: 'DATA-88', summary: 'Source contract', statusCategory: 'In Progress' }]
  });
  assert.equal(result.decision, 'DO_NOT_SHIP');
  assert.equal(result.score, 0);
  assert.deepEqual(result.findings.map((item) => item.id), [
    'missing-idempotency', 'missing-rollback', 'missing-test-evidence', 'unresolved-dependency'
  ]);
});

test('allows a fully evidenced pipeline change to ship', () => {
  const result = assessRelease({
    summary: 'Deploy revenue ETL change',
    description: 'Production Airflow DAG uses an idempotency key and MERGE. Integration test passed. Rollback: revert image and restore affected partition.',
    labels: ['data-pipeline', 'production'],
    comments: [{ body: 'Rerun test validates deduplication.' }],
    links: []
  });
  assert.equal(result.decision, 'SHIP');
  assert.equal(result.score, 100);
});

test('does not mistake an explicitly missing rollback plan for rollback evidence', () => {
  const result = assessRelease({
    summary: 'Change customer revenue daily Airflow DAG',
    description: 'Production Airflow DAG may be rerun after partial failure. No rollback procedure has been agreed.',
    labels: [],
    comments: [],
    links: []
  });
  assert.deepEqual(result.findings.map((item) => item.id), [
    'missing-idempotency', 'missing-rollback', 'missing-test-evidence'
  ]);
  assert.equal(result.score, 18);
});

test('does not block shipping for a linked issue in Jira completed status category', () => {
  const result = assessRelease({
    summary: 'Deploy revenue ETL change',
    description: 'Production Airflow DAG uses an idempotency key and MERGE. Integration test passed. Rollback: revert image and restore affected partition.',
    labels: ['data-pipeline', 'production'],
    comments: [{ body: 'Rerun test validates deduplication.' }],
    links: [{ key: 'DATA-89', summary: 'Completed source contract', statusCategory: 'completed' }]
  });
  assert.equal(result.decision, 'SHIP');
  assert.equal(result.score, 100);
  assert.ok(!result.findings.some((item) => item.id === 'unresolved-dependency'));
});

test('describes warning-only releases using the warning remediation', () => {
  const result = assessRelease({
    summary: 'Validate conditional release behavior',
    description: 'Production Airflow DAG uses customer_id plus load_date as an idempotency key and a MERGE-based upsert. Rollback: revert image and restore the affected daily partition. Owner: Data Platform on-call.',
    labels: ['data-pipeline', 'production'],
    comments: [],
    links: []
  });

  assert.equal(result.decision, 'SHIP_WITH_CONDITIONS');
  assert.equal(result.score, 88);
  assert.equal(result.summary, '1 condition must be addressed before shipping.');
  assert.deepEqual(result.findings.map((item) => item.id), ['missing-test-evidence']);
});
