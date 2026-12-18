import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const bucket = "menu-images";
const imagesDirectory = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "assets",
  "images",
  "menu",
);
const menuItems = new Map([
  [
    "the-smoky.jpg",
    { id: "20000000-0000-0000-0000-000000000001", name: "The Smoky" },
  ],
  [
    "peri-peri-wings.jpg",
    { id: "20000000-0000-0000-0000-000000000002", name: "Peri-Peri Wings" },
  ],
  [
    "boerewors-roll.jpg",
    { id: "20000000-0000-0000-0000-000000000003", name: "Boerewors Roll" },
  ],
  [
    "flame-fries.jpg",
    { id: "20000000-0000-0000-0000-000000000004", name: "Flame Fries" },
  ],
]);
const mimeTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);
const maxImageSizeBytes = 5 * 1024 * 1024;

function createSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the local environment.",
    );
  }
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

async function ensureBucket(client) {
  const { data, error } = await client.storage.listBuckets();
  if (error) throw error;
  if (data.some((entry) => entry.name === bucket)) return;
  const { error: createError } = await client.storage.createBucket(bucket, {
    public: true,
    fileSizeLimit: maxImageSizeBytes,
    allowedMimeTypes: [...new Set(mimeTypes.values())],
  });
  if (createError) throw createError;
}

async function seedImage(client, filename) {
  const menuItem = menuItems.get(filename);
  if (!menuItem) return;
  const extension = path.extname(filename).toLowerCase();
  const mimeType = mimeTypes.get(extension);
  if (!mimeType) return;
  const imagePath = filename;
  const image = await readFile(path.join(imagesDirectory, filename));
  const { error: uploadError } = await client.storage
    .from(bucket)
    .upload(imagePath, image, {
      contentType: mimeType,
      upsert: true,
    });
  if (uploadError) throw uploadError;
  const { data, error: updateError } = await client
    .from("menu_items")
    .update({ image_path: imagePath })
    .eq("id", menuItem.id)
    .select("id");
  if (updateError) throw updateError;
  if (data?.length !== 1)
    throw new Error(`Menu item not found: ${menuItem.name}`);
  console.log(`Seeded ${menuItem.name}`);
}

async function main() {
  const client = createSupabaseClient();
  await ensureBucket(client);
  const files = await readdir(imagesDirectory);
  const knownFiles = files.filter((filename) => menuItems.has(filename));
  if (knownFiles.length !== menuItems.size) {
    const missing = [...menuItems.keys()].filter(
      (filename) => !files.includes(filename),
    );
    throw new Error(`Missing menu image files: ${missing.join(", ")}`);
  }
  for (const filename of knownFiles) await seedImage(client, filename);
}

function errorMessage(error) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return "Could not seed menu images.";
}

main().catch((error) => {
  console.error(errorMessage(error));
  process.exitCode = 1;
});
