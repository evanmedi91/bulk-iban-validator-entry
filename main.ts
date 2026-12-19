// Bulk IBAN checksum validator: one verdict per input line.
//
// The file is scanned once as raw bytes.  Spaces are dropped and letters
// upper-cased into a small reused buffer; a line is valid when it is
// 15..34 chars, shaped CC + two check digits + alphanumerics, and the
// rearranged number (first four chars moved to the end, A-Z as 10-35)
// is 1 mod 97.  The remainder is folded digit by digit, so no big
// integers and no per-line string churn, even on a million lines.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((n) => n.endsWith(".in"));
const data = readFileSync(join(inDir, name));

const out = [];
const buf = new Uint8Array(256); // cleaned chars of the current line

function verdict(len) {
  // First two cleaned chars must be ASCII letters, else XX INVALID.
  if (len < 2 || buf[0] < 65 || buf[0] > 90 || buf[1] < 65 || buf[1] > 90) {
    return "XX INVALID";
  }
  const cc = String.fromCharCode(buf[0], buf[1]);
  if (len < 15 || len > 34) return cc + " INVALID";
  if (buf[2] < 48 || buf[2] > 57 || buf[3] < 48 || buf[3] > 57) {
    return cc + " INVALID";
  }
  let rem = 0;
  for (let k = 0; k < len; k++) {
    const c = buf[k < len - 4 ? k + 4 : k - (len - 4)]; // rotate first 4 to end
    if (c >= 48 && c <= 57) rem = (rem * 10 + (c - 48)) % 97;
    else if (c >= 65 && c <= 90) rem = (rem * 100 + (c - 55)) % 97;
    else return cc + " INVALID";
  }
  return cc + (rem === 1 ? " VALID" : " INVALID");
}

let len = 0;
let dirty = false; // any byte seen on the current line, spaces included
let overflow = false; // line longer than the buffer: still count its length
for (let i = 0; i < data.length; i++) {
  let c = data[i];
  if (c === 10) {
    out.push(verdict(overflow ? 999 : len));
    len = 0;
    overflow = false;
    dirty = false;
  } else if (c === 32) {
    dirty = true;
    continue; // spaces are removed before anything is checked
  } else if (c === 13 && (i + 1 === data.length || data[i + 1] === 10)) {
    dirty = true;
    continue; // a CR that is part of a CRLF line ending
  } else {
    if (c >= 97 && c <= 122) c -= 32; // upper-case
    if (len < buf.length) buf[len] = c;
    else overflow = true;
    len++;
  }
}
// A final line with no trailing LF still counts; the empty segment after
// a trailing LF does not.
if (dirty || len > 0) out.push(verdict(overflow ? 999 : len));

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, name.slice(0, -3) + ".out"), out.length ? out.join("\n") + "\n" : "");
