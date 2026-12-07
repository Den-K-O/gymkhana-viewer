/** An issue's text in the UI language, from its code and args (the English `message` as a fallback). */
import type { Issue } from '../geometry/types';
import { S } from './strings';

export function issueText(iss: Issue): string {
  const f = S.issue[iss.code];
  if (!f) return iss.message;
  return f({ ...iss.args, turn: iss.turn !== undefined ? iss.turn + 1 : undefined });
}
