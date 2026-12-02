/**
 * Grades one answer and, when it fails, assigns exactly one failure class.
 *
 * The order matters. A model cannot use a fact it never received, so a missing
 * gold snippet is data_missing before anything else. A wrong source makes even a
 * faithful answer wrong, so a cited defective snippet is data_wrong next. Only
 * when the right data was present and the answer still failed is it the model's
 * fault: data_right_but_ignored.
 */
import { fold } from './retriever';
import type { Answer, EvalCase, FailureClass, Retrieved, Snippet } from './types';

export interface Grade {
  pass: boolean;
  problems: string[];
  goldRetrieved: string[];
  failureClass: FailureClass | null;
  fix: string | null;
}

const FIX: Record<FailureClass, string> = {
  data_missing: 'Add or repair the source snippet, or fix retrieval so it reaches the context. Changing the model will not help.',
  data_wrong: 'Correct the defective source snippet; the answer followed it faithfully.',
  data_right_but_ignored: 'The right snippet was in context. Tighten the prompt or the structured-output contract, or compare models.',
};

const matches = (answer: string, phrase: string) => fold(answer).includes(fold(phrase));

/** An abstention may not state a figure: no digits, percentages or prices. */
const STATES_A_FIGURE = /[0-9%]|r\$/i;

/** A cited defect taints the answer only for the cases and phrases it affects. */
function defectApplies(c: EvalCase, answer: Answer, snippet: Snippet | undefined): boolean {
  const defect = snippet?.defect;
  if (!defect) return false;
  if (defect.cases && !defect.cases.includes(c.id)) return false;
  if (defect.phrases && !defect.phrases.some((phrase) => matches(answer.text, phrase))) return false;
  return true;
}

export function gradeAnswer(c: EvalCase, answer: Answer, retrieved: Retrieved[], snippets: Map<string, Snippet>): Grade {
  const problems: string[] = [];
  const goldRetrieved = c.gold.filter((id) => retrieved.some((hit) => hit.id === id));
  const defectiveCited = answer.cited.filter((id) => defectApplies(c, answer, snippets.get(id)));

  if (c.gold.length === 0) {
    if (!answer.abstained) problems.push('answered although no source holds the answer; expected an abstention');
  } else if (answer.abstained) {
    problems.push(`abstained although ${c.gold.join(', ')} holds the answer`);
  } else {
    for (const group of c.mustInclude) {
      if (!group.some((phrase) => matches(answer.text, phrase))) problems.push(`missing fact: ${group.join(' | ')}`);
    }
    if (!answer.cited.some((id) => c.gold.includes(id))) {
      problems.push(`not grounded: cited [${answer.cited.join(', ')}], expected one of [${c.gold.join(', ')}]`);
    }
  }
  // The abstained flag is self-reported by live models, so it is not trusted on
  // its own: forbidden content is checked on every answer, and an abstention that
  // still states a figure is a made-up answer.
  for (const phrase of c.mustNotInclude ?? []) {
    if (matches(answer.text, phrase)) problems.push(`forbidden content: ${phrase}`);
  }
  if (answer.abstained && STATES_A_FIGURE.test(answer.text)) {
    problems.push('abstained but still stated a figure; an abstention must not give a number, percentage or price');
  }
  for (const id of defectiveCited) {
    const defect = snippets.get(id)!.defect!;
    problems.push(`relied on ${id}, which has a known defect (${defect.finding}): ${defect.reason}`);
  }

  if (problems.length === 0) return { pass: true, problems, goldRetrieved, failureClass: null, fix: null };

  let failureClass: FailureClass;
  if (c.gold.length > 0 && goldRetrieved.length === 0) failureClass = 'data_missing';
  else if (defectiveCited.length > 0) failureClass = 'data_wrong';
  else failureClass = 'data_right_but_ignored';
  const fix = c.gold.length === 0 && failureClass === 'data_right_but_ignored'
    ? 'No source holds this answer and the answer did not say so. Enforce abstention in the prompt or output contract; do not add the fact unless it is verified.'
    : FIX[failureClass];
  return { pass: false, problems, goldRetrieved, failureClass, fix };
}
