# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Shanumameyra/fastest-log-secret-redactor/rank.svg)](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Shanumameyra/fastest-log-secret-redactor/reward.svg)](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the make.fun bounty
[Fastest Log Secret Redactor: Mask PII & Keys](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f):
read the log from `/input/<id>.in`, write it to `/output/<id>.out` with
API keys (`sk_`/`pk_`/`mfk_` tokens) replaced by `[KEY]`, email addresses
by `[EMAIL]`, and 16-digit card sequences by `[CARD]`, in that order,
leaving every other byte untouched. Least CPU time wins.

## How it is fast

- The file is decoded as latin1, not UTF-8. Every character the three
  patterns name is ASCII and the input is valid UTF-8, so each byte as
  one char gives identical matches (non-ASCII bytes are non-word chars,
  just as the decoded characters are) and writing latin1 back
  reproduces the untouched bytes exactly — no UTF-8 decode/encode pass.
- Keys and cards use the brief's regular expressions directly; V8 scans
  natively for their rare first characters.
- The email pattern is the expensive one as a regex: its local-part
  class matches most word characters, so the engine retries at nearly
  every position (about 85% of the naive program's time on the practice
  log). The email pass instead anchors on `@` via `indexOf` and expands
  outward — local part as the maximal run of local-part characters
  ending at the `@`, domain cut at the rightmost dot that leaves a dot
  plus at least two letters, which is exactly the split the greedy
  regex backtracks to. Same leftmost, non-overlapping matches, linear
  time with a small constant.
- CommonJS `require` instead of `import`, so Node parses `main.ts`
  once instead of reparsing it as an ES module.

Verified byte-for-byte against all four public examples and against the
naive three-`replace` reference on 40,000 fuzzed adversarial inputs
(keys inside words/emails, emails followed by cards, second `@`, digit
after the TLD, non-ASCII next to matches, CRLF). On the 1.8 MB practice
log locally: ~208 ms whole run vs ~317 ms for the naive reference
(~165 ms of that is Node start-up on this machine), i.e. about 3x less
net CPU.

## License

MIT — see [LICENSE](LICENSE).
