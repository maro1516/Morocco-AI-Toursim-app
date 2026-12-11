# Content translations (MSJ-485)

`content.fr.json` and `content.es.json` give the French and Spanish text of the bundled destinations
(`data/morocco.json`: descriptions, highlights, place names and descriptions) and of the catalogue in
`constants.tsx` (riads, treks, food, events). `services/contentI18n.ts` loads the file for the visitor's
language and shows the translation wherever it is wired in.

- **Keys are the English text.** A translation applies only while the English is exactly the same. When an
  English text changes, its old entry stops matching and the English shows until the entry is updated.
  `test/msj485ContentI18n.test.ts` lists every bundled text that has no entry.
- **Proper names stay as they are** (Jemaa el-Fnaa, Chellah, Riad El Fenn): no entry is needed.
- **Machine translation, to be reviewed by a person.** Same content rules as the English
  (docs/content-gaps.md): translate, never add facts. Arabic keeps the English for now.
