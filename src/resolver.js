import { makeResolver } from '@forge/resolver';
import { assessRelease } from './risk-engine.js';
import { addAssessmentComment, getIssue } from './jira.js';

export const handler = makeResolver({
  assessIssue: async ({ payload, context }) => {
    const issueKey = payload?.issueKey || context?.extension?.issue?.key;
    const issue = await getIssue(issueKey);
    return {
      issue: { key: issue.key, summary: issue.summary },
      assessment: assessRelease(issue)
    };
  },

  publishChecklist: async ({ payload, context }) => {
    const issueKey = payload?.issueKey || context?.extension?.issue?.key;
    const issue = await getIssue(issueKey);
    const assessment = assessRelease(issue);
    return addAssessmentComment(issueKey, assessment);
  }
});
