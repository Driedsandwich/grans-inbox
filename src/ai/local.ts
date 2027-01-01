import { CreateWebWorkerMLCEngine, prebuiltAppConfig } from '@mlc-ai/web-llm';
import type { InitProgressReport, WebWorkerMLCEngine } from '@mlc-ai/web-llm';
import { extractionPrompt, mergeSignals, MODEL_ID, notePrompt, readObject, SEED, validateNote } from './prompts.mjs';
import type { Signal } from '../core/signals.mjs';

export type LocalReviewer = {
  review(message: string, signals: Signal[], isCurrent: () => boolean): Promise<{
    signals: Signal[]; note: string | null; extractionFailed: boolean;
  } | null>;
  interrupt(): void;
};

export async function createLocalReviewer(onProgress: (report: InitProgressReport) => void): Promise<LocalReviewer> {
  const record = prebuiltAppConfig.model_list.find((model) => model.model_id === MODEL_ID);
  if (!record) throw new Error('The local model is unavailable.');
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  // A worker whose script failed to load cannot answer the engine's first request.
  const loadError = new Promise<never>((_, reject) => { worker.onerror = reject; });
  let engine: WebWorkerMLCEngine;
  try {
    const loading = CreateWebWorkerMLCEngine(worker, MODEL_ID, {
      appConfig: { model_list: [record], cacheBackend: 'cache' },
      initProgressCallback: onProgress,
    });
    engine = await Promise.race([loading, loadError]);
  } catch (error) {
    worker.terminate();
    throw error;
  } finally {
    worker.onerror = null;
  }

  async function generate(prompt: ReturnType<typeof extractionPrompt>) {
    const answer = await engine.chat.completions.create({
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: `${prompt.user}\n/no_think` },
      ],
      response_format: { type: 'json_object', schema: JSON.stringify(prompt.schema) },
      max_tokens: prompt.maxTokens,
      temperature: 0,
      seed: SEED,
      stream: false,
    });
    const choice = answer.choices[0];
    if (!choice?.message.content || choice.finish_reason !== 'stop') {
      throw new Error('Local AI did not finish this answer.');
    }
    return readObject(choice.message.content);
  }

  return {
    async review(message, ruleSignals, isCurrent) {
      let signals = ruleSignals;
      let extractionFailed = false;
      try {
        if (signals.length < 4) {
          const picks = await generate(extractionPrompt(message)).catch(() => null);
          if (!isCurrent()) return null;
          if (picks) signals = mergeSignals(message, picks, ruleSignals);
          else extractionFailed = true;
        }
        const note = await generate(notePrompt(signals)).then(validateNote).catch(() => null);
        return isCurrent() ? { signals, note, extractionFailed } : null;
      } finally {
        await engine.resetChat();
      }
    },
    interrupt: () => engine.interruptGenerate(),
  };
}
