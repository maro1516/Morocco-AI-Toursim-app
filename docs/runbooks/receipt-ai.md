# AI receipt and invoice reading (MSJ-224)

## What it does
A photo or PDF goes to the `ai` Edge Function (task `parse-receipt`, Gemini). The answer is checked by
`supabase/functions/ai/receipt.ts › normalizeReceipt`: anything doubtful (future date, tax ≥ total, unknown currency,
ICE not 15 digits) comes back empty. The expense form and the supplier-invoice form are pre-filled and say so
("Filled in by AI… check each field"). Nothing is saved until the person presses Submit / Send.
Every call is logged in `ai_usage` (endpoint `parse-receipt:<model>`, tokens), like the other AI tasks.

## Switches (all three must be on)
1. `data/site.json › aiEnabled = true` (the app-wide AI switch). While it is off, the form only attaches the receipt,
   says "Then enter the details below", and the "AI Assist" justification button is hidden.
2. Edge Function secret `GEMINI_API_KEY` (MSJ-124).
3. Edge Function secret `GEMINI_PAID_TIER=true`, set only once billing is active on the Gemini project.
   Reason: receipts carry personal data. Google's Gemini API terms say that on unpaid services inputs may be read by
   human reviewers and that personal information should not be sent; on paid services prompts and files are not used
   to improve Google's products. Re-read the current terms (ai.google.dev/gemini-api/terms) before switching on.
   Without this secret the task refuses with a 400 and the form falls back to manual entry.

## Accuracy check before switching on (required)
Collect 20 or more real receipts (mix: café, taxi, riad invoice PDF, hypermarket, one handwritten, French and Arabic),
write the expected answer next to each (`r01.jpg` + `r01.json` with merchant, date, total, currency, tax), then:
```sh
SUPABASE_URL=https://bdketbmewlhnjbdzlkhb.supabase.co SUPABASE_JWT=<access token of a test account> \
  node scripts/receipt-accuracy.mjs ./receipts
```
Pass: total and date right on ≥ 90 % of receipts, merchant on ≥ 80 %. Paste the JSON summary in the Jira ticket.
Do not keep the receipt files in the repo (personal data).
