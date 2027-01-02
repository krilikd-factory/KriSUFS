// The WebUI side of the recommendations (webroot/app.js): the block @@KL-REC is cut out of the report,
// its values are not trusted, a line goes into its field once. node tests/webui_recs.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "webroot", "app.js"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const fields = {}; ["loop", "path", "map", "umount", "uid", "keep"].forEach((f) => { fields["ta-" + f] = { value: "" }; });
const w = { $: (id) => fields[id], $$: () => [], t: (k) => k, toast() {}, setTab() {}, listsChanged() {}, cfg: {}, document: {} };
vm.createContext(w);
vm.runInContext(cut("var I = {", "var lang = ") + cut("var TOGGLES = {", "// Settings a running system") + cut("var recs = null", "function recRender"), w);
const js = (x) => JSON.parse(JSON.stringify(x)), SD = "/storage/emulated/0";
const line = (...p) => p.join("\t");
const report = (lines, head) => "line 1\n  ! finding\n@@KL-REC " + (head || "1 " + lines.length + " 3 0") + "\n" + lines.map((l) => l + "\n").join("") + "@@KL-REC end";
const parse = (lines, head) => w.recParse(report(lines, head));
const taken = (...p) => parse([line(...p)]).recs.length === 1;

// the block leaves the report, what stands above stays; a report without it, or a broken one, is shown as it is
let r = parse([line("add", "loop", "sd", "-", SD + "/NP"), line("sw", "-", "sw", "/data/DNA", "cfg_hide_tool_traces")]);
assert.strictEqual(r.text, "line 1\n  ! finding"); assert.strictEqual(r.recs.length, 2); assert.strictEqual(r.recs.more, 3); assert.strictEqual(r.recs.part, false);
assert.strictEqual(parse([], "1 0 0 1").recs.part, true);
for (const x of ["no block", "a\n@@KL-REC 1 1 0 0\nadd\tloop", "a\n@@KL-REC 2 0 0 0\n@@KL-REC end"]) assert.deepStrictEqual(js(w.recParse(x)), { text: x, recs: null });
// a file name that imitates the block higher up does not win over the real one
r = w.recParse("x\n@@KL-REC 1 1 0 0\n" + line("add", "loop", "sd", "-", "/data/evil") + "\n@@KL-REC end\n" + report([line("add", "loop", "sd", "-", SD + "/NP")]));
assert.deepStrictEqual(js(r.recs.map((q) => q.v)), [SD + "/NP"]);

const good = [["add", "loop", "rootbin", "-", "/data/local/xbin/su"], ["add", "loop", "tmp_dot", "-", "/data/local/tmp/.old"], ["add", "map", "map", "demo", "/data/adb/modules/demo/lib/a.so"],
  ["add", "umount", "umount", "demo", "/system/etc/x.conf"], ["add", "uid", "uid_run", "-", "org.adaway"], ["move", "path", "volatile", "-", "/sdcard/c d"], ["del", "keep", "wide", "-", "/sdcard/*"], ["del", "uid", "noop", "-", "/not a package"]];
good.forEach((g) => assert.ok(taken(...g), g.join(" ")));
const bad = [["add", "loop", "sd", "-", "relative"], ["add", "loop", "sd", "-", "/data/adb"], ["add", "loop", "sd", "-", "/data/adb/modules/x"], ["add", "loop", "sd", "-", "/data/local/tmp"], ["add", "loop", "sd", "-", "/sdcard"],
  ["add", "loop", "sd", "-", SD], ["add", "loop", "sd", "-", SD + "/Android/data/x"], ["add", "loop", "sd", "-", "/system/etc/hosts"], ["add", "loop", "sd", "-", "/my_product/etc/a"], ["add", "loop", "sd", "-", SD + "/../0"],
  ["add", "loop", "sd", "-", SD + "/it's"], ["add", "loop", "sd", "-", SD + "/a\u0007b"], ["add", "loop", "sd", "-", SD + "/a\u202eb"], ["add", "loop", "sd", "-", "/data/" + "x".repeat(300)], ["add", "loop", "nope", "-", SD + "/NP"],
  ["add", "loop", "constructor", "-", SD + "/NP"], ["run", "loop", "sd", "-", SD + "/NP"], ["add", "toString", "sd", "-", SD + "/NP"], ["add", "uid", "uid_run", "-", "com.a;reboot"], ["add", "uid", "uid_run", "-", "/x"],
  ["add", "map", "map", "-", "/system/lib64/libc.so"], ["add", "umount", "umount", "-", "/vendor"], ["add", "umount", "umount", "-", "/data/x"], ["add", "keep", "keep", "-", "/sdcard/MT2"], ["move", "map", "volatile", "-", "/a/b"],
  ["sw", "-", "sw", "-", "cfg_nothing"], ["add", "loop", "sd", "-", ""], ["add", "loop", "sd", SD + "/NP"]];
bad.forEach((b) => assert.ok(!taken(...b), "taken: " + b.join(" ")));

// an overlay of another module: with a price, or only to know; neither goes in with "add all" or counts
r = parse([line("add", "umount", "umount_ov", "demo", "/system/etc"), line("info", "-", "ov_rro", "demotheme", "/product/overlay"), line("info", "-", "ov_idle", "demo", "/vendor"), line("have", "-", "have", "3", "/sdcard")], "1 1 0 0");
assert.strictEqual(r.recs.length, 1); assert.strictEqual(r.recs.info.length, 2); assert.deepStrictEqual(js(r.recs.have.map((q) => q.v + q.d)), ["/sdcard3"]);
w.recs = r.recs; assert.strictEqual(w.recBulk().length, 0);
for (const b of [["info", "-", "ov_rro", "-", "/a/b"], ["info", "-", "sd", "demo", "/a/b"], ["info", "map", "ov_rro", "demo", "/a/b"], ["info", "-", "ov_rro", "demo", "x"], ["have", "-", "have", "0", "/sdcard"], ["have", "-", "have", "2", "/other"], ["have", "-", "sd", "2", "/sdcard"]]) {
  const q = parse([line(...b)]).recs; assert.ok(!q.length && !q.info.length && !q.have.length, "taken: " + b.join(" "));
}

// into the field once, in either spelling; the lines of the user stay
const one = (...p) => parse([line(...p)]).recs[0], val = (f) => fields["ta-" + f].value;
fields["ta-loop"].value = "/data/mine\n\n"; const a = one("add", "loop", "sd", "-", SD + "/NP");
assert.strictEqual(w.recDone(a), false); assert.strictEqual(w.recDo(a), true); assert.strictEqual(w.recDo(a), false); assert.strictEqual(w.recDone(a), true);
assert.strictEqual(val("loop"), "/data/mine\n" + SD + "/NP");
fields["ta-loop"].value = "/sdcard/NP/"; assert.strictEqual(w.recDone(a), true); w.recDo(a); assert.strictEqual(val("loop"), "/sdcard/NP/");
fields["ta-path"].value = "/a/b\n/sdcard/c"; w.recDo(one("move", "path", "volatile", "-", "/sdcard/c")); assert.strictEqual(val("path"), "/a/b"); assert.strictEqual(val("loop"), "/sdcard/NP/\n/sdcard/c");
fields["ta-path"].value = "/x\n/y\n/x\n/x"; const d = one("del", "path", "dup", "same", "/x"); w.recDo(d); assert.strictEqual(val("path"), "/x\n/y"); assert.ok(w.recDone(d));
w.recDo(one("del", "path", "dead", "-", "/x")); assert.strictEqual(val("path"), "/y");
fields["ta-uid"].value = ""; w.recDo(one("add", "uid", "uid_run", "-", "org.adaway")); assert.strictEqual(val("uid"), "org.adaway");
const s = one("sw", "-", "sw", "/data/DNA", "cfg_hide_tool_traces"); assert.strictEqual(w.recDo(s), false); w.cfg.cfg_hide_tool_traces = "1"; assert.ok(w.recDone(s));
// "add all": what needs a decision is left out
w.recs = parse([line("add", "loop", "sd_own", "-", SD + "/1.h"), line("del", "keep", "wide", "-", "/sdcard/*"), line("add", "loop", "sd", "-", SD + "/NP"), line("move", "path", "volatile", "-", "/sdcard/c")]).recs;
assert.deepStrictEqual(js(w.recBulk().map((q) => q.v)), [SD + "/NP", "/sdcard/c"]);

// values are shown as text only, every string is there in every language, nothing is written by these functions
const part = cut("var recs = null", "function b64utf8");
assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|\bsh\(|\bout\(|writeList|saveLists\(/.test(part));
assert.ok(src.includes("KL_RECS=1 KL_PROGRESS="));
const keys = Object.keys(w.I.ru).filter((k) => /^(rec|r)_/.test(k)); assert.ok(keys.length >= 33);
Object.keys(w.I).forEach((l) => keys.forEach((k) => assert.ok(w.I[l][k] && /\{x\}/.test(w.I[l][k]) === /\{x\}/.test(w.I.ru[k]), l + " " + k)));
assert.strictEqual(Object.keys(w.I).length, 15);
console.log("PASS webui recs: block cut out, values checked, one line once, all languages");
