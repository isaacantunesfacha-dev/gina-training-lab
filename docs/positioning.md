# Gina positioning

One value proposition, used by every public surface: the README, the
Salesforce agent, the showcase and the AppExchange listing draft.

> **Gina tells a small store owner who to contact today and why, inside
> Salesforce, and leaves the decision with the owner.**

PT-BR: **A Gina mostra quem merece um contato hoje e por quê, dentro da
Salesforce. Quem decide é você.**

## Who it is for

The owner, or the one person who runs customer relationships, at a small retail
store that already records customers and purchases in Salesforce (Contacts and
Orders). This person knows their regulars by name, sells in person and through
WhatsApp, and has no CRM analyst or marketing team.

Gina is not built for contact centers, large marketing teams or mass campaigns.

## The pain

In the owner's words:

- **"I don't know who to call today."** The purchase history is in Salesforce,
  but nothing says which customer is due for a visit, which one is late and
  which one is fine.
- **"My regulars disappear and I only notice months later."** A customer who
  used to come every month stops coming, and nobody sees it while there is
  still time to say hello.
- **"I don't want to bother people who never agreed to hear from me."**
  Messaging without consent burns trust and can break the law, and a quick
  bulk message makes that mistake easy.

These are the problems Gina is built around. We do not quote market statistics
for them.

## The differentiator

What Gina does, as the code ships it:

1. **Decisions come from fixed rules, with the reason shown.** Purchase rhythm,
   recency, VIP standing and consent are computed by deterministic rules
   (`GinaRules` in Apex, `crmMath.ts` in TypeScript) before any language model
   runs. Each decision carries the reason in plain words, for example "buys
   every 30 days, last purchase 46 days ago". The same inputs always give the
   same answer.
2. **Consent fails closed.** Only a documented `granted` consent allows a
   contact suggestion. A missing, revoked or unreadable value blocks it, and
   Gina never assumes consent.
3. **Gina never messages a customer.** It has no tool, route or permission to
   send WhatsApp, SMS or email.
4. **The only write is a Task the owner approves.** When a customer needs
   attention, Gina proposes one review `Task` for the owner. Before creating it,
   Gina re-evaluates the rules from the CRM records, and it does not create a
   duplicate when an open Task already exists.
5. **It runs inside Salesforce.** The Apex runs with the user's sharing and
   field permissions (`with sharing`, `WITH USER_MODE`,
   `Security.stripInaccessible`). Gina adds no external service and makes no
   callouts.

## The advantage, compared by criteria

We compare approaches, not companies.

| Criterion | Gina | Generic AI assistant | Mass-messaging tool |
|---|---|---|---|
| Who decides who to contact | Fixed rules on purchase history; owner approves | The model's judgment on each prompt | The person building the list |
| Reason for each suggestion | Shown, in plain words, reproducible | Varies between answers | Usually none; it is a list or a segment |
| Consent | Checked on every suggestion; missing or revoked blocks it | Depends on the prompt | Often a filter the user can skip |
| Sends messages to customers | Never | Depends on connected tools | Yes, that is its purpose |
| Writes to the CRM | One review Task, re-checked first | Depends on connected tools | Campaign and send records |
| Where data stays | Inside the Salesforce org, under the user's permissions | Depends on the vendor | Exported to the sending platform |
| Effort for the owner | Ask "who do I contact today?" | Write good prompts | Build lists, templates and schedules |

Generic assistants and messaging tools do things Gina deliberately does not do,
such as drafting and sending messages at scale. Gina's job is the decision
before any message: who, why and whether it is allowed.

## The offer

**What the Salesforce package includes** (2GP package `Gina Intell`, namespace
`ginaintell`):

- Apex rules (`GinaRules`) and the service that reads Contacts, Orders and Tasks
  under the user's permissions (`GinaService`).
- Three invocable actions for Agentforce: list customers who need attention,
  explain one customer, create one owner Task.
- Two Contact fields: WhatsApp consent (`granted`, `missing`, `revoked`) and the
  count of recent unanswered contacts.
- A permission set with access to those fields and actions.

**Set up separately in each org:** the Gina Agentforce agent
(`Gina.agent`), published with `sf agent publish`, plus its access permission
set. The agent needs Agentforce enabled in the org.

**Setup steps:**

1. Install the package in the org.
2. Make sure purchases are recorded as Orders linked to the customer's Contact
   (Bill To Contact).
3. Fill the consent field from your real records. Empty means "no consent".
4. Assign the permission set to the store owner.
5. Publish and activate the Gina agent, then assign the agent access.
6. Ask Gina: "Quem eu preciso contatar hoje?"

**What stays human:**

- Deciding whether to contact a customer, and approving each Task.
- Writing and sending any message, through whatever channel the store already
  uses.
- Recording and keeping consent up to date.
- Discounts, offers and anything that touches margin.

## Words to use

Use these consistently: *who to contact today*, *the reason*, *your decision*,
*a task for you to approve*, *consent comes first*, *inside Salesforce*. See
[`brand-voice.md`](brand-voice.md) for voice and terms.

## Claims we do not make

- No ROI, revenue lift or time-saved figures. We have not measured them with
  customers.
- No customer names, logos or case studies until real ones exist.
- No "certified", "LGPD compliant" or "approved by Salesforce" statements.
  Security review and AppExchange listing are separate steps that have not
  happened yet.
