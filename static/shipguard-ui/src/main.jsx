import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { view, invoke, showFlag } from '@forge/bridge';
import './styles.css';

const label = (decision) => decision?.replaceAll('_', ' ') || 'ASSESSING';

function App() {
  const [issueKey, setIssueKey] = useState();
  const [result, setResult] = useState();
  const [error, setError] = useState();
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const assess = async (key) => {
    setLoading(true);
    setError();
    try {
      setResult(await invoke('assessIssue', { issueKey: key }));
    } catch (err) {
      setError(err?.message || 'ShipGuard could not assess this work item.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    view.getContext()
      .then((context) => {
        const key = context?.extension?.issue?.key;
        setIssueKey(key);
        return assess(key);
      })
      .catch((err) => {
        setError(err?.message || 'ShipGuard could not read Jira context.');
        setLoading(false);
      });
  }, []);

  const publish = async () => {
    setPublishing(true);
    try {
      await invoke('publishChecklist', { issueKey });
      showFlag({ title: 'Checklist added to Jira', type: 'success' });
    } catch (err) {
      showFlag({ title: err?.message || 'Could not add the checklist', type: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  if (loading) return <main className="shell"><p className="eyebrow">VAYU SHIPGUARD</p><h2>Collecting release evidence…</h2></main>;
  if (error) return <main className="shell"><p className="eyebrow">VAYU SHIPGUARD</p><h2>Assessment unavailable</h2><p>{error}</p><button onClick={() => assess(issueKey)}>Try again</button></main>;

  const assessment = result.assessment;
  return <main className="shell">
    <header>
      <div><p className="eyebrow">VAYU SHIPGUARD · EVIDENCE-FIRST RELEASE DECISION</p><h2>{result.issue.key}: {result.issue.summary}</h2></div>
      <button className="secondary" onClick={() => assess(issueKey)}>Refresh assessment</button>
    </header>

    <section className={`verdict ${assessment.decision.toLowerCase()}`}>
      <div><p>RELEASE VERDICT</p><h1>{label(assessment.decision)}</h1><span>{assessment.summary}</span></div>
      <div className="score"><b>{assessment.score}</b><span>/100 confidence</span></div>
    </section>

    <section className="findings">
      <div className="section-title"><h3>Evidence and required actions</h3><span>{assessment.findings.length} finding{assessment.findings.length === 1 ? '' : 's'}</span></div>
      {assessment.findings.length === 0 && <article className="finding clear"><strong>No configured blockers found.</strong><p>ShipGuard found sufficient evidence for its current deterministic checks. Confirm standard approvals before deployment.</p></article>}
      {assessment.findings.map((item) => <article className={`finding ${item.severity}`} key={item.id}>
        <div className="finding-head"><span className="badge">{item.severity}</span><h4>{item.title}</h4></div>
        <p>{item.explanation}</p>
        <div className="action"><b>Required:</b> {item.remediation}</div>
        <details><summary>Evidence used</summary><ul>{item.evidence.map((evidence) => <li key={evidence}>{evidence}</li>)}</ul></details>
      </article>)}
    </section>
    <footer><span>Assessment is explainable: recommendations are produced by configured checks, not invented confidence.</span><button disabled={publishing} onClick={publish}>{publishing ? 'Adding…' : 'Add checklist to Jira'}</button></footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
