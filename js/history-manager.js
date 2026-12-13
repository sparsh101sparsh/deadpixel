import { addSession, clearSessions, deleteSession, listSessions, readSession } from "./storage.js";
import { byId } from "./utilities.js";

export function createHistory(snapshot, restore) {
  const list = byId("history-list");
  const status = byId("history-state");
  const clear = byId("clear-history");
  const save = byId("save-comparison");
  const saveState = byId("save-state");
  let busy = false;
  let saving = false;
  let ready = false;
  let count = 0;

  function syncSave() {
    save.disabled = !ready || saving;
  }

  save.addEventListener("click", async () => {
    const current = snapshot();
    if (!current || saving) return;
    const { files, ...metadata } = current;
    const keep = byId("keep-images").checked;
    saving = true;
    syncSave();
    saveState.textContent = "Saving…";
    try {
      await addSession({ ...metadata, date: Date.now(), files: keep ? files : null });
      saveState.textContent = keep ? "Saved with the original images." : "Saved comparison details.";
    } catch {
      saveState.textContent = "Couldn't save. Check browser storage access or free some space.";
    } finally {
      saving = false;
      syncSave();
      if (!byId("history").hidden) refresh();
    }
  });

  async function paint() {
    const records = await listSessions();
    records.sort((a, b) => b.date - a.date || b.id - a.id);
    count = records.length;
    list.replaceChildren();
    status.textContent = count ? count + (count === 1 ? " saved comparison" : " saved comparisons") : "No saved comparisons.";
    for (const record of records) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = record.names.join(" ↔ ");
      const details = document.createElement("p");
      details.textContent = new Date(record.date).toLocaleString() + " · " + record.mode + " / " + record.alignment
        + " · " + record.width + " × " + record.height + " · Threshold " + record.stats.threshold
        + " · " + record.stats.changedShare.toFixed(2) + "% changed";
      const hint = document.createElement("p");
      hint.textContent = record.files ? "Original images available locally." : "Details only. Upload both originals to compare them again.";
      const tools = document.createElement("div");
      tools.className = "controls";
      const open = document.createElement("button");
      open.type = "button";
      open.textContent = "Reopen";
      open.disabled = !record.files;
      open.addEventListener("click", () => run(async () => {
        const target = await readSession(record.id);
        if (!target?.files) throw new Error("The original images are unavailable.");
        if (!byId("history").hidden) await restore(target);
      }));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => run(async () => { await deleteSession(record.id); await paint(); }));
      tools.append(open, remove);
      item.append(title, details, hint, tools);
      list.append(item);
    }
  }

  async function run(task) {
    if (busy) return;
    busy = true;
    clear.disabled = true;
    list.inert = true;
    status.textContent = "Working…";
    try {
      await task();
    } catch (error) {
      status.textContent = "History action failed. " + error.message;
    } finally {
      busy = false;
      list.inert = false;
      clear.disabled = !count;
    }
  }

  function refresh() { return run(paint); }

  clear.addEventListener("click", () => {
    if (confirm("Delete every saved comparison and its stored images?")) {
      run(async () => { await clearSessions(); await paint(); });
    }
  });

  return {
    refresh,
    setReady(value) {
      ready = value;
      if (!ready) saveState.textContent = "";
      syncSave();
    },
  };
}
