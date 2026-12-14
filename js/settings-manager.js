import { byId, clamp, PIXEL_LIMIT } from "./utilities.js";

const KEY = "deadpixel-preferences";
const DEFAULTS = {
  threshold: 12, minimum: 4, color: "#f15b49", heat: 100, opacity: 50,
  alignment: "original", sync: true,
};
const LIMITS = {
  threshold: [0, 255], minimum: [1, PIXEL_LIMIT], heat: [25, 200], opacity: [0, 100],
};

export function normalizePreferences(input) {
  const settings = { ...DEFAULTS };
  for (const [key, range] of Object.entries(LIMITS)) {
    if (Number.isFinite(input?.[key])) settings[key] = clamp(Math.round(input[key]), ...range);
  }
  if (typeof input?.color === "string" && /^#[0-9a-f]{6}$/i.test(input.color)) settings.color = input.color;
  if (["original", "fit", "resize"].includes(input?.alignment)) settings.alignment = input.alignment;
  if (typeof input?.sync === "boolean") settings.sync = input.sync;
  return settings;
}

export function bindSettings(onApply) {
  const form = byId("settings-form");
  const status = byId("settings-state");
  const controls = Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, byId(key)]));

  function read(fields) {
    return normalizePreferences({
      threshold: fields.threshold.valueAsNumber,
      minimum: fields.minimum.valueAsNumber,
      color: fields.color.value,
      heat: fields.heat.valueAsNumber,
      opacity: fields.opacity.valueAsNumber,
      alignment: fields.alignment.value,
      sync: fields.sync.checked,
    });
  }

  function write(fields, values) {
    for (const [key, value] of Object.entries(values)) {
      if (key === "sync") fields[key].checked = value;
      else fields[key].value = value;
    }
  }

  const refresh = () => write(form.elements, read(controls));

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(read(controls)));
      status.textContent = "Settings saved in this browser.";
    } catch {
      status.textContent = "Settings are active for this page. Local storage is unavailable.";
    }
  }

  function apply(values) {
    const before = read(controls);
    const changed = new Set(Object.keys(values).filter(key => values[key] !== before[key]));
    write(controls, values);
    write(form.elements, values);
    onApply(changed);
    persist();
  }

  try {
    write(controls, normalizePreferences(JSON.parse(localStorage.getItem(KEY))));
  } catch {
    status.textContent = "Using defaults. Local settings could not be read.";
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    apply(read(form.elements));
  });
  byId("reset-settings").addEventListener("click", () => apply(DEFAULTS));
  for (const control of Object.values(controls)) control.addEventListener("change", persist);

  return { refresh, persist };
}
