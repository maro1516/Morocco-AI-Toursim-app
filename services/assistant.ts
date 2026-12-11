// MSJ-232: the "open the assistant" signal lives outside the assistant component, so pages can link to it
// without pulling the whole assistant into the first-paint bundle (the assistant itself loads after first paint).
export type AssistantMode = 'advice' | 'support';

/**
 * Opens the assistant from anywhere (e.g. the footer's Help link).
 * `prefill` puts a question in the input box without sending it, so the visitor can edit it first.
 */
export const openAssistant = (mode: AssistantMode = 'advice', prefill?: string) =>
  window.dispatchEvent(new CustomEvent('mat:open-assistant', { detail: { mode, prefill } }));
