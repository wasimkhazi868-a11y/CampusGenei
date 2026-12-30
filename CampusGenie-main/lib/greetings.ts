import type { AppLanguage, Persona } from "./types";

export type GreetingKind = "greeting" | "thanks";
export type KolkataDayPeriod = "morning" | "afternoon" | "evening";

/**
 * Phrases sorted longest-first so multi-word greetings/thanks match cleanly
 * before shorter single-word ones.
 */
const GREETING_PHRASES: readonly string[] = [
  "good morning",
  "good afternoon",
  "good evening",
  "good day",
  "good night",
  "namaskaram",
  "namaskara",
  "namaskar",
  "namaste",
  "pranam",
  "greetings",
  "hello",
  "helo",
  "hey",
  "heyy",
  "heyyy",
  "hi",
  "hii",
  "hiii",
  "hola",
  "yo",
  "sup",
  "gm",
  "gn",
  // Hindi / Marathi
  "शुभ प्रभात",
  "शुभ दोपहर",
  "शुभ संध्याकाळ",
  "शुभ संध्या",
  "शुभ रात्री",
  "शुभ रात्रि",
  "शुभ सकाळ",
  "शुभ दुपार",
  "सुप्रभात",
  "नमस्कार",
  "नमस्ते",
  "प्रणाम",
  "हॅलो",
  "हैलो",
  "हेलो",
  "हाय",
  // Kannada
  "ಶುಭ ಮಧ್ಯಾಹ್ನ",
  "ಶುಭ ಸಂಜೆ",
  "ಶುಭ ರಾತ್ರಿ",
  "ಶುಭೋದಯ",
  "ನಮಸ್ಕಾರ",
  "ನಮಸ್ತೆ",
  "ಹಲೋ",
  "ಹಾಯ್",
];

const THANKS_PHRASES: readonly string[] = [
  "thank you so much",
  "thank you very much",
  "thanks a lot",
  "thanks so much",
  "many thanks",
  "much appreciated",
  "appreciate it",
  "thank you",
  "thankyou",
  "thanks",
  "tysm",
  "thx",
  "ty",
  // Hindi / Marathi
  "मनःपूर्वक धन्यवाद",
  "खूप धन्यवाद",
  "बहुत धन्यवाद",
  "आपका धन्यवाद",
  "धन्यवाद",
  "शुक्रिया",
  "आभार",
  "थँक्यू",
  "थैंक्स",
  // Kannada
  "ತುಂಬಾ ಧನ್ಯವಾದಗಳು",
  "ಧನ್ಯವಾದಗಳು",
  "ಧನ್ಯವಾದ",
  "ಥ್ಯಾಂಕ್ ಯೂ",
  "ಥ್ಯಾಂಕ್ಸ್",
];

const ALLOWED_VOCATIVES: readonly string[] = [
  "campus genie",
  "campusgenie",
  "genie",
  "assistant",
  "bot",
  "there",
  "everyone",
  "team",
  "all",
  "friend",
  "friends",
  "sir",
  "madam",
  "maam",
  "ji",
  // Hindi / Marathi / Kannada
  "कैंपस जीनी",
  "कैंपसजीनी",
  "कॅम्पस जीनी",
  "कॅम्पसजीनी",
  "जी",
  "सर",
  "मैडम",
  "मॅडम",
  "ಕ್ಯಾಂಪಸ್ ಜೀನಿ",
  "ಕ್ಯಾಂಪಸ್ಜೀನಿ",
  "ಸರ್",
  "ಮೇಡಂ",
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildPhraseRegex(phrases: readonly string[]): RegExp {
  const sorted = [...phrases].sort((a, b) => b.length - a.length);
  return new RegExp(`(?:^|\\s)(?:${sorted.map(escapeRegExp).join("|")})(?=\\s|$)`, "gu");
}

const GREETING_REGEX = buildPhraseRegex(GREETING_PHRASES);
const THANKS_REGEX = buildPhraseRegex(THANKS_PHRASES);
const VOCATIVE_REGEX = buildPhraseRegex(ALLOWED_VOCATIVES);

function normalizeForGreetingCheck(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ma'am|ma’am/g, "maam")
    // Normalize repeated trailing letters in casual English greetings ("hiiii", "heyyy", "hellooo")
    .replace(/\b(hi|hey|hello|helo)\1*\b/g, "$1")
    .replace(/\bhi{2,}\b/g, "hi")
    .replace(/\bhey{2,}\b/g, "hey")
    .replace(/\bhello{2,}\b/g, "hello")
    // Strip punctuation, symbols, and emojis while preserving Unicode letters/marks/numbers
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Returns "greeting" or "thanks" ONLY when the entire message consists of
 * greeting/thanks phrases (plus optional vocatives like "CampusGenie").
 * Any real question attached (e.g. "Hi, what is the fee?") returns null.
 */
export function detectGreetingOrThanks(rawText: string): GreetingKind | null {
  if (!rawText || rawText.length > 120) return null;

  const normalized = normalizeForGreetingCheck(rawText);
  if (!normalized) return null;

  let hasGreeting = false;
  let hasThanks = false;

  let remainder = ` ${normalized} `;

  // Repeatedly strip matched phrases from boundaries until stable
  for (let i = 0; i < 6; i += 1) {
    const before = remainder;

    remainder = remainder.replace(GREETING_REGEX, () => {
      hasGreeting = true;
      return " ";
    });
    remainder = remainder.replace(THANKS_REGEX, () => {
      hasThanks = true;
      return " ";
    });
    remainder = remainder.replace(VOCATIVE_REGEX, " ");
    remainder = remainder.replace(/\s+/g, " ");

    if (remainder === before) break;
  }

  if (remainder.trim().length > 0) {
    return null;
  }

  if (hasGreeting && !hasThanks) return "greeting";
  if (hasThanks && !hasGreeting) return "thanks";
  if (hasGreeting && hasThanks) return "thanks";
  return null;
}

export function getKolkataDayPeriod(now: Date = new Date()): KolkataDayPeriod {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const parsed = Number.parseInt(hourStr, 10);
  const hour = Number.isFinite(parsed) ? parsed % 24 : 12;

  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  return "evening";
}

const PERSONA_LABELS: Record<AppLanguage, Record<Persona, string>> = {
  en: { student: "Student", faculty: "Faculty" },
  hi: { student: "विद्यार्थी", faculty: "फैकल्टी" },
  mr: { student: "विद्यार्थी", faculty: "प्राध्यापक" },
  kn: { student: "ವಿದ್ಯಾರ್ಥಿ", faculty: "ಅಧ್ಯಾಪಕರು" },
};

const PERIOD_GREETINGS: Record<AppLanguage, Record<KolkataDayPeriod, string>> = {
  en: {
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
  },
  hi: {
    morning: "सुप्रभात",
    afternoon: "शुभ दोपहर",
    evening: "शुभ संध्या",
  },
  mr: {
    morning: "शुभ सकाळ",
    afternoon: "शुभ दुपार",
    evening: "शुभ संध्याकाळ",
  },
  kn: {
    morning: "ಶುಭೋದಯ",
    afternoon: "ಶುಭ ಮಧ್ಯಾಹ್ನ",
    evening: "ಶುಭ ಸಂಜೆ",
  },
};

export function buildGreetingReply(
  kind: GreetingKind,
  persona: Persona,
  language: AppLanguage,
  now: Date = new Date()
): string {
  const roleLabel = PERSONA_LABELS[language][persona];

  if (kind === "thanks") {
    switch (language) {
      case "hi":
        return `आपका स्वागत है, ${roleLabel}! क्या मैं किसी और चीज़ में मदद कर सकता हूँ?`;
      case "mr":
        return `तुमचे स्वागत आहे, ${roleLabel}! मी आणखी कशी मदत करू शकतो?`;
      case "kn":
        return `ನಿಮಗೆ ಸ್ವಾಗತ, ${roleLabel}! ಇನ್ನೂ ಏನಾದರೂ ಸಹಾಯ ಬೇಕೇ?`;
      default:
        return `You're welcome, ${roleLabel}! How else can I help?`;
    }
  }

  const period = getKolkataDayPeriod(now);
  const salutation = PERIOD_GREETINGS[language][period];

  switch (language) {
    case "hi":
      return `${salutation}, ${roleLabel}! मैं आपकी कैसे मदद कर सकता हूँ?`;
    case "mr":
      return `${salutation}, ${roleLabel}! मी तुम्हाला कशी मदत करू शकतो?`;
    case "kn":
      return `${salutation}, ${roleLabel}! ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?`;
    default:
      return `${salutation}, ${roleLabel}! How can I help?`;
  }
}
