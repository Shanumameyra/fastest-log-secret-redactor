// Fastest Log Secret Redactor: mask API keys, emails and card numbers,
// in the brief's order, leaving every other byte untouched.
//
// The input is valid UTF-8 and every character the three patterns name is
// ASCII, so the file is decoded as latin1: each byte becomes one char,
// non-ASCII bytes stay non-word chars exactly as decoded UTF-8 would make
// them, and writing latin1 back reproduces the untouched bytes exactly.
//
// Keys and cards use the brief's regular expressions directly (V8 scans
// for their rare first characters natively). The email pattern is the
// expensive one as a regex: its local-part class matches most word
// characters, so the engine retries at nearly every position. Instead the
// email pass anchors on '@' with indexOf and expands outward, which is
// exactly the regex's leftmost match: for each '@' in order, the local
// part is the maximal run of local-part characters ending at the '@'
// (bounded by the previous match's end), and the domain is the maximal
// run of domain characters after it, cut at the rightmost dot that still
// leaves a dot plus at least two letters -- the split the greedy domain
// part backtracks to. Matches never overlap; scanning resumes after one.
// CommonJS require, not import: with no package.json type, an import in
// main.ts makes Node reparse the file as an ES module; require parses
// once, which is measurably cheaper at this scale.
const { readFileSync, writeFileSync, readdirSync } = require('node:fs');

// Character classes as bit flags: 1 = email local part, 2 = email domain,
// 4 = ASCII letter.
const cls = new Uint8Array(256);
for (let c = 65; c <= 90; c++) cls[c] = 7;          // A-Z
for (let c = 97; c <= 122; c++) cls[c] = 7;         // a-z
for (let c = 48; c <= 57; c++) cls[c] = 3;          // 0-9
cls[46] = 3;                                        // .
cls[45] = 3;                                        // -
cls[95] = 1;                                        // _
cls[37] = 1;                                        // %
cls[43] = 1;                                        // +

function redactEmails(s) {
  const parts = [];
  const n = s.length;
  let resume = 0;   // previous match end; a match may not start before it
  let copied = 0;   // output already copied up to here
  let p = s.indexOf('@', 0);
  while (p !== -1) {
    let start = p;
    while (start > resume && (cls[s.charCodeAt(start - 1)] & 1)) start--;
    if (start < p) {
      let q = p + 1;
      while (q < n && (cls[s.charCodeAt(q)] & 2)) q++;
      // Rightmost dot at d (domain part s[p+1..d-1] non-empty) followed
      // by at least two letters; the letters then run greedily.
      let end = -1;
      for (let d = q - 3; d >= p + 2; d--) {
        if (s.charCodeAt(d) === 46 &&
            (cls[s.charCodeAt(d + 1)] & 4) &&
            (cls[s.charCodeAt(d + 2)] & 4)) {
          end = d + 3;
          while (end < q && (cls[s.charCodeAt(end)] & 4)) end++;
          break;
        }
      }
      if (end !== -1) {
        parts.push(s.slice(copied, start), '[EMAIL]');
        copied = end;
        resume = end;
        p = s.indexOf('@', resume);
        continue;
      }
    }
    p = s.indexOf('@', p + 1);
  }
  if (copied === 0) return s;
  parts.push(s.slice(copied));
  return parts.join('');
}

// Grading mounts /input and /output; grade-local's process driver hands
// the directories over as environment variables instead (RULES.txt).
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const text = readFileSync(inDir + '/' + name).toString('latin1');
const out = redactEmails(
  text.replace(/(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]')
).replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');
writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out, 'latin1');
