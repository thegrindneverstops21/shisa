export type Category = {
  id: string;
  name: string;
  slug: string;
};

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  ingredients: string[];
  price_cents: number;
  image_path: string | null;
  is_available: boolean;
  is_featured: boolean;
  category_id: string | null;
  category?: Category | null;
};

export type CartLine = {
  key: string;
  item: MenuItem;
  quantity: number;
  optionIds: string[];
  options: CustomizationOption[];
  instructions: string;
};

export type CustomizationOption = {
  id: string;
  group_id: string;
  name: string;
  price_cents: number;
  is_available: boolean;
  depends_on_option_ids?: string[];
};

export type CustomizationGroup = {
  id: string;
  menu_item_id: string;
  name: string;
  kind: string;
  is_required: boolean;
  min_selections: number;
  max_selections: number;
  sort_order: number;
  options: CustomizationOption[];
};
