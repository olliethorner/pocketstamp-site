// Private Phase 1D-A contract, pinned to backend 19118999c7862d99c14b7ef9cb5e6cd40ad85c27.
import { parseDraftResponse, uuidPattern } from "./onboardingContract.js";
export const defaults = Object.freeze({
  joinBackgroundColor: null,
  joinAccentColor: null,
  joinLogoPresentation: "plain",
  joinHeading: null,
  joinSupportingText: null,
  posterBackgroundColor: null,
  posterAccentColor: null,
  posterHeadlineId: "collect_rewards",
  logoAssetId: null,
});
export const fields = Object.keys(defaults);
export const labels = {
  joinBackgroundColor: "Page background",
  joinAccentColor: "Page accent",
  joinLogoPresentation: "Join logo",
  joinHeading: "Heading",
  joinSupportingText: "Supporting text",
  posterBackgroundColor: "Poster background",
  posterAccentColor: "Poster accent",
  posterHeadlineId: "Poster headline",
  logoAssetId: "Business logo",
};
export const headlines = {
  collect_rewards: ["Collect stamps.", "Enjoy your rewards."],
  loyal_customers: ["Loyal customers", "deserve rewards."],
};
export function normalizeField(field, value) {
  if (!fields.includes(field)) throw new Error("Choose an available setting.");
  if (
    value === null &&
    !["joinLogoPresentation", "posterHeadlineId"].includes(field)
  )
    return null;
  if (typeof value !== "string") throw new Error("Check this setting.");
  if (field.endsWith("Color")) {
    if (!/^#[a-f\d]{6}$/i.test(value))
      throw new Error("Use a six-digit colour, such as #2f6df6.");
    return value.toLowerCase();
  }
  if (field === "logoAssetId" && uuidPattern.test(value))
    return value.toLowerCase();
  if (field === "joinLogoPresentation" && ["plain", "tile"].includes(value))
    return value;
  if (field === "posterHeadlineId" && Object.hasOwn(headlines, value))
    return value;
  if (["joinHeading", "joinSupportingText"].includes(field)) {
    const limit = field === "joinHeading" ? 72 : 160;
    // eslint-disable-next-line no-control-regex -- Exact backend text prohibition.
    if (/[\u0000-\u001f\u007f-\u009f<>]/u.test(value) || !value.isWellFormed())
      throw new Error("Use plain text without markup or line breaks.");
    const text = value.normalize("NFC").trim();
    if (text.length && text.length <= limit) return text;
    throw new Error(`Use 1–${limit} characters, or clear this field.`);
  }
  throw new Error("Choose an available setting.");
}
export function validateChanges(changes) {
  const normalized = {},
    errors = {};
  for (const [key, value] of Object.entries(changes)) {
    try {
      normalized[key] = normalizeField(key, value);
    } catch (e) {
      errors[fields.includes(key) ? key : "form"] = e.message;
    }
  }
  return { normalized, errors };
}
export function makePatch(revision, changes) {
  const { normalized, errors } = validateChanges(changes);
  if (
    !Number.isInteger(revision) ||
    revision < 1 ||
    revision > 2147483647 ||
    !Object.keys(normalized).length ||
    Object.keys(errors).length
  )
    throw new Error("validation_error");
  const body = JSON.stringify({
    expectedRevision: revision,
    changes: normalized,
  });
  if (new TextEncoder().encode(body).length > 8192)
    throw new Error("validation_error");
  return body;
}
export function parseAsset(asset) {
  if (
    !asset ||
    !uuidPattern.test(asset.id) ||
    !/^[a-f\d]{64}$/.test(asset.sha256) ||
    asset.processorVersion !== 1 ||
    !Number.isInteger(asset.bytes) ||
    asset.bytes < 1 ||
    asset.bytes > 4194304 ||
    !["width", "height"].every(
      (k) => Number.isInteger(asset[k]) && asset[k] > 0 && asset[k] <= 1200,
    )
  )
    throw new Error("malformed_response");
  return Object.freeze(
    Object.fromEntries(
      ["id", "sha256", "bytes", "width", "height", "processorVersion"].map(
        (k) => [k, asset[k]],
      ),
    ),
  );
}
export function parseSnapshot(body) {
  const draft = parseDraftResponse(body),
    e = body.experience,
    s = body.snapshot;
  if (
    !e ||
    e.draftId !== draft.id ||
    e.schemaVersion !== 1 ||
    e.joinRendererVersion !== "ordinary_join_v1" ||
    e.posterTemplateVersion !== "cafe_counter_v1" ||
    !Number.isInteger(e.revision) ||
    e.revision < 1 ||
    e.revision > 2147483647 ||
    !["createdAt", "updatedAt"].every(
      (k) => typeof e[k] === "string" && Number.isFinite(Date.parse(e[k])),
    )
  )
    throw new Error("malformed_response");
  for (const field of fields)
    if (
      !Object.hasOwn(e, field) ||
      normalizeField(field, e[field]) !== e[field]
    )
      throw new Error("malformed_response");
  const asset =
    body.selectedAsset === null ? null : parseAsset(body.selectedAsset);
  // Validate the binding; never manufacture a ready result from local fields.
  if (
    !s ||
    s.draftRevision !== draft.revision ||
    s.experienceRevision !== e.revision ||
    s.selectedAssetId !== e.logoAssetId ||
    s.selectedAssetId !== (asset?.id ?? null) ||
    s.selectedAssetSha256 !== (asset?.sha256 ?? null) ||
    typeof s.experienceReady !== "boolean" ||
    (s.experienceReady && (!asset || draft.state !== "review_ready"))
  )
    throw new Error("malformed_response");
  return Object.freeze({
    draft,
    experience: Object.freeze({ ...e }),
    selectedAsset: asset,
    snapshot: Object.freeze({ ...s }),
  });
}
