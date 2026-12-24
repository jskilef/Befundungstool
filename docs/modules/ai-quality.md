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

The counts come from fixed rules (a note must name both sides of the contradiction and must not just repeat the report). They were checked by reading the answers; the table gives the result of reading, which for two models is one lower than the count (Qwen3.5 0.8B, Qwen3 4B). All files are 4-bit versions (Q4_K_M). Each model answered once. Twelve short reports show large differences between models, not small ones, and say nothing about real clinical use.

## Results (2026-12-24)

| Model (GGUF, size of the file) | Contradictions found (of 8) | Notes on the 4 faultless reports, all wrong | Typos corrected (of 8) | Changed sections, of these with changed facts |
| --- | --- | --- | --- | --- |
| Gemma 1B, 0.8 GB | 0 | 12 | 0 | 6, 6 |
| Qwen3.5 0.8B, 0.5 GB | 0 | 10 | 0 | 1, 0 |
| Qwen3 1.7B, 1.1 GB | 2 | 8 | 0 | 1, 0 |
| Ministral 3B, 2.1 GB | 7 | 9 | 6 | 34, 24 |
| MedGemma 1.5 4B, 2.5 GB | 1 | 7 | 0 | 1, 0 |
| Qwen3 4B, 2.5 GB | 1 | 9 | 2 | 4, 0 |
| Qwen3 8B, 5.0 GB | 7 | 8 | 3 | 4, 0 |

**Recommendation**

- **Best of the seven: Qwen3 8B**, for *Prüfen* and *Überarbeiten*, if the computer can hold a 5 GB model and the app runs through the launcher, the desktop app or the website (a directly opened HTML file cannot hold it). It finds as much as Ministral 3B with far fewer notes (23 instead of 40 in the twelve reviews), and it changed nothing but spelling.
- **With less memory: Ministral 3B, only for *Prüfen*.** Its suggestions for *Überarbeiten* change facts in most of the sections they touch.
- **Not worth using here:** the other five. They find hardly anything and call correct wording wrong.
- **None of them replaces reading the report.** Each of the two best models missed one of the eight contradictions, and both wrote about two wrong notes per faultless report. On a longer report they did worse (below). *Prüfen* is a second look, not a release check.

What stands behind the numbers:

- **Gemma 1B** and **Qwen3.5 0.8B** mostly repeat the report as "notes" or call correct wording wrong ("'Rundherd' ist unüblich"). One revision of Gemma 1B replaced every section by its title; the card lists all of it as missing.
- **Qwen3 1.7B** found the two sizes and the pleural effusion. It hardly changes anything when revising.
- **Ministral 3B** explains contradictions clearly, but its other notes ask for measuring methods or degrees of certainty nobody needs. When revising it rewrites nearly everything and adds comments and facts: "mittelständig" became "eine mittelgradige Vergrößerung", a fracture without involvement of the posterior edge one with it, a nodule got a made-up segment. The rules listed every one of these; the 10 changed sections without a list were read and are harmless. The contradiction it missed is the most serious one: a pneumothorax with a normal impression.
- **MedGemma 1.5 4B** is trained on medical texts, but that does not help here. It reports "typos" and repeats the same words as the correction, and its only change added a grammatical mistake.
- **Qwen3 4B** found the two sizes. It calls ordinary terms unclear ("Mark-Rinden-Differenzierung", "mediale Gonarthrose"). Revising is harmless and corrects little.
- **Qwen3 8B** names contradictions briefly and correctly. It missed the metastasis that has shrunk in the findings and grown in the impression. It also noticed the 52 cm but called it only "ungewöhnlich hoch". When revising it corrected spelling and nothing else, and left five of eight typos. While revising the report with the pneumothorax it wrote "keine klinischen Widersprüche erkennbar", although it had found the contradiction when reviewing. So: *Prüfen* first, and do not read a satisfied note as an all-clear.

Time per report on four processor cores without a graphics card, reviewing / revising, roughly (other work ran at the same time): MedGemma 50 / 37 s, Qwen3 4B 92 / 126 s, Ministral 3B 107 / 133 s, Qwen3 8B 143 / 182 s. These reports are very short; a real one takes longer. No graphics card was available for measuring; one should shorten this a lot ([local-models.md](local-models.md)).

## A longer report

The findings of the twelve reports are three to five sentences long. The two best models also got a made-up chest CT of ordinary length in the app (findings from the thyroid to the skeleton; nodule in the right upper lobe, in the impression in the left one):

- **Qwen3 8B and Ministral 3B both missed the mix-up of sides**, which both had found in the short report `side`. None of their notes was useful; Qwen3 8B wrote, for example, that "Oberlappen" is wrong and should be "Oberlappen". The fixed left/right check of the app found it.
- When revising, Qwen3 8B corrected one of two typos and shortened "Oberlappensegment" to "Oberlappen". The card lists this as missing, and *Übernehmen* asks.

One report is not a measurement, but it shows that the table is the favourable case. Times: [local-models.md](local-models.md).

## What the app does about it

Fixed rules in `src/ai/facts.js`, without AI:

- **Added formatting is removed**: bold marks, `#` headings, code fences and the section's own title ("Befund:"), only if the original has nothing like it, and never at the cost of frozen text.
- **Changed facts are listed** on the suggestion card: numbers with units and dates, sides, negations, degree of certainty, opposites ("distal" → "proximal", "geringgradig" → "hochgradig"), replaced findings, new and missing statements. *Übernehmen* asks once and names all reasons. What the user changes in the suggestion is their own decision and does not ask; what the model changed stays listed.
- **Usual editing stays silent**: corrected typos, "re." → "rechts", "KM" → "Kontrastmittel", other word order, split or joined sentences. A question that comes every time is no longer read.
- **Contradictions**: *Prüfen* and *Überarbeiten* also show what the rules of the copy check find ([report-check.md](report-check.md)): sides, measurements, levels, location, negations, course and impossible sizes. In the reports above they find all eight planted errors and raise no false alarm. The rules were improved with these reports, so expect fewer in others: about half of the planted errors in reports they had not seen.
- Identical notes are shown once.

The rules compare wording and understand nothing. They do not see a describing word that was only added or left out ("verkalkter Rundherd" → "Rundherd"), or a wrong statement the author wrote. An empty list is no proof that a suggestion is right.

`tests/engine/ai-facts.cjs` holds harmless and harmful examples and applies typical edits to the 111 texts of `tests/helpers/check-reports.cjs`: usual edits must not ask, a single changed side, number, unit or negation, a lost and a new sentence must.
