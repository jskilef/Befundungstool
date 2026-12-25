# AI models: how good are Review, the draft and Revise?

What local models find in a report, what they claim wrongly and what they damage, measured with made-up reports. Speed is a separate question: [local-models.md](local-models.md).

## How *Prüfen* works (`src/ai/review.js`)

One large question ("find all mistakes in this report") makes models criticise normal report style and claim contradictions that do not exist, about two wrong notes per faultless report. So the model gets small questions:

1. **Match:** which sentences of the findings belong to each statement of the impression (at most two)?
2. **Compare:** one pair at a time: do both statements fit, or how do they differ (side, place, number, present/excluded, normal/abnormal, course), and which words contradict each other? A statement the model assigned to nothing is compared with the closest sentence.
3. **Words:** which words of the report are misspelled?
4. **Spelling:** for every suggestion, which of the two spellings is right?

A note appears only if a fixed rule confirms the answer: two numbers must really differ, two sides must really stand there, one sentence must really exclude something. A place that both sentences name is no difference, and a sentence excludes only what stands behind its "ohne" or "kein". A typo must be one or two letters inside a word, not another ending or another way of writing. A note shows the two places of the report, never text of the model. What the rules of the copy check have already found is not repeated.

The check says nothing about style, completeness or medicine, and nothing about the findings alone. Your own instructions (*Erweiterte Einstellungen*) replace these steps by the earlier single request.

## How *Beurteilung entwerfen* works (`src/ai/draft.js`)

The model gets the clinical question, the comparison, the style notes of the template and the findings as numbered sentences, never the present impression. For every line it names the sentences it rests on. Fixed rules (`unsupported` in `src/ai/facts.js`) compare the line with exactly these sentences:

- **Marked, and *Übernehmen* asks:** a number, side, negation, suspicion or certainty that is not there, two values assigned the other way round, an opposite ("distal" → "proximal"), a diagnosis that the sentences do not name.
- **Named as a hint:** every other word that is not there, also if it stands in another sentence.
- **Listed below the draft:** abnormal sentences of the findings that no line mentions.

What the user changes in the draft is their own decision and needs no evidence; what the model wrote stays marked. Shortened details are not marked: the sentences stand below each line for this.

Two prompts that asked for shorter drafts were tried on 14 reports and left out. One lost prior sizes ("zuvor 41 x 26 mm") and with them the course. The other kept them but left out more than it should (free fluid with a suspected ileus, "keine Blutung" after a syncope). Deleting a superfluous line is safer than overlooking a missing one.

## Method

`tests/helpers/review-reports.cjs` builds 127 German reports from the made-up ones of the copy check: about half stay faultless, the others get one planted contradiction in the impression (side, level, number, course, negation, place or degree) and one typo in the findings. The 63 reports of `dev` were used to improve questions and rules, the 64 of `test` only to measure. *Überarbeiten* is measured with the twelve short reports of `tests/helpers/ai-reports.cjs`.

`scripts/ai-quality.cjs` asks a model with the questions, answer formats, rules and runner of the app, prints everything to be read and keeps the answers:

```powershell
npm run build
node scripts/ai-quality.cjs --gguf C:\Models\model.gguf --out answers.json
node scripts/ai-quality.cjs --lmstudio <model id> --modes review,draft --reports 64
node scripts/ai-quality.cjs --show answers.json
```

The impressions of these reports are one to four sentences long and all sentences are invented by one author. The numbers compare models and methods; they say nothing about real clinical use.

## Results (2026-12-25)

@@RESULTS@@

## Results with the single request (2026-12-24)

Twelve short reports, eight of them with one planted contradiction (side, number, negation, unit, level, course, a missing finding, distal/proximal) and one typo. *Prüfen* asked one large question then, as it still does with your own instructions; *Überarbeiten* has not changed. The counts come from fixed rules and were checked by reading the answers. All files are 4-bit versions (Q4_K_M). Each model answered once.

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
- **Contradictions**: *Prüfen* and *Überarbeiten* also show what the rules of the copy check find ([report-check.md](report-check.md)): sides, measurements, levels, location, negations, course and impossible sizes. In the twelve short reports they find all eight planted errors and raise no false alarm. They were improved with these reports, so expect fewer in others: about half (15 of 27 in reports they had not seen).
- **The draft of the impression** is compared with the sentences it names (above).
- Identical notes are shown once.

The rules compare wording and understand nothing. They do not see a describing word that was only added or left out ("verkalkter Rundherd" → "Rundherd"), or a wrong statement the author wrote. An empty list is no proof that a suggestion is right.

`tests/engine/ai-facts.cjs` holds harmless and harmful examples and applies typical edits to the 111 texts of `tests/helpers/check-reports.cjs`: usual edits must not ask, a single changed side, number, unit or negation, a lost and a new sentence must.
