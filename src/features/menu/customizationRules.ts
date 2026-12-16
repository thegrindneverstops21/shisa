import type { CustomizationGroup, CustomizationOption } from "@/lib/types";

export type CustomizationSelection = Record<string, string[]>;

type ToggleResult = {
  selection: CustomizationSelection;
  error: string | null;
};

export function minimumSelections(group: CustomizationGroup) {
  return Math.max(group.min_selections, group.is_required ? 1 : 0);
}

export function validateSelection(
  groups: CustomizationGroup[],
  selection: CustomizationSelection,
) {
  for (const group of groups) {
    const count = selection[group.id]?.length || 0;
    const minimum = minimumSelections(group);
    if (count < minimum) {
      return `Choose at least ${minimum} option${minimum === 1 ? "" : "s"} for ${group.name}.`;
    }
    if (count > group.max_selections) {
      return `Choose no more than ${group.max_selections} options for ${group.name}.`;
    }
  }
  return null;
}

export function toggleOption(
  groups: CustomizationGroup[],
  selection: CustomizationSelection,
  optionId: string,
): ToggleResult {
  const group = groups.find((candidate) =>
    candidate.options.some((option) => option.id === optionId),
  );
  const option = group?.options.find((candidate) => candidate.id === optionId);
  if (!group || !option)
    return { selection, error: "This option is unavailable." };
  if ((selection[group.id] || []).includes(option.id)) {
    return {
      selection: removeWithDependents(groups, selection, [option.id]),
      error: null,
    };
  }
  const current = selection[group.id] || [];
  if (group.max_selections < 1) {
    return {
      selection,
      error: `No options can be selected for ${group.name}.`,
    };
  }
  if (group.max_selections > 1 && current.length >= group.max_selections) {
    return {
      selection,
      error: `Choose no more than ${group.max_selections} options for ${group.name}.`,
    };
  }
  const base =
    group.max_selections === 1
      ? removeWithDependents(groups, selection, current)
      : selection;
  const missing = missingDependency(groups, base, option);
  if (missing) return { selection, error: `Choose ${missing} first.` };
  return {
    selection: { ...base, [group.id]: [...(base[group.id] || []), option.id] },
    error: null,
  };
}

function missingDependency(
  groups: CustomizationGroup[],
  selection: CustomizationSelection,
  option: CustomizationOption,
) {
  const selectedIds = new Set(Object.values(selection).flat());
  const missingId = (option.depends_on_option_ids || []).find(
    (id) => !selectedIds.has(id),
  );
  if (!missingId) return null;
  return (
    groups
      .flatMap((group) => group.options)
      .find((candidate) => candidate.id === missingId)?.name ||
    "the required option"
  );
}

function removeWithDependents(
  groups: CustomizationGroup[],
  selection: CustomizationSelection,
  removedIds: string[],
) {
  const removed = new Set(removedIds);
  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      for (const option of group.options) {
        const selected = (selection[group.id] || []).includes(option.id);
        const dependsOnRemoved = (option.depends_on_option_ids || []).some(
          (id) => removed.has(id),
        );
        if (selected && dependsOnRemoved && !removed.has(option.id)) {
          removed.add(option.id);
          changed = true;
        }
      }
    }
  }
  return Object.fromEntries(
    groups.map((group) => [
      group.id,
      (selection[group.id] || []).filter((id) => !removed.has(id)),
    ]),
  );
}
