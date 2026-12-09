import { sameField } from "./cafeLocation.js";
import { fields, validateChanges } from "./onboardingContract.js";
import {
  fields as experienceFields,
  validateChanges as validateExperience,
} from "./experienceContract.js";
import {
  loadAnonymous,
  saveAnonymous,
  anonymousStorage,
  meaningfulDraft,
} from "./anonymousDraft.js";
const pick = (value, names) =>
  Object.fromEntries(names.map((k) => [k, value[k]]));
const conflict = () => {
  throw Object.assign(Error("adoption_conflict"), {
    code: "adoption_conflict",
  });
};
function compatible(current, base, desired, names) {
  for (const key of names)
    if (!sameField(current[key], base[key]) && !sameField(current[key], desired[key])) conflict();
}
export async function adoptAnonymous({
  owner,
  draftApi,
  experienceApi,
  commercialApi,
  storage = anonymousStorage,
  write = (fn) => fn(),
}) {
  let local = await loadAnonymous(storage);
  if (!local) return { adopted: false };
  if (local.adoption && local.adoption.owner !== owner)
    return { conflict: "different_owner" };
  // Purchase lookup always precedes any draft creation or write.
  if ((await commercialApi.current()).purchaseId)
    return { conflict: "purchase" };
  let draft;
  try {
    draft = await draftApi.current();
  } catch (e) {
    if (e.code !== "not_found") throw e;
    draft = await write(() => draftApi.create());
  }
  let snapshot;
  try {
    snapshot = await experienceApi.get(draft.id);
  } catch (e) {
    if (e.code !== "not_found") throw e;
    snapshot = await write(() => experienceApi.create(draft.id));
  }
  if (!local.adoption) {
    if (meaningfulDraft(draft, snapshot.experience))
      return { conflict: "draft" };
    local = await saveAnonymous(
      {
        ...local,
        adoption: {
          owner,
          draftId: draft.id,
          uploadKey: crypto.randomUUID(),
          baseDraft: pick(draft, fields),
          baseExperience: pick(snapshot.experience, experienceFields),
          assetId: null,
        },
      },
      storage,
    );
  }
  const binding = local.adoption;
  if (binding.draftId !== draft.id) return { conflict: "draft" };
  const desired = validateChanges({
    ...local.draft,
    resumeStep:
      { customer: "branding", save: "review" }[local.step] || local.step,
  });
  const exp = validateExperience(local.experience);
  if (Object.keys(desired.errors).length || Object.keys(exp.errors).length)
    throw Object.assign(Error("validation_error"), {
      code: "validation_error",
    });
  compatible(draft, binding.baseDraft, desired.normalized, fields);
  const patch = Object.fromEntries(
    fields
      .filter((k) => !sameField(draft[k], desired.normalized[k]))
      .map((k) => [k, desired.normalized[k]]),
  );
  if (Object.keys(patch).length)
    draft = await write(() => draftApi.patch(draft.id, draft.revision, patch));
  snapshot = await experienceApi.get(draft.id);
  const desiredExperience = { ...exp.normalized, logoAssetId: binding.assetId };
  compatible(
    snapshot.experience,
    binding.baseExperience,
    desiredExperience,
    experienceFields,
  );
  if (local.logo && !binding.assetId) {
    // Persist the idempotency key before uploading. Uncertain outcomes replay this key.
    const asset = await write(() =>
      experienceApi.upload(draft.id, local.logo, binding.uploadKey),
    );
    local = await saveAnonymous(
      { ...local, adoption: { ...binding, assetId: asset.id } },
      storage,
    );
    desiredExperience.logoAssetId = asset.id;
  }
  snapshot = await experienceApi.get(draft.id);
  compatible(
    snapshot.experience,
    binding.baseExperience,
    desiredExperience,
    experienceFields,
  );
  const changes = Object.fromEntries(
    experienceFields
      .filter((k) => snapshot.experience[k] !== desiredExperience[k])
      .map((k) => [k, desiredExperience[k]]),
  );
  if (Object.keys(changes).length)
    snapshot = await write(() =>
      experienceApi.patch(draft.id, snapshot.experience.revision, changes),
    );
  // Re-read both authoritative documents before discarding the temporary setup.
  const final = await experienceApi.get(draft.id);
  if (
    !fields.every((k) => sameField(final.draft[k], desired.normalized[k])) ||
    !experienceFields.every((k) => final.experience[k] === desiredExperience[k])
  )
    conflict();
  if (local.logo) await experienceApi.readAsset(draft.id, final.selectedAsset);
  await storage.clear(local.id, local.revision);
  return {
    adopted: true,
    draftId: draft.id,
    step: desired.normalized.resumeStep,
  };
}
