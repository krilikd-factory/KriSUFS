// Root manager bridge: one exec() for KernelSU and its forks, APatch, MMRL / WebUI X and the
// WebUI apps used with Magisk. They all take exec(cmd, optionsJson, callbackName) and answer in
// one of three ways: through window[callbackName](errno, stdout, stderr) (KernelSU, APatch;
// exec itself returns undefined), with a Promise, or with the result right away (an object, or
// the output as a string). A command is sent once: no answer within 30 s resolves as
// {code: 124, stderr: "timeout"} and a late answer is dropped. Only a bridge whose exec()
// refuses three arguments (it throws, so nothing ran) is asked again with the command alone. A
// harmless "true" tells whether it does: a bridge that takes three arguments may have run the
// command before its error, and then the error is the answer.
let callbackCounter = 0;
let execTakesThree = false;
const EXEC_TIMEOUT_MS = 30000;

function getBridge() {
  return (
    window.ksu ||
    window.kernelsu ||
    window.KernelSU ||
    window.WebUIX ||
    window.apatch ||
    window.mmrl ||
    null
  );
}

function firstDefined() {
  for (let i = 0; i < arguments.length; i += 1) {
    if (arguments[i] !== undefined && arguments[i] !== null) {
      return arguments[i];
    }
  }
}

function normalizeResult(result) {
  if (typeof result === "string") {
    return { code: 0, stdout: result, stderr: "" };
  }
  if (!result) {
    return { code: 1, stdout: "", stderr: "Empty bridge result" };
  }
  return {
    code: firstDefined(result.code, result.errno, 0),
    stdout: firstDefined(result.stdout, result.output, ""),
    stderr: firstDefined(result.stderr, result.error, ""),
  };
}

function callExec(bridge, command, options) {
  return new Promise((resolve, reject) => {
    const name = `exec_callback_${Date.now()}_${callbackCounter++}`;
    let timer;
    const finish = (settle, value) => {
      clearTimeout(timer);
      delete window[name];
      settle(value);
    };
    window[name] = (code, stdout, stderr) => finish(resolve, normalizeResult({ code, stdout, stderr }));
    let result;
    try {
      result = bridge.exec(command, JSON.stringify(options || {}), name);
      execTakesThree = true;
    } catch (error) {
      if (!execTakesThree) {
        const probe = name + "_probe";
        window[probe] = () => {};
        setTimeout(() => { delete window[probe]; }, EXEC_TIMEOUT_MS);
        try {
          bridge.exec("true", "{}", probe);
          execTakesThree = true;
        } catch (_) {}
      }
      if (execTakesThree) {
        finish(reject, error);
        return;
      }
      try {
        result = bridge.exec(command);
      } catch (fallbackError) {
        finish(reject, fallbackError);
        return;
      }
    }
    if (result == null) {
      // (a callback already made during exec() has settled it: no timer then)
      if (window[name]) timer = setTimeout(() => finish(resolve, { code: 124, stdout: "", stderr: "timeout" }), EXEC_TIMEOUT_MS);
    } else {
      Promise.resolve(result).then((value) => finish(resolve, normalizeResult(value)), (error) => finish(reject, error));
    }
  });
}

// KernelSU runs exec() on the page's own thread: until the command ends nothing moves or answers.
// Where the manager has spawn(), commands go through it and the page stays alive. They still start
// in the order they were asked; only one that runs longer than SPAWN_HOLD_MS lets the next one
// start. Lines are joined with \x1f into one piece, and the exit code comes back on a line of its
// own. The first use asks spawn() for a harmless echo: without a right answer exec() is used as
// before. If spawn() fails after that, the command may have run: it ends as an error, is not sent a
// second time, and the commands after it go through exec().
const SPAWN_RC = "@@kri-rc:";
const SPAWN_HOLD_MS = 3000;
const SPAWN_TAIL_MS = 5000;
let spawnReady = null;
let spawnTurn = Promise.resolve();

function spawnWrap(command) {
  return "{ ( " + command + "\n); printf '\\n" + SPAWN_RC + "%s\\n' \"$?\"; } | " +
    "if command -v awk >/dev/null 2>&1; then awk '{ printf \"%s\\037\", $0 } /^" + SPAWN_RC +
    "/ || NR % 64 == 0 { printf \"\\n\"; fflush() } END { printf \"\\n\" }'; else tr '\\n' '\\037'; echo; fi";
}

function spawnParse(raw) {
  const text = raw.split("\x1f").join("\n");
  const at = text.lastIndexOf("\n" + SPAWN_RC);
  const rc = at < 0 ? null : /^(\d+)\n/.exec(text.slice(at + 1 + SPAWN_RC.length));
  return rc && { code: +rc[1], stdout: text.slice(0, at).replace(/\n$/, "") };
}

// Resolves with null when spawn() gave no usable answer.
function callSpawn(bridge, command, limitMs) {
  return new Promise((resolve) => {
    const name = `spawn_callback_${Date.now()}_${callbackCounter++}`;
    const errors = [];
    let raw = "", done = false, exited = false, timer = 0;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (exited) delete window[name]; // else late events land here and nowhere
      resolve(value);
    };
    const check = () => {
      const r = spawnParse(raw);
      // stderr has a pipe of its own: a failed command waits a moment for its text.
      if (!r) return;
      r.stderr = "";
      const end = () => { r.stderr = errors.join("\n"); finish(r); };
      if (r.code === 0 || exited) end(); else setTimeout(end, 200);
    };
    window[name] = {
      stdout: { emit(event, data) { if (event === "data" && !done) { raw += data == null ? "" : String(data); check(); } } },
      stderr: { emit(event, data) { if (event === "data" && !done) errors.push(String(data)); } },
      emit(event) {
        if (event !== "exit" && event !== "error") return;
        exited = true;
        if (done) { delete window[name]; return; }
        check();
        // Some managers report the exit before the last of the output.
        if (!done) { clearTimeout(timer); timer = setTimeout(() => finish(null), SPAWN_TAIL_MS); }
      },
    };
    if (limitMs) timer = setTimeout(() => finish(null), limitMs);
    try {
      bridge.spawn(spawnWrap(command), "[]", "{}", name);
    } catch (error) {
      exited = true;
      finish({ refused: true });
    }
  });
}

function canSpawn(bridge) {
  if (typeof bridge.spawn !== "function") return Promise.resolve(false);
  if (!spawnReady) {
    spawnReady = callSpawn(bridge, "echo kri; echo ok", 2000)
      .then((r) => !!r && r.code === 0 && r.stdout === "kri\nok");
  }
  return spawnReady;
}

function runCommand(bridge, command, options) {
  const run = () => canSpawn(bridge).then((yes) => {
    if (!yes) return callExec(bridge, command, options);
    return callSpawn(bridge, command, 0).then((r) => {
      if (r && !r.refused) return r;
      spawnReady = Promise.resolve(false);
      return { code: 1, stdout: "", stderr: "no exit mark" };
    });
  });
  if (typeof bridge.spawn !== "function") return run();
  const mine = spawnTurn.then(run);
  spawnTurn = Promise.race([mine.catch(() => {}), spawnTurn.then(() => new Promise((next) => setTimeout(next, SPAWN_HOLD_MS)))]);
  return mine;
}

async function exec(command, options) {
  const bridge = getBridge();
  if (!bridge || typeof bridge.exec !== "function") {
    return { code: 127, stdout: "", stderr: "No supported WebUI bridge detected" };
  }
  try {
    return await runCommand(bridge, command, options);
  } catch (error) {
    return { code: 1, stdout: "", stderr: error instanceof Error ? error.message : String(error) };
  }
}

window.KriSUSFSWebUi = {
  exec,
};

window.__ksu_exec = exec;
