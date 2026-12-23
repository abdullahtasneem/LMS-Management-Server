/**
 * Safe HTML UI Phrase Translator for English ('en') mode.
 * Only replaces known UI phrases in HTML text nodes and safe attributes
 * (placeholder, title, aria-label). Never touches <script>, <style>, <textarea>,
 * input values, or unknown user-entered DB content.
 */

const fs = require('fs');
const path = require('path');

const phrasesPath = path.join(__dirname, '../locales/ui-phrases.json');
let sortedEntries = [];

function loadPhrases() {
  try {
    const raw = JSON.parse(fs.readFileSync(phrasesPath, 'utf-8'));
    sortedEntries = Object.entries(raw)
      .filter(([k]) => k && k.trim().length > 0)
      .sort((a, b) => b[0].length - a[0].length);
  } catch (_) {
    sortedEntries = [];
  }
}

loadPhrases();

const BN_TO_ASCII = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };

function translateTextSegment(text) {
  if (!text || !/[\u0980-\u09FF]/.test(text)) return text;
  let out = text;
  for (const [bn, en] of sortedEntries) {
    if (out.includes(bn)) {
      out = out.split(bn).join(en);
    }
  }
  // Convert leftover Bangla digits in UI labels/dates when in English mode
  if (/[০-৯]/.test(out)) {
    out = out.replace(/[০-৯]/g, (d) => BN_TO_ASCII[d] || d);
  }
  return out;
}

/**
 * Translates HTML response body safely when locale === 'en'
 */
function translateHtmlForEnglish(html) {
  if (!html || typeof html !== 'string' || !/[\u0980-\u09FF]/.test(html)) return html;

  // Split out <script>, <style>, <textarea> blocks so we never mutate JS/CSS/user textareas
  const protectedBlocks = [];
  const masked = html.replace(/<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = protectedBlocks.length;
    protectedBlocks.push(match);
    return `__RIZEX_PROTECTED_${idx}__`;
  });

  // 1. Translate text nodes between '>' and '<'
  let result = masked.replace(/>([^<>]+)</g, (full, inner) => {
    if (!/[\u0980-\u09FF]/.test(inner)) return full;
    return '>' + translateTextSegment(inner) + '<';
  });

  // 2. Translate safe UI attributes: placeholder="...", title="...", aria-label="..."
  result = result.replace(/\b(placeholder|title|aria-label)="([^"]*[\u0980-\u09FF][^"]*)"/gi, (full, attr, val) => {
    return `${attr}="${translateTextSegment(val)}"`;
  });

  // Restore protected blocks
  return result.replace(/__RIZEX_PROTECTED_(\d+)__/g, (_, i) => protectedBlocks[Number(i)] || '');
}

module.exports = {
  translateHtmlForEnglish,
  translateTextSegment,
  reloadPhrases: loadPhrases,
};
