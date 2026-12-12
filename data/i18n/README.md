# Content translations (MSJ-485)

`content.fr.json` and `content.es.json` give the French and Spanish text of the bundled destinations
(`data/morocco.json`: descriptions, highlights, place names and descriptions, and the riads, treks, food
and events stored on each city). `services/contentI18n.ts` loads the file for the visitor's
language and shows the translation wherever it is wired in.

`guides.fr.json` and `guides.es.json` do the same for the four travel guides (`data/guides.json`: title,
description, intro, headings, paragraphs, lists, FAQ and author bio). They load only on the guide pages.
Markdown links such as `[Merzouga](/destinations/merzouga)` keep the same address in every language, and
`test/msj485GuidesI18n.test.tsx` checks that links and numbers match the English. The meta title and the
planner data of each guide stay in English.

- **Keys are the English text.** A translation applies only while the English is exactly the same. When an
  English text changes, its old entry stops matching and the English shows until the entry is updated.
  `test/msj485ContentI18n.test.ts` and `test/msj485GuidesI18n.test.tsx` list every text that has no entry.
- **Proper names stay as they are** (Jemaa el-Fnaa, Chellah, Riad El Fenn): no entry is needed.
- **Machine translation, to be reviewed by a person.** Same content rules as the English
  (docs/content-gaps.md): translate, never add facts. Arabic keeps the English for now.
