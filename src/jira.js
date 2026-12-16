import api, { route } from '@forge/api';

function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  return `${node.text || ''}${adfToText(node.content || [])}`;
}

export async function getIssue(issueKey) {
  if (!issueKey) throw new Error('No Jira issue key was provided.');
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,comment,issuelinks,status`);
  if (!response.ok) throw new Error(`Jira returned ${response.status} while loading ${issueKey}.`);
  const data = await response.json();
  const links = (data.fields.issuelinks || []).map((link) => {
    const issue = link.outwardIssue || link.inwardIssue;
    return { key: issue?.key || 'Unknown', summary: issue?.fields?.summary || link.type?.name || 'Linked issue', statusCategory: issue?.fields?.status?.statusCategory?.key || 'Unknown' };
  });
  return {
    key: data.key,
    summary: data.fields.summary,
    description: adfToText(data.fields.description),
    labels: data.fields.labels || [],
    comments: (data.fields.comment?.comments || [])
      .map((comment) => ({ body: adfToText(comment.body) }))
      .filter((comment) => !comment.body.startsWith('VAYU ShipGuard assessment:')),
    links
  };
}

export async function addAssessmentComment(issueKey, assessment) {
  const lines = [
    `VAYU ShipGuard assessment: ${assessment.decision.replaceAll('_', ' ')}`,
    assessment.summary,
    '',
    ...assessment.findings.map((item, index) => `${index + 1}. [${item.severity.toUpperCase()}] ${item.title} — ${item.remediation}`)
  ];
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: { type: 'doc', version: 1, content: lines.map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })) } })
  });
  if (!response.ok) throw new Error(`Jira returned ${response.status} while adding the checklist.`);
  return { ok: true };
}
