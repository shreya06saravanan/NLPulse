export const LANGUAGES = [
  { label: "English", code: "en-IN", short: "EN" },
  { label: "ಕನ್ನಡ", code: "kn-IN", short: "KN" },
  { label: "हिन्दी", code: "hi-IN", short: "HI" },
  { label: "తెలుగు", code: "te-IN", short: "TE" },
  { label: "தமிழ்", code: "ta-IN", short: "TA" },
  { label: "മലയാളം", code: "ml-IN", short: "ML" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];
export const languageLabel = (code: string) => LANGUAGES.find((language) => language.code === code)?.label ?? "English";
