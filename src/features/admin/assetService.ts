import { Platform } from "react-native";
import { z } from "zod";
import { supabase } from "@/lib/supabase";

const uploadFileSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["image/jpeg", "image/png", "image/webp"]),
  size: z.number().int().positive().max(5 * 1024 * 1024, "Images must be 5 MB or smaller."),
});
type AssetBucket = "menu-images" | "restaurant-assets";

export function chooseAdminImage(onSelect: (file: File) => void) {
  if (Platform.OS !== "web" || typeof document === "undefined") throw new Error("Choose images from the responsive web admin.");
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = "image/jpeg,image/png,image/webp";
  picker.onchange = () => { const file = picker.files?.[0]; if (file) onSelect(file); };
  picker.click();
}

export async function uploadAdminImage(input: { file: File; bucket: AssetBucket; folder: string }) {
  const parsed = uploadFileSchema.safeParse(input.file);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "Choose a JPEG, PNG or WebP image under 5 MB.");
  const filename = safeFilename(parsed.data.name);
  const path = `${input.folder}/${Date.now().toString(36)}-${filename}`;
  const { error } = await supabase.storage.from(input.bucket).upload(path, input.file, {
    contentType: parsed.data.type, cacheControl: "3600", upsert: false,
  });
  if (error) throw new Error("Could not upload this image. Check your admin access and file type.");
  return path;
}

function safeFilename(value: string) {
  const safe = value.toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "");
  return safe || "image";
}
