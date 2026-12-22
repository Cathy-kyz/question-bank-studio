// Usage:
//   node tools/build-n2-bank.js 202312 "JLPT N2 — December 2023" "日本語能力試験 N2 2023年12月" "日本语能力考试 N2 2023年12月"
//   node tools/build-n2-bank.js --type jtest 144 "J.TEST — Exam 144" "J.TEST 第144回" "J.TEST 第144回"
// Reads samples/<n2|jtest>-<key>.json (import format) and writes banks/<n2|jtest>-<key>/question-bank.js and banks/manifest.js.
// serve.js does the same automatically when a bank is imported from import.html.
const fs = require("fs");
const path = require("path");
const { buildExamBank, root, TYPES } = require("./n2-builder");
const args = process.argv.slice(2);
let type = "jlpt-n2";
if (args[0] === "--type") { type = args[1]; args.splice(0, 2); }
const [key, en, ja, zh] = args;
if (!TYPES[type] || !key || !en || !ja || !zh) { console.error('Usage: node tools/build-n2-bank.js [--type jlpt-n2|jtest] <key> <en name> <ja name> <zh name>'); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(path.join(root, "samples", `${TYPES[type].dir}-${key}.json`), "utf8"));
const { id, count, warnings } = buildExamBank(type, key, raw, { en, ja, zh });
if (warnings.length) console.warn("warnings:\n- " + warnings.join("\n- "));
console.log(`wrote banks/${id}/question-bank.js (${count} questions)`);
