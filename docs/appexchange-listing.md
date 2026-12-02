# AppExchange listing draft

> [!NOTE]
> Draft copy for a future AppExchange listing. Gina has not been through
> Salesforce security review and is not listed on AppExchange. Every statement
> below must stay true to the code in this repository; the "Backed by" column
> shows where. Positioning: [`positioning.md`](positioning.md). Voice:
> [`brand-voice.md`](brand-voice.md).

## Listing name

Gina: who to contact today, for small stores

## Tagline

- EN: See who to contact today and why. You decide.
- PT-BR: Veja quem merece um contato hoje e por quê. Quem decide é você.

## Short description

- EN: Gina reads your customers' purchase history in Salesforce and tells you,
  in plain words, who is due for a contact today and why. Consent comes first,
  Gina never messages a customer, and the only thing it creates is a task for
  you to approve.
- PT-BR: A Gina lê o histórico de compras dos seus clientes na Salesforce e diz,
  em palavras simples, quem merece um contato hoje e por quê. O consentimento
  vem primeiro, a Gina nunca manda mensagem para cliente e a única coisa que
  ela cria é uma tarefa para você aprovar.

## Long description

Small store owners know their regulars, but the purchase history alone does not
say who is due for a visit, who is late and who should be left alone. A regular
can stop coming and nobody notices for months. And a quick bulk message to
"everyone" risks contacting people who never agreed to hear from the store.

Gina works inside your Salesforce org. It looks at each customer's orders,
works out their usual purchase rhythm and compares it with their last purchase.
Fixed rules decide who needs attention: customers in rhythm or recently
contacted without reply are left alone, customers who are late or drifting away
are flagged, and VIPs are marked for a personal touch. Every suggestion comes
with the reason in plain words, and the same data always gives the same answer.

Consent comes first. Only a documented "granted" consent allows a contact
suggestion. Missing, revoked or unreadable consent blocks it.

Gina never sends WhatsApp, SMS or email. Ask the Gina agent "Quem eu preciso
contatar hoje?" and it lists who needs attention and why. When you agree, it
creates one review Task for you, after checking the rules again and making sure
there is no open Task already. What to say, and whether to say it, stays with
you.

## Key features

| Feature | Backed by |
|---|---|
| Daily list of customers who need attention, with the reason for each | `GinaCustomersNeedingActionAction`, `GinaRules` |
| Plain-language explanation of one customer: rhythm, last purchase, VIP, consent and recommended action | `GinaAnalyzeCustomerAction` |
| One review Task for the owner, re-checked before creation, no duplicates while one is open | `GinaCreateOwnerTaskAction`, `GinaService` |
| Consent that fails closed: only `granted` allows a suggestion | `GinaRules`, `Gina_WhatsApp_Consent__c` |
| Rest period for customers who did not answer recent contacts | `Gina_Ignored_Contacts__c`, `GinaRules` |
| Cancelled and draft orders do not count as purchases | `GinaRules` (`NON_PURCHASE_STATUSES`) |
| Agentforce employee agent in Portuguese for the store owner | `salesforce/agent/.../Gina/Gina.agent` (published separately) |

## Requirements

- A Salesforce org where customers are Contacts and purchases are Orders with a
  Bill To Contact.
- Agentforce enabled in the org, to use the Gina agent. The rules and actions
  are in the package; the agent is published to the org separately.
- The `Gina_Demo` permission set (field and action access) and agent access
  assigned to the store owner.
- Designed for small stores: each run reads up to 5,000 contacts and 20,000
  orders (`GinaService`).

## Security and privacy statements

| Statement | Backed by |
|---|---|
| Gina never sends messages to customers. It has no messaging tool, route or permission. | No messaging API in the Apex classes; the agent's only actions are the three Apex actions (`Gina.agent`) |
| The only record Gina creates is a Task assigned for the owner's review. It updates and deletes nothing. | `GinaService` (single `Database.insert` of a Task) |
| Gina reads data with the running user's sharing and field permissions. | `with sharing`, `WITH USER_MODE`, `Security.stripInaccessible`, `AccessLevel.USER_MODE` in `GinaService` |
| Unreadable consent is treated as missing, so it blocks contact. | `GinaService`, `GinaActionsTest.withoutReadAccessToConsentTheGinaNeverSuggestsContact` |
| Gina makes no callouts and sends no data outside the org. | No `HttpRequest` or callout in the Apex classes |
| Decisions are computed by deterministic rules before the language model explains them; the agent is told never to compute or invent numbers. | `GinaRules`, `Gina.agent` instructions |

Do not add statements about certifications, LGPD compliance, security review
status or data retention by Salesforce services unless they are verified and
sourced.

## Pricing

To be defined. Do not publish a price until the owner sets one.

## Support

To be defined before listing: support channel, response time and documentation
link.
