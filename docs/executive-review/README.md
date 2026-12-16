# Who can see the margin?

[Watch the 65-second walkthrough](Gina-16x9.mp4) · [Watch in portrait](Gina-9x16.mp4) · [Open the approval screen](Approval.png)

## Try it yourself

Download [Review.html](Review.html) using GitHub’s **Download raw file** button. Open the saved file in a browser. The simulation runs offline with fictional data.

1. Select Morgan Reed, the account owner, then **Read as Morgan**. Check the renewal date and profit margin.
2. Select **Make margin private**, then **Read again**. Which details stayed visible? Did anything surprise you?
3. Select **Compare reads**, then **Review task**. Check the proposed date against the account record. Try **Edit date**, **Approve** or **Reject**.
4. Select **Reset** and compare the CEO and CFO. Reporting lines and field permissions are separate in this example.

![Gina proposes a renewal call for Acme Industrial. The reviewer can edit, approve or reject it.](Approval.png)

## What this demonstrates

The interactive screen illustrates one proposed workflow. It uses scripted responses and simulated approvals. It does not query Salesforce, exercise the retrieval engine or write records.

The video reports a separate [Gina RAG offline evaluation](https://github.com/isaacantunesfacha-dev/gina-rag/blob/67b061128d5835741c705131bf683d96effe9037/docs/evaluation.md). In those 36 scenarios, the evaluator observed no unauthorized chunks. Other permissions, data and failure modes may produce different results. In a separate check, the detector flagged only 24 of 80 previously unseen hostile examples. That measures detection, not data access.

**What would you test next?** Share the role, the field, what you expected and what you saw. Use fictional examples only.
