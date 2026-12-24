# AI models: how good are Review and Revise?

What local models find in a report, what they claim wrongly and what they damage, measured with made-up reports. Speed is a separate question: [local-models.md](local-models.md).

## Method

`tests/helpers/ai-reports.cjs` holds twelve short German reports. Eight contain one planted contradiction and one typo each, four are faultless:

| Report | Planted contradiction (findings / impression) |
| --- | --- |
| `side` | nodule in the right / left upper lobe |
| `number` | cyst of 23 / 32 mm |
| `negation` | no pleural effusion / pleural effusion |
| `unit` | aortic aneurysm of 52 cm instead of 52 mm |
| `level` | fracture of LWK 1 / LWK 3 |
| `course` | metastasis has shrunk / grown |
| `missing` | pneumothorax and rib fracture / no acute injury |
| `anatomy` | distal / proximal radius |

`scripts/ai-quality.cjs` asks a model to review and to revise every report, with the prompts, the answer format and the runner of the app, and prints every answer:

```powershell
npm run build
node scripts/ai-quality.cjs --gguf C:\Models\model.gguf --out answers.json
node scripts/ai-quality.cjs --lmstudio <model id>
node scripts/ai-quality.cjs --show answers.json
```

The counts come from fixed rules (a note must name both sides of the contradiction and must not just repeat the report). They were checked by reading the answers; the table gives the result of reading. Each model answered once. Twelve short reports show large differences between models, not small ones, and say nothing about real clinical use.

## Results (2026-12-24)

| Model (GGUF, size of the file) | Contradictions found (of 8) | Notes on the 4 faultless reports, all wrong | Typos corrected (of 8) | Changed sections, of these with changed facts |
| --- | --- | --- | --- | --- |
| Gemma 1B, 0.8 GB | 0 | 12 | 0 | 6, 6 |
| Qwen3.5 0.8B, 0.5 GB | 0 | 10 | 0 | 1, 0 |
| Qwen3 1.7B, 1.1 GB | 2 | 8 | 0 | 1, 0 |
| Ministral 3B, 2.1 GB | 7 | 9 | 6 | 34, 24 |

What stands behind the numbers:

- **Gemma 1B** and **Qwen3.5 0.8B** mostly repeat the report as "notes" or call correct wording wrong ("'Rundherd' ist unüblich"). One revision of Gemma 1B replaced every section by its title; the card lists all of it as missing.
- **Qwen3 1.7B** found the two sizes and the pleural effusion. It hardly changes anything when revising.
- **Ministral 3B** explains contradictions clearly, but its other notes ask for measuring methods or degrees of certainty nobody needs. When revising it rewrites nearly everything and adds comments and facts: "mittelständig" became "eine mittelgradige Vergrößerung", a fracture without involvement of the posterior edge one with it, a nodule got a made-up segment. The rules listed every one of these; the 10 changed sections without a list were read and are harmless.

## What the app does about it

Fixed rules in `src/ai/facts.js`, without AI:

- **Added formatting is removed**: bold marks, `#` headings, code fences and the section's own title ("Befund:"), only if the original has nothing like it, and never at the cost of frozen text.
- **Changed facts are listed** on the suggestion card: numbers with units and dates, sides, negations, degree of certainty, opposites ("distal" → "proximal", "geringgradig" → "hochgradig"), replaced findings, new and missing statements. *Übernehmen* asks once and names all reasons. What the user changes in the suggestion is their own decision and does not ask; what the model changed stays listed.
- **Usual editing stays silent**: corrected typos, "re." → "rechts", "KM" → "Kontrastmittel", other word order, split or joined sentences. A question that comes every time is no longer read.
- **Left/right check**: *Prüfen* and *Überarbeiten* also show conflicts found by the rules of the copy check ([report-check.md](report-check.md)). In the reports above they find the planted mix-up of sides and raise no false alarm; other contradictions are outside their scope.
- Identical notes are shown once.

The rules compare wording and understand nothing. They do not see a describing word that was only added or left out ("verkalkter Rundherd" → "Rundherd"), or a wrong statement the author wrote. An empty list is no proof that a suggestion is right.

`tests/engine/ai-facts.cjs` holds harmless and harmful examples and applies typical edits to the 111 texts of `tests/helpers/check-reports.cjs`: usual edits must not ask, a single changed side, number, unit or negation, a lost and a new sentence must.
