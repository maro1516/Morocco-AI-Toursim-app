// deno test --allow-env supabase/functions/ai/tasks_test.ts
import { deepStrictEqual as assertEquals, rejects } from 'node:assert/strict';
import { BadRequest, TASKS } from './tasks.ts';

function fakeGemini(text: string) {
  const calls: { url: string; body: any }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://example.org', title: 'Ex' } }] } }],
      usageMetadata: { totalTokenCount: 42 },
    }));
  }) as typeof fetch;
  return calls;
}

Deno.test('chat sends history and system prompt, returns text + sources', async () => {
  Deno.env.set('GEMINI_API_KEY', 'test');
  const calls = fakeGemini('Visit the Bahia Palace.');
  const r = await TASKS.chat.run({ question: 'Marrakech?', history: [{ role: 'user', text: 'hi' }, { role: 'model', text: 'Salam' }] });
  assertEquals(r.data, { text: 'Visit the Bahia Palace.', sources: [{ uri: 'https://example.org', title: 'Ex' }] });
  assertEquals(r.tokens, 42);
  assertEquals(calls[0].body.contents.length, 3);
  assertEquals(calls[0].body.tools, [{ google_search: {} }]);
});

Deno.test('itinerary validates duration and parses JSON', async () => {
  Deno.env.set('GEMINI_API_KEY', 'test');
  await rejects(() => TASKS.itinerary.run({ duration: 0 }), BadRequest);
  fakeGemini('```json\n{"title":"T","summary":"S","itinerary":[{"day":1,"location":"Fès","activities":[],"tips":"","coordinates":{"lat":34,"lng":-5}}],"culturalAdvice":[]}\n```');
  const r = await TASKS.itinerary.run({ duration: 1, interests: ['Food'] });
  assertEquals((r.data as any).itinerary[0].location, 'Fès');
});

Deno.test('missing key reports not_configured; bad receipt input is rejected', async () => {
  Deno.env.delete('GEMINI_API_KEY');
  await rejects(() => TASKS.chat.run({ question: 'x' }), /not_configured/);
  Deno.env.set('GEMINI_API_KEY', 'test');
  await rejects(() => TASKS['parse-receipt'].run({ image: { mimeType: 'text/html', data: 'x' } }), BadRequest);
});

// MSJ-255: map_query keeps only names from the dataset the client sent, drops anything invented.
Deno.test('map_query keeps only known city names and caps the reason', async () => {
  Deno.env.set('GEMINI_API_KEY', 'test');
  await rejects(() => TASKS.map_query.run({ query: 'beaches', cities: [] }), BadRequest);
  await rejects(() => TASKS.map_query.run({ query: '   ', cities: [{ name: 'Fès' }] }), BadRequest);
  fakeGemini('{"cities":["Agadir","Atlantis","Agadir"],"route":["Atlantis"],"reason":"' + 'x'.repeat(400) + '"}');
  const r = await TASKS.map_query.run({ query: 'beaches near Agadir', cities: [{ name: 'Agadir' }, { name: 'Fès' }] });
  const data = r.data as { cities: string[]; route: string[]; reason: string };
  assertEquals(data.cities, ['Agadir']);
  assertEquals(data.route, []);
  assertEquals(data.reason.length, 300);
});
