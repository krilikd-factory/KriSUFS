// The Lists page: comments of the files stay, unsaved changes outlive a reload and another language, a list
// that could not be read or written is never lost; and every string is there in every language.
// node tests/webui_lists.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert"), os = require("os");
const { execFileSync } = require("child_process");
const root = path.join(__dirname, ".."), src = fs.readFileSync(path.join(root, "webroot", "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "webroot", "index.html"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const T = fs.mkdtempSync(path.join(os.tmpdir(), "lists-")), FILES = ["custom_sus_path_loop", "custom_sus_path", "custom_sus_map", "custom_kernel_umount", "custom_uid_filter", "custom_keep_visible"];
const file = (n) => path.join(T, n + ".txt"), read = (n) => fs.readFileSync(file(n), "utf8");
const el = {};
const node = () => { const c = new Set(), a = {}; return { value: "", hidden: false, c, a, classList: { toggle: (k, on) => { on ? c.add(k) : c.delete(k); }, add: (k) => c.add(k), remove: (k) => c.delete(k) },
  closest() { return this; }, setAttribute: (k, v) => { a[k] = v; }, removeAttribute: (k) => { delete a[k]; } }; };
const toasts = [], tab = node(); let fail = false, writes = 0;
const w = { $: (id) => el[id] || (el[id] = node()), t: (k) => k, toast: (x, e) => toasts.push([x, !!e]), recPaint() {}, changed() {}, paintPending() {}, setKey: () => Promise.resolve({ code: 0 }), cfg: {}, CFG: "/none", PERSIST: T,
  document: { querySelector: () => tab }, Promise,
  sh: (cmd) => { if (/^cat > /.test(cmd)) writes++; if (fail) return Promise.resolve({ code: 1, stdout: "", stderr: "no space" }); try { return Promise.resolve({ code: 0, stdout: execFileSync("sh", ["-c", cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }) }); } catch (e) { return Promise.resolve({ code: 1, stdout: "", stderr: "failed" }); } } };
w.out = (c) => w.sh(c).then((r) => (r.stdout || "").trim());
vm.createContext(w);
const load = cut("    // All the lists in one root shell:", '    out("grep -m1');
vm.runInContext(cut("  var LISTS = {", "  function loadState() {") + "function load() {" + load.replace("out(Object", "return out(Object") + "}" + cut("  function saveUname() {", "  // ---------------- chrome"), w);
const tick = () => new Promise((r) => setTimeout(r, 20));
(async () => {
  const LOOP = "# my own notes: don't lose\n/data/mine\n\n# second\n/sdcard/old\n";
  FILES.forEach((f) => fs.writeFileSync(file(f), "")); fs.writeFileSync(file("custom_sus_path_loop"), LOOP); fs.writeFileSync(file("custom_uid_filter"), "com.example.tool");   // no newline at the end
  const loop = w.$("ta-loop");

  // not read yet: nothing may be written over the files
  loop.value = "/new"; w.saveLists(); await tick(); assert.strictEqual(read("custom_sus_path_loop"), LOOP); assert.deepStrictEqual(toasts.pop(), ["save_err", true]);
  loop.value = ""; await w.load();
  assert.strictEqual(loop.value, LOOP.trim()); assert.strictEqual(w.$("ta-uid").value, "com.example.tool"); assert.strictEqual(w.$("ta-keep").value, "");
  assert.ok(w.$("lists-unsaved").hidden && !tab.c.has("unsaved"));

  // a change is shown, and a reload keeps it while the other fields follow the files
  loop.value += "\n/it's/new\nKRISUSFS_EOF"; w.listsChanged();
  assert.ok(!w.$("lists-unsaved").hidden && !w.$("btn-lists-revert").hidden && tab.c.has("unsaved") && loop.c.has("unsaved") && tab.a["aria-label"]);
  fs.writeFileSync(file("custom_sus_map"), "# m\n/data/adb/modules/demo/a.so\n"); await w.load();
  assert.ok(/new/.test(loop.value)); assert.strictEqual(w.$("ta-map").value, "# m\n/data/adb/modules/demo/a.so"); assert.ok(!w.$("lists-unsaved").hidden);

  // a failed write keeps the change and says so
  fail = true; w.saveLists(); await tick(); fail = false;
  assert.deepStrictEqual(toasts.pop(), ["save_err", true]); assert.ok(/new/.test(loop.value) && !w.$("lists-unsaved").hidden); assert.strictEqual(read("custom_sus_path_loop"), LOOP);

  // saved: comments stand where they stood, only the changed file is written
  writes = 0; w.saveLists(); await tick();
  assert.strictEqual(read("custom_sus_path_loop"), LOOP + "/its/new\n"); assert.strictEqual(writes, 1); assert.strictEqual(read("custom_uid_filter"), "com.example.tool");
  assert.deepStrictEqual(toasts.pop(), ["reboot_apply", false]); assert.ok(w.$("lists-unsaved").hidden && !tab.c.has("unsaved") && !loop.c.has("unsaved") && !tab.a["aria-label"]);
  // the mark that ends the text may not come out of a line with quotes: the rest would run as commands
  loop.value = "/a\n  # it's indented\nKRISUSFS_'EOF\ntouch " + T + "/pwned\n$(touch " + T + "/pwned)\nKRISUSFS_EOF '"; w.saveLists(); await tick();
  assert.ok(!fs.existsSync(path.join(T, "pwned")), "a line was run as a command");
  assert.strictEqual(read("custom_sus_path_loop"), "/a\n  # it's indented\ntouch " + T + "/pwned\n$(touch " + T + "/pwned)\n"); assert.ok(w.$("lists-unsaved").hidden);
  // no room for the new text: the old file stays whole
  const dir = file("custom_sus_path_loop") + ".new", was = read("custom_sus_path_loop"); fs.mkdirSync(dir); loop.value = "/b"; w.saveLists(); await tick(); fs.rmSync(dir, { recursive: true, force: true });
  assert.deepStrictEqual(toasts.pop(), ["save_err", true]); assert.strictEqual(read("custom_sus_path_loop"), was);
  loop.value = ""; w.saveLists(); await tick(); assert.strictEqual(read("custom_sus_path_loop"), ""); assert.ok(!fs.existsSync(dir));
  // bytes that are not UTF-8 do not turn the list into "binary file matches"
  fs.writeFileSync(file("custom_sus_map"), Buffer.from("/data/a\n/data/\xff\0b\n", "latin1")); await w.load(); assert.ok(/^\/data\/a\n/.test(w.$("ta-map").value));
  w.$("ta-keep").value = "/sdcard/x"; w.listsChanged(); w.listsRevert(); assert.strictEqual(w.$("ta-keep").value, ""); assert.ok(w.$("lists-unsaved").hidden);
  w.$("in-uname-r").value = "6.1"; w.stored("in-uname-r", ""); assert.strictEqual(w.$("in-uname-r").value, "6.1"); w.saveUname(); await tick(); assert.ok(!w.$("in-uname-r").c.has("unsaved"));
  w.$("in-uname-r").value = " default "; w.saveUname(); await tick(); assert.ok(!w.$("in-uname-r").c.has("unsaved")); assert.strictEqual(w.$("in-uname-r").value, "");
  fs.rmSync(T, { recursive: true });

  // strings: one set of keys for 15 languages, every one the page asks for among them
  vm.runInContext(cut("var I = {", "var lang = ") + cut("var TOGGLES = {", "// Settings a running system"), w);
  const need = new Set(Object.keys(w.I.ru)), langs = Object.keys(w.I); assert.strictEqual(langs.length, 15);
  for (const m of html.matchAll(/data-(?:i18n|mark)="([^"]+)"/g)) need.add(m[1]);
  for (const m of src.matchAll(/\bt\("([a-z0-9_]+)"\)/g)) need.add(m[1]);
  [].concat(w.TOGGLES.core, w.TOGGLES.props, w.TOGGLES.adv).forEach((k) => ["t_", "s_"].forEach((p) => need.add(k.replace("cfg_", p))));
  for (const l of langs) for (const k of need) {
    const v = w.I[l][k]; assert.ok(typeof v === "string" && v, l + " has no " + k);
    if (l !== "ru" && l !== "uk") assert.ok(!/[а-яё]/i.test(v), l + " " + k + " is Russian");
  }
  for (const k of ["diag_run", "diag_copy", "diag_save", "tab_diag", "diag_sum_ok", "unsaved", "b_revert"]) for (const l of langs) if (l !== "en") assert.notStrictEqual(w.I[l][k], w.I.en[k], l + " " + k + " is English");
  console.log("PASS webui lists: comments and unsaved changes kept, failed writes told, " + need.size + " strings in 15 languages");
})().catch((e) => { console.error(e); process.exit(1); });
