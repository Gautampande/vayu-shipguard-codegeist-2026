const KEYWORDS = {
  pipeline: /\b(airflow|dag|spark|pyspark|kafka|etl|elt|dbt|warehouse|data\s*pipeline|streaming|batch)\b/i,
  production: /\b(prod|production|release|deploy)\b/i,
  retrySensitive: /\b(retry|rerun|re-run|backfill|partial failure|reprocess)\b/i,
  idempotency: /\b(idempotent|idempotency|dedup|upsert|merge|unique key|exactly.once|exactly-once)\b/i,
  rollback: /\b(rollback|roll back|revert|restore|recovery plan)\b/i,
  rollbackMissing: /\b(no|without|missing|not|none)\b[^.\n]{0,70}\b(rollback|roll back|revert|restore|recovery plan)\b|\b(rollback|roll back|revert|restore|recovery plan)\b[^.\n]{0,70}\b(not agreed|not defined|missing|not available|none)\b/i,
  test: /\b(test|tested|testing|validation|qa|unit test|integration test)\b/i,
  schema: /\b(schema|column|contract|migration|breaking change)\b/i,
  downstream: /\b(downstream|dashboard|consumer|report|dependent)\b/i
};

function contains(text, expression) {
  return expression.test(text || '');
}

function finding(id, severity, title, explanation, remediation, evidence) {
  return { id, severity, title, explanation, remediation, evidence };
}

export function assessRelease(issue) {
  const description = issue.description || '';
  const comments = (issue.comments || []).map((comment) => comment.body || '').join('\n');
  const text = `${issue.summary || ''}\n${description}\n${comments}`;
  const labels = (issue.labels || []).join(' ');
  const findings = [];
  const isPipeline = contains(text, KEYWORDS.pipeline) || contains(labels, KEYWORDS.pipeline);
  const isProduction = contains(text, KEYWORDS.production) || contains(labels, KEYWORDS.production);
  const retrySensitive = contains(text, KEYWORDS.retrySensitive);
  const mentionsRollback = contains(text, KEYWORDS.rollback);
  const explicitlyMissingRollback = contains(text, KEYWORDS.rollbackMissing);
  const hasRollbackEvidence = mentionsRollback && !explicitlyMissingRollback;

  if (retrySensitive && !contains(text, KEYWORDS.idempotency)) {
    findings.push(finding(
      'missing-idempotency', 'blocker', 'Retry path has no idempotency evidence',
      'This change mentions retrying, rerunning, or reprocessing but does not show a deduplication, upsert, merge, or idempotency control.',
      'Attach a rerun test and document the idempotency key or deduplication strategy.',
      ['Issue description/comments mention a retry or rerun path.']
    ));
  }

  if ((isPipeline || isProduction) && !hasRollbackEvidence) {
    findings.push(finding(
      'missing-rollback', 'blocker', 'No rollback or recovery procedure is evidenced',
      'A production data change can fail after partially writing data. The ticket contains no rollback, restore, or recovery procedure.',
      'Add an executable rollback/recovery runbook and name its owner.',
      [explicitlyMissingRollback
        ? 'Issue content explicitly states that no rollback or recovery procedure is agreed.'
        : 'Ticket is production or data-pipeline related; no rollback language was found.']
    ));
  }

  if (isPipeline && !contains(text, KEYWORDS.test)) {
    findings.push(finding(
      'missing-test-evidence', 'warning', 'No test evidence is attached',
      'The ticket describes a data-platform change but does not mention tests or validation.',
      'Attach the relevant unit, integration, data-quality, or backfill-validation evidence.',
      ['No testing or validation language was found in issue content.']
    ));
  }

  if (contains(text, KEYWORDS.schema) && !contains(text, KEYWORDS.downstream)) {
    findings.push(finding(
      'downstream-impact-unknown', 'warning', 'Schema impact is not traced downstream',
      'The change appears to affect a schema, column, contract, or migration without showing affected consumers.',
      'List downstream jobs, dashboards, and owners; obtain an explicit compatibility decision.',
      ['Schema or contract change language detected; no consumer impact evidence found.']
    ));
  }

  // Jira REST status-category keys use values such as `completed`, not display
  // labels such as `Done`. Keep `done` for defensive compatibility with callers
  // that supply a normalized category.
  const completedStatusCategories = new Set(['completed', 'done']);
  const unresolvedLinks = (issue.links || []).filter(
    (link) => !completedStatusCategories.has(String(link.statusCategory || '').toLowerCase())
  );
  if (unresolvedLinks.length > 0) {
    findings.push(finding(
      'unresolved-dependency', 'blocker', 'Unresolved linked work remains',
      `${unresolvedLinks.length} linked work item${unresolvedLinks.length === 1 ? '' : 's'} is not Done.`,
      'Resolve the dependency or explicitly record an approved exception with an accountable owner.',
      unresolvedLinks.map((link) => `${link.key}: ${link.summary} (${link.statusCategory || 'Unknown status'})`)
    ));
  }

  const blockers = findings.filter((item) => item.severity === 'blocker').length;
  const warnings = findings.filter((item) => item.severity === 'warning').length;
  const decision = blockers ? 'DO_NOT_SHIP' : warnings ? 'SHIP_WITH_CONDITIONS' : 'SHIP';
  const score = Math.max(0, 100 - blockers * 35 - warnings * 12);

  return {
    decision,
    score,
    summary: blockers
      ? `${blockers} release blocker${blockers === 1 ? '' : 's'} must be resolved.`
      : warnings
        ? `${warnings} condition${warnings === 1 ? '' : 's'} must be addressed before shipping.`
        : 'Evidence meets the configured release checks.',
    findings,
    assessedAt: new Date().toISOString(),
    checks: { isPipeline, isProduction, retrySensitive, hasRollbackEvidence, blockers, warnings }
  };
}
