// Search a name typed in Roman or Devanagari: "ram" finds "राम", "laxmi" finds "लक्ष्मी".
// Both sides are reduced to a loose Roman "skeleton" and compared as substrings.

const CONS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ng',
  च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm',
  य: 'y', र: 'r', ल: 'l', व: 'w', श: 'sh', ष: 'sh', स: 's', ह: 'h',
  क़: 'k', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'd', ढ़: 'dh', फ़: 'f',
};
const VOWELS: Record<string, string> = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ii', उ: 'u', ऊ: 'uu', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
};
const MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};
const HALANT = '्';
const NUKTA = '़';

export function devanagariToRoman(s: string, inherent = true): string {
  let out = '';
  const ch = [...s.normalize('NFC').replace(/ज्ञ/g, 'ग्य')];
  for (let i = 0; i < ch.length; i++) {
    let c = ch[i];
    if (ch[i + 1] === NUKTA) { c = c + NUKTA; i++; }
    if (CONS[c] !== undefined) {
      out += CONS[c];
      const nx = ch[i + 1];
      if (nx === HALANT) { i++; continue; }
      if (nx && MATRAS[nx] !== undefined) { out += MATRAS[nx]; i++; continue; }
      if (inherent) out += 'a';
    } else if (VOWELS[c] !== undefined) out += VOWELS[c];
    else if (c === 'ं' || c === 'ँ' || c === 'ञ') out += 'n';
    else if (c === 'ः') out += 'h';
    else if (/[०-९]/.test(c)) out += String('०१२३४५६७८९'.indexOf(c));
    else if (MATRAS[c] !== undefined) out += MATRAS[c];
    else out += c;
  }
  return out;
}

/** Loose phonetic skeleton so the many ways people spell names in Roman still meet. */
export function skeleton(s: string, inherent = true): string {
  let r = devanagariToRoman(s, inherent).toLowerCase();
  r = r.replace(/[^a-z0-9]/g, '');
  r = r
    .replace(/x/g, 'ks')
    .replace(/ksh?/g, 'chh') // क्ष: laxmi / lakshmi / lachhmi, kshetri / chhetri
    .replace(/nyau|neu|new/g, 'neu') // न्यौपाने / Neupane / Newpane
    .replace(/ou/g, 'au') // Poudel / Paudel
    .replace(/wo/g, 'wa') // Saraswoti
    .replace(/q/g, 'k')
    .replace(/[vw]/g, 'b')
    .replace(/ph/g, 'f')
    .replace(/chh/g, 'ch')
    .replace(/sh/g, 's')
    .replace(/z/g, 'j')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/(.)\1+/g, '$1'); // aa->a, ii->i, double consonants
  return r;
}

/** Substring/prefix match on skeletons; "ram" is a prefix of "rama" (राम). */
export function matches(name: string, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  if (name.toLowerCase().includes(q.toLowerCase())) return true;
  // K.C. (Khatri Chhetri) is written as an abbreviation in both scripts
  if (/^k\.?\s?c\.?$/i.test(q)) return /के\.?\s?सी|(^|[\s.])k\.?\s?c(\.|\s|$)/i.test(name);
  // Try with and without the inherent "a" (राम = rama / ram, फूलमाया = phulamaya / phulmaya).
  const qv = new Set([skeleton(q, true), skeleton(q, false)].filter(Boolean));
  if (!qv.size) return false;
  const words = name.split(/\s+/);
  for (const inh of [true, false]) {
    const ws = words.map((w) => skeleton(w, inh));
    const whole = ws.join('');
    for (const qs of qv) if (ws.some((w) => w.startsWith(qs)) || whole.includes(qs)) return true;
  }
  // Last resort: ignore every "a" (schwa spelt or not: Sarswoti / सरस्वती, सुजन / Sujan)
  const bare = (x: string) => skeleton(x, true).replace(/a/g, '');
  const qb = bare(q);
  if (qb.length >= 3 && skeleton(q, true).length >= 4 && words.some((w) => bare(w).startsWith(qb))) return true;
  return false;
}

export function searchCustomers<T extends { name: string; phone: string }>(list: T[], query: string): T[] {
  const q = query.trim();
  if (!q) return list;
  const digitsOnly = q.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)));
  return list.filter((c) => matches(c.name, q) || (/^\d{3,}$/.test(digitsOnly) && c.phone.replace(/\D/g, '').includes(digitsOnly)));
}

/** First letter for an avatar, keeping a Devanagari consonant with its vowel sign ("सी" for "सीता"). */
export function initialOf(name: string): string {
  const cs = [...name.trim()];
  if (!cs.length) return '?';
  const cp = (ch: string) => ch.codePointAt(0)!;
  const isDeva = (ch: string) => cp(ch) >= 0x0900 && cp(ch) <= 0x097f;
  // combining marks: vowel signs, anusvara, chandrabindu, visarga, nukta (but not the virama)
  const isMark = (ch: string) => {
    const c = cp(ch);
    return (c >= 0x0900 && c <= 0x0903) || (c >= 0x093a && c <= 0x094c) || (c >= 0x094e && c <= 0x094f) || (c >= 0x0951 && c <= 0x0957) || c === 0x0962 || c === 0x0963;
  };
  if (!isDeva(cs[0])) return cs[0].toUpperCase();
  let out = cs[0];
  for (let i = 1; i < cs.length && isMark(cs[i]); i++) out += cs[i];
  return out;
}
