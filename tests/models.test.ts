import { describe, it, expect } from "bun:test";
import {
  MAX_DEPRECATION_HOPS,
  modelIdOf,
  modelOptionLabel,
  migrateModelId,
  chatModelsFromCatalog,
} from "../extension/lib/models.js";

/**
 * 0.3.8 — the model-catalog catch-up.
 *
 * Two upstream shapes describe one public id: `/models/available` uses
 * `model_name`, `/models/catalog` uses `value`. The catalog also carries
 * `deprecation_map` (retired id → active successor) and the access tier moved
 * from `fast|capable` to `free|subscribers`. These tests pin the pure helpers
 * that let the pickers survive all of that.
 */

const available = [
  { model_name: "zo:openai/gpt-6-luna", label: "GPT-6 Luna", vendor: "OpenAI", type: "free" },
  { model_name: "zo:anthropic/claude-opus-5-5", label: "Opus 5.5", vendor: "Anthropic", type: "subscribers" },
];

const catalog = {
  models: [
    { value: "zo:openai/gpt-6-luna", label: "GPT-6 Luna", vendor: "OpenAI", type: "free", context_window: 1050000 },
    { value: "zo:openai/nano-banana-2", label: "Nano Banana 2", vendor: "Google", type: "free", media_domain: "image" },
    { value: "zo:xai/grok-tts", label: "Grok TTS", vendor: "xAI", type: "subscribers", media_domain: "speech" },
    { value: "zo:internal/hidden", label: "Hidden", vendor: "Zo", type: "free", hide_from_ui: true },
  ],
  deprecation_map: {
    "zo:openai/gpt-5.6-luna": "zo:openai/gpt-6-luna",
    "zo:openai/gpt-5.5": "zo:openai/gpt-5.6-sol",
    "zo:openai/gpt-5.6-sol": "zo:openai/gpt-6-sol",
  },
};

describe("modelIdOf", () => {
  it("reads model_name from /models/available entries", () => {
    expect(modelIdOf(available[0])).toBe("zo:openai/gpt-6-luna");
  });

  it("reads value from catalog entries", () => {
    expect(modelIdOf(catalog.models[0])).toBe("zo:openai/gpt-6-luna");
  });

  it("trims and tolerates junk", () => {
    expect(modelIdOf({ model_name: "  zo:x/y  " })).toBe("zo:x/y");
    expect(modelIdOf(null)).toBe("");
    expect(modelIdOf({})).toBe("");
    expect(modelIdOf({ model_name: 42 })).toBe("");
  });
});

describe("modelOptionLabel", () => {
  it("marks free models", () => {
    expect(modelOptionLabel(available[0])).toBe("GPT-6 Luna — Free");
  });

  it("marks subscribers models as Premium", () => {
    expect(modelOptionLabel(available[1])).toBe("Opus 5.5 — Premium");
  });

  it("adds BYOK when the entry says so", () => {
    expect(modelOptionLabel({ model_name: "byok:x", label: "Mine", type: "free", is_byok: true }))
      .toBe("Mine — Free · BYOK");
  });

  it("falls back to the id and never renders a dangling dash", () => {
    expect(modelOptionLabel({ model_name: "zo:x/y" })).toBe("zo:x/y");
    expect(modelOptionLabel({})).toBe("");
  });
});

describe("migrateModelId", () => {
  it("leaves a live selection alone", () => {
    expect(migrateModelId("zo:openai/gpt-6-luna", available, catalog.deprecation_map))
      .toEqual({ model: "zo:openai/gpt-6-luna", migrated: false, from: "zo:openai/gpt-6-luna" });
  });

  it("follows a retired id one hop to a live successor", () => {
    expect(migrateModelId("zo:openai/gpt-5.6-luna", available, catalog.deprecation_map))
      .toEqual({ model: "zo:openai/gpt-6-luna", migrated: true, from: "zo:openai/gpt-5.6-luna" });
  });

  it("follows a deprecation chain to a live model", () => {
    const models = [{ model_name: "zo:openai/gpt-6-sol" }];
    expect(migrateModelId("zo:openai/gpt-5.5", models, catalog.deprecation_map))
      .toEqual({ model: "zo:openai/gpt-6-sol", migrated: true, from: "zo:openai/gpt-5.5" });
  });

  it("keeps an unknown id with no successor (the API error is honest)", () => {
    expect(migrateModelId("zo:gone/forever", available, catalog.deprecation_map))
      .toEqual({ model: "zo:gone/forever", migrated: false, from: "zo:gone/forever" });
  });

  it("does not migrate into a model the picker cannot offer", () => {
    const models = [{ model_name: "zo:openai/gpt-6-luna" }];
    expect(migrateModelId("zo:openai/gpt-5.5", models, catalog.deprecation_map).migrated).toBe(false);
  });

  it("survives a deprecation cycle and cap-bounded depth", () => {
    const map: Record<string, string> = {};
    for (let i = 0; i < MAX_DEPRECATION_HOPS + 3; i++) map[`m${i}`] = `m${i + 1}`;
    const models = [{ model_name: `m${MAX_DEPRECATION_HOPS + 5}` }];
    // The successor sits beyond the hop cap — stay put rather than loop.
    expect(migrateModelId("m0", models, map).migrated).toBe(false);
    expect(migrateModelId("m0", [{ model_name: "m2" }], map).model).toBe("m2");
  });

  it("returns an empty selection unchanged", () => {
    expect(migrateModelId("", available, catalog.deprecation_map))
      .toEqual({ model: "", migrated: false, from: "" });
    expect(migrateModelId(undefined, available, null).migrated).toBe(false);
  });
});

describe("chatModelsFromCatalog", () => {
  it("drops media models and UI-hidden variants, keeping chat models", () => {
    const models = chatModelsFromCatalog(catalog);
    expect(models.map((m) => m.model_name)).toEqual(["zo:openai/gpt-6-luna"]);
  });

  it("shapes catalog entries like /models/available entries", () => {
    const [m] = chatModelsFromCatalog(catalog);
    expect(m).toEqual({
      model_name: "zo:openai/gpt-6-luna",
      label: "GPT-6 Luna",
      vendor: "OpenAI",
      type: "free",
      context_window: 1050000,
      is_byok: false,
    });
  });

  it("is inert on junk", () => {
    expect(chatModelsFromCatalog(null)).toEqual([]);
    expect(chatModelsFromCatalog({})).toEqual([]);
    expect(chatModelsFromCatalog({ models: [null, {}] })).toEqual([]);
  });
});
