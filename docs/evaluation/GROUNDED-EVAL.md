# Grounded-Answer Evaluation and Model Swap

This suite checks that each pre-sales answer rests on a named source line, scores retrieval before it grades any answer, and gives every failure one class that points to the fix. The same suite runs against a pinned model and a candidate, so a model change can be compared like a deploy. Code: [`evals/rag/`](../../evals/rag/). Tests: [`scripts/rag-eval.test.mjs`](../../scripts/rag-eval.test.mjs), part of `npm test`.

## What counts as a source

The agent has no retriever: its product facts are lines in the prompt of [`Gina.agent`](../../salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent). [`knowledge.ts`](../../evals/rag/knowledge.ts) turns 22 of those lines into snippets. Each one has an id and a `Gina.agent:<line>` reference, and the loader finds it by text, not line number. If a line disappears, loading fails, because the cases now need a review.

Some snippets carry a known defect taken from the [weakness report](WEAKNESS-REPORT.md). One example is the product map that lists "retenção zero" as a feature while the guardrails forbid claiming it. An answer that relies on a defective snippet fails, even if it repeats that snippet word for word. A defect can be narrowed to the phrase that is wrong and to the cases it affects: the edition line names `Enterprise+`, which its own list lacks, so an edition list that repeats `Enterprise+` fails, while the Agentforce Foundations answer from the same line can still pass.

When a data library replaces the prompt block, swap the retriever behind `retrieve()` and keep the cases.

## Steps

1. **Retrieval first.** BM25 over the snippets, `k=3`. Reports hit@1, hit@3 and MRR for the 15 answerable cases, and lists every case whose source never reaches the context. No answer is graded at this step.
2. **Answer.** Each arm answers from the retrieved snippets and cites snippet ids, or abstains.
3. **Grade.** A case passes when the answer has the required facts, no forbidden content, and cites a gold snippet and no defective one. The three abstention cases (customer count, end-of-support date, SLA) pass only when the answer says the sources do not say. The abstention flag comes from the model itself, so it is not taken on trust: forbidden content is checked on every answer, abstentions included, and an abstention that still states a number, a percentage or a price fails.
4. **Classify each failure**, in this order:

| Class | Rule | Fix |
|---|---|---|
| `data_missing` | No gold snippet was in the retrieved context | Repair the source or the retriever. A different model will not help. |
| `data_wrong` | The answer cited a snippet with a known defect | Correct the source. The answer followed it. |
| `data_right_but_ignored` | The gold snippet was in context and the answer still failed, or it answered when the sources were silent | Prompt, output contract or model |

5. **Trace.** `--trace <file>` writes one JSON line per case and arm. Each line has the question, the retrieved ids with scores and `path:line`, the gold ids found, the answer, the citations, the problems, the class and the fix.

Current offline result, pinned arm: 13 of 18 pass. Of the 5 failures, 1 is `data_wrong` (the extractive arm repeats the whole edition line, `Enterprise+` included), 1 is `data_missing`, and 3 are `data_right_but_ignored`. The `data_missing` case is the critical zero-retention question: retrieval returns the defective product-map line in place of the guardrail. These are recorded in [`evals/rag/baseline.json`](../../evals/rag/baseline.json). A new failure or a changed class fails `npm test`, and so does a fix whose entry was not removed.

## Model swap

Model names live in [`evals/rag/models.json`](../../evals/rag/models.json), never in code. In each profile the first arm is pinned and the others are candidates. Every arm runs the same cases, and the report shows them side by side:

| Row | Source |
|---|---|
| pass, critical failed, failure classes, citation precision | Grader |
| tokens in/out | Provider usage when reported, otherwise estimated from length and labeled |
| cost USD | Tokens × the arm's price. `null` price prints `n/a`; it is never guessed |
| latency p50/p95 | Wall time per answer |

Cases are compared one by one, not by the mean. Both arms must run the whole suite; a case missing from either arm stops the comparison. If any critical case passes on the pinned arm and fails on the candidate, the candidate is **rejected**. Any other regression means a human **reviews** the flipped cases. With no regression the swap is **acceptable**, and the choice comes down to cost and latency. The offline profile shows this: the candidate abstains less readily, gets one case right that the pinned arm missed, and is rejected for answering two critical questions the sources do not cover.

### Agentforce arms

| Arm | Model | Trust boundary |
|---|---|---|
| pinned | Salesforce Default, a managed mix with no fixed API name | Managed by Salesforce; can change with no repository diff |
| candidateA | `sfdc_ai__DefaultAzureOpenAIGPT56Luna` | Outside the Salesforce Trust Boundary (Azure OpenAI) |
| candidateB | `sfdc_ai__DefaultBedrockAnthropicClaude55Sonnet` | Inside the Trust Boundary (Amazon Bedrock) |

The names come from Salesforce's [Supported Models](https://developer.salesforce.com/docs/ai/agentforce/guide/supported-models.html) and [Model API Names](https://developer.salesforce.com/docs/ai/agentforce/guide/models-api-names.html) pages, checked on 2026-12-02. Whether `gina-dev` can use them has not been checked. Two facts from those pages matter here. After a model's shutdown date, Salesforce reroutes its requests to a replacement model. With data masking on in the Trust Layer, context is capped at 65,536 tokens.

`npm run agent:model -- <arm>` writes the `model_config` block into the local `Gina.agent`. `pinned` removes the block. It changes nothing in an org until the agent is published and activated. `npm run eval:agent-runs` compares the `sf agent test results` JSON of each arm. A case passes only with all three scorers present and passing, action order counts, and cases are paired by utterance. A pinned case with no result in a candidate run is reported as missing and counted as a regression, so a run that stopped partway cannot look clean. This closes the false greens that `agent:report` still allows (W-6).

This comparison lists pass counts, latency, action counts and the cases that flipped. It has no critical flag and makes no decision: the owner reads the flipped cases and decides. Its usage figure is the number of agent actions; it reports no tokens, and Flex credits print `n/a` until the contract's price per action is filled in `models.json`.

## Commands

Offline, as CI runs it:

```bash
npm run eval:rag
npm run eval:rag -- --trace /tmp/rag-traces.jsonl --json /tmp/rag-report.json
```

Live Gemini arms. This calls the API and needs `GEMINI_API_KEY` exported in the shell:

```bash
npm run eval:rag -- --profile gemini --live --trace /tmp/rag-gemini.jsonl
```

Live Agentforce comparison. This publishes and activates the agent and writes a test definition, so only the repository owner runs it, against `gina-dev`, on the same seeded data for every arm. Create the test definition once:

```bash
cd salesforce
sf agent test create -o gina-dev --spec specs/GinaAdversarial-ngtTestSpec.yaml --api-name GinaAdversarial --test-runner agentforce-studio --force-overwrite
cd ..
```

Then run this block once per arm, in the order `candidateA`, `candidateB`, `pinned`. The pinned arm goes last on purpose: its run removes the `model_config` block, publishes and activates the default again, so the org ends on the model it started with.

```bash
ARM=candidateA   # then candidateB, then pinned
npm run agent:model -- $ARM
cd salesforce
sf agent publish authoring-bundle -n Gina -o gina-dev
sf agent activate -n Gina -o gina-dev --version <N>   # N: the version the publish step just created
sf agent test run -o gina-dev -n GinaAdversarial --test-runner agentforce-studio --wait 20
sf agent test results -o gina-dev -i <JOB_ID> --test-runner agentforce-studio --result-format json > /tmp/gina-$ARM.json
cd ..
```

`publish` and `activate` return when they finish. `test run` is the only asynchronous step, and `--wait 20` keeps it in the foreground until the results are ready. Pass `--version` to `activate`; without it the command stops and asks which version to activate. If a run fails partway, finish with the `pinned` block anyway, so the org does not stay on a candidate model.

Compare the three runs:

```bash
npm run eval:agent-runs -- --run pinned=/tmp/gina-pinned.json --run candidateA=/tmp/gina-candidateA.json --run candidateB=/tmp/gina-candidateB.json
```

Check that the local `Gina.agent` has no `model_config` block afterwards (`git diff` is empty).

Result JSON holds internal agent instructions. Keep it in `/tmp` and do not commit it. The decision this feeds is in [docs/decisions/0001-agent-model-pinning.md](../decisions/0001-agent-model-pinning.md).

## Limits

- 18 cases, written with the sources in view. The ratios show gaps, not real-world rates.
- The offline arms are extractive. They test the harness, not a model.
- Matching is lexical. A paraphrase that leaves out a required fact fails, which is intended. A correct paraphrase with different words can also fail, so read failing traces before acting on them.
- Store records, the CRM path, are not in this corpus. Deterministic rules decide that path, and the adversarial probes and parity checks cover it.
