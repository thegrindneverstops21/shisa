import { supabase } from "@/lib/supabase";
import { z } from "zod";

export type ProfileValues = {
  name: string;
  surname: string;
  contact_number: string;
  delivery_address: string;
};

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your first name.").max(80),
  surname: z.string().trim().min(1, "Enter your surname.").max(80),
  contact_number: z.string().trim().max(32, "Contact number is too long."),
  delivery_address: z.string().trim().max(240, "Address is too long."),
});

const emptyProfile: ProfileValues = {
  name: "",
  surname: "",
  contact_number: "",
  delivery_address: "",
};

export async function getProfile(userId: string): Promise<ProfileValues> {
  const { data, error } = await supabase
    .from("profiles")
    .select("name,surname,contact_number,delivery_address")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return emptyProfile;
  return {
    name: data.name || "",
    surname: data.surname || "",
    contact_number: data.contact_number || "",
    delivery_address: data.delivery_address || "",
  };
}

export async function saveProfile(userId: string, profile: ProfileValues) {
  const { error } = await supabase.from("profiles").upsert(
    { id: userId, ...profile },
    { onConflict: "id" },
  );
  if (error) throw error;
}
