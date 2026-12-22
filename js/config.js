import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

/**
 * 1. SUPABASE CONFIGURATION (Database + Admin Auth)
 * Get these from: Supabase Dashboard -> Project Settings -> API
 */
export const SUPABASE_URL = "https://lncpeiwjoowbircrncbp.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_e3-LQc3bSqihfS_PYbcWEQ_lT9v55Uq";

/**
 * 2. AUTHORIZED ADMIN CREDENTIALS MAPPING
 * Admin signs in with username "him_1319", which maps to ADMIN_EMAIL in Supabase Auth.
 * Create this user in Supabase Dashboard -> Authentication -> Users.
 */
export const ADMIN_USERNAME = "him_1319";
export const ADMIN_EMAIL = "him_1319@promptvault.local";

/**
 * 3. IMAGEKIT CONFIGURATION (Photo Upload + Photo URL)
 * Get publicKey & urlEndpoint from: ImageKit Dashboard -> Developer Options
 * authEndpoint points to the Supabase Edge Function that signs ImageKit uploads.
 */
export const IMAGEKIT_CONFIG = {
  publicKey: "public_/nvt1HWO1ukDLhbTZGmD0qUBnmk=",
  urlEndpoint: "https://ik.imagekit.io/omgk5rgcv",
  authEndpoint: "https://lncpeiwjoowbircrncbp.supabase.co/functions/v1/imagekit-auth"
};

export function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_URL) &&
    SUPABASE_URL !== "YOUR_SUPABASE_URL" &&
    Boolean(SUPABASE_ANON_KEY) &&
    SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY"
  );
}

export function isImageKitConfigured() {
  return (
    Boolean(IMAGEKIT_CONFIG.publicKey) &&
    IMAGEKIT_CONFIG.publicKey !== "YOUR_IMAGEKIT_PUBLIC_KEY" &&
    Boolean(IMAGEKIT_CONFIG.urlEndpoint) &&
    !IMAGEKIT_CONFIG.urlEndpoint.includes("YOUR_IMAGEKIT_ID") &&
    Boolean(IMAGEKIT_CONFIG.authEndpoint) &&
    !IMAGEKIT_CONFIG.authEndpoint.includes("YOUR_SUPABASE_URL")
  );
}

export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
