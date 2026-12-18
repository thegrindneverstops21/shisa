import { supabase } from "@/lib/supabase";
import { z } from "zod";

export type ProfileValues = {
  name: string;
  surname: string;
  contact_number: string;
  delivery_address: string;
};

export type SavedAddress = { id: string; label: string; line: string; is_default: boolean };

const savedAddressSchema = z.object({ id: z.string().uuid(), label: z.string(), line: z.string(), is_default: z.boolean() });
export const savedAddressInputSchema = z.object({ label: z.string().trim().min(1).max(40), line: z.string().trim().min(5).max(240) });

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

export async function getSavedAddresses(): Promise<SavedAddress[]> {
  const { data, error } = await supabase.from("addresses").select("id,label,line,is_default").order("is_default", { ascending: false }).order("created_at");
  if (error) throw new Error("Could not load saved addresses.");
  return savedAddressSchema.array().parse(data || []);
}

export async function addSavedAddress(label: string, line: string) {
  const parsed = savedAddressInputSchema.safeParse({ label, line });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "Check the saved address.");
  const { error } = await supabase.from("addresses").insert({ ...parsed.data, is_default: false });
  if (error) throw new Error("Could not save this address.");
}

export async function deleteSavedAddress(addressId: string) {
  const { error } = await supabase.from("addresses").delete().eq("id", addressId);
  if (error) throw new Error("Could not remove this address.");
}
