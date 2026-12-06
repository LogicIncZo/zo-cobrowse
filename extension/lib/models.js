// Zo Co-browse — model selection (pure; no chrome.* or DOM deps).
//
// Two upstream shapes describe the same public model id:
//   GET /models/available  → { model_name, label, vendor, type, priority, … }
//   GET /models/catalog    → { value, label, slug, vendor, vendor_slug, type,
//                             context_window, supports_images, hide_from_ui,
//                             media_domain, reasoning, … }
// `/models/available` is auth-scoped (BYOK included) and chat-only; the
// catalog is public and also lists image/video/speech models. 0.3.8: the
// catalog entries are `value`-keyed and the access tier moved from
// `fast|capable` to `free|subscribers`.
//
// Retired models are not errors any more — the catalog publishes
// `deprecation_map` (retired id → active successor), so a saved selection is
// followed forward instead of failing the turn with "Unknown model".

export const MAX_DEPRECATION_HOPS = 5;

/** The public id of a model entry, whichever endpoint produced it. */
export function modelIdOf(entry) {
  const id = entry && (entry.model_name || entry.value);
  return typeof id === 'string' ? id.trim() : '';
}

/** Picker label: `Label — Free`, `Label — Premium`, plus BYOK when it applies. */
export function modelOptionLabel(entry) {
  const label = String((entry && entry.label) || modelIdOf(entry) || '');
  const tier = entry && entry.type === 'free' ? 'Free'
    : entry && entry.type === 'subscribers' ? 'Premium'
      : '';
  const byok = entry && entry.is_byok ? 'BYOK' : '';
  const suffix = [tier, byok].filter(Boolean).join(' · ');
  return suffix ? `${label} — ${suffix}` : label;
}

/** Follow a saved model id forward through `deprecation_map`.
 *  Returns the id to use. `migrated` is true only when the id actually moved
 *  to a model the picker offers — an unknown id with no successor stays put
 *  (the turn surfaces the API's own error instead of silently switching).
 *  @returns {{ model: string, migrated: boolean, from: string }} */
export function migrateModelId(savedModel, models, deprecationMap) {
  const saved = typeof savedModel === 'string' ? savedModel.trim() : '';
  const from = saved;
  const present = new Set((Array.isArray(models) ? models : []).map(modelIdOf).filter(Boolean));
  if (!saved || present.has(saved)) return { model: saved, migrated: false, from };

  const map = deprecationMap && typeof deprecationMap === 'object' ? deprecationMap : {};
  const seen = new Set([saved]);
  let id = saved;
  for (let hop = 0; hop < MAX_DEPRECATION_HOPS; hop++) {
    const next = typeof map[id] === 'string' ? map[id].trim() : '';
    if (!next || seen.has(next)) break;
    seen.add(next);
    id = next;
    if (present.has(id)) return { model: id, migrated: true, from };
  }
  return { model: saved, migrated: false, from };
}

/** Chat models from a `/models/catalog` document, shaped like
 *  `/models/available` entries so one renderer serves both. Media models
 *  (image/video/speech/transcription) and UI-hidden variants are dropped —
 *  they cannot answer a co-browse turn. */
export function chatModelsFromCatalog(catalog) {
  const models = catalog && Array.isArray(catalog.models) ? catalog.models : [];
  return models
    .filter((m) => m && !m.media_domain && !m.hide_from_ui)
    .map((m) => ({
      model_name: m.value,
      label: m.label,
      vendor: m.vendor,
      type: m.type,
      context_window: m.context_window ?? null,
      is_byok: false,
    }))
    .filter((m) => m.model_name);
}
