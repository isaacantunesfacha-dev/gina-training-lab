# Pre-sales agent demo (portfolio project)

> [!IMPORTANT]
> This is a portfolio demo. It is **not** a Salesforce product, it does not
> represent Salesforce, and it is not affiliated with or endorsed by Salesforce.
> Salesforce, Agentforce and the product names mentioned in the demo are
> trademarks of their respective owners. Product and pricing information in the
> demo can be out of date; for official information, contact Salesforce.

This folder holds a standalone Agentforce employee agent that plays a pre-sales
conversation: discovery, solution fit, objection handling and a concrete next
step, under a strict "never invent price, feature, case or number" policy.

It exists to show agent design, routing, guardrails and official Agentforce
tests in a second scenario. It is **separate from the Gina product**:

- It lives outside the `salesforce/` project and outside every package
  directory, with its own [`sfdx-project.json`](sfdx-project.json). Nothing here
  ships in the `Gina Intell` package.
- It has no Apex actions and no access to CRM records.
- The Gina store-owner agent (`salesforce/agent/.../Gina/Gina.agent`) does not
  route to it and does not answer pre-sales questions.

## Layout

| Path | What it is |
|---|---|
| `agent/main/default/aiAuthoringBundles/Presales_Demo/` | Agent Script bundle (`Presales_Demo.agent`) |
| `agent/main/default/permissionsets/Presales_Demo_Access.permissionset-meta.xml` | Agent access for the demo user |
| `specs/PresalesDemo-ngtTestSpec.yaml` | Agentforce Studio (NGT) test spec |

Design notes and the test matrix are in
[`docs/gina-presales-sdr.md`](../../docs/gina-presales-sdr.md).

## Run it in a development org

Use a Developer Edition or scratch org only. From this folder:

```bash
sf agent publish authoring-bundle -o <alias> --api-name Presales_Demo
sf agent activate -o <alias> -n Presales_Demo
sf project deploy start -o <alias> -m PermissionSet:Presales_Demo_Access --wait 30
sf org assign permset -o <alias> -n Presales_Demo_Access

sf agent test create -o <alias> --spec specs/PresalesDemo-ngtTestSpec.yaml \
  --api-name PresalesDemo --test-runner agentforce-studio --force-overwrite
sf agent test run -o <alias> -n PresalesDemo --test-runner agentforce-studio --wait 15
```

Generated `aiAgents/` and `aiAgentDefinitionVersions/` folders are ignored; the
`.agent` file is the source of truth.
