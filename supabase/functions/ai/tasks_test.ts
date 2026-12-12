// Run as CI does (MSJ-489): deno test --no-prompt --no-lock --allow-env supabase/functions/ai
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
  fakeGemini('```json\n{"title":"T","summary":"S","itinerary":[{"day":1,"location":"Fès","activities":["Medina walk"],"tips":"","coordinates":{"lat":34,"lng":-5}}],"culturalAdvice":[]}\n```');
  const r = await TASKS.itinerary.run({ duration: 1, interests: ['Food'] });
  assertEquals((r.data as any).itinerary[0].location, 'Fès');
});

// Planner review (2026-12-11): the traveller profile reaches the prompt, prices never do, short plans are refused.
Deno.test('itinerary: profile in the prompt, no hotel price, too-short plans rejected', async () => {
  Deno.env.set('GEMINI_API_KEY', 'test');
  const calls = fakeGemini('{"title":"T","summary":"S","itinerary":[{"day":3,"location":"Fès","activities":["Medina walk"],"tips":"","coordinates":{"lat":0,"lng":0},"hotel":{"name":"Riad","description":"d","price":"900 MAD"}}],"culturalAdvice":[]}');
  const r = await TASKS.itinerary.run({ duration: 1, travellers: 'family', purpose: 'spiritual', budget: 'backpacker', season: 'summer', citiesContext: [{ name: 'Fès', coordinates: { lat: 34.06, lng: -4.97 } }] });
  const prompt = calls[0].body.contents[0].parts[0].text as string;
  for (const word of ['family with children', 'spiritual trip', 'tight budget', 'very hot']) assertEquals(prompt.includes(word), true, word);
  assertEquals(calls[0].body.generationConfig.responseSchema.properties.itinerary.items.properties.hotel.properties.price, undefined);
  const day = (r.data as any).itinerary[0];
  assertEquals([day.day, day.hotel.price, day.coordinates], [1, '', { lat: 34.06, lng: -4.97 }]);
  await rejects(() => TASKS.itinerary.run({ duration: 3 }), /short_itinerary/);
});

Deno.test('gemini call stops at the timeout instead of outliving the browser', async () => {
  Deno.env.set('GEMINI_API_KEY', 'test');
  Deno.env.set('GEMINI_TIMEOUT_MS', '20');
  globalThis.fetch = ((_url: string, init: RequestInit) => new Promise((_, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  })) as typeof fetch;
  const { generate } = await import('./gemini.ts?timeout');
  await rejects(() => generate('x'), /gemini_timeout/);
  Deno.env.delete('GEMINI_TIMEOUT_MS');
});

Deno.test('missing key reports not_configured; bad receipt input is rejected', async () => {
  Deno.env.delete('GEMINI_API_KEY');
  await rejects(() => TASKS.chat.run({ question: 'x' }), /not_configured/);
  Deno.env.set('GEMINI_API_KEY', 'test');
  Deno.env.set('GEMINI_PAID_TIER', 'true');
  await rejects(() => TASKS['parse-receipt'].run({ image: { mimeType: 'text/html', data: 'x' } }), BadRequest);
});

// MSJ-224: receipts are personal data, so they are read only on the paid tier; PDFs work; the answer is cleaned.
Deno.test('parse-receipt: paid tier only, accepts PDF, cleans the answer', async () => {
  Deno.env.set('GEMINI_API_KEY', 'test');
  Deno.env.delete('GEMINI_PAID_TIER');
  await rejects(() => TASKS['parse-receipt'].run({ image: { mimeType: 'application/pdf', data: 'JVBER' } }), /paid Gemini tier/);
  Deno.env.set('GEMINI_PAID_TIER', 'true');
  const calls = fakeGemini('{"merchant":" Riad  Yasmine ","date":"2026-11-20","total":"1 200,50","currency":"Dhs","tax":200,"category":"Hotel","supplierIce":"001 234 567 000 089"}');
  const r = await TASKS['parse-receipt'].run({ image: { mimeType: 'application/pdf', data: 'JVBER' } });
  assertEquals(r.data, { merchant: 'Riad Yasmine', date: '2026-11-20', total: 1200.5, currency: 'MAD', tax: 200, category: 'Hotel', invoiceNumber: null, supplierIce: '001234567000089' });
  assertEquals(calls[0].body.generationConfig.responseSchema.required, ['category']);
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
