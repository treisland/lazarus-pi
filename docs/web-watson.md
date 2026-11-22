# Watson for the browser companion

Let users ask Watson about material they choose in a browser investigation. The companion continues to store investigations in the browser. Watson is available when the operator configures a same-origin service, a model and a Watson access token.

## Scope

- Open Watson from the investigation and use selected cards, saved source text, or a Notebook passage. Show the destination model and the exact material that will be sent. Allow individual context items to be removed before sending.
- Use a server-held provider credential and a separate operator-issued access token. Keep the access token in browser memory. The service forwards only the submitted question and approved context for a single answer. It does not fetch sources or modify an investigation.
- Show the answer and citations tied to supplied context. Keep the static companion usable on hosts where Watson is unavailable.

## Acceptance and sign-off

Verify the static companion, explicit context review, authenticated requests, failure and cancellation behavior, citation integrity, and preservation of case data. Verify the operator can configure the service without placing provider credentials in the web build. Architecture and product/QA reviewers record independent verdicts against the candidate commit before it is pushed for maintainer review.

Architecture and product/QA independently approved source candidate `8a23673241cfb57a9621ea8ad425a8c28dd6b1f6` for maintainer review on November 22, 2026. The six automated Watson tests passed, including the served Chromium workflow and the model adapter against a loopback Ollama fixture. The hosted service still needs verification with the maintainer's configured provider. [Deployment and acceptance checklist](web-watson-deployment.md)
