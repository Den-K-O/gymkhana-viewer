import { issueText } from '../../app/issueText';
import { S } from '../../app/strings';
import type { Path } from '../../geometry/types';

export function IssuesPanel({ path, hasRoute }: { path: Path; hasRoute: boolean }) {
  if (!hasRoute) {
    return (
      <section className="section">
        <h2>{S.issues}</h2>
        <p className="muted">{S.noRoute}</p>
      </section>
    );
  }
  return (
    <section className="section">
      <p>
        {S.length}: <b>{S.metres(path.length)}</b>
      </p>
      <h2>{S.issues}</h2>
      {path.issues.length === 0 ? (
        <p className="ok">{S.noIssues}</p>
      ) : (
        <ul className="issues">
          {path.issues.map((iss, i) => (
            <li key={i} className={iss.severity}>
              <code>{iss.code}</code> {issueText(iss)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
