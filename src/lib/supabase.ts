import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupportedStorage } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const isSupabaseConfigured = Boolean(url && key);
const memoryStorage = new Map<string, string>();
const ssrStorage: SupportedStorage = {
  getItem: async (key) => memoryStorage.get(key) ?? null,
  setItem: async (key, value) => { memoryStorage.set(key, value); },
  removeItem: async (key) => { memoryStorage.delete(key); },
};
const storage: SupportedStorage =
  typeof window === "undefined" ? ssrStorage : AsyncStorage;
function makeClient() {
  if (!url || !key) throw new Error("Supabase configuration is missing.");
  return createClient(url, key, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

let client: ReturnType<typeof makeClient> | undefined;
export const supabase = new Proxy({} as ReturnType<typeof makeClient>, {
  get(_target, property) {
    client ||= makeClient();
    const value: unknown = Reflect.get(client, property);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
