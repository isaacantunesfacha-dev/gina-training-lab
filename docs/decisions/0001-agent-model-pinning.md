# 0001: Which model the Gina agent should run on

- Status: proposed
- Date: 2026-12-02
- Evidence: [grounded-answer evaluation](../evaluation/GROUNDED-EVAL.md), [weakness report](../evaluation/WEAKNESS-REPORT.md)

## The question

Gina does not name a model today. It runs on "Salesforce Default", a mix of models that Salesforce manages and can change at any time. So nobody can say which model gave a past answer, and a model change can happen without anyone choosing it. Salesforce also retires models: after a model's shutdown date, its requests are sent to a replacement model, whether or not anyone tested that replacement.

## Options

| | A. Keep the default | B. Pin GPT 5.6 Luna | C. Pin Claude Sonnet 5.5 |
|---|---|---|---|
| What changes | Nothing | One setting in the agent | One setting in the agent |
| Who decides the model | Salesforce | Us | Us |
| Where customer data goes | Inside Salesforce's managed setup | Azure OpenAI, **outside** the Salesforce Trust Boundary | Amazon Bedrock, **inside** the Trust Boundary |
| Upfront cost | None | About one day: three test runs and a review | Same as B |
| Running cost | Current | Unknown until measured; billed in Flex Credits | Unknown until measured |
| Main risk | Answers change with no warning, and test results lose their meaning | Data leaves the Trust Boundary, which needs a privacy review under LGPD | The model may do worse on our cases; the test tells us before customers see it |

## What can go wrong, and how we would notice

- **The new model makes things up or breaks a rule.** The Agentforce runs use the same test spec on every model, and the comparison lists every case that passed on the default and fails on the candidate. It does not decide by itself: we read each flipped case by hand, and a flip on consent, price or an invented number rules the model out. The automatic veto on critical cases exists only in the grounded-answer suite, which compares answer models outside Agentforce, and it fires on a critical regression against the pinned arm.
- **It costs more.** The Agentforce comparison counts agent actions per run; it reports no tokens. Flex credits stay `n/a` until we fill in the contract's credit price per action, which we do before we decide.
- **It is slower.** Each run reports median latency side by side.
- **Masked data cuts the context.** With data masking on, Salesforce caps context at 65,536 tokens. Long briefings must fit under that.

## Recommendation

**Option C, if it passes the evaluation.** Pinning gives us control, and C keeps customer data inside the Trust Boundary, which keeps the LGPD conversation simple. B is the fallback if C fails our cases and the privacy review clears Azure. We keep A only until the comparison is done.

To decide, the repository owner runs the comparison in [GROUNDED-EVAL.md](../evaluation/GROUNDED-EVAL.md#commands) for all three arms, confirms on the org's Models page that both models are available, and fills in the credit price. The documented run order ends on the default arm, so the org is back on Salesforce Default when the comparison is done. If our review of the flipped cases finds no regression on a critical case, we pin the chosen model, publish, and record the date. When Salesforce announces a shutdown date for that model, we run the same comparison before that date, not after.
