# VAYU ShipGuard

**Evidence-first release decisions for data-platform changes in Jira.**

VAYU ShipGuard turns a Jira work item into a clear, explainable release verdict: **SHIP**, **SHIP WITH CONDITIONS**, or **DO NOT SHIP**. It is built for the operational risks that ordinary ticket review misses: non-idempotent reruns, missing rollback plans, missing test evidence, unknown downstream schema impact, and unresolved dependencies.

Every decision is derived from configured checks. ShipGuard names the evidence it used and gives the accountable next action; it does not invent confidence.

## What works today

| Capability | Status |
| --- | --- |
| Jira issue panel reads live issue content, comments, labels, and links | Working |
| Deterministic release-risk engine | Working |
| Jira comment write-back with assessment checklist | Working |
| Rovo agent invokes the release-risk action in Jira context | Working |
| Unsafe and fully-evidenced safe demo scenarios | Working |
| Teamwork Graph / Confluence context | In progress — not claimed as implemented |

## Release checks

- Retry or rerun paths without idempotency / deduplication evidence → blocker
- Production or data-pipeline change without an executable rollback or recovery procedure → blocker
- Data-pipeline change without test or validation evidence → warning
- Schema or contract change without documented downstream consumers → warning
- Linked work not in `Done` → blocker

## Local development

### Prerequisites

- Node.js 22 LTS
- Forge CLI (`npm install -g @forge/cli`)
- An Atlassian Cloud development site with Jira

### Install and deploy

```bash
npm install
npm --prefix static/shipguard-ui install
npm --prefix static/shipguard-ui run build
npm test

forge login
forge register
forge deploy --environment development
forge install --site YOUR-SITE.atlassian.net --product jira --environment development
```

Open a Jira work item, use the **Apps** button, and choose **VAYU ShipGuard**.

### Test

```bash
npm test
forge lint
```

## Demo scenarios

### Unsafe change — `DO NOT SHIP`

Use a ticket that says a production Airflow DAG may be rerun after partial failure, with no idempotency strategy, test proof, or agreed rollback procedure. ShipGuard returns two blockers, one warning, and a score of 18/100.

### Evidenced change — `SHIP`

Use a production Airflow DAG ticket with a documented idempotency key, MERGE/upsert strategy, rerun validation, integration-test proof, and a named rollback plan. ShipGuard returns `SHIP` at 100/100.

## Demo evidence

- [VAYU-2 Revenue Airflow DAG Rollback and Recovery Runbook](https://one-atlas-jsae.atlassian.net/wiki/x/FABD) — a live Confluence runbook used in the safe-demo scenario. It documents the owner, preconditions, deployment rollback, daily-partition recovery, rerun validation, and escalation path.

> The Jira panel currently evaluates Jira issue content and writes its assessment back to Jira. Confluence is linked as real supporting documentation for the demo; automatic Confluence retrieval is not yet implemented.

## Codegeist 2026

- **Category:** Apps for Software Teams
- **Bonus target:** Best Agents — Rovo / Assignable agents
- **Platform:** Atlassian Forge, Jira, Rovo

## Project principles

1. Evidence before recommendation.
2. A warning is never silently presented as a blocker.
3. The app's own generated checklist is never treated as proof that work is complete.
4. A verdict is useful only when it leads to a concrete next action.
