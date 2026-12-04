// Set EXPO_PUBLIC_GEOAPIFY_API_KEY in .env.local (see .env.example). It is built into
// the app, so it is not secret. Expo only replaces this exact dotted form.
export const mapKey = process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY?.trim() ?? '';
