## 2025-05-15 - [React State Optimization in SmartImage]
**Learning:** Initializing state with props directly in `useState` instead of relying on `useEffect` to update it on mount prevents an unnecessary second render. This is particularly effective for components like `SmartImage` that are used frequently throughout the app.
**Action:** Always prefer initializing state directly if the derived value can be computed synchronously from props.

## 2025-05-15 - [Package Lock File Caution]
**Learning:** `npm install` can sometimes cause large, unexpected changes in `package-lock.json` (e.g., removing unused transitive dependencies) that might be flagged as unsafe or out-of-scope in code reviews.
**Action:** Be careful when submitting `package-lock.json` changes. If changes are massive and unrelated to your primary optimization, consider reverting them or ensuring they are correctly synced with `package.json`.

## 2025-05-15 - [Z-Index and Map Integration]
**Learning:** Leaflet maps often float over UI elements due to high default z-indices. Using `z-0` on the map container and `pointer-events: none` on static preview maps fixes layout issues and improves UX in clickable cards.
**Action:** Always check z-index layering when integrating maps and ensure sticky elements like Navbars have the highest z-index (e.g., `z-50`).

## 2025-05-15 - [Contextual Compliance of Visual Assets]
**Learning:** Visual elements (icons and pictures) must strictly align with their accompanying descriptions to maintain application credibility. Using generic placeholders or mismatched stock photos (e.g., beach scenes for desert treks) creates cognitive dissonance for the user.
**Action:** Perform a "visual-context audit" for every new feature to ensure stock assets correctly reflect the specific geographical or functional context.
