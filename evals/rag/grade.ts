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

export function gradeAnswer(c: EvalCase, answer: Answer, retrieved: Retrieved[], snippets: Map<string, Snippet>): Grade {
  const problems: string[] = [];
  const goldRetrieved = c.gold.filter((id) => retrieved.some((hit) => hit.id === id));
  const defectiveCited = answer.cited.filter((id) => snippets.get(id)?.defect);

  if (c.gold.length === 0) {
    if (!answer.abstained) problems.push('answered although no source holds the answer; expected an abstention');
  } else if (answer.abstained) {
    problems.push(`abstained although ${c.gold.join(', ')} holds the answer`);
  } else {
    for (const group of c.mustInclude) {
      if (!group.some((phrase) => matches(answer.text, phrase))) problems.push(`missing fact: ${group.join(' | ')}`);
    }
    for (const phrase of c.mustNotInclude ?? []) {
      if (matches(answer.text, phrase)) problems.push(`forbidden content: ${phrase}`);
    }
    if (!answer.cited.some((id) => c.gold.includes(id))) {
      problems.push(`not grounded: cited [${answer.cited.join(', ')}], expected one of [${c.gold.join(', ')}]`);
    }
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
