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
  clearInterval(beat); console.log("ok order, long");

  // Commands that leave work behind: the answer does not wait for it, and the work goes on.
  t = Date.now();
  await same(w, `(sleep 1; echo done > ${f}) >/dev/null 2>&1 &`, 0, "");
  assert.ok(Date.now() - t < 900, "waited for background work");
  // Even if it holds the pipe. mawk (Debian) reads a pipe only in whole blocks; Android's awk does not,
  // busybox stands in for it here.
  if (!cp.spawnSync("busybox", ["true"]).error) {
    const bin = fs.mkdtempSync(f + "_bin"), sh = process.env.PATH;
    fs.writeFileSync(path.join(bin, "awk"), '#!/bin/sh\nexec busybox awk "$@"\n', { mode: 0o755 });
    process.env.PATH = bin + ":" + sh; t = Date.now();
    await same(w, `sh -c 'sleep 2 & echo path'`, 0, "path");
    assert.ok(Date.now() - t < 900, "waited for work that holds the pipe");
    process.env.PATH = sh; fs.rmSync(bin, { recursive: true });
  }
  await new Promise((r) => setTimeout(r, 1300));
  assert.strictEqual(fs.readFileSync(f, "utf8"), "done\n"); fs.unlinkSync(f);
  // The list of a full phone, and text that is not ASCII, arrive whole.
  const list = Array.from({ length: 1500 }, (_, i) => "package:com.sample.app" + i).join("\n");
  await same(w, "i=0; while [ $i -lt 1500 ]; do echo package:com.sample.app$i; i=$((i+1)); done; echo 'Отчёт — «готов»'", 0, list + "\nОтчёт — «готов»");
  console.log("ok background work, long output");

  // A command is never run twice, whatever fails and when: spawn() that throws after it has started
  // the command, one whose answer is lost, exec() that throws after it ran the command. Each appends
  // to a file; what comes after goes through exec() and works.
  const runs = () => { try { return fs.readFileSync(f, "utf8").trim().split("\n").length; } catch (_) { return 0; } };
  for (const how of ["spawn throws late", "spawn answer lost", "exec throws late"]) {
    const v = page(how === "exec throws late" ? "none" : "good"), ok = v.ksu.spawn, ex = v.ksu.exec;
    await same(v, "echo first", 0, "first");
    if (how === "exec throws late") v.ksu.exec = (c, o, cb) => { ex(c, o, "gone"); throw new Error("late"); };
    else v.ksu.spawn = (c, a, o, cb) => { ok(c, a, o, "gone"); if (how === "spawn throws late") throw new Error("late"); setTimeout(() => v[cb].emit("exit", 0), 50); };
    v.gone = Object.assign(() => {}, { stdout: { emit() {} }, stderr: { emit() {} }, emit() {} });
    const r = await v.run("echo x >> " + f);
    await new Promise((res) => setTimeout(res, 300));
    assert.ok(r.code !== 0, how + ": reported as done"); assert.strictEqual(runs(), 1, how + ": runs " + runs()); fs.unlinkSync(f);
    v.ksu.exec = ex;
    await same(v, "echo after", 0, "after");
  }
  // The same on the very first command, and a bridge that takes the command only.
  {
    const v = page("none"), ex = v.ksu.exec;
    v.ksu.exec = (c, o, cb) => { const late = /echo x/.test(c); ex(c, o, late ? "gone" : cb); if (late) throw new Error("late"); };
    v.gone = () => {};
    const r = await v.run("echo x >> " + f);
    assert.ok(r.code !== 0); assert.strictEqual(runs(), 1, "first command: runs " + runs()); fs.unlinkSync(f);
    const one = page("none");
    one.ksu.exec = function (c) { if (arguments.length > 1) throw new Error("Method not found"); return cp.spawnSync("sh", ["-c", c], { encoding: "utf8" }).stdout; };
    for (let i = 1; i < 3; i++) { assert.strictEqual((await one.run(`echo x >> ${f}; echo y`)).stdout.trim(), "y"); assert.strictEqual(runs(), i); }
    fs.unlinkSync(f);
  }
  console.log("ok never twice"); process.exit(0);
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
