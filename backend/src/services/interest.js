// Keywords that signal interest (English + Telugu + Hindi common phrases)
const INTEREST_SIGNALS = [
  'interested', 'yes', 'sure', 'ok', 'okay', 'tell me more', 'sounds good',
  'send demo', 'demo', 'show me', 'want to know', 'please share', 'share',
  'call me', 'call', 'price', 'cost', 'how much', 'pricing',
  'aundi', 'cheppandi', 'haan', 'ha', 'thelusuko', 'send cheyyi',
  'good', 'great', 'nice', 'wow', 'interesting', 'cool',
];

const NEGATIVE_SIGNALS = [
  'not interested', 'no thanks', 'nahi', 'vaddhu', 'veda', 'stop',
  'remove', 'unsubscribe', 'dont contact', "don't contact",
];

function detectInterest(messageBody) {
  if (!messageBody) return { interested: false, negative: false };
  const lower = messageBody.toLowerCase();
  const negative = NEGATIVE_SIGNALS.some(s => lower.includes(s));
  if (negative) return { interested: false, negative: true };
  const interested = INTEREST_SIGNALS.some(s => lower.includes(s));
  return { interested, negative: false };
}

module.exports = { detectInterest };
