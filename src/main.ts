import './styles.css';
import { EXAMPLE } from './core/example.mjs';
import sampleResult from './core/sample-result.json';
import {
  formatCard, HUMAN_REVIEW, makeFamilyNote, reviewMessage, SIGNALS, VERDICT_LIMIT,
} from './core/signals.mjs';
import type { Review } from './core/signals.mjs';
import type { LocalReviewer } from './ai/local';

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing markup for ${id}.`);
  return node as T;
}

const mode = element('mode');
const modeHint = element('mode-hint');
const enableAi = element<HTMLButtonElement>('enable-ai');
const aiDownload = element('ai-download');
const form = element<HTMLFormElement>('message-form');
const input = element<HTMLTextAreaElement>('message');
const example = element<HTMLButtonElement>('example');
const exampleLabel = element('example-label');
const reviewButton = element<HTMLButtonElement>('review');
const clearButton = element<HTMLButtonElement>('clear');
const findingsPanel = element('findings-panel');
const findingsTitle = element('findings-title');
const findingsIntro = element('findings-intro');
const findingsSummary = element('findings-summary');
const familyLink = element('family-link');
const findings = element('findings');
const family = element('family');
const noteOrigin = element('note-origin');
const copy = element<HTMLButtonElement>('copy');
const copyControls = element('copy-controls');
const cardPreview = element('card-preview');
const shareText = element<HTMLTextAreaElement>('share-text');
const copyStatus = element('copy-status');
const announcement = element('announcement');

const symbols = { hurry: '◷', secrecy: '◇', money: '$', avoid_check: '↺' };
const isSample = sampleResult as { familyNote: string } | null;

let reviewer: LocalReviewer | null = null;
let sampleIsActive = false;
let inProgress = false;
let revision = 0;
let copyRevision = 0;
let hasResult = false;

element('verdict').textContent = `${VERDICT_LIMIT} ${HUMAN_REVIEW}`;

function setActionState() {
  reviewButton.disabled = !input.value.trim() || inProgress || sampleIsActive || hasResult;
  clearButton.disabled = !input.value && !hasResult;
  reviewButton.classList.toggle('button-primary', !reviewButton.disabled);
  example.classList.toggle('button-primary', reviewButton.disabled);
  example.disabled = sampleIsActive;
  exampleLabel.hidden = !sampleIsActive;
  input.setAttribute('aria-describedby', sampleIsActive ? 'example-label message-privacy' : 'message-hint message-privacy');
}

function renderFindings(result: Review | null) {
  const count = result?.signals.length ?? 0;
  findingsIntro.classList.toggle('result-summary', Boolean(result));
  findingsSummary.textContent = result
    ? count
      ? `${count} ${count === 1 ? 'sign' : 'signs'} found below.`
      : '0 signs found. Ask for a second look if you’re unsure.'
    : 'After a check, look here for words that may put pressure on you.';
  findings.replaceChildren(...SIGNALS.map(({ kind, label, explanation }) => {
    const signal = result?.signals.find((item) => item.kind === kind);
    const card = document.createElement('article');
    card.className = `finding ${kind}`;
    if (signal) card.classList.add('found');

    const title = document.createElement('h3');
    const icon = document.createElement('span');
    icon.className = 'finding-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = symbols[kind];
    title.append(icon, label);
    card.append(title);

    const line = document.createElement(signal ? 'blockquote' : 'p');
    line.textContent = signal ? `“${signal.quote}”` : result ? 'No phrase marked' : explanation;
    card.append(line);
    if (signal?.source === 'ai') {
      const attribution = document.createElement('small');
      attribution.textContent = 'Suggested by local AI';
      card.append(attribution);
    }
    return card;
  }));
}

function resetResult() {
  hasResult = false;
  copyRevision += 1;
  family.hidden = true;
  familyLink.hidden = true;
  noteOrigin.textContent = '';
  shareText.value = '';
  copyStatus.textContent = '';
  renderFindings(null);
  setActionState();
}

function showResult(result: Review, origin: 'sample' | 'rules' | 'ai' | 'rules-fallback', addNote = true) {
  hasResult = true;
  copyRevision += 1;
  copyStatus.textContent = '';
  renderFindings(result);
  family.hidden = false;
  familyLink.hidden = !addNote;
  const origins = {
    sample: 'This AI note was prepared in advance for the example.',
    rules: 'This note was drafted using the phrase check.',
    ai: 'A draft written by AI on this device. Read it before you copy.',
    'rules-fallback': 'A note drafted from the signs. An AI draft was unavailable.',
  };
  noteOrigin.textContent = addNote ? origins[origin] : 'The note for this example is unavailable.';
  copyControls.hidden = !addNote;
  cardPreview.hidden = !addNote;
  shareText.value = addNote ? formatCard(result, sampleIsActive) : '';
  setActionState();
}

function invalidateReview() {
  revision += 1;
  if (inProgress) reviewer?.interrupt();
}

function reportIncompleteCheck() {
  const notice = 'Local AI couldn’t look for more signs. Only common phrases were checked.';
  findingsSummary.append(` ${notice}`);
  announcement.textContent = notice;
}

input.addEventListener('input', () => {
  invalidateReview();
  sampleIsActive = false;
  resetResult();
  announcement.textContent = '';
});

function clearMessage(focus: boolean) {
  invalidateReview();
  input.value = '';
  sampleIsActive = false;
  resetResult();
  if (focus) {
    input.focus();
    announcement.textContent = 'Message and note cleared.';
  }
}

clearButton.addEventListener('click', () => clearMessage(true));

// Browsers can restore form state when returning to a page.
window.addEventListener('pagehide', () => clearMessage(false));
window.addEventListener('pageshow', (event) => {
  // On first load the reader may already have checked a message while images loaded.
  if (event.persisted) clearMessage(false);
});

example.addEventListener('click', () => {
  invalidateReview();
  sampleIsActive = true;
  input.value = EXAMPLE;
  const result = reviewMessage(EXAMPLE);
  result.familyNote = isSample?.familyNote ?? '';
  showResult(result, 'sample', Boolean(isSample));
  announcement.textContent = '';
  findingsTitle.focus({ preventScroll: true });
  findingsPanel.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'start',
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (reviewButton.disabled) return;
  const message = input.value;
  const result = reviewMessage(message);
  if (!reviewer) {
    showResult(result, 'rules');
    findingsTitle.focus();
    return;
  }

  const current = ++revision;
  inProgress = true;
  resetResult();
  findingsSummary.textContent = 'Looking for signs on this device…';
  announcement.textContent = 'Checking the message with local AI.';
  try {
    const response = await reviewer.review(message, result.signals, () => current === revision);
    if (!response || current !== revision) return;
    showResult({
      signals: response.signals,
      familyNote: response.note ?? makeFamilyNote(response.signals),
    }, response.note ? 'ai' : 'rules-fallback');
    if (response.extractionFailed) reportIncompleteCheck();
    else announcement.textContent = 'Message check complete.';
    if (document.activeElement === document.body || document.activeElement === reviewButton) {
      findingsTitle.focus();
    }
  } catch {
    if (current !== revision) return;
    showResult(result, 'rules-fallback');
    reportIncompleteCheck();
  } finally {
    inProgress = false;
    setActionState();
  }
});

copy.addEventListener('click', async () => {
  const text = shareText.value;
  const current = ++copyRevision;
  copyStatus.textContent = '';
  try {
    await navigator.clipboard.writeText(text);
    if (current === copyRevision) copyStatus.textContent = 'Copied. Paste it into a message to someone you trust.';
  } catch {
    if (current !== copyRevision) return;
    shareText.focus();
    shareText.select();
    copyStatus.textContent = 'Use your device’s Copy command to copy the selected note.';
  }
});

if ('gpu' in navigator && navigator.gpu && window.isSecureContext) {
  enableAi.hidden = false;
  aiDownload.hidden = false;
  enableAi.addEventListener('click', async () => {
    enableAi.disabled = true;
    mode.textContent = 'Sample mode · loading AI…';
    try {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter?.features.has('shader-f16')) {
        mode.textContent = 'Sample mode · AI unavailable';
        enableAi.hidden = true;
        aiDownload.hidden = true;
        return;
      }
      const { createLocalReviewer } = await import('./ai/local');
      reviewer = await createLocalReviewer((report) => {
        const percent = Math.min(100, Math.max(0, Math.round(report.progress * 100)));
        mode.textContent = `Sample mode · loading AI ${percent}%`;
      });
      mode.textContent = 'Local AI ready';
      mode.classList.add('ready');
      enableAi.hidden = true;
      aiDownload.hidden = true;
      modeHint.textContent = 'Check your own message with AI on this device. It can look for more signs and draft a family note.';
      if (hasResult && !sampleIsActive) {
        hasResult = false;
        setActionState();
      }
    } catch {
      mode.textContent = 'Sample mode · AI didn’t load';
      enableAi.textContent = 'Retry local AI';
      enableAi.disabled = false;
    }
  });
} else {
  modeHint.textContent += ' AI isn’t available in this browser.';
}

resetResult();
