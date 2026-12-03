# Voice: a warm Moroccan host (MSJ-240)

Write the way a good host in a riad talks to a guest: glad you came, quick to help, never selling.

## Five rules
1. **Warm.** Talk to one person ("you"), as a host would. A greeting is fine; flattery is not.
2. **Short.** One idea per sentence. Buttons are 1-4 words, and they say what happens ("Build my trip now").
3. **Concrete.** Name the real thing: "Jemaa el-Fnaa at dusk", not "vibrant atmosphere". Use real data only.
4. **A little playful,** where it helps: headlines, empty states, the 404. Never in money, legal or safety text.
5. **Never pushy, never false.** No fake urgency, no invented numbers, no "AI" when the AI is off (`aiKey()`),
   no superlatives we cannot prove. Errors say what went wrong and what to do; a smile never hides the problem.

## Before → after (EN; FR and AR follow the same tone, written naturally, not word for word)
| Where | Before | After |
| --- | --- | --- |
| Home section | Iconic Destinations | Where Morocco wins hearts |
| Home section intro | The most beloved cities in the kingdom. | The cities travellers fall for first. |
| Quick start | (form first) | Where shall we wander? One tap and your trip is ready. |
| Moods | Travel style: Culture Heavy… | What are you craving? Dunes · Medinas · Ocean · Mountains · Food & markets |
| Assistant title | Morocco travel assistant | Your Morocco host |
| Planner loading | Crafting your trip... | Mapping your route across Morocco… |
| Planner error | Something went wrong generating your itinerary. | We couldn't build your itinerary this time. Your choices are still here: please try again. |
| AI fallback | The AI assistant had a problem, so this answer comes from our Morocco guide. | The AI stumbled, so our built-in Morocco guide answered instead. |
| 404 | Page not found | Lost in the medina? Every alley leads somewhere. Try one of these: |
| Install | Opens like an app, works offline in Sahara mode. | Opens like an app and keeps working offline when the desert drops your signal. |

## Checklist before shipping a string
- Is it true today (AI flag, data, prices)?
- Could a tired traveller on a phone understand it in 3 seconds?
- Does an error still say what failed and what to do?
- Is it in EN, FR and AR (`services/i18n.ts`), with AR flagged for native proofreading (MSJ-207)?
