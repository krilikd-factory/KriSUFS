// The root bridge of the WebUI (webroot/kernelsu.js) against a manager with spawn(), one whose
// spawn() is broken and one without it. The shell is real: node tests/webui_bridge.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), cp = require("child_process"), assert = require("assert");
const SRC = fs.readFileSync(path.join(__dirname, "..", "webroot", "kernelsu.js"), "utf8");

function page(mode) {
  const w = { setTimeout, clearTimeout, console, log: [] };
  w.window = w;
  w.ksu = {
    exec(cmd, o, cb) { w.log.push("exec"); const r = cp.spawnSync("sh", ["-c", cmd], { encoding: "utf8" });
      w[cb](r.status, r.stdout.replace(/\n$/, ""), r.stderr); },
  };
  if (mode !== "none") w.ksu.spawn = function (cmd, args, o, cb) {
    if (mode === "throws") throw new Error("no spawn");
    w.log.push("spawn");
    if (mode === "silent") return;
    const c = cp.spawn("sh", ["-c", cmd]); let left = "";
    c.stdout.setEncoding("utf8"); c.stderr.setEncoding("utf8");
    c.stdout.on("data", (d) => { const l = (left + d).split("\n"); left = l.pop(); l.forEach((x) => w[cb] && w[cb].stdout.emit("data", x)); });
    c.stderr.on("data", (d) => d.replace(/\n$/, "").split("\n").forEach((x) => w[cb] && w[cb].stderr.emit("data", x)));
    if (mode === "early") setTimeout(() => w[cb] && w[cb].emit("exit", 0), 0);
    else c.on("close", (rc) => w[cb] && w[cb].emit("exit", rc));
  };
  vm.createContext(w); vm.runInContext(SRC, w);
  w.run = (w.KriSUSFSWebUi || w.NeoZygiskWebUi).exec;
  return w;
}
const same = async (w, cmd, code, out) => { const r = await w.run(cmd); assert.strictEqual(r.code, code, cmd); assert.strictEqual(r.stdout, out, cmd); return r; };

(async () => {
  for (const mode of ["good", "early", "throws", "silent", "none"]) {
    const w = page(mode), t0 = Date.now();
    await same(w, "echo a; echo; echo 'b c'", 0, "a\n\nb c");
    await same(w, "printf tail", 0, "tail");
    await same(w, "true", 0, "");
    await same(w, "seq 1 500", 0, Array.from({ length: 500 }, (_, i) => i + 1).join("\n"));
    await same(w, "echo x; exit 3 # comment", 3, "x");
    assert.match((await same(w, "echo bad >&2; exit 2", 2, "")).stderr, /bad/);
    const used = w.log.filter((x) => x === "exec").length;
    assert.strictEqual(used, mode === "good" || mode === "early" ? 0 : 6, mode);
    assert.ok(Object.keys(w).filter((k) => /_callback_/.test(k)).length <= 1, mode + ": callbacks left");
    console.log("ok", mode, Date.now() - t0 + " ms");
  }
  // The page is free while a command runs, and commands keep their order.
  const w = page("good"); let ticks = 0; const beat = setInterval(() => ticks++, 10);
  const f = path.join(require("os").tmpdir(), "kri_bridge_" + process.pid);
  const a = w.run("sleep 0.4; echo 1 > " + f), b = w.run("cat " + f);
  await a; assert.ok(ticks > 15, "the page was held");
  assert.strictEqual((await b).stdout, "1"); fs.unlinkSync(f);
  // A long command does not hold the ones after it.
  const long = w.run("sleep 4; echo late"); let t = Date.now(); await same(w, "echo next", 0, "next");
  assert.ok(Date.now() - t < 3800); assert.strictEqual((await long).stdout, "late");
  clearInterval(beat); console.log("ok order, long"); process.exit(0);
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
