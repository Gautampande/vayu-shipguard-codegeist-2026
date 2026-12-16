import { assessRelease } from './risk-engine.js';
import { getIssue } from './jira.js';

export async function assessReleaseAction(payload, context) {
  const issueKey = payload?.issueKey || payload?.context?.jira?.issueKey || context?.extension?.issue?.key;
  if (!issueKey) return 'I need a Jira issue key to assess release risk.';
  const issue = await getIssue(issueKey);
  const assessment = assessRelease(issue);
  const blockers = assessment.findings.filter((finding) => finding.severity === 'blocker');
  const warnings = assessment.findings.filter((finding) => finding.severity === 'warning');
  const formatFindings = (findings) => findings.map((finding, index) => `${index + 1}. ${finding.title}: ${finding.remediation}`).join('\n');
  return [
    `${issue.key}: ${assessment.decision.replaceAll('_', ' ')} (${assessment.score}/100).`,
    assessment.summary,
    blockers.length ? `BLOCKERS (${blockers.length}) — must be resolved before shipping:\n${formatFindings(blockers)}` : '',
    warnings.length ? `WARNINGS (${warnings.length}) — conditions to address:\n${formatFindings(warnings)}` : '',
    !assessment.findings.length ? 'No configured blockers or warnings were found.' : ''
  ].filter(Boolean).join('\n\n');
}
