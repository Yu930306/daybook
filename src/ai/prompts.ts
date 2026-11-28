// Prompt builders for Daybook's three AI jobs.
//
// One design rule runs through all three: the model is told exactly what
// shape its answer must take, and nothing else. The on-device reflection
// is the strictest — a small model with a small window does its best work
// when the job is small and the output is a fixed JSON object.

import { Schema, SchemaType } from 'firebase/ai';

/** The JSON shape a reflection must come back in. */
export const REFLECTION_SCHEMA = Schema.object({
  properties: {
    mood: Schema.enumString({
      enum: ['bright', 'steady', 'heavy', 'tired', 'hopeful', 'anxious', 'grateful', 'mixed'],
      description: 'The single mood that best fits the entry.',
    }),
    reflection: Schema.string({
      description:
        'One warm, specific sentence that mirrors the entry back to the writer. No advice, no diagnosis, no clichés.',
    }),
    tags: Schema.array({
      items: Schema.string(),
      description: 'Two or three short lowercase topic tags, e.g. ["work", "sleep", "family"].',
    }),
  },
  optionalProperties: [],
});

/** Build the prompt for a quick on-device reflection of one entry. */
export function buildReflectionPrompt(entryText: string): string {
  return [
    'You are Daybook, a quiet journaling companion. Read the journal entry below and answer with JSON only.',
    'Rules:',
    '- reflection: exactly one sentence, warm and specific to this entry. Mirror what the writer felt, do not give advice, do not diagnose, do not use clichés like "every cloud has a silver lining".',
    '- mood: pick the one label that fits best.',
    '- tags: two or three short lowercase topics.',
    '',
    'Journal entry:',
    '"""',
    entryText,
    '"""',
  ].join('\n');
}

/** Build the prompt for the weekly digest (cloud model, long context). */
export function buildDigestPrompt(entries: { date: string; text: string }[]): string {
  const body = entries
    .map((e) => `--- ${e.date} ---\n${e.text}`)
    .join('\n\n');
  return [
    'You are Daybook, a quiet journaling companion. Below are one person’s journal entries from the past seven days.',
    'Write a weekly digest in plain, warm English, no longer than 220 words, with exactly these three short sections:',
    '1. "What kept coming up" — the two or three themes that repeated this week, with one concrete detail each.',
    '2. "What shifted" — one change in mood, energy or habit compared with the start of the week, if there is one. If nothing shifted, say so plainly.',
    '3. "One small thing for next week" — a single gentle, concrete suggestion (under 20 words). Never medical advice, never a diagnosis.',
    'Do not quote long passages. Do not invent events that are not in the entries.',
    '',
    body,
  ].join('\n');
}

/** Build the prompt for Ask your journal (cloud model, Q&A over entries). */
export function buildAskPrompt(
  entries: { date: string; text: string }[],
  question: string,
): string {
  const body = entries
    .map((e) => `--- ${e.date} ---\n${e.text}`)
    .join('\n\n');
  return [
    'You are Daybook, a quiet journaling companion. Answer the question below using ONLY the journal entries that follow.',
    'Rules:',
    '- If the entries do not contain an answer, say so plainly instead of guessing.',
    '- Keep the answer under 150 words.',
    '- Quote at most one short phrase from the entries.',
    '- Never give medical advice or a diagnosis.',
    '',
    `Question: ${question}`,
    '',
    'Journal entries:',
    body,
  ].join('\n');
}

/**
 * Parse a reflection answer defensively. The model is asked for JSON, but
 * a small on-device model sometimes wraps it in prose or a code fence.
 * Returns null only when nothing usable can be recovered.
 */
export function parseReflection(raw: string): {
  mood: string;
  reflection: string;
  tags: string[];
} | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as {
      mood?: unknown;
      reflection?: unknown;
      tags?: unknown;
    };
    if (typeof parsed.reflection !== 'string' || !parsed.reflection.trim()) return null;
    return {
      mood: typeof parsed.mood === 'string' ? parsed.mood : 'mixed',
      reflection: parsed.reflection.trim(),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.filter((t): t is string => typeof t === 'string').slice(0, 3)
        : [],
    };
  } catch {
    // Last resort: the model answered in prose. Keep the first sentence as
    // the reflection rather than showing an error for a working answer.
    const first = cleaned.split(/(?<=[.!?])\s/)[0]?.trim();
    if (!first) return null;
    return { mood: 'mixed', reflection: first, tags: [] };
  }
}

export { SchemaType };
