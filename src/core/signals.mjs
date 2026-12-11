/** @typedef {'hurry' | 'secrecy' | 'money' | 'avoid_check'} SignalKind */
/** @typedef {{kind: SignalKind, quote: string, start: number, end: number, source: 'rules' | 'ai'}} Signal */
/** @typedef {{signals: Signal[], familyNote: string}} Review */

export const MAX_LENGTH = 1800;

export const SIGNALS = /** @type {const} */ ([
  {
    kind: 'hurry',
    label: 'Hurry',
    explanation: 'They give you little time to think.',
    patterns: [
      /\bit has to be (?:tonight|today|right now)\b/i,
      /\b(?:by|before) (?:midnight|tonight|this evening|the end of (?:the day|today))\b/i,
      /\b(?:act|send it|pay|reply|do it|decide) (?:today|tonight|now|right now|immediately)\b/i,
      /\b(?:you have|there(?: is|['’]s)) (?:only |just )?\d{1,3} (?:minutes?|hours?)\b/i,
      /\b(?:no time to wait|can['’]t wait until tomorrow|last chance)\b/i,
    ],
  },
  {
    kind: 'secrecy',
    label: 'Secrecy',
    explanation: 'They ask you to keep it to yourself.',
    patterns: [
      /\bkeep (?:it|this) (?:a secret|to yourself|between us)(?: for now)?\b/i,
      /\b(?:don['’]t|do not) (?:tell|mention it to) (?:anyone|your (?:family|daughter|son|partner|friend))\b/i,
      /\b(?:tell no one|this stays between us|let['’]s keep this private)\b/i,
    ],
  },
  {
    kind: 'money',
    label: 'Money request',
    explanation: 'They ask you to send money or something worth money.',
    patterns: [
      /\b(?:send|pay|wire|transfer) (?:me |us )?(?:[$£€]\s?\d[\d,.]*(?<![,.])|\d[\d,.]* (?:dollars|pounds|euros)\b)/i,
      /\b(?:send|wire|transfer|pay) (?:me |us )?(?:the |some |your )?(?:money|cash|payment|funds|crypto|bitcoin)\b/i,
      /\b(?:buy|send|get) (?:me |us )?(?:a |some |the )?gift cards?\b/i,
    ],
  },
  {
    kind: 'avoid_check',
    label: 'Avoids a check',
    explanation: 'They discourage you from checking who sent it.',
    patterns: [
      /\b(?:don['’]t|do not) (?:call|phone)(?: (?:me|us|them))?(?: (?:to check|to confirm|back))?(?! (?:me|us|them|until)\b)\b/i,
      /\b(?:no need|no time) to (?:call|verify|check who (?:it is|I am)|check (?:with|my identity))\b/i,
      /\b(?:don['’]t|do not) (?:verify (?:this|my identity)|check with (?:anyone|your (?:family|daughter|son)))\b/i,
      /\b(?:only reply here|just use this chat)\b/i,
    ],
  },
]);

export const HUMAN_REVIEW = 'Let someone you trust read it before you send money.';
export const VERDICT_LIMIT = 'These signs cannot tell you if a message is a scam.';

/** @param {unknown} message @returns {asserts message is string} */
export function assertMessage(message) {
  if (typeof message !== 'string' || !message.trim() || message.length > MAX_LENGTH) {
    throw new RangeError(`Enter 1 to ${MAX_LENGTH} characters of message text.`);
  }
}

/** @param {string} message @returns {Review} */
export function reviewMessage(message) {
  assertMessage(message);
  /** @type {Signal[]} */
  const signals = [];
  for (const { kind, patterns } of SIGNALS) {
    for (const pattern of patterns) {
      const match = pattern.exec(message);
      if (!match) continue;
      const [quote] = match;
      signals.push({ kind, quote, start: match.index, end: match.index + quote.length, source: 'rules' });
      break;
    }
  }
  return { signals, familyNote: makeFamilyNote(signals) };
}

/** @param {Signal[]} signals */
export function makeFamilyNote(signals) {
  const cues = {
    hurry: 'hurry',
    secrecy: 'keep it quiet',
    money: 'send money',
    avoid_check: 'skip checking who sent it',
  };
  const requests = new Intl.ListFormat('en', { type: 'conjunction' }).format(
    signals.map(({ kind }) => cues[kind]),
  );
  const details = requests ? `I’m being asked to ${requests}` : 'I’m unsure what to make of it';
  return `Could you take a look at this message with me? ${details}. I’d like a second opinion before I do anything.`;
}

/** @param {Review} review @param {boolean} fictional */
export function formatCard({ familyNote, signals }, fictional) {
  const title = fictional ? 'Gran’s Inbox | Fictional example' : 'Gran’s Inbox | A second look';
  const annotations = signals.map(({ kind, quote }) => {
    const label = SIGNALS.find((item) => item.kind === kind)?.label ?? kind;
    return `• ${label} — “${quote}”`;
  });
  return [title, familyNote, annotations.join('\n'), `${VERDICT_LIMIT} ${HUMAN_REVIEW}`]
    .filter(Boolean)
    .join('\n\n');
}
