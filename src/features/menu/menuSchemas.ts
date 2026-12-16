import { z } from "zod";

const categorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
});

export const menuItemRowSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().default(""),
  ingredients: z.array(z.string()).default([]),
  price_cents: z.number().int().nonnegative(),
  image_path: z.string().nullable().optional(),
  is_available: z.boolean(),
  is_featured: z.boolean().default(false),
  category_id: z.string().uuid().nullable(),
  categories: z.union([categorySchema, z.array(categorySchema)]).nullable().optional(),
});

export const customizationOptionRowSchema = z.object({
  id: z.string().uuid(),
  group_id: z.string().uuid(),
  name: z.string().min(1),
  price_cents: z.number().int().nonnegative(),
  is_available: z.boolean(),
  sort_order: z.number().int(),
});

export const customizationGroupRowSchema = z.object({
  id: z.string().uuid(),
  menu_item_id: z.string().uuid(),
  name: z.string().min(1),
  kind: z.string(),
  is_required: z.boolean(),
  min_selections: z.number().int().nonnegative(),
  max_selections: z.number().int().nonnegative(),
  sort_order: z.number().int(),
  customization_options: z.array(customizationOptionRowSchema).nullable(),
});

export const optionDependencyRowSchema = z.object({
  option_id: z.string().uuid(),
  depends_on_option_id: z.string().uuid(),
});
