import type { AppLanguage, DocumentType, FaqCategory, Persona } from "./types";

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = [
  "en",
  "hi",
  "mr",
  "kn",
] as const;

export const LANGUAGE_STORAGE_KEY = "campusgenie_language";

export interface LanguageOption {
  code: AppLanguage;
  nativeLabel: string;
  englishName: string;
  shortCode: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: "en", nativeLabel: "English", englishName: "English", shortCode: "EN" },
  { code: "hi", nativeLabel: "हिन्दी", englishName: "Hindi", shortCode: "HI" },
  { code: "mr", nativeLabel: "मराठी", englishName: "Marathi", shortCode: "MR" },
  { code: "kn", nativeLabel: "ಕನ್ನಡ", englishName: "Kannada", shortCode: "KN" },
] as const;

export function normalizeLanguage(value: unknown): AppLanguage {
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "hi" || lower === "mr" || lower === "kn" || lower === "en") {
      return lower;
    }
  }
  return "en";
}

export function getLanguageOption(lang: AppLanguage): LanguageOption {
  return (
    LANGUAGE_OPTIONS.find((item) => item.code === lang) ?? LANGUAGE_OPTIONS[0]
  );
}

export const UNKNOWN_ANSWERS: Record<AppLanguage, string> = {
  en: "I don't know based on the available campus information.",
  hi: "उपलब्ध कैंपस जानकारी के आधार पर मुझे इसका उत्तर नहीं पता।",
  mr: "उपलब्ध कॅम्पस माहितीच्या आधारे मला याचे उत्तर माहित नाही.",
  kn: "ಲಭ್ಯವಿರುವ ಕ್ಯಾಂಪಸ್ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ನನಗೆ ಇದರ ಉತ್ತರ ತಿಳಿದಿಲ್ಲ.",
};

const UNKNOWN_STEMS = [
  "i don't know based on the available campus information",
  "उपलब्ध कैंपस जानकारी के आधार पर मुझे इसका उत्तर नहीं पता",
  "उपलब्ध कॅम्पस माहितीच्या आधारे मला याचे उत्तर माहित नाही",
  "ಲಭ್ಯವಿರುವ ಕ್ಯಾಂಪಸ್ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ ನನಗೆ ಇದರ ಉತ್ತರ ತಿಳಿದಿಲ್ಲ",
];

export function matchesUnknownAnswer(rawText: string): boolean {
  const normalized = rawText.trim().toLowerCase().replace(/[.।]+$/u, "");
  return UNKNOWN_STEMS.some((stem) => normalized.includes(stem));
}

export const LOCALIZED_SUGGESTIONS: Record<
  AppLanguage,
  Record<Persona, string[]>
> = {
  en: {
    student: [
      "Who is eligible for BCA admission?",
      "Which documents are needed for admission?",
      "What is the BCA fee?",
      "How can I contact the college?",
    ],
    faculty: [
      "Which programme does the college offer?",
      "Which university is the college affiliated with?",
      "How many seats are there?",
      "Where is the college?",
    ],
  },
  hi: {
    student: [
      "BCA प्रवेश के लिए कौन पात्र है?",
      "प्रवेश के लिए कौन से दस्तावेज़ चाहिए?",
      "BCA की फीस कितनी है?",
      "मैं कॉलेज से कैसे संपर्क कर सकता हूँ?",
    ],
    faculty: [
      "कॉलेज कौन सा कार्यक्रम प्रदान करता है?",
      "कॉलेज किस विश्वविद्यालय से संबद्ध है?",
      "कुल कितनी सीटें हैं?",
      "कॉलेज कहाँ स्थित है?",
    ],
  },
  mr: {
    student: [
      "BCA प्रवेशासाठी कोण पात्र आहे?",
      "प्रवेशासाठी कोणती कागदपत्रे लागतात?",
      "BCA ची फी किती आहे?",
      "मी कॉलेजशी कसा संपर्क साधू शकतो?",
    ],
    faculty: [
      "कॉलेज कोणता अभ्यासक्रम देते?",
      "कॉलेज कोणत्या विद्यापीठाशी संलग्न आहे?",
      "एकूण किती जागा आहेत?",
      "कॉलेज कुठे आहे?",
    ],
  },
  kn: {
    student: [
      "BCA ಪ್ರವೇಶಕ್ಕೆ ಯಾರು ಅರ್ಹರು?",
      "ಪ್ರವೇಶಕ್ಕೆ ಯಾವ ದಾಖಲೆಗಳು ಬೇಕಾಗುತ್ತವೆ?",
      "BCA ಶುಲ್ಕ ಎಷ್ಟು?",
      "ಕಾಲೇಜನ್ನು ಹೇಗೆ ಸಂಪರ್ಕಿಸಬಹುದು?",
    ],
    faculty: [
      "ಕಾಲೇಜು ಯಾವ ಕೋರ್ಸ್ ಅನ್ನು ನೀಡುತ್ತದೆ?",
      "ಕಾಲೇಜು ಯಾವ ವಿಶ್ವವಿದ್ಯಾಲಯಕ್ಕೆ ಸಂಯೋಜಿತವಾಗಿದೆ?",
      "ಎಷ್ಟು ಸೀಟುಗಳು ಇವೆ?",
      "ಕಾಲೇಜು ಎಲ್ಲಿದೆ?",
    ],
  },
};

export interface LocalizedFaqText {
  question: string;
  answer: string;
}

export const LOCALIZED_FAQS: Partial<
  Record<AppLanguage, Record<string, LocalizedFaqText>>
> = {
  hi: {
    "faq-fee-2": {
      question: "क्या छात्रवृत्ति या शुल्क रियायत उपलब्ध है?",
      answer:
        "SAMPLE: प्लेसहोल्डर नोट — आधिकारिक दिशानिर्देश अपलोड होने के बाद छात्र लागू सरकारी या संस्थागत छात्रवृत्तियों के बारे में लेखा डेस्क पर पूछताछ कर सकते हैं।",
    },
    "faq-dep-2": {
      question: "BCA कार्यक्रम किन मुख्य क्षेत्रों पर केंद्रित है?",
      answer:
        "SAMPLE: प्लेसहोल्डर विवरण — छह सेमेस्टर में प्रोग्रामिंग फंडामेंटल्स, डेटा स्ट्रक्चर्स, डेटाबेस मैनेजमेंट, वेब डेवलपमेंट, ऑपरेटिंग सिस्टम्स और एक अंतिम प्रोजेक्ट।",
    },
    "faq-aca-1": {
      question: "आंतरिक मूल्यांकन की संरचना कैसी है?",
      answer:
        "SAMPLE: प्लेसहोल्डर नीति में आंतरिक परीक्षाएँ, लैब रिकॉर्ड, असाइनमेंट और उपस्थिति शामिल हैं। अनुमोदित विश्वविद्यालय पाठ्यक्रम में आधिकारिक वेटेज की पुष्टि करें।",
    },
    "faq-aca-2": {
      question: "छात्र सेमेस्टर परीक्षा की समय-सारणी कहाँ देख सकते हैं?",
      answer:
        "SAMPLE: परीक्षा समय-सारणी तय होने पर कैंपस नोटिस बोर्ड पर लगाई जाती है और फैकल्टी समन्वयकों द्वारा साझा की जाती है।",
    },
    "faq-fac-2": {
      question: "क्या छात्र प्रोजेक्ट अभ्यास के लिए लैब का उपयोग कर सकते हैं?",
      answer:
        "SAMPLE: प्लेसहोल्डर नियम — कार्य समय के दौरान लैब प्रभारी की अनुमति से खाली स्लॉट का उपयोग किया जा सकता है, जिसमें प्रति निर्धारित सत्र एक बैच की नमूना क्षमता होती है।",
    },
    "faq-evt-1": {
      question: "कैंपस कैलेंडर में किस प्रकार के कार्यक्रम दिखाई देते हैं?",
      answer:
        "SAMPLE: प्लेसहोल्डर प्रविष्टियों में फ्रेशर्स ओरिएंटेशन, कोडिंग कार्यशालाएँ, अतिथि व्याख्यान और एक वार्षिक कॉलेज टेक इवेंट शामिल हैं।",
    },
    "faq-evt-2": {
      question: "छात्र आगामी कार्यशालाओं के लिए पंजीकरण कैसे करें?",
      answer:
        "SAMPLE: पंजीकरण विवरण प्रत्येक आधिकारिक परिपत्र के साथ घोषित किए जाते हैं।",
    },
  },
  mr: {
    "faq-fee-2": {
      question: "शिष्यवृत्ती किंवा शुल्क सवलत उपलब्ध आहे का?",
      answer:
        "SAMPLE: नमुना नोंद — अधिकृत मार्गदर्शक तत्त्वे अपलोड झाल्यानंतर विद्यार्थी शासकीय किंवा संस्थात्मक शिष्यवृत्तींबाबत लेखा डेस्कवर चौकशी करू शकतात.",
    },
    "faq-dep-2": {
      question: "BCA अभ्यासक्रम कोणत्या मुख्य क्षेत्रांवर लक्ष केंद्रित करतो?",
      answer:
        "SAMPLE: नमुना आढावा — सहा सेमिस्टरमध्ये प्रोग्रामिंग मूलभूत तत्त्वे, डेटा स्ट्रक्चर्स, डेटाबेस मॅनेजमेंट, वेब डेव्हलपमेंट, ऑपरेटिंग सिस्टम्स आणि अंतिम प्रोजेक्ट.",
    },
    "faq-aca-1": {
      question: "अंतर्गत मूल्यमापनाची रचना कशी असते?",
      answer:
        "SAMPLE: नमुना धोरणामध्ये अंतर्गत चाचण्या, लॅब नोंदी, असाइनमेंट्स आणि उपस्थिती यांचा समावेश होतो. मंजूर विद्यापीठ अभ्यासक्रमात अधिकृत गुणांक तपासा.",
    },
    "faq-aca-2": {
      question: "विद्यार्थी सेमिस्टर परीक्षेचे वेळापत्रक कुठे पाहू शकतात?",
      answer:
        "SAMPLE: परीक्षेचे वेळापत्रक निश्चित झाल्यावर कॅम्पस सूचना फलकावर लावले जाते आणि प्राध्यापक समन्वयकांद्वारे शेअर केले जाते.",
    },
    "faq-fac-2": {
      question: "विद्यार्थी प्रोजेक्ट सरावासाठी लॅब वापरू शकतात का?",
      answer:
        "SAMPLE: नमुना नियम — कामाच्या वेळेत लॅब प्रमुखांच्या परवानगीने रिकामे स्लॉट वापरता येतात, ज्यात एका सत्रात एका बॅचची क्षमता असते.",
    },
    "faq-evt-1": {
      question: "कॅम्पस कॅलेंडरमध्ये कोणत्या प्रकारचे कार्यक्रम दिसतात?",
      answer:
        "SAMPLE: नमुना नोंदींमध्ये फ्रेशर्स ओरिएंटेशन, कोडिंग कार्यशाळा, अतिथी व्याख्याने आणि वार्षिक कॉलेज टेक इव्हेंट यांचा समावेश आहे.",
    },
    "faq-evt-2": {
      question: "आगामी कार्यशाळांसाठी विद्यार्थी नोंदणी कशी करू शकतात?",
      answer:
        "SAMPLE: नोंदणीची माहिती प्रत्येक अधिकृत परिपत्रकासोबत जाहीर केली जाते.",
    },
  },
  kn: {
    "faq-fee-2": {
      question: "ವಿದ್ಯಾರ್ಥಿವೇತನ ಅಥವಾ ಶುಲ್ಕ ರಿಯಾಯಿತಿಗಳು ಲಭ್ಯವಿದೆಯೇ?",
      answer:
        "SAMPLE: ಮಾದರಿ ಟಿಪ್ಪಣಿ — ಅಧಿಕೃತ ಮಾರ್ಗಸೂಚಿಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ನಂತರ ವಿದ್ಯಾರ್ಥಿಗಳು ಸರ್ಕಾರಿ ಅಥವಾ ಸಂಸ್ಥೆಯ ವಿದ್ಯಾರ್ಥಿವೇತನಗಳ ಬಗ್ಗೆ ಖಾತೆ ಡೆಸ್ಕ್‌ನಲ್ಲಿ ವಿಚಾರಿಸಬಹುದು.",
    },
    "faq-dep-2": {
      question: "BCA ಪದವಿ ಯಾವ ಮುಖ್ಯ ಕ್ಷೇತ್ರಗಳ ಮೇಲೆ ಕೇಂದ್ರೀಕರಿಸುತ್ತದೆ?",
      answer:
        "SAMPLE: ಮಾದರಿ ಅವಲೋಕನ — ಆರು ಸೆಮಿಸ್ಟರ್‌ಗಳಲ್ಲಿ ಪ್ರೋಗ್ರಾಮಿಂಗ್ ಮೂಲಭೂತ ಅಂಶಗಳು, ಡೇಟಾ ಸ್ಟ್ರಕ್ಚರ್ಸ್, ಡೇಟಾಬೇಸ್ ಮ್ಯಾನೇಜ್‌ಮೆಂಟ್, ವೆಬ್ ಡೆವಲಪ್‌ಮೆಂಟ್, ಆಪರೇಟಿಂಗ್ ಸಿಸ್ಟಮ್ಸ್ ಮತ್ತು ಅಂತಿಮ ಪ್ರಾಜೆಕ್ಟ್.",
    },
    "faq-aca-1": {
      question: "ಆಂತರಿಕ ಮೌಲ್ಯಮಾಪನವನ್ನು ಹೇಗೆ ರಚಿಸಲಾಗಿದೆ?",
      answer:
        "SAMPLE: ಮಾದರಿ ನೀತಿಯು ಆಂತರಿಕ ಪರೀಕ್ಷೆಗಳು, ಲ್ಯಾಬ್ ದಾಖಲೆಗಳು, ಅಸೈನ್‌ಮೆಂಟ್‌ಗಳು ಮತ್ತು ಹಾಜರಾತಿಯನ್ನು ಒಳಗೊಂಡಿದೆ. ಅನುಮೋದಿತ ವಿಶ್ವವಿದ್ಯಾಲಯ ಪಠ್ಯಕ್ರಮದಲ್ಲಿ ಅಧಿಕೃತ ಅಂಕಗಳ ವಿವರವನ್ನು ಪರಿಶೀಲಿಸಿ.",
    },
    "faq-aca-2": {
      question: "ವಿದ್ಯಾರ್ಥಿಗಳು ಸೆಮಿಸ್ಟರ್ ಪರೀಕ್ಷಾ ವೇಳಾಪಟ್ಟಿಯನ್ನು ಎಲ್ಲಿ ನೋಡಬಹುದು?",
      answer:
        "SAMPLE: ಪರೀಕ್ಷಾ ವೇಳಾಪಟ್ಟಿಗಳನ್ನು ಅಂತಿಮಗೊಳಿಸಿದಾಗ ಕ್ಯಾಂಪಸ್ ಸೂಚನಾ ಫಲಕದಲ್ಲಿ ಪ್ರಕಟಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ಅಧ್ಯಾಪಕ ಸಮನ್ವಯಕಾರರಿಂದ ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತದೆ.",
    },
    "faq-fac-2": {
      question: "ಪ್ರಾಜೆಕ್ಟ್ ಅಭ್ಯಾಸಕ್ಕಾಗಿ ವಿದ್ಯಾರ್ಥಿಗಳು ಲ್ಯಾಬ್ ಬಳಸಬಹುದೇ?",
      answer:
        "SAMPLE: ಮಾದರಿ ನಿಯಮ — ಕೆಲಸದ ಅವಧಿಯಲ್ಲಿ ಲ್ಯಾಬ್ ಉಸ್ತುವಾರಿಗಳ ಅನುಮತಿಯೊಂದಿಗೆ ಖಾಲಿ ಸ್ಲಾಟ್‌ಗಳನ್ನು ಬಳಸಬಹುದು; ಪ್ರತಿ ಅವಧಿಗೆ ಒಂದು ಬ್ಯಾಚ್ ಸಾಮರ್ಥ್ಯವಿರುತ್ತದೆ.",
    },
    "faq-evt-1": {
      question: "ಕ್ಯಾಂಪಸ್ ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ ಯಾವ ರೀತಿಯ ಕಾರ್ಯಕ್ರಮಗಳು ಕಾಣಿಸುತ್ತವೆ?",
      answer:
        "SAMPLE: ಮಾದರಿ ನಮೂದುಗಳಲ್ಲಿ ಫ್ರೆಶರ್ಸ್ ಓರಿಯಂಟೇಶನ್, ಕೋಡಿಂಗ್ ಕಾರ್ಯಾಗಾರಗಳು, ಅತಿಥಿ ಉಪನ್ಯಾಸಗಳು ಮತ್ತು ವಾರ್ಷಿಕ ಕಾಲೇಜು ಟೆಕ್ ಕಾರ್ಯಕ್ರಮ ಸೇರಿವೆ.",
    },
    "faq-evt-2": {
      question: "ಮುಂಬರುವ ಕಾರ್ಯಾಗಾರಗಳಿಗೆ ವಿದ್ಯಾರ್ಥಿಗಳು ಹೇಗೆ ನೋಂದಾಯಿಸಿಕೊಳ್ಳಬೇಕು?",
      answer:
        "SAMPLE: ನೋಂದಣಿ ವಿವರಗಳನ್ನು ಪ್ರತಿ ಅಧಿಕೃತ ಸುತ್ತೋಲೆಯೊಂದಿಗೆ ಪ್ರಕಟಿಸಲಾಗುತ್ತದೆ.",
    },
  },
};

export interface UiDictionary {
  nav: {
    workspace: string;
    chat: string;
    chatDesc: string;
    planner: string;
    plannerDesc: string;
    faq: string;
    faqDesc: string;
    admin: string;
    adminDesc: string;
    newChat: string;
    openMenu: string;
    closeMenu: string;
    signedIn: string;
    logOut: string;
    loggingOut: string;
    signIn: string;
    checkingSession: string;
    signInPrompt: string;
    languageLabel: string;
    stageBadge: string;
    stageNote: string;
    recentChats: string;
    today: string;
    yesterday: string;
    older: string;
    noChatsYet: string;
    loadingChats: string;
    chatsLoadError: string;
    retryLoadChats: string;
    renameChat: string;
    deleteChat: string;
    confirmDeleteChat: string;
    confirmBtn: string;
    cancelBtn: string;
    saveBtn: string;
    chatTitlePlaceholder: string;
    chatActionFailed: string;
    untitledChat: string;
  };
  authModal: {
    demoBadge: string;
    titlePrefix: string;
    titleAccent: string;
    description: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    submit: string;
    submitting: string;
    closeLabel: string;
    missingFields: string;
    networkError: string;
    defaultInvalidError: string;
    sessionExpired: string;
  };
  authGate: {
    titlePrefix: string;
    chatAccent: string;
    plannerAccent: string;
    chatDesc: string;
    plannerDesc: string;
    signInBtn: string;
    browseFaqBtn: string;
  };
  chat: {
    personaLabel: string;
    student: string;
    faculty: string;
    toneNote: string;
    heroTag: string;
    heroTitlePrefix: string;
    heroTitleAccent: string;
    heroTitleSuffix: string;
    heroSubtitleStudent: string;
    heroSubtitleFaculty: string;
    loadingHistory: string;
    searchingThinking: string;
    historyLoadError: string;
    historyLoadFallback: string;
    retry: string;
    dismiss: string;
    inputAriaLabel: string;
    inputPlaceholder: string;
    inputWaiting: string;
    send: string;
    sendTitle: string;
    sendHint: string;
    typeToEnable: string;
    waitingHint: string;
    overLimitHint: string;
    charactersLabel: string;
    you: string;
    assistant: string;
    typing: string;
    noSource: string;
    requestFailed: string;
    retryHint: string;
    sourcesTitle: string;
    pageLabel: string;
    sampleTag: string;
    docTypes: Record<DocumentType, string>;
    faqCategories: Record<FaqCategory, string>;
    streamOpenError: string;
    streamInterruptedError: string;
    streamDroppedError: string;
    timeoutError: string;
    busyError: string;
    genericError: string;
    anonymousUnansweredNote: string;
    todayAtAGlanceTitle: string;
    nextEventLabel: string;
    todaysStudyLabel: string;
    addToCalendar: string;
    upcomingEventsLabel: string;
  };
  planner: {
    badge: string;
    titlePrefix: string;
    titleAccent: string;
    description: string;
    subjectsTitle: string;
    subjectsHint: string;
    addSubject: string;
    subjectNum: string;
    subjectPlaceholder: string;
    examDateLabel: string;
    remove: string;
    hoursLabel: string;
    hoursHint: string;
    daysOffLabel: string;
    daysOffHint: string;
    allDaysOffError: string;
    generateBtn: string;
    generatingBtn: string;
    tryAgainBtn: string;
    privacyNote: string;
    timeoutError: string;
    networkError: string;
    genericError: string;
    timetableHeading: string;
    timetableSubPrefix: string;
    timetableSubSuffix: string;
    totalLabel: string;
    hrsUnit: string;
    sessionSingular: string;
    sessionPlural: string;
    dayOffBadge: string;
    restDayText: string;
    noSessionsText: string;
    confidenceLabel: string;
    confidenceLowHint: string;
    confidenceHighHint: string;
    confidenceScale: Record<"1" | "2" | "3" | "4" | "5", string>;
    weakTopicsLabel: string;
    weakTopicsPlaceholder: string;
    preferredTimeLabel: string;
    preferredTimes: {
      morning: string;
      afternoon: string;
      evening: string;
      night: string;
      flexible: string;
    };
    maxSessionLabel: string;
    maxSessionUnit: string;
    busyHoursTitle: string;
    busyHoursHint: string;
    addBusyBtn: string;
    presetCollegeBtn: string;
    presetWorkBtn: string;
    busyLabelPlaceholder: string;
    busyFromLabel: string;
    busyToLabel: string;
    noBusyBlocks: string;
    rationaleHeading: string;
    syllabusUsedTag: string;
    generalFocusTag: string;
    missedBoostTag: string;
    quizBoostTag: string;
    tabPlan: string;
    tabQuiz: string;
    quizSubjectBtn: string;
    studyBadge: string;
    revisionBadge: string;
    breakLabel: string;
    doneBtn: string;
    missedBtn: string;
    resetStatusBtn: string;
    statusDoneLabel: string;
    statusMissedLabel: string;
    doneCountLabel: string;
    missedCountLabel: string;
    pendingCountLabel: string;
    regenFromLabel: string;
    regenBtn: string;
    regeneratingBtn: string;
    regenHint: string;
    savedLocalNote: string;
    clearSavedBtn: string;
    days: Record<
      "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday",
      string
    >;
    daysShort: Record<
      "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday",
      string
    >;
  };
  quiz: {
    badge: string;
    title: string;
    subtitle: string;
    subjectLabel: string;
    plannerSubjectsLabel: string;
    customSubjectPlaceholder: string;
    startBtn: string;
    startingBtn: string;
    retryBtn: string;
    groundedNote: string;
    questionLabel: string;
    answeredProgress: string;
    submitBtn: string;
    submittingBtn: string;
    unansweredWarning: string;
    scoreLabel: string;
    perfectScoreNote: string;
    weakTopicsHeading: string;
    noWeakTopicsNote: string;
    updatePlanBtn: string;
    updatingPlanBtn: string;
    planUpdatedBanner: string;
    retakeBtn: string;
    newQuizBtn: string;
    yourAnswerLabel: string;
    correctAnswerLabel: string;
    correctBadge: string;
    incorrectBadge: string;
    explanationLabel: string;
    recentResultsTitle: string;
    clearResultsBtn: string;
    savedLocalNote: string;
    timeoutError: string;
    networkError: string;
    genericError: string;
    submitError: string;
  };
  faq: {
    sampleBadge: string;
    titlePrefix: string;
    titleAccent: string;
    subtitle: string;
    tabsAriaLabel: string;
    sourceLabel: string;
    emptyCategory: string;
  };
}

export const UI_MESSAGES: Record<AppLanguage, UiDictionary> = {
  en: {
    nav: {
      workspace: "Workspace",
      chat: "Chat",
      chatDesc: "Ask campus questions",
      planner: "Study Planner",
      plannerDesc: "Weekly exam timetable",
      faq: "FAQ",
      faqDesc: "Browse by category",
      admin: "Admin",
      adminDesc: "Upload PDFs & FAQs",
      newChat: "New chat",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      signedIn: "Signed in",
      logOut: "Log out",
      loggingOut: "Logging out…",
      signIn: "Sign in",
      checkingSession: "Checking your session…",
      signInPrompt: "Sign in to access CampusGenie chat and the study planner.",
      languageLabel: "Language",
      stageBadge: "Stage 5",
      stageNote: "Vector search over FAQs and uploaded PDFs with page citations.",
      recentChats: "Recent chats",
      today: "Today",
      yesterday: "Yesterday",
      older: "Older",
      noChatsYet: "No saved chats yet.",
      loadingChats: "Loading chats…",
      chatsLoadError: "Could not load chat list.",
      retryLoadChats: "Retry",
      renameChat: "Rename",
      deleteChat: "Delete",
      confirmDeleteChat: "Delete this chat?",
      confirmBtn: "Delete",
      cancelBtn: "Cancel",
      saveBtn: "Save",
      chatTitlePlaceholder: "Conversation title",
      chatActionFailed: "Could not update chat. Try again.",
      untitledChat: "New chat",
    },
    authModal: {
      demoBadge: "Demo account",
      titlePrefix: "Sign in to",
      titleAccent: "continue.",
      description:
        "Enter the demo email and password to unlock CampusGenie chat and the weekly study planner.",
      emailLabel: "Email",
      emailPlaceholder: "you@example.com",
      passwordLabel: "Password",
      passwordPlaceholder: "Enter password",
      showPassword: "Show password",
      hidePassword: "Hide password",
      submit: "Sign in",
      submitting: "Signing in…",
      closeLabel: "Close sign-in modal",
      missingFields: "Please enter both your email and password.",
      networkError:
        "Could not reach the server to sign in. Please check your connection and try again.",
      defaultInvalidError:
        "Wrong email or password. Please double-check and try again.",
      sessionExpired: "Your session expired. Please sign in to continue.",
    },
    authGate: {
      titlePrefix: "Sign in to open",
      chatAccent: "CampusGenie chat.",
      plannerAccent: "the study planner.",
      chatDesc:
        "Ask campus questions, get live events, and search uploaded PDFs once signed in with the demo account.",
      plannerDesc:
        "Generate and validate your personalized weekly exam timetable once signed in with the demo account.",
      signInBtn: "Sign in",
      browseFaqBtn: "Browse public FAQs",
    },
    chat: {
      personaLabel: "Response style",
      student: "Student",
      faculty: "Faculty",
      toneNote: "Changes tone and suggestions only — not access control.",
      heroTag: "Campus assistant",
      heroTitlePrefix: "Ask",
      heroTitleAccent: "CampusGenie",
      heroTitleSuffix: "about your college.",
      heroSubtitleStudent:
        "Get quick answers on admissions, labs, academics, and campus life—saved to your private browser session.",
      heroSubtitleFaculty:
        "Review department notes, schedules, and facility info in a formal faculty tone.",
      loadingHistory: "Loading your saved chat history…",
      searchingThinking: "Searching & thinking…",
      historyLoadError:
        "Could not load saved chat history right now. You can still ask questions.",
      historyLoadFallback:
        "Could not load saved chat history right now. You can still chat normally.",
      retry: "Retry",
      dismiss: "Dismiss",
      inputAriaLabel: "Ask CampusGenie a question",
      inputPlaceholder: "Ask about admissions, labs, academics, or events...",
      inputWaiting: "Waiting for response...",
      send: "Send",
      sendTitle: "Send question",
      sendHint: "Enter to send · Shift + Enter for new line",
      typeToEnable: "Type a question to enable Send",
      waitingHint: "Waiting for a reply…",
      overLimitHint: "Shorten your message to 500 characters or fewer.",
      charactersLabel: "characters",
      you: "You",
      assistant: "Assistant",
      typing: "Typing…",
      noSource: "No matching source found",
      requestFailed: "Request failed",
      retryHint: "Click Retry to ask again.",
      sourcesTitle: "Sources",
      pageLabel: "Page",
      sampleTag: "Sample",
      docTypes: {
        handbook: "Handbook",
        syllabus: "Syllabus",
        events: "Events",
      },
      faqCategories: {
        Admissions: "Admissions",
        Fees: "Fees",
        Departments: "Departments",
        Academics: "Academics",
        Facilities: "Facilities",
        Events: "Events",
        Contact: "Contact",
      },
      streamOpenError: "The reply stream could not be opened. Please click Retry.",
      streamInterruptedError:
        "The answer stream was interrupted before finishing. Please click Retry.",
      streamDroppedError:
        "The connection dropped before the answer finished. Please click Retry.",
      timeoutError:
        "The request timed out before the answer finished. Please click Retry.",
      busyError:
        "The assistant is busy right now. Please wait a few seconds and click Retry.",
      genericError:
        "Something went wrong while getting your answer. Please click Retry.",
      anonymousUnansweredNote:
        "Unanswered questions may be saved anonymously to help college staff improve answers.",
      todayAtAGlanceTitle: "Today at a glance",
      nextEventLabel: "Next upcoming event",
      todaysStudyLabel: "Today's study session",
      addToCalendar: "Add to calendar",
      upcomingEventsLabel: "Upcoming events",
    },
    planner: {
      badge: "Study Planner",
      titlePrefix: "Build your weekly",
      titleAccent: "study plan.",
      description:
        "Share your subjects, confidence, weak topics, college or work hours, preferred study time, and longest session. Weak and upcoming exam subjects get priority with breaks, revision, and syllabus-grounded topics.",
      subjectsTitle: "Subjects, confidence & weak topics",
      subjectsHint: "Up to 10 subjects · max 60 characters per name",
      addSubject: "+ Add subject",
      subjectNum: "Subject",
      subjectPlaceholder: "e.g., Data Structures",
      examDateLabel: "Exam date",
      remove: "Remove",
      hoursLabel: "Available hours / day",
      hoursHint: "Between 0.5 and 12 hours.",
      daysOffLabel: "Days off",
      daysOffHint:
        "Selected days have zero study sessions. Keep at least 1 day active.",
      allDaysOffError:
        "Leave at least one study day active (cannot mark all 7 days off).",
      generateBtn: "Generate timetable",
      generatingBtn: "Generating timetable…",
      tryAgainBtn: "Try again",
      privacyNote: "Do not enter names, roll numbers, or personal details.",
      timeoutError:
        "Generating your timetable took too long. Please click Try again.",
      networkError:
        "Could not reach the server. Check your connection and click Try again.",
      genericError:
        "Could not generate your study timetable right now. Please click Try again.",
      timetableHeading: "Your weekly study timetable",
      timetableSubPrefix: "No busy-hour overlaps, includes breaks & revision, max",
      timetableSubSuffix: "hrs/day.",
      totalLabel: "Total:",
      hrsUnit: "hrs",
      sessionSingular: "session",
      sessionPlural: "sessions",
      dayOffBadge: "Day off",
      restDayText: "Rest day — no sessions scheduled.",
      noSessionsText: "No sessions scheduled.",
      confidenceLabel: "Confidence (1–5)",
      confidenceLowHint: "1 = Needs most help",
      confidenceHighHint: "5 = Strong",
      confidenceScale: {
        "1": "Very weak",
        "2": "Needs work",
        "3": "Moderate",
        "4": "Good",
        "5": "Strong",
      },
      weakTopicsLabel: "Weak topics (optional)",
      weakTopicsPlaceholder: "e.g., Trees, Recursion, Normalization",
      preferredTimeLabel: "Preferred study time",
      preferredTimes: {
        morning: "Morning",
        afternoon: "Afternoon",
        evening: "Evening",
        night: "Night",
        flexible: "Flexible",
      },
      maxSessionLabel: "Longest session",
      maxSessionUnit: "min",
      busyHoursTitle: "College & work hours (busy)",
      busyHoursHint: "Study sessions will never be scheduled over these times.",
      addBusyBtn: "+ Add busy block",
      presetCollegeBtn: "+ College (Mon–Fri, 9–4)",
      presetWorkBtn: "+ Work (Mon–Fri, 5–8)",
      busyLabelPlaceholder: "e.g., College, Part-time work",
      busyFromLabel: "From",
      busyToLabel: "To",
      noBusyBlocks: "No college or work hours added yet.",
      rationaleHeading: "Why each subject got its time",
      syllabusUsedTag: "Topics from syllabus",
      generalFocusTag: "No syllabus uploaded — general focus",
      missedBoostTag: "Boosted from missed sessions",
      quizBoostTag: "Boosted from quiz weak topics",
      tabPlan: "Study Plan",
      tabQuiz: "Quiz me",
      quizSubjectBtn: "Quiz me",
      studyBadge: "Study",
      revisionBadge: "Revision",
      breakLabel: "min break",
      doneBtn: "Done",
      missedBtn: "Missed",
      resetStatusBtn: "Clear",
      statusDoneLabel: "Done",
      statusMissedLabel: "Missed",
      doneCountLabel: "done",
      missedCountLabel: "missed",
      pendingCountLabel: "pending",
      regenFromLabel: "Regenerate from",
      regenBtn: "Regenerate rest of the week",
      regeneratingBtn: "Regenerating week…",
      regenHint: "Keeps completed sessions and reallocates missed subjects into the remaining days.",
      savedLocalNote: "Saved in this browser",
      clearSavedBtn: "Reset plan",
      days: {
        Monday: "Monday",
        Tuesday: "Tuesday",
        Wednesday: "Wednesday",
        Thursday: "Thursday",
        Friday: "Friday",
        Saturday: "Saturday",
        Sunday: "Sunday",
      },
      daysShort: {
        Monday: "Mon",
        Tuesday: "Tue",
        Wednesday: "Wed",
        Thursday: "Thu",
        Friday: "Fri",
        Saturday: "Sat",
        Sunday: "Sun",
      },
    },
    quiz: {
      badge: "Syllabus Quiz",
      title: "Quiz me on a subject",
      subtitle:
        "Pick a subject from your study plan (or type one) for 5 multiple-choice questions generated strictly from your uploaded syllabus.",
      subjectLabel: "Subject to quiz",
      plannerSubjectsLabel: "From your study plan",
      customSubjectPlaceholder: "Or enter another subject (e.g., Python)",
      startBtn: "Generate 5-question quiz",
      startingBtn: "Creating quiz from syllabus…",
      retryBtn: "Try again",
      groundedNote: "Questions grounded in uploaded syllabus:",
      questionLabel: "Question",
      answeredProgress: "answered",
      submitBtn: "Submit answers",
      submittingBtn: "Checking answers…",
      unansweredWarning: "Select one answer for all 5 questions before submitting.",
      scoreLabel: "Your score",
      perfectScoreNote: "Great job! You answered every question correctly.",
      weakTopicsHeading: "Weak topics from this quiz",
      noWeakTopicsNote: "No weak topics detected from this attempt.",
      updatePlanBtn: "Update my study plan",
      updatingPlanBtn: "Updating study plan…",
      planUpdatedBanner:
        "Study plan updated! Weak topics now get more time while keeping your busy hours and days off.",
      retakeBtn: "New quiz on this subject",
      newQuizBtn: "Pick another subject",
      yourAnswerLabel: "Your answer:",
      correctAnswerLabel: "Correct answer:",
      correctBadge: "Correct",
      incorrectBadge: "Incorrect",
      explanationLabel: "Explanation:",
      recentResultsTitle: "Saved quiz results (this browser)",
      clearResultsBtn: "Clear results",
      savedLocalNote: "Quiz results saved in this browser",
      timeoutError: "Creating the quiz took too long. Please click Try again.",
      networkError: "Could not reach the server. Check your connection and click Try again.",
      genericError: "Could not create the quiz right now. Please click Try again.",
      submitError: "Could not grade your quiz right now. Please click Try again.",
    },
    faq: {
      sampleBadge: "Sample",
      titlePrefix: "Frequently asked",
      titleAccent: "questions.",
      subtitle:
        "Browse placeholder campus answers grouped by category. Real college information will replace every SAMPLE entry before launch.",
      tabsAriaLabel: "FAQ categories",
      sourceLabel: "Source:",
      emptyCategory: "No questions in this category yet.",
    },
  },
  hi: {
    nav: {
      workspace: "कार्यक्षेत्र",
      chat: "चैट",
      chatDesc: "कैंपस प्रश्न पूछें",
      planner: "स्टडी प्लानर",
      plannerDesc: "साप्ताहिक परीक्षा समय-सारणी",
      faq: "सामान्य प्रश्न",
      faqDesc: "श्रेणी के अनुसार देखें",
      admin: "एडमिन",
      adminDesc: "PDF और FAQ अपलोड करें",
      newChat: "नई चैट",
      openMenu: "मेनू खोलें",
      closeMenu: "मेनू बंद करें",
      signedIn: "साइन इन",
      logOut: "लॉग आउट",
      loggingOut: "लॉग आउट हो रहा है…",
      signIn: "साइन इन करें",
      checkingSession: "सत्र की जाँच हो रही है…",
      signInPrompt: "CampusGenie चैट और स्टडी प्लानर के लिए साइन इन करें।",
      languageLabel: "भाषा",
      stageBadge: "चरण 5",
      stageNote: "पेज संदर्भों के साथ FAQ और अपलोड PDF पर वेक्टर खोज।",
      recentChats: "हाल की चैट",
      today: "आज",
      yesterday: "कल",
      older: "पुरानी",
      noChatsYet: "अभी कोई सहेजी गई चैट नहीं है।",
      loadingChats: "चैट लोड हो रही हैं…",
      chatsLoadError: "चैट सूची लोड नहीं हो सकी।",
      retryLoadChats: "पुनः प्रयास करें",
      renameChat: "नाम बदलें",
      deleteChat: "हटाएँ",
      confirmDeleteChat: "क्या यह चैट हटाएँ?",
      confirmBtn: "हटाएँ",
      cancelBtn: "रद्द करें",
      saveBtn: "सहेजें",
      chatTitlePlaceholder: "चैट का शीर्षक",
      chatActionFailed: "चैट अपडेट नहीं हो सकी। फिर प्रयास करें।",
      untitledChat: "नई चैट",
    },
    authModal: {
      demoBadge: "डेमो खाता",
      titlePrefix: "आगे बढ़ने के लिए",
      titleAccent: "साइन इन करें।",
      description:
        "CampusGenie चैट और साप्ताहिक स्टडी प्लानर खोलने के लिए डेमो ईमेल और पासवर्ड दर्ज करें।",
      emailLabel: "ईमेल",
      emailPlaceholder: "you@example.com",
      passwordLabel: "पासवर्ड",
      passwordPlaceholder: "पासवर्ड दर्ज करें",
      showPassword: "पासवर्ड दिखाएँ",
      hidePassword: "पासवर्ड छिपाएँ",
      submit: "साइन इन करें",
      submitting: "साइन इन हो रहा है…",
      closeLabel: "साइन-इन विंडो बंद करें",
      missingFields: "कृपया ईमेल और पासवर्ड दोनों दर्ज करें।",
      networkError:
        "साइन इन करने के लिए सर्वर से संपर्क नहीं हो सका। कृपया कनेक्शन जाँचें और फिर प्रयास करें।",
      defaultInvalidError:
        "गलत ईमेल या पासवर्ड। कृपया दोबारा जाँचें और प्रयास करें।",
      sessionExpired: "आपका सत्र समाप्त हो गया है। जारी रखने के लिए फिर साइन इन करें।",
    },
    authGate: {
      titlePrefix: "खोलने के लिए साइन इन करें:",
      chatAccent: "CampusGenie चैट।",
      plannerAccent: "स्टडी प्लानर।",
      chatDesc:
        "डेमो खाते से साइन इन करने के बाद कैंपस प्रश्न पूछें, लाइव कार्यक्रम देखें और अपलोड किए गए PDF खोजें।",
      plannerDesc:
        "डेमो खाते से साइन इन करने के बाद अपनी साप्ताहिक परीक्षा अध्ययन समय-सारणी बनाएँ।",
      signInBtn: "साइन इन करें",
      browseFaqBtn: "सार्वजनिक FAQ देखें",
    },
    chat: {
      personaLabel: "उत्तर शैली",
      student: "छात्र",
      faculty: "फैकल्टी",
      toneNote: "केवल भाषा शैली और सुझाव बदलता है — एक्सेस नियंत्रण नहीं।",
      heroTag: "कैंपस सहायक",
      heroTitlePrefix: "",
      heroTitleAccent: "CampusGenie",
      heroTitleSuffix: "से अपने कॉलेज के बारे में पूछें।",
      heroSubtitleStudent:
        "प्रवेश, लैब, शिक्षा और कैंपस जीवन से जुड़े त्वरित उत्तर पाएं—आपके निजी ब्राउज़र सत्र में सहेजे जाते हैं।",
      heroSubtitleFaculty:
        "औपचारिक फैकल्टी शैली में विभाग नोट्स, समय-सारणी और सुविधाओं की जानकारी देखें।",
      loadingHistory: "आपकी सहेजी गई चैट लोड हो रही है…",
      searchingThinking: "खोज और विचार हो रहा है…",
      historyLoadError:
        "अभी सहेजा गया चैट इतिहास लोड नहीं हो सका। आप फिर भी प्रश्न पूछ सकते हैं।",
      historyLoadFallback:
        "अभी सहेजा गया चैट इतिहास लोड नहीं हो सका। आप सामान्य रूप से चैट कर सकते हैं।",
      retry: "पुनः प्रयास करें",
      dismiss: "बंद करें",
      inputAriaLabel: "CampusGenie से प्रश्न पूछें",
      inputPlaceholder: "प्रवेश, लैब, पढ़ाई या कार्यक्रमों के बारे में पूछें...",
      inputWaiting: "उत्तर की प्रतीक्षा है...",
      send: "भेजें",
      sendTitle: "प्रश्न भेजें",
      sendHint: "भेजने के लिए Enter · नई पंक्ति के लिए Shift + Enter",
      typeToEnable: "भेजने के लिए कोई प्रश्न लिखें",
      waitingHint: "उत्तर की प्रतीक्षा हो रही है…",
      overLimitHint: "कृपया संदेश को 500 अक्षरों या उससे कम रखें।",
      charactersLabel: "अक्षर",
      you: "आप",
      assistant: "सहायक",
      typing: "लिख रहा है…",
      noSource: "कोई मेल खाने वाला स्रोत नहीं मिला",
      requestFailed: "अनुरोध विफल रहा",
      retryHint: "दोबारा पूछने के लिए पुनः प्रयास करें पर क्लिक करें।",
      sourcesTitle: "स्रोत",
      pageLabel: "पृष्ठ",
      sampleTag: "Sample",
      docTypes: {
        handbook: "हैंडबुक",
        syllabus: "पाठ्यक्रम",
        events: "कार्यक्रम",
      },
      faqCategories: {
        Admissions: "प्रवेश",
        Fees: "शुल्क",
        Departments: "विभाग",
        Academics: "शैक्षणिक",
        Facilities: "सुविधाएँ",
        Events: "कार्यक्रम",
        Contact: "संपर्क",
      },
      streamOpenError: "उत्तर स्ट्रीम खुल नहीं सकी। कृपया पुनः प्रयास करें।",
      streamInterruptedError:
        "उत्तर पूरा होने से पहले स्ट्रीम बाधित हो गई। कृपया पुनः प्रयास करें।",
      streamDroppedError:
        "उत्तर पूरा होने से पहले कनेक्शन टूट गया। कृपया पुनः प्रयास करें।",
      timeoutError:
        "उत्तर पूरा होने से पहले अनुरोध का समय समाप्त हो गया। कृपया पुनः प्रयास करें।",
      busyError:
        "सहायक अभी व्यस्त है। कृपया कुछ सेकंड प्रतीक्षा करें और पुनः प्रयास करें।",
      genericError: "उत्तर प्राप्त करते समय कोई त्रुटि हुई। कृपया पुनः प्रयास करें।",
      anonymousUnansweredNote:
        "अनुत्तरित प्रश्न गुमनाम रूप से सहेजे जा सकते हैं ताकि कॉलेज स्टाफ उत्तर बेहतर बना सके।",
      todayAtAGlanceTitle: "आज एक नज़र में",
      nextEventLabel: "अगला आगामी कार्यक्रम",
      todaysStudyLabel: "आज का अध्ययन सत्र",
      addToCalendar: "कैलेंडर में जोड़ें",
      upcomingEventsLabel: "आगामी कार्यक्रम",
    },
    planner: {
      badge: "स्टडी प्लानर",
      titlePrefix: "अपनी साप्ताहिक",
      titleAccent: "अध्ययन योजना बनाएँ।",
      description:
        "अपने विषय, आत्मविश्वास स्तर, कठिन विषय-बिंदु, कॉलेज/काम के घंटे, पसंदीदा अध्ययन समय और अधिकतम सत्र अवधि भरें। कमजोर और नजदीकी परीक्षा विषयों को प्राथमिकता, ब्रेक और रिवीजन मिलता है।",
      subjectsTitle: "विषय, आत्मविश्वास और कठिन बिंदु",
      subjectsHint: "अधिकतम 10 विषय · प्रत्येक नाम अधिकतम 60 अक्षर",
      addSubject: "+ विषय जोड़ें",
      subjectNum: "विषय",
      subjectPlaceholder: "उदा., Data Structures",
      examDateLabel: "परीक्षा तिथि",
      remove: "हटाएँ",
      hoursLabel: "उपलब्ध घंटे / दिन",
      hoursHint: "0.5 से 12 घंटों के बीच।",
      daysOffLabel: "छुट्टी के दिन",
      daysOffHint:
        "चुने गए दिनों में कोई अध्ययन सत्र नहीं होगा। कम से कम 1 दिन सक्रिय रखें।",
      allDaysOffError:
        "कम से कम एक अध्ययन दिन सक्रिय रखें (सभी 7 दिन छुट्टी नहीं रख सकते)।",
      generateBtn: "समय-सारणी बनाएँ",
      generatingBtn: "समय-सारणी बन रही है…",
      tryAgainBtn: "फिर प्रयास करें",
      privacyNote: "कृपया नाम, रोल नंबर या व्यक्तिगत विवरण न लिखें।",
      timeoutError:
        "समय-सारणी बनाने में बहुत समय लग गया। कृपया फिर प्रयास करें।",
      networkError:
        "सर्वर से संपर्क नहीं हो सका। कनेक्शन जाँचें और फिर प्रयास करें।",
      genericError:
        "अभी आपकी अध्ययन समय-सारणी नहीं बन सकी। कृपया फिर प्रयास करें।",
      timetableHeading: "आपकी साप्ताहिक अध्ययन समय-सारणी",
      timetableSubPrefix: "व्यस्त समय से टकराव रहित, ब्रेक व रिवीजन सहित, अधिकतम",
      timetableSubSuffix: "घंटे/दिन।",
      totalLabel: "कुल:",
      hrsUnit: "घंटे",
      sessionSingular: "सत्र",
      sessionPlural: "सत्र",
      dayOffBadge: "छुट्टी",
      restDayText: "विश्राम दिवस — कोई सत्र नहीं।",
      noSessionsText: "कोई सत्र निर्धारित नहीं।",
      confidenceLabel: "आत्मविश्वास (1–5)",
      confidenceLowHint: "1 = सबसे अधिक मदद चाहिए",
      confidenceHighHint: "5 = मजबूत",
      confidenceScale: {
        "1": "बहुत कमजोर",
        "2": "अभ्यास जरूरी",
        "3": "सामान्य",
        "4": "अच्छा",
        "5": "मजबूत",
      },
      weakTopicsLabel: "कठिन विषय-बिंदु (वैकल्पिक)",
      weakTopicsPlaceholder: "उदा., Trees, Recursion, Normalization",
      preferredTimeLabel: "पसंदीदा अध्ययन समय",
      preferredTimes: {
        morning: "सुबह",
        afternoon: "दोपहर",
        evening: "शाम",
        night: "रात",
        flexible: "लचीला",
      },
      maxSessionLabel: "अधिकतम सत्र अवधि",
      maxSessionUnit: "मिनट",
      busyHoursTitle: "कॉलेज और काम के घंटे (व्यस्त समय)",
      busyHoursHint: "इन समयों पर कभी अध्ययन सत्र नहीं रखा जाएगा।",
      addBusyBtn: "+ व्यस्त समय जोड़ें",
      presetCollegeBtn: "+ कॉलेज (सोम–शुक्र, 9–4)",
      presetWorkBtn: "+ काम (सोम–शुक्र, 5–8)",
      busyLabelPlaceholder: "उदा., कॉलेज, पार्ट-टाइम काम",
      busyFromLabel: "शुरू",
      busyToLabel: "समाप्त",
      noBusyBlocks: "अभी कोई कॉलेज या काम का समय नहीं जोड़ा गया।",
      rationaleHeading: "हर विषय को समय क्यों मिला",
      syllabusUsedTag: "सिलेबस से विषय-बिंदु",
      generalFocusTag: "सिलेबस अपलोड नहीं — सामान्य फोकस",
      missedBoostTag: "छूटे सत्रों के कारण बढ़ाया गया",
      quizBoostTag: "क्विज़ के कमजोर बिंदुओं से बढ़ाया गया",
      tabPlan: "स्टडी प्लान",
      tabQuiz: "मेरा क्विज़ लें",
      quizSubjectBtn: "क्विज़ लें",
      studyBadge: "अध्ययन",
      revisionBadge: "रिवीजन",
      breakLabel: "मिनट ब्रेक",
      doneBtn: "पूरा हुआ",
      missedBtn: "छूट गया",
      resetStatusBtn: "रीसेट",
      statusDoneLabel: "पूरा",
      statusMissedLabel: "छूटा",
      doneCountLabel: "पूरे",
      missedCountLabel: "छूटे",
      pendingCountLabel: "शेष",
      regenFromLabel: "यहाँ से पुनः बनाएँ",
      regenBtn: "शेष सप्ताह फिर से बनाएँ",
      regeneratingBtn: "सप्ताह बन रहा है…",
      regenHint: "पूरे हुए सत्र सुरक्षित रहते हैं और छूटे विषयों को बाकी दिनों में अतिरिक्त समय मिलता है।",
      savedLocalNote: "इस ब्राउज़र में सहेजा गया",
      clearSavedBtn: "योजना हटाएँ",
      days: {
        Monday: "सोमवार",
        Tuesday: "मंगलवार",
        Wednesday: "बुधवार",
        Thursday: "गुरुवार",
        Friday: "शुक्रवार",
        Saturday: "शनिवार",
        Sunday: "रविवार",
      },
      daysShort: {
        Monday: "सोम",
        Tuesday: "मंगल",
        Wednesday: "बुध",
        Thursday: "गुरु",
        Friday: "शुक्र",
        Saturday: "शनि",
        Sunday: "रवि",
      },
    },
    quiz: {
      badge: "सिलेबस क्विज़",
      title: "विषय पर क्विज़ लें",
      subtitle:
        "अपनी अध्ययन योजना से कोई विषय चुनें (या लिखें)—केवल आपके अपलोड सिलेबस के आधार पर 5 बहुविकल्पीय प्रश्न बनेंगे।",
      subjectLabel: "क्विज़ का विषय",
      plannerSubjectsLabel: "आपकी योजना से",
      customSubjectPlaceholder: "या कोई विषय लिखें (उदा., Python)",
      startBtn: "5 प्रश्नों का क्विज़ बनाएँ",
      startingBtn: "सिलेबस से क्विज़ बन रहा है…",
      retryBtn: "फिर प्रयास करें",
      groundedNote: "अपलोड सिलेबस स्रोत:",
      questionLabel: "प्रश्न",
      answeredProgress: "उत्तर दिए गए",
      submitBtn: "उत्तर जमा करें",
      submittingBtn: "उत्तर जाँचे जा रहे हैं…",
      unansweredWarning: "जमा करने से पहले सभी 5 प्रश्नों के उत्तर चुनें।",
      scoreLabel: "आपका स्कोर",
      perfectScoreNote: "बहुत बढ़िया! आपने सभी प्रश्न सही हल किए।",
      weakTopicsHeading: "इस क्विज़ से मिले कमजोर बिंदु",
      noWeakTopicsNote: "इस प्रयास में कोई कमजोर बिंदु नहीं मिला।",
      updatePlanBtn: "मेरा स्टडी प्लान अपडेट करें",
      updatingPlanBtn: "स्टडी प्लान अपडेट हो रहा है…",
      planUpdatedBanner:
        "स्टडी प्लान अपडेट हो गया! व्यस्त समय और छुट्टी के दिन सुरक्षित रखते हुए कमजोर बिंदुओं को अधिक समय दिया गया है।",
      retakeBtn: "इसी विषय पर नया क्विज़",
      newQuizBtn: "दूसरा विषय चुनें",
      yourAnswerLabel: "आपका उत्तर:",
      correctAnswerLabel: "सही उत्तर:",
      correctBadge: "सही",
      incorrectBadge: "गलत",
      explanationLabel: "व्याख्या:",
      recentResultsTitle: "सहेजे गए क्विज़ परिणाम (यह ब्राउज़र)",
      clearResultsBtn: "परिणाम साफ़ करें",
      savedLocalNote: "क्विज़ परिणाम इस ब्राउज़र में सहेजे गए",
      timeoutError: "क्विज़ बनाने में बहुत समय लग गया। कृपया फिर प्रयास करें।",
      networkError: "सर्वर से संपर्क नहीं हो सका। कनेक्शन जाँचें और फिर प्रयास करें।",
      genericError: "अभी क्विज़ नहीं बन सका। कृपया फिर प्रयास करें।",
      submitError: "अभी क्विज़ की जाँच नहीं हो सकी। कृपया फिर प्रयास करें।",
    },
    faq: {
      sampleBadge: "Sample",
      titlePrefix: "अक्सर पूछे जाने वाले",
      titleAccent: "प्रश्न।",
      subtitle:
        "श्रेणी के अनुसार समूहीकृत प्लेसहोल्डर कैंपस उत्तर देखें। लॉन्च से पहले हर SAMPLE प्रविष्टि की जगह वास्तविक कॉलेज जानकारी रखी जाएगी।",
      tabsAriaLabel: "FAQ श्रेणियाँ",
      sourceLabel: "स्रोत:",
      emptyCategory: "इस श्रेणी में अभी कोई प्रश्न नहीं है।",
    },
  },
  mr: {
    nav: {
      workspace: "कार्यक्षेत्र",
      chat: "चॅट",
      chatDesc: "कॅम्पस प्रश्न विचारा",
      planner: "स्टडी प्लॅनर",
      plannerDesc: "साप्ताहिक परीक्षा वेळापत्रक",
      faq: "सामान्य प्रश्न",
      faqDesc: "वर्गानुसार पहा",
      admin: "अॅडमिन",
      adminDesc: "PDF आणि FAQ अपलोड करा",
      newChat: "नवीन चॅट",
      openMenu: "मेनू उघडा",
      closeMenu: "मेनू बंद करा",
      signedIn: "साइन इन",
      logOut: "लॉग आउट",
      loggingOut: "लॉग आउट होत आहे…",
      signIn: "साइन इन करा",
      checkingSession: "सत्र तपासत आहे…",
      signInPrompt: "CampusGenie चॅट आणि स्टडी प्लॅनरसाठी साइन इन करा.",
      languageLabel: "भाषा",
      stageBadge: "टप्पा 5",
      stageNote: "पृष्ठ संदर्भांसह FAQ आणि अपलोड केलेल्या PDF वर वेक्टर शोध.",
      recentChats: "अलीकडील चॅट",
      today: "आज",
      yesterday: "काल",
      older: "जुनी",
      noChatsYet: "अद्याप कोणतीही जतन केलेली चॅट नाही.",
      loadingChats: "चॅट लोड होत आहेत…",
      chatsLoadError: "चॅट यादी लोड करता आली नाही.",
      retryLoadChats: "पुन्हा प्रयत्न करा",
      renameChat: "नाव बदला",
      deleteChat: "हटवा",
      confirmDeleteChat: "ही चॅट हटवायची का?",
      confirmBtn: "हटवा",
      cancelBtn: "रद्द करा",
      saveBtn: "जतन करा",
      chatTitlePlaceholder: "चॅट शीर्षक",
      chatActionFailed: "चॅट अपडेट करता आली नाही. पुन्हा प्रयत्न करा.",
      untitledChat: "नवीन चॅट",
    },
    authModal: {
      demoBadge: "डेमो खाते",
      titlePrefix: "पुढे जाण्यासाठी",
      titleAccent: "साइन इन करा.",
      description:
        "CampusGenie चॅट आणि साप्ताहिक स्टडी प्लॅनर उघडण्यासाठी डेमो ईमेल आणि पासवर्ड टाका.",
      emailLabel: "ईमेल",
      emailPlaceholder: "you@example.com",
      passwordLabel: "पासवर्ड",
      passwordPlaceholder: "पासवर्ड टाका",
      showPassword: "पासवर्ड दाखवा",
      hidePassword: "पासवर्ड लपवा",
      submit: "साइन इन करा",
      submitting: "साइन इन होत आहे…",
      closeLabel: "साइन-इन विंडो बंद करा",
      missingFields: "कृपया ईमेल आणि पासवर्ड दोन्ही टाका.",
      networkError:
        "साइन इन करण्यासाठी सर्व्हरशी संपर्क होऊ शकला नाही. कृपया कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.",
      defaultInvalidError:
        "चुकीचा ईमेल किंवा पासवर्ड. कृपया तपासून पुन्हा प्रयत्न करा.",
      sessionExpired: "तुमचे सत्र संपले आहे. सुरू ठेवण्यासाठी पुन्हा साइन इन करा.",
    },
    authGate: {
      titlePrefix: "उघडण्यासाठी साइन इन करा:",
      chatAccent: "CampusGenie चॅट.",
      plannerAccent: "स्टडी प्लॅनर.",
      chatDesc:
        "डेमो खात्याने साइन इन केल्यावर कॅम्पस प्रश्न विचारा, लाइव्ह कार्यक्रम पहा आणि अपलोड केलेले PDF शोधा.",
      plannerDesc:
        "डेमो खात्याने साइन इन केल्यावर तुमचे साप्ताहिक परीक्षा अभ्यास वेळापत्रक तयार करा.",
      signInBtn: "साइन इन करा",
      browseFaqBtn: "सार्वजनिक FAQ पहा",
    },
    chat: {
      personaLabel: "उत्तराची शैली",
      student: "विद्यार्थी",
      faculty: "प्राध्यापक",
      toneNote: "फक्त भाषा शैली आणि सूचना बदलतात — प्रवेश नियंत्रण नाही.",
      heroTag: "कॅम्पस सहाय्यक",
      heroTitlePrefix: "",
      heroTitleAccent: "CampusGenie",
      heroTitleSuffix: "ला तुमच्या कॉलेजविषयी विचारा.",
      heroSubtitleStudent:
        "प्रवेश, लॅब, अभ्यास आणि कॅम्पस जीवनाबद्दल झटपट उत्तरे मिळवा—तुमच्या खाजगी ब्राउझर सत्रात जतन केली जातात.",
      heroSubtitleFaculty:
        "औपचारिक प्राध्यापक शैलीत विभागाच्या नोंदी, वेळापत्रक आणि सुविधांची माहिती पहा.",
      loadingHistory: "तुमचा जतन केलेला चॅट इतिहास लोड होत आहे…",
      searchingThinking: "शोध आणि विचार सुरू आहे…",
      historyLoadError:
        "सध्या जतन केलेला चॅट इतिहास लोड होऊ शकला नाही. तुम्ही तरीही प्रश्न विचारू शकता.",
      historyLoadFallback:
        "सध्या जतन केलेला चॅट इतिहास लोड होऊ शकला नाही. तुम्ही नेहमीप्रमाणे चॅट करू शकता.",
      retry: "पुन्हा प्रयत्न करा",
      dismiss: "बंद करा",
      inputAriaLabel: "CampusGenie ला प्रश्न विचारा",
      inputPlaceholder: "प्रवेश, लॅब, अभ्यास किंवा कार्यक्रमांबद्दल विचारा...",
      inputWaiting: "उत्तराची प्रतीक्षा आहे...",
      send: "पाठवा",
      sendTitle: "प्रश्न पाठवा",
      sendHint: "पाठवण्यासाठी Enter · नवीन ओळीसाठी Shift + Enter",
      typeToEnable: "पाठवण्यासाठी प्रश्न टाइप करा",
      waitingHint: "उत्तराची प्रतीक्षा आहे…",
      overLimitHint: "कृपया संदेश 500 अक्षरे किंवा त्यापेक्षा कमी ठेवा.",
      charactersLabel: "अक्षरे",
      you: "तुम्ही",
      assistant: "सहाय्यक",
      typing: "टाइप करत आहे…",
      noSource: "जुळणारा स्रोत सापडला नाही",
      requestFailed: "विनंती अयशस्वी",
      retryHint: "पुन्हा विचारण्यासाठी पुन्हा प्रयत्न करा वर क्लिक करा.",
      sourcesTitle: "स्रोत",
      pageLabel: "पृष्ठ",
      sampleTag: "Sample",
      docTypes: {
        handbook: "हँडबुक",
        syllabus: "अभ्यासक्रम",
        events: "कार्यक्रम",
      },
      faqCategories: {
        Admissions: "प्रवेश",
        Fees: "शुल्क",
        Departments: "विभाग",
        Academics: "शैक्षणिक",
        Facilities: "सुविधा",
        Events: "कार्यक्रम",
        Contact: "संपर्क",
      },
      streamOpenError: "उत्तर स्ट्रीम उघडता आला नाही. कृपया पुन्हा प्रयत्न करा.",
      streamInterruptedError:
        "उत्तर पूर्ण होण्यापूर्वी स्ट्रीम खंडित झाला. कृपया पुन्हा प्रयत्न करा.",
      streamDroppedError:
        "उत्तर पूर्ण होण्यापूर्वी कनेक्शन तुटले. कृपया पुन्हा प्रयत्न करा.",
      timeoutError:
        "उत्तर पूर्ण होण्यापूर्वी विनंतीची वेळ संपली. कृपया पुन्हा प्रयत्न करा.",
      busyError:
        "सहाय्यक सध्या व्यस्त आहे. कृपया काही सेकंद थांबून पुन्हा प्रयत्न करा.",
      genericError: "उत्तर मिळवताना अडचण आली. कृपया पुन्हा प्रयत्न करा.",
      anonymousUnansweredNote:
        "उत्तर न मिळालेले प्रश्न निनावीपणे जतन केले जाऊ शकतात जेणेकरून कॉलेज स्टाफ उत्तरे सुधारू शकेल.",
      todayAtAGlanceTitle: "आज थोडक्यात",
      nextEventLabel: "पुढील आगामी कार्यक्रम",
      todaysStudyLabel: "आजचे अभ्यास सत्र",
      addToCalendar: "कॅलेंडरमध्ये जोडा",
      upcomingEventsLabel: "आगामी कार्यक्रम",
    },
    planner: {
      badge: "स्टडी प्लॅनर",
      titlePrefix: "तुमचे साप्ताहिक",
      titleAccent: "अभ्यास वेळापत्रक बनवा.",
      description:
        "तुमचे विषय, आत्मविश्वास पातळी, कमकुवत घटक, कॉलेज किंवा कामाचे तास, आवडती अभ्यासाची वेळ आणि सत्राची कमाल लांबी भरा. कठीण आणि जवळच्या परीक्षेच्या विषयांना प्राधान्य, ब्रेक आणि रिव्हिजन मिळते.",
      subjectsTitle: "विषय, आत्मविश्वास आणि कमकुवत घटक",
      subjectsHint: "कमाल 10 विषय · प्रत्येक नाव कमाल 60 अक्षरे",
      addSubject: "+ विषय जोडा",
      subjectNum: "विषय",
      subjectPlaceholder: "उदा., Data Structures",
      examDateLabel: "परीक्षेची तारीख",
      remove: "काढा",
      hoursLabel: "उपलब्ध तास / दिवस",
      hoursHint: "0.5 ते 12 तासांच्या दरम्यान.",
      daysOffLabel: "सुट्टीचे दिवस",
      daysOffHint:
        "निवडलेल्या दिवशी कोणतेही अभ्यास सत्र नसेल. किमान 1 दिवस सक्रिय ठेवा.",
      allDaysOffError:
        "किमान एक अभ्यासाचा दिवस सक्रिय ठेवा (सर्व 7 दिवस सुट्टी ठेवता येत नाहीत).",
      generateBtn: "वेळापत्रक तयार करा",
      generatingBtn: "वेळापत्रक तयार होत आहे…",
      tryAgainBtn: "पुन्हा प्रयत्न करा",
      privacyNote: "कृपया नावे, रोल नंबर किंवा वैयक्तिक माहिती टाकू नका.",
      timeoutError:
        "वेळापत्रक तयार होण्यास खूप वेळ लागला. कृपया पुन्हा प्रयत्न करा.",
      networkError:
        "सर्व्हरशी संपर्क होऊ शकला नाही. कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.",
      genericError:
        "सध्या अभ्यास वेळापत्रक तयार होऊ शकले नाही. कृपया पुन्हा प्रयत्न करा.",
      timetableHeading: "तुमचे साप्ताहिक अभ्यास वेळापत्रक",
      timetableSubPrefix: "व्यस्त वेळेशी टक्कर नाही, ब्रेक व रिव्हिजनसह, कमाल",
      timetableSubSuffix: "तास/दिवस.",
      totalLabel: "एकूण:",
      hrsUnit: "तास",
      sessionSingular: "सत्र",
      sessionPlural: "सत्रे",
      dayOffBadge: "सुट्टी",
      restDayText: "विश्रांती दिवस — कोणतेही सत्र नाही.",
      noSessionsText: "कोणतेही सत्र नियोजित नाही.",
      confidenceLabel: "आत्मविश्वास (1–5)",
      confidenceLowHint: "1 = अधिक मदतीची गरज",
      confidenceHighHint: "5 = भक्कम",
      confidenceScale: {
        "1": "खूप कठीण",
        "2": "सराव आवश्यक",
        "3": "सामान्य",
        "4": "चांगला",
        "5": "भक्कम",
      },
      weakTopicsLabel: "कमकुवत घटक (ऐच्छिक)",
      weakTopicsPlaceholder: "उदा., Trees, Recursion, Normalization",
      preferredTimeLabel: "आवडती अभ्यासाची वेळ",
      preferredTimes: {
        morning: "सकाळ",
        afternoon: "दुपार",
        evening: "संध्याकाळ",
        night: "रात्र",
        flexible: "लवचिक",
      },
      maxSessionLabel: "सत्राची कमाल लांबी",
      maxSessionUnit: "मिनिटे",
      busyHoursTitle: "कॉलेज आणि कामाचे तास (व्यस्त वेळ)",
      busyHoursHint: "या वेळेत कधीही अभ्यास सत्र ठेवले जाणार नाही.",
      addBusyBtn: "+ व्यस्त वेळ जोडा",
      presetCollegeBtn: "+ कॉलेज (सोम–शुक्र, 9–4)",
      presetWorkBtn: "+ काम (सोम–शुक्र, 5–8)",
      busyLabelPlaceholder: "उदा., कॉलेज, पार्ट-टाइम काम",
      busyFromLabel: "पासून",
      busyToLabel: "पर्यंत",
      noBusyBlocks: "अद्याप कोणताही कॉलेज किंवा कामाचा वेळ जोडलेला नाही.",
      rationaleHeading: "प्रत्येक विषयाला वेळ का मिळाला",
      syllabusUsedTag: "अभ्यासक्रमातून घटक",
      generalFocusTag: "अभ्यासक्रम अपलोड नाही — सामान्य सराव",
      missedBoostTag: "चुकलेल्या सत्रांमुळे वाढवलेला वेळ",
      quizBoostTag: "क्विझमधील कमकुवत घटकांमुळे वाढवलेला वेळ",
      tabPlan: "स्टडी प्लॅन",
      tabQuiz: "माझी क्विझ घ्या",
      quizSubjectBtn: "क्विझ घ्या",
      studyBadge: "अभ्यास",
      revisionBadge: "उजळणी",
      breakLabel: "मिनिटे ब्रेक",
      doneBtn: "पूर्ण झाले",
      missedBtn: "चुकले",
      resetStatusBtn: "रीसेट",
      statusDoneLabel: "पूर्ण",
      statusMissedLabel: "चुकले",
      doneCountLabel: "पूर्ण",
      missedCountLabel: "चुकले",
      pendingCountLabel: "बाकी",
      regenFromLabel: "पासून पुन्हा बनवा",
      regenBtn: "उरलेला आठवडा पुन्हा बनवा",
      regeneratingBtn: "आठवडा तयार होत आहे…",
      regenHint: "पूर्ण सत्रे कायम राहतात आणि चुकलेल्या विषयांना उरलेल्या दिवसांत अधिक वेळ मिळतो.",
      savedLocalNote: "या ब्राउझरमध्ये जतन केले",
      clearSavedBtn: "योजना साफ करा",
      days: {
        Monday: "सोमवार",
        Tuesday: "मंगळवार",
        Wednesday: "बुधवार",
        Thursday: "गुरुवार",
        Friday: "शुक्रवार",
        Saturday: "शनिवार",
        Sunday: "रविवार",
      },
      daysShort: {
        Monday: "सोम",
        Tuesday: "मंगळ",
        Wednesday: "बुध",
        Thursday: "गुरु",
        Friday: "शुक्र",
        Saturday: "शनि",
        Sunday: "रवि",
      },
    },
    quiz: {
      badge: "अभ्यासक्रम क्विझ",
      title: "विषयावर क्विझ घ्या",
      subtitle:
        "तुमच्या अभ्यास योजनेतून विषय निवडा (किंवा लिहा)—फक्त अपलोड केलेल्या अभ्यासक्रमावर आधारित 5 बहुपर्यायी प्रश्न तयार होतील.",
      subjectLabel: "क्विझचा विषय",
      plannerSubjectsLabel: "तुमच्या योजनेतून",
      customSubjectPlaceholder: "किंवा दुसरा विषय टाका (उदा., Python)",
      startBtn: "5 प्रश्नांची क्विझ तयार करा",
      startingBtn: "अभ्यासक्रमातून क्विझ तयार होत आहे…",
      retryBtn: "पुन्हा प्रयत्न करा",
      groundedNote: "अपलोड अभ्यासक्रम स्रोत:",
      questionLabel: "प्रश्न",
      answeredProgress: "उत्तरे दिली",
      submitBtn: "उत्तरे सबमिट करा",
      submittingBtn: "उत्तरे तपासत आहे…",
      unansweredWarning: "सबमिट करण्यापूर्वी सर्व 5 प्रश्नांची उत्तरे निवडा.",
      scoreLabel: "तुमचे गुण",
      perfectScoreNote: "शाब्बास! तुम्ही सर्व प्रश्नांची अचूक उत्तरे दिली.",
      weakTopicsHeading: "या क्विझमधील कमकुवत घटक",
      noWeakTopicsNote: "या प्रयत्नात कोणतेही कमकुवत घटक आढळले नाहीत.",
      updatePlanBtn: "माझा स्टडी प्लॅन अपडेट करा",
      updatingPlanBtn: "स्टडी प्लॅन अपडेट होत आहे…",
      planUpdatedBanner:
        "स्टडी प्लॅन अपडेट झाला! तुमचे व्यस्त तास आणि सुट्टीचे दिवस कायम ठेवून कमकुवत घटकांना अधिक वेळ दिला आहे.",
      retakeBtn: "याच विषयावर नवीन क्विझ",
      newQuizBtn: "वेगळा विषय निवडा",
      yourAnswerLabel: "तुमचे उत्तर:",
      correctAnswerLabel: "बरोबर उत्तर:",
      correctBadge: "बरोबर",
      incorrectBadge: "चूक",
      explanationLabel: "स्पष्टीकरण:",
      recentResultsTitle: "जतन केलेले क्विझ निकाल (हा ब्राउझर)",
      clearResultsBtn: "निकाल साफ करा",
      savedLocalNote: "क्विझ निकाल या ब्राउझरमध्ये जतन केले",
      timeoutError: "क्विझ तयार होण्यास खूप वेळ लागला. कृपया पुन्हा प्रयत्न करा.",
      networkError: "सर्व्हरशी संपर्क होऊ शकला नाही. कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.",
      genericError: "सध्या क्विझ तयार करता आली नाही. कृपया पुन्हा प्रयत्न करा.",
      submitError: "सध्या तुमची क्विझ तपासता आली नाही. कृपया पुन्हा प्रयत्न करा.",
    },
    faq: {
      sampleBadge: "Sample",
      titlePrefix: "नेहमी विचारले जाणारे",
      titleAccent: "प्रश्न.",
      subtitle:
        "वर्गानुसार मांडलेली नमुना कॅम्पस उत्तरे पहा. अधिकृत सुरू होण्यापूर्वी प्रत्येक SAMPLE नोंदीऐवजी खरी महाविद्यालयीन माहिती येईल.",
      tabsAriaLabel: "FAQ विभाग",
      sourceLabel: "स्रोत:",
      emptyCategory: "या विभागात अद्याप कोणतेही प्रश्न नाहीत.",
    },
  },
  kn: {
    nav: {
      workspace: "ಕಾರ್ಯಕ್ಷೇತ್ರ",
      chat: "ಚಾಟ್",
      chatDesc: "ಕ್ಯಾಂಪಸ್ ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಿ",
      planner: "ಸ್ಟಡಿ ಪ್ಲಾನರ್",
      plannerDesc: "ವಾರದ ಪರೀಕ್ಷಾ ವೇಳಾಪಟ್ಟಿ",
      faq: "ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು",
      faqDesc: "ವರ್ಗದ ಪ್ರಕಾರ ನೋಡಿ",
      admin: "ನಿರ್ವಾಹಕ",
      adminDesc: "PDF ಮತ್ತು FAQ ಅಪ್‌ಲೋಡ್",
      newChat: "ಹೊಸ ಚಾಟ್",
      openMenu: "ಮೆನು ತೆರೆಯಿರಿ",
      closeMenu: "ಮೆನು ಮುಚ್ಚಿ",
      signedIn: "ಸೈನ್ ಇನ್ ಆಗಿದೆ",
      logOut: "ಲಾಗ್ ಔಟ್",
      loggingOut: "ಲಾಗ್ ಔಟ್ ಆಗುತ್ತಿದೆ…",
      signIn: "ಸೈನ್ ಇನ್",
      checkingSession: "ನಿಮ್ಮ ಸೆಷನ್ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…",
      signInPrompt: "CampusGenie ಚಾಟ್ ಮತ್ತು ಸ್ಟಡಿ ಪ್ಲಾನರ್‌ಗಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
      languageLabel: "ಭಾಷೆ",
      stageBadge: "ಹಂತ 5",
      stageNote: "ಪುಟ ಉಲ್ಲೇಖಗಳೊಂದಿಗೆ FAQ ಮತ್ತು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ PDF ಹುಡುಕಾಟ.",
      recentChats: "ಇತ್ತೀಚಿನ ಚಾಟ್‌ಗಳು",
      today: "ಇಂದು",
      yesterday: "ನಿನ್ನೆ",
      older: "ಹಳೆಯವು",
      noChatsYet: "ಇನ್ನೂ ಯಾವುದೇ ಉಳಿಸಿದ ಚಾಟ್‌ಗಳಿಲ್ಲ.",
      loadingChats: "ಚಾಟ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…",
      chatsLoadError: "ಚಾಟ್ ಪಟ್ಟಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
      retryLoadChats: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
      renameChat: "ಹೆಸರು ಬದಲಿಸಿ",
      deleteChat: "ಅಳಿಸಿ",
      confirmDeleteChat: "ಈ ಚಾಟ್ ಅಳಿಸಬೇಕೇ?",
      confirmBtn: "ಅಳಿಸಿ",
      cancelBtn: "ರದ್ದುಮಾಡಿ",
      saveBtn: "ಉಳಿಸಿ",
      chatTitlePlaceholder: "ಚಾಟ್ ಶೀರ್ಷಿಕೆ",
      chatActionFailed: "ಚಾಟ್ ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      untitledChat: "ಹೊಸ ಚಾಟ್",
    },
    authModal: {
      demoBadge: "ಡೆಮೊ ಖಾತೆ",
      titlePrefix: "ಮುಂದುವರಿಯಲು",
      titleAccent: "ಸೈನ್ ಇನ್ ಮಾಡಿ.",
      description:
        "CampusGenie ಚಾಟ್ ಮತ್ತು ವಾರದ ಅಧ್ಯಯನ ವೇಳಾಪಟ್ಟಿಯನ್ನು ತೆರೆಯಲು ಡೆಮೊ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.",
      emailLabel: "ಇಮೇಲ್",
      emailPlaceholder: "you@example.com",
      passwordLabel: "ಪಾಸ್‌ವರ್ಡ್",
      passwordPlaceholder: "ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ",
      showPassword: "ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ",
      hidePassword: "ಪಾಸ್‌ವರ್ಡ್ ಮರೆಮಾಡಿ",
      submit: "ಸೈನ್ ಇನ್",
      submitting: "ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ…",
      closeLabel: "ಸೈನ್-ಇನ್ ವಿಂಡೋ ಮುಚ್ಚಿ",
      missingFields: "ದಯವಿಟ್ಟು ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಎರಡನ್ನೂ ನಮೂದಿಸಿ.",
      networkError:
        "ಸೈನ್ ಇನ್ ಮಾಡಲು ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      defaultInvalidError:
        "ತಪ್ಪು ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      sessionExpired:
        "ನಿಮ್ಮ ಸೆಷನ್ ಅವಧಿ ಮುಗಿದಿದೆ. ಮುಂದುವರಿಯಲು ದಯವಿಟ್ಟು ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    },
    authGate: {
      titlePrefix: "ತೆರೆಯಲು ಸೈನ್ ಇನ್ ಮಾಡಿ:",
      chatAccent: "CampusGenie ಚಾಟ್.",
      plannerAccent: "ಸ್ಟಡಿ ಪ್ಲಾನರ್.",
      chatDesc:
        "ಡೆಮೊ ಖಾತೆಯೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಆದ ನಂತರ ಕ್ಯಾಂಪಸ್ ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಿ, ಲೈವ್ ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಪಡೆಯಿರಿ ಮತ್ತು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ PDF ಹುಡುಕಿ.",
      plannerDesc:
        "ಡೆಮೊ ಖಾತೆಯೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಆದ ನಂತರ ನಿಮ್ಮ ವಾರದ ಪರೀಕ್ಷಾ ಅಧ್ಯಯನ ವೇಳಾಪಟ್ಟಿಯನ್ನು ರಚಿಸಿ.",
      signInBtn: "ಸೈನ್ ಇನ್",
      browseFaqBtn: "ಸಾರ್ವಜನಿಕ FAQ ನೋಡಿ",
    },
    chat: {
      personaLabel: "ಉತ್ತರದ ಶೈಲಿ",
      student: "ವಿದ್ಯಾರ್ಥಿ",
      faculty: "ಅಧ್ಯಾಪಕರು",
      toneNote: "ಕೇವಲ ಧ್ವನಿ ಮತ್ತು ಸಲಹೆಗಳನ್ನು ಬದಲಾಯಿಸುತ್ತದೆ — ಪ್ರವೇಶ ನಿಯಂತ್ರಣವಲ್ಲ.",
      heroTag: "ಕ್ಯಾಂಪಸ್ ಸಹಾಯಕ",
      heroTitlePrefix: "ನಿಮ್ಮ ಕಾಲೇಜಿನ ಬಗ್ಗೆ",
      heroTitleAccent: "CampusGenie",
      heroTitleSuffix: "ಬಳಿ ಕೇಳಿ.",
      heroSubtitleStudent:
        "ಪ್ರವೇಶ, ಲ್ಯಾಬ್, ಅಧ್ಯಯನ ಮತ್ತು ಕ್ಯಾಂಪಸ್ ಜೀವನದ ಬಗ್ಗೆ ತ್ವರಿತ ಉತ್ತರಗಳನ್ನು ಪಡೆಯಿರಿ—ನಿಮ್ಮ ಖಾಸಗಿ ಬ್ರೌಸರ್ ಸೆಷನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗುತ್ತದೆ.",
      heroSubtitleFaculty:
        "ಔಪಚಾರಿಕ ಅಧ್ಯಾಪಕರ ಶೈಲಿಯಲ್ಲಿ ವಿಭಾಗದ ಟಿಪ್ಪಣಿಗಳು, ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಸೌಲಭ್ಯ ಮಾಹಿತಿಯನ್ನು ನೋಡಿ.",
      loadingHistory: "ನಿಮ್ಮ ಉಳಿಸಿದ ಚಾಟ್ ಇತಿಹಾಸವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…",
      searchingThinking: "ಹುಡುಕುತ್ತಿದೆ ಮತ್ತು ಆಲೋಚಿಸುತ್ತಿದೆ…",
      historyLoadError:
        "ಸದ್ಯಕ್ಕೆ ಉಳಿಸಿದ ಚಾಟ್ ಇತಿಹಾಸವನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನೀವು ಇನ್ನೂ ಪ್ರಶ್ನೆಗಳನ್ನು ಕೇಳಬಹುದು.",
      historyLoadFallback:
        "ಸದ್ಯಕ್ಕೆ ಉಳಿಸಿದ ಚಾಟ್ ಇತಿಹಾಸವನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನೀವು ಸಾಮಾನ್ಯವಾಗಿ ಚಾಟ್ ಮಾಡಬಹುದು.",
      retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
      dismiss: "ಮುಚ್ಚಿ",
      inputAriaLabel: "CampusGenie ಗೆ ಪ್ರಶ್ನೆ ಕೇಳಿ",
      inputPlaceholder: "ಪ್ರವೇಶ, ಲ್ಯಾಬ್, ಅಧ್ಯಯನ ಅಥವಾ ಕಾರ್ಯಕ್ರಮಗಳ ಬಗ್ಗೆ ಕೇಳಿ...",
      inputWaiting: "ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ...",
      send: "ಕಳುಹಿಸಿ",
      sendTitle: "ಪ್ರಶ್ನೆ ಕಳುಹಿಸಿ",
      sendHint: "ಕಳುಹಿಸಲು Enter · ಹೊಸ ಸಾಲಿಗೆ Shift + Enter",
      typeToEnable: "ಕಳುಹಿಸಲು ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ",
      waitingHint: "ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ…",
      overLimitHint: "ದಯವಿಟ್ಟು ಸಂದೇಶವನ್ನು 500 ಅಕ್ಷರಗಳು ಅಥವಾ ಅದಕ್ಕಿಂತ ಕಡಿಮೆ ಇರಿಸಿ.",
      charactersLabel: "ಅಕ್ಷರಗಳು",
      you: "ನೀವು",
      assistant: "ಸಹಾಯಕ",
      typing: "ಟೈಪ್ ಮಾಡುತ್ತಿದೆ…",
      noSource: "ಸರಿಹೊಂದುವ ಮೂಲ ಕಂಡುಬಂದಿಲ್ಲ",
      requestFailed: "ವಿನಂತಿ ವಿಫಲವಾಗಿದೆ",
      retryHint: "ಮತ್ತೆ ಕೇಳಲು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಕ್ಲಿಕ್ ಮಾಡಿ.",
      sourcesTitle: "ಮೂಲಗಳು",
      pageLabel: "ಪುಟ",
      sampleTag: "Sample",
      docTypes: {
        handbook: "ಕೈಪಿಡಿ",
        syllabus: "ಪಠ್ಯಕ್ರಮ",
        events: "ಕಾರ್ಯಕ್ರಮಗಳು",
      },
      faqCategories: {
        Admissions: "ಪ್ರವೇಶ",
        Fees: "ಶುಲ್ಕ",
        Departments: "ವಿಭಾಗಗಳು",
        Academics: "ಶೈಕ್ಷಣಿಕ",
        Facilities: "ಸೌಲಭ್ಯಗಳು",
        Events: "ಕಾರ್ಯಕ್ರಮಗಳು",
        Contact: "ಸಂಪರ್ಕ",
      },
      streamOpenError:
        "ಉತ್ತರ ಸ್ಟ್ರೀಮ್ ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      streamInterruptedError:
        "ಉತ್ತರ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಸ್ಟ್ರೀಮ್ ಅಡಚಣೆಯಾಯಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      streamDroppedError:
        "ಉತ್ತರ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      timeoutError:
        "ಉತ್ತರ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ವಿನಂತಿಯ ಸಮಯ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      busyError:
        "ಸಹಾಯಕ ಈಗ ಕಾರ್ಯನಿರತವಾಗಿದೆ. ದಯವಿಟ್ಟು ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      genericError: "ಉತ್ತರ ಪಡೆಯುವಾಗ ದೋಷ ಸಂಭವಿಸಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      anonymousUnansweredNote:
        "ಉತ್ತರ ಸಿಗದ ಪ್ರಶ್ನೆಗಳನ್ನು ಅನಾಮಧೇಯವಾಗಿ ಉಳಿಸಬಹುದು, ಇದರಿಂದ ಕಾಲೇಜು ಸಿಬ್ಬಂದಿ ಉತ್ತರಗಳನ್ನು ಸುಧಾರಿಸಬಹುದು.",
      todayAtAGlanceTitle: "ಇಂದು ಒಂದು ನೋಟ",
      nextEventLabel: "ಮುಂದಿನ ಕಾರ್ಯಕ್ರಮ",
      todaysStudyLabel: "ಇಂದಿನ ಅಧ್ಯಯನ ಅವಧಿ",
      addToCalendar: "ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಿ",
      upcomingEventsLabel: "ಮುಂಬರುವ ಕಾರ್ಯಕ್ರಮಗಳು",
    },
    planner: {
      badge: "ಸ್ಟಡಿ ಪ್ಲಾನರ್",
      titlePrefix: "ನಿಮ್ಮ ವಾರದ",
      titleAccent: "ಅಧ್ಯಯನ ಯೋಜನೆ ರಚಿಸಿ.",
      description:
        "ನಿಮ್ಮ ವಿಷಯಗಳು, ಆತ್ಮವಿಶ್ವಾಸ, ಕಷ್ಟದ ವಿಷಯಾಂಶಗಳು, ಕಾಲೇಜು/ಕೆಲಸದ ಸಮಯ, ಇಷ್ಟದ ಅಧ್ಯಯನ ಸಮಯ ಮತ್ತು ಗರಿಷ್ಠ ಅವಧಿಯ ಉದ್ದವನ್ನು ನಮೂದಿಸಿ. ದುರ್ಬಲ ಮತ್ತು ಹತ್ತಿರದ ಪರೀಕ್ಷಾ ವಿಷಯಗಳಿಗೆ ಆದ್ಯತೆ, ವಿರಾಮ ಮತ್ತು ಪುನರಾವರ್ತನೆ ಸಿಗುತ್ತದೆ.",
      subjectsTitle: "ವಿಷಯಗಳು, ಆತ್ಮವಿಶ್ವಾಸ ಮತ್ತು ಕಷ್ಟದ ಭಾಗಗಳು",
      subjectsHint: "ಗರಿಷ್ಠ 10 ವಿಷಯಗಳು · ಪ್ರತಿ ಹೆಸರಿಗೆ ಗರಿಷ್ಠ 60 ಅಕ್ಷರಗಳು",
      addSubject: "+ ವಿಷಯ ಸೇರಿಸಿ",
      subjectNum: "ವಿಷಯ",
      subjectPlaceholder: "ಉದಾ., Data Structures",
      examDateLabel: "ಪರೀಕ್ಷಾ ದಿನಾಂಕ",
      remove: "ತೆಗೆದುಹಾಕಿ",
      hoursLabel: "ಲಭ್ಯವಿರುವ ಗಂಟೆಗಳು / ದಿನ",
      hoursHint: "0.5 ರಿಂದ 12 ಗಂಟೆಗಳ ನಡುವೆ.",
      daysOffLabel: "ರಜಾ ದಿನಗಳು",
      daysOffHint:
        "ಆಯ್ಕೆ ಮಾಡಿದ ದಿನಗಳಲ್ಲಿ ಯಾವುದೇ ಅಧ್ಯಯನ ಅವಧಿ ಇರುವುದಿಲ್ಲ. ಕನಿಷ್ಠ 1 ದಿನವನ್ನು ಸಕ್ರಿಯವಾಗಿರಿಸಿ.",
      allDaysOffError:
        "ಕನಿಷ್ಠ ಒಂದು ಅಧ್ಯಯನ ದಿನವನ್ನು ಸಕ್ರಿಯವಾಗಿರಿಸಿ (ಎಲ್ಲಾ 7 ದಿನಗಳನ್ನು ರಜೆ ಮಾಡಲಾಗುವುದಿಲ್ಲ).",
      generateBtn: "ವೇಳಾಪಟ್ಟಿ ರಚಿಸಿ",
      generatingBtn: "ವೇಳಾಪಟ್ಟಿ ರಚಿಸಲಾಗುತ್ತಿದೆ…",
      tryAgainBtn: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
      privacyNote: "ದಯವಿಟ್ಟು ಹೆಸರು, ರೋಲ್ ಸಂಖ್ಯೆ ಅಥವಾ ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ನಮೂದಿಸಬೇಡಿ.",
      timeoutError:
        "ವೇಳಾಪಟ್ಟಿ ರಚಿಸಲು ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      networkError:
        "ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      genericError:
        "ಈಗ ನಿಮ್ಮ ಅಧ್ಯಯನ ವೇಳಾಪಟ್ಟಿಯನ್ನು ರಚಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      timetableHeading: "ನಿಮ್ಮ ವಾರದ ಅಧ್ಯಯನ ವೇಳಾಪಟ್ಟಿ",
      timetableSubPrefix: "ಬಿಡುವಿಲ್ಲದ ಸಮಯದ ಅತಿಕ್ರಮಣವಿಲ್ಲ, ವಿರಾಮ ಮತ್ತು ಪುನರಾವರ್ತನೆ ಸಹಿತ, ಗರಿಷ್ಠ",
      timetableSubSuffix: "ಗಂಟೆ/ದಿನ.",
      totalLabel: "ಒಟ್ಟು:",
      hrsUnit: "ಗಂಟೆ",
      sessionSingular: "ಅವಧಿ",
      sessionPlural: "ಅವಧಿಗಳು",
      dayOffBadge: "ರಜೆ ದಿನ",
      restDayText: "ವಿಶ್ರಾಂತಿ ದಿನ — ಯಾವುದೇ ಅವಧಿ ಇಲ್ಲ.",
      noSessionsText: "ಯಾವುದೇ ಅವಧಿ ನಿಗದಿಯಾಗಿಲ್ಲ.",
      confidenceLabel: "ಆತ್ಮವಿಶ್ವಾಸ (1–5)",
      confidenceLowHint: "1 = ಹೆಚ್ಚು ಸಹಾಯ ಬೇಕು",
      confidenceHighHint: "5 = ಬಲವಾಗಿದೆ",
      confidenceScale: {
        "1": "ಬಹಳ ದುರ್ಬಲ",
        "2": "ಹೆಚ್ಚು ಅಭ್ಯಾಸ ಬೇಕು",
        "3": "ಸಾಧಾರಣ",
        "4": "ಚೆನ್ನಾಗಿದೆ",
        "5": "ಬಲವಾಗಿದೆ",
      },
      weakTopicsLabel: "ಕಷ್ಟದ ವಿಷಯಾಂಶಗಳು (ಐಚ್ಛಿಕ)",
      weakTopicsPlaceholder: "ಉದಾ., Trees, Recursion, Normalization",
      preferredTimeLabel: "ಇಷ್ಟದ ಅಧ್ಯಯನ ಸಮಯ",
      preferredTimes: {
        morning: "ಬೆಳಿಗ್ಗೆ",
        afternoon: "ಮಧ್ಯಾಹ್ನ",
        evening: "ಸಂಜೆ",
        night: "ರಾತ್ರಿ",
        flexible: "ಹೊಂದಿಕೊಳ್ಳುವ",
      },
      maxSessionLabel: "ಗರಿಷ್ಠ ಅವಧಿ",
      maxSessionUnit: "ನಿಮಿಷ",
      busyHoursTitle: "ಕಾಲೇಜು ಮತ್ತು ಕೆಲಸದ ಸಮಯ (ಬಿಡುವಿಲ್ಲದ)",
      busyHoursHint: "ಈ ಸಮಯಗಳಲ್ಲಿ ಅಧ್ಯಯನ ಅವಧಿಗಳನ್ನು ನಿಗದಿಪಡಿಸಲಾಗುವುದಿಲ್ಲ.",
      addBusyBtn: "+ ಬಿಡುವಿಲ್ಲದ ಸಮಯ ಸೇರಿಸಿ",
      presetCollegeBtn: "+ ಕಾಲೇಜು (ಸೋಮ–ಶುಕ್ರ, 9–4)",
      presetWorkBtn: "+ ಕೆಲಸ (ಸೋಮ–ಶುಕ್ರ, 5–8)",
      busyLabelPlaceholder: "ಉದಾ., ಕಾಲೇಜು, ಪಾರ್ಟ್-ಟೈಮ್ ಕೆಲಸ",
      busyFromLabel: "ಪ್ರಾರಂಭ",
      busyToLabel: "ಅಂತ್ಯ",
      noBusyBlocks: "ಇನ್ನೂ ಯಾವುದೇ ಕಾಲೇಜು ಅಥವಾ ಕೆಲಸದ ಸಮಯ ಸೇರಿಸಲಾಗಿಲ್ಲ.",
      rationaleHeading: "ಪ್ರತಿ ವಿಷಯಕ್ಕೆ ಸಮಯ ಏಕೆ ನೀಡಲಾಗಿದೆ",
      syllabusUsedTag: "ಪಠ್ಯಕ್ರಮದಿಂದ ವಿಷಯಗಳು",
      generalFocusTag: "ಪಠ್ಯಕ್ರಮ ಅಪ್‌ಲೋಡ್ ಆಗಿಲ್ಲ — ಸಾಮಾನ್ಯ ಗಮನ",
      missedBoostTag: "ತಪ್ಪಿದ ಅವಧಿಗಳಿಂದ ಹೆಚ್ಚಿಸಲಾಗಿದೆ",
      quizBoostTag: "ರಸಪ್ರಶ್ನೆಯ ದುರ್ಬಲ ವಿಷಯಗಳಿಂದ ಹೆಚ್ಚಿಸಲಾಗಿದೆ",
      tabPlan: "ಅಧ್ಯಯನ ಯೋಜನೆ",
      tabQuiz: "ನನ್ನ ರಸಪ್ರಶ್ನೆ",
      quizSubjectBtn: "ರಸಪ್ರಶ್ನೆ",
      studyBadge: "ಅಧ್ಯಯನ",
      revisionBadge: "ಪುನರಾವರ್ತನೆ",
      breakLabel: "ನಿಮಿಷ ವಿರಾಮ",
      doneBtn: "ಮುಗಿದಿದೆ",
      missedBtn: "ತಪ್ಪಿದೆ",
      resetStatusBtn: "ಮರುಹೊಂದಿಸಿ",
      statusDoneLabel: "ಮುಗಿದಿದೆ",
      statusMissedLabel: "ತಪ್ಪಿದೆ",
      doneCountLabel: "ಮುಗಿದವು",
      missedCountLabel: "ತಪ್ಪಿದವು",
      pendingCountLabel: "ಬಾಕಿ",
      regenFromLabel: "ಇಲ್ಲಿಂದ ಮರುರಚಿಸಿ",
      regenBtn: "ವಾರದ ಉಳಿದ ದಿನಗಳನ್ನು ಮರುರಚಿಸಿ",
      regeneratingBtn: "ವಾರವನ್ನು ಮರುರಚಿಸಲಾಗುತ್ತಿದೆ…",
      regenHint: "ಮುಗಿದ ಅವಧಿಗಳು ಉಳಿಯುತ್ತವೆ ಮತ್ತು ತಪ್ಪಿದ ವಿಷಯಗಳಿಗೆ ಉಳಿದ ದಿನಗಳಲ್ಲಿ ಹೆಚ್ಚಿನ ಸಮಯ ಸಿಗುತ್ತದೆ.",
      savedLocalNote: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ",
      clearSavedBtn: "ಯೋಜನೆ ತೆರವುಗೊಳಿಸಿ",
      days: {
        Monday: "ಸೋಮವಾರ",
        Tuesday: "ಮಂಗಳವಾರ",
        Wednesday: "ಬುಧವಾರ",
        Thursday: "ಗುರುವಾರ",
        Friday: "ಶುಕ್ರವಾರ",
        Saturday: "ಶನಿವಾರ",
        Sunday: "ರವಿವಾರ",
      },
      daysShort: {
        Monday: "ಸೋಮ",
        Tuesday: "ಮಂಗಳ",
        Wednesday: "ಬುಧ",
        Thursday: "ಗುರು",
        Friday: "ಶುಕ್ರ",
        Saturday: "ಶನಿ",
        Sunday: "ರವಿ",
      },
    },
    quiz: {
      badge: "ಪಠ್ಯಕ್ರಮ ರಸಪ್ರಶ್ನೆ",
      title: "ವಿಷಯದ ಮೇಲೆ ರಸಪ್ರಶ್ನೆ ತೆಗೆದುಕೊಳ್ಳಿ",
      subtitle:
        "ನಿಮ್ಮ ಅಧ್ಯಯನ ಯೋಜನೆಯಿಂದ ವಿಷಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ (ಅಥವಾ ಟೈಪ್ ಮಾಡಿ)—ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಪಠ್ಯಕ್ರಮದಿಂದ ಮಾತ್ರ 5 ಬಹು-ಆಯ್ಕೆ ಪ್ರಶ್ನೆಗಳನ್ನು ರಚಿಸಲಾಗುತ್ತದೆ.",
      subjectLabel: "ರಸಪ್ರಶ್ನೆಯ ವಿಷಯ",
      plannerSubjectsLabel: "ನಿಮ್ಮ ಯೋಜನೆಯಿಂದ",
      customSubjectPlaceholder: "ಅಥವಾ ಬೇರೆ ವಿಷಯವನ್ನು ನಮೂದಿಸಿ (ಉದಾ., Python)",
      startBtn: "5-ಪ್ರಶ್ನೆಗಳ ರಸಪ್ರಶ್ನೆ ರಚಿಸಿ",
      startingBtn: "ಪಠ್ಯಕ್ರಮದಿಂದ ರಸಪ್ರಶ್ನೆ ರಚಿಸಲಾಗುತ್ತಿದೆ…",
      retryBtn: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
      groundedNote: "ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಪಠ್ಯಕ್ರಮದ ಮೂಲ:",
      questionLabel: "ಪ್ರಶ್ನೆ",
      answeredProgress: "ಉತ್ತರಿಸಲಾಗಿದೆ",
      submitBtn: "ಉತ್ತರಗಳನ್ನು ಸಲ್ಲಿಸಿ",
      submittingBtn: "ಉತ್ತರಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…",
      unansweredWarning: "ಸಲ್ಲಿಸುವ ಮೊದಲು ಎಲ್ಲಾ 5 ಪ್ರಶ್ನೆಗಳಿಗೆ ಒಂದು ಉತ್ತರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
      scoreLabel: "ನಿಮ್ಮ ಅಂಕ",
      perfectScoreNote: "ಅದ್ಭುತ! ನೀವು ಎಲ್ಲಾ ಪ್ರಶ್ನೆಗಳಿಗೆ ಸರಿಯಾಗಿ ಉತ್ತರಿಸಿದ್ದೀರಿ.",
      weakTopicsHeading: "ಈ ರಸಪ್ರಶ್ನೆಯಿಂದ ಕಂಡುಬಂದ ದುರ್ಬಲ ವಿಷಯಗಳು",
      noWeakTopicsNote: "ಈ ಪ್ರಯತ್ನದಲ್ಲಿ ಯಾವುದೇ ದುರ್ಬಲ ವಿಷಯಗಳು ಕಂಡುಬಂದಿಲ್ಲ.",
      updatePlanBtn: "ನನ್ನ ಅಧ್ಯಯನ ಯೋಜನೆಯನ್ನು ನವೀಕರಿಸಿ",
      updatingPlanBtn: "ಅಧ್ಯಯನ ಯೋಜನೆಯನ್ನು ನವೀಕರಿಸಲಾಗುತ್ತಿದೆ…",
      planUpdatedBanner:
        "ಅಧ್ಯಯನ ಯೋಜನೆ ನವೀಕರಿಸಲಾಗಿದೆ! ನಿಮ್ಮ ಬಿಡುವಿಲ್ಲದ ಸಮಯ ಮತ್ತು ರಜಾ ದಿನಗಳನ್ನು ಉಳಿಸಿಕೊಂಡು ದುರ್ಬಲ ವಿಷಯಗಳಿಗೆ ಹೆಚ್ಚಿನ ಸಮಯ ನೀಡಲಾಗಿದೆ.",
      retakeBtn: "ಈ ವಿಷಯದಲ್ಲಿ ಹೊಸ ರಸಪ್ರಶ್ನೆ",
      newQuizBtn: "ಬೇರೆ ವಿಷಯ ಆಯ್ಕೆಮಾಡಿ",
      yourAnswerLabel: "ನಿಮ್ಮ ಉತ್ತರ:",
      correctAnswerLabel: "ಸರಿಯಾದ ಉತ್ತರ:",
      correctBadge: "ಸರಿ",
      incorrectBadge: "ತಪ್ಪು",
      explanationLabel: "ವಿವರಣೆ:",
      recentResultsTitle: "ಉಳಿಸಿದ ರಸಪ್ರಶ್ನೆ ಫಲಿತಾಂಶಗಳು (ಈ ಬ್ರೌಸರ್)",
      clearResultsBtn: "ಫಲಿತಾಂಶಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ",
      savedLocalNote: "ರಸಪ್ರಶ್ನೆ ಫಲಿತಾಂಶಗಳನ್ನು ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ",
      timeoutError: "ರಸಪ್ರಶ್ನೆ ರಚಿಸಲು ಹೆಚ್ಚು ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      networkError: "ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      genericError: "ಈಗ ರಸಪ್ರಶ್ನೆ ರಚಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      submitError: "ಈಗ ನಿಮ್ಮ ರಸಪ್ರಶ್ನೆಯನ್ನು ಮೌಲ್ಯಮಾಪನ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    },
    faq: {
      sampleBadge: "Sample",
      titlePrefix: "ಸಾಮಾನ್ಯವಾಗಿ ಕೇಳಲಾಗುವ",
      titleAccent: "ಪ್ರಶ್ನೆಗಳು.",
      subtitle:
        "ವರ್ಗದ ಪ್ರಕಾರ ಗುಂಪು ಮಾಡಲಾದ ಮಾದರಿ ಕ್ಯಾಂಪಸ್ ಉತ್ತರಗಳನ್ನು ನೋಡಿ. ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು ಪ್ರತಿ SAMPLE ನಮೂದನ್ನು ನಿಜವಾದ ಕಾಲೇಜು ಮಾಹಿತಿಯೊಂದಿಗೆ ಬದಲಾಯಿಸಲಾಗುತ್ತದೆ.",
      tabsAriaLabel: "FAQ ವರ್ಗಗಳು",
      sourceLabel: "ಮೂಲ:",
      emptyCategory: "ಈ ವರ್ಗದಲ್ಲಿ ಇನ್ನೂ ಯಾವುದೇ ಪ್ರಶ್ನೆಗಳಿಲ್ಲ.",
    },
  },
};

export interface ServerMessageStrings {
  authMissingFields: string;
  authInvalidCredentials: string;
  authTooManyAttempts: string;
  authUnavailable: string;
  authSignInRequiredChat: string;
  authSignInRequiredHistory: string;
  authSignInRequiredPlanner: string;
  originInvalid: string;
  chatRateLimit: string;
  chatInvalidRequest: string;
  chatEmptyQuestion: string;
  chatQuestionTooLong: string;
  chatSessionInvalid: string;
  chatUnavailable: string;
  chatKbUnavailable: string;
  chatSearchFailed: string;
  chatNoInfo: string;
  chatHistoryReadFailed: string;
  chatHistoryDeleteFailed: string;
  chatHistorySaveFailed: string;
  chatEmptyAnswer: string;
  gemini429: string;
  gemini503: string;
  geminiAuth: string;
  gemini404: string;
  geminiTimeout: string;
  geminiGeneric: string;
  plannerRateLimit: string;
  plannerInvalidJsonBody: string;
  plannerUnavailable: string;
  planner429: string;
  planner503: string;
  plannerTimeout: string;
  plannerGeneric: string;
  plannerEmptyResult: string;
  authSignInRequiredQuiz: string;
  quizRateLimit: string;
  quizInvalidJsonBody: string;
  quizUnavailable: string;
  quizSearchFailed: string;
  quiz429: string;
  quiz503: string;
  quizTimeout: string;
  quizGeneric: string;
  conversationNotFound: string;
  conversationForbidden: string;
  conversationInvalidTitle: string;
  conversationRenameFailed: string;
  conversationDeleteFailed: string;
}

export const SERVER_MESSAGES: Record<AppLanguage, ServerMessageStrings> = {
  en: {
    authMissingFields: "Please enter both your email and password.",
    authInvalidCredentials:
      "Wrong email or password. Please double-check and try again.",
    authTooManyAttempts:
      "Too many sign-in attempts. Please wait a few minutes and try again.",
    authUnavailable:
      "Sign-in is temporarily unavailable right now. Please try again later.",
    authSignInRequiredChat: "Please sign in to ask CampusGenie.",
    authSignInRequiredHistory: "Please sign in to view your chat history.",
    authSignInRequiredPlanner: "Please sign in to use the study planner.",
    originInvalid:
      "Request origin could not be verified. Refresh and try again.",
    chatRateLimit:
      "You are sending questions too quickly. Please wait a few seconds and click Retry.",
    chatInvalidRequest: "Please send a valid question request.",
    chatEmptyQuestion: "Please type a question before sending.",
    chatQuestionTooLong:
      "Your question is too long. Please keep it under 500 characters.",
    chatSessionInvalid:
      "Your chat session could not be verified. Refresh and try again.",
    chatUnavailable:
      "CampusGenie is temporarily unavailable. Please try again later.",
    chatKbUnavailable:
      "Campus information is temporarily unavailable right now. Please try again later.",
    chatSearchFailed:
      "Could not search campus information right now. Please try again in a moment.",
    chatNoInfo:
      "No campus information is available yet. Please check back later.",
    chatHistoryReadFailed:
      "Could not load your saved chat history right now. You can try again in a moment.",
    chatHistoryDeleteFailed:
      "Could not clear chat history right now. Please try again.",
    chatHistorySaveFailed:
      "This reply could not be saved to your chat history right now.",
    chatEmptyAnswer:
      "The assistant returned an empty answer. Please try rephrasing or click Retry.",
    gemini429:
      "The assistant is busy right now due to a temporary limit. Please wait a few seconds and click Retry.",
    gemini503:
      "The assistant is temporarily experiencing high demand. Please wait a moment and click Retry.",
    geminiAuth:
      "CampusGenie is temporarily unavailable. Please try again later or contact the college admin.",
    gemini404:
      "CampusGenie is temporarily unavailable right now. Please try again later.",
    geminiTimeout:
      "The connection was interrupted before the answer finished. Please click Retry.",
    geminiGeneric:
      "CampusGenie could not complete the answer right now. Please click Retry.",
    plannerRateLimit:
      "You are generating timetables too quickly. Please wait a few seconds and try again.",
    plannerInvalidJsonBody: "Please send valid study planner details.",
    plannerUnavailable:
      "CampusGenie is temporarily unavailable. Please try again later.",
    planner429:
      "The study planner is busy right now due to a temporary limit. Please wait a few seconds and click Try again.",
    planner503:
      "The assistant is temporarily experiencing high demand. Please wait a moment and click Try again.",
    plannerTimeout:
      "The request timed out before the timetable finished generating. Please click Try again.",
    plannerGeneric:
      "Could not generate your study timetable right now. Please click Try again.",
    plannerEmptyResult:
      "The assistant returned an empty timetable. Please click Try again.",
    authSignInRequiredQuiz: "Please sign in to take a syllabus quiz.",
    quizRateLimit:
      "You are generating quizzes too quickly. Please wait a few seconds and try again.",
    quizInvalidJsonBody: "Please send a valid quiz request.",
    quizUnavailable:
      "CampusGenie is temporarily unavailable. Please try again later.",
    quizSearchFailed:
      "Could not search uploaded syllabus right now. Please click Try again.",
    quiz429:
      "The quiz service is busy right now due to a temporary limit. Please wait a few seconds and click Try again.",
    quiz503:
      "The assistant is temporarily experiencing high demand. Please wait a moment and click Try again.",
    quizTimeout:
      "The request timed out before the quiz finished generating. Please click Try again.",
    quizGeneric:
      "Could not generate your quiz right now. Please click Try again.",
    conversationNotFound: "Conversation not found.",
    conversationForbidden:
      "This conversation belongs to another browser session.",
    conversationInvalidTitle:
      "Please enter a chat title between 1 and 80 characters.",
    conversationRenameFailed:
      "Could not rename this conversation right now. Please try again.",
    conversationDeleteFailed:
      "Could not delete this conversation right now. Please try again.",
  },
  hi: {
    authMissingFields: "कृपया अपना ईमेल और पासवर्ड दोनों दर्ज करें।",
    authInvalidCredentials:
      "गलत ईमेल या पासवर्ड। कृपया दोबारा जाँचें और प्रयास करें।",
    authTooManyAttempts:
      "बहुत अधिक साइन-इन प्रयास। कृपया कुछ मिनट प्रतीक्षा करें और फिर प्रयास करें।",
    authUnavailable:
      "साइन इन अभी अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें।",
    authSignInRequiredChat: "CampusGenie से पूछने के लिए कृपया साइन इन करें।",
    authSignInRequiredHistory:
      "अपना चैट इतिहास देखने के लिए कृपया साइन इन करें।",
    authSignInRequiredPlanner:
      "स्टडी प्लानर का उपयोग करने के लिए कृपया साइन इन करें।",
    originInvalid:
      "अनुरोध का स्रोत सत्यापित नहीं हो सका। पृष्ठ रीफ्रेश करें और फिर प्रयास करें।",
    chatRateLimit:
      "आप बहुत तेज़ी से प्रश्न भेज रहे हैं। कृपया कुछ सेकंड प्रतीक्षा करें और पुनः प्रयास करें।",
    chatInvalidRequest: "कृपया एक मान्य प्रश्न अनुरोध भेजें।",
    chatEmptyQuestion: "कृपया भेजने से पहले एक प्रश्न लिखें।",
    chatQuestionTooLong:
      "आपका प्रश्न बहुत लंबा है। कृपया इसे 500 अक्षरों से कम रखें।",
    chatSessionInvalid:
      "आपका चैट सत्र सत्यापित नहीं हो सका। रीफ्रेश करें और फिर प्रयास करें।",
    chatUnavailable:
      "CampusGenie अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें।",
    chatKbUnavailable:
      "कैंपस जानकारी अभी अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें।",
    chatSearchFailed:
      "अभी कैंपस जानकारी खोजी नहीं जा सकी। कृपया कुछ क्षण बाद प्रयास करें।",
    chatNoInfo: "अभी कोई कैंपस जानकारी उपलब्ध नहीं है। कृपया बाद में जाँचें।",
    chatHistoryReadFailed:
      "अभी सहेजा गया चैट इतिहास लोड नहीं हो सका। कृपया कुछ देर बाद प्रयास करें।",
    chatHistoryDeleteFailed:
      "अभी चैट इतिहास साफ़ नहीं हो सका। कृपया फिर प्रयास करें।",
    chatHistorySaveFailed:
      "यह उत्तर अभी आपके चैट इतिहास में सहेजा नहीं जा सका।",
    chatEmptyAnswer:
      "सहायक ने खाली उत्तर लौटाया। कृपया प्रश्न बदलकर या पुनः प्रयास करें पर क्लिक करें।",
    gemini429:
      "अस्थायी सीमा के कारण सहायक अभी व्यस्त है। कृपया कुछ सेकंड प्रतीक्षा करें और पुनः प्रयास करें।",
    gemini503:
      "सहायक पर अभी अधिक मांग है। कृपया थोड़ी देर प्रतीक्षा करें और पुनः प्रयास करें।",
    geminiAuth:
      "CampusGenie अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें या कॉलेज एडमिन से संपर्क करें।",
    gemini404:
      "CampusGenie अभी अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें।",
    geminiTimeout:
      "उत्तर पूरा होने से पहले कनेक्शन बाधित हो गया। कृपया पुनः प्रयास करें।",
    geminiGeneric:
      "CampusGenie अभी उत्तर पूरा नहीं कर सका। कृपया पुनः प्रयास करें।",
    plannerRateLimit:
      "आप बहुत तेज़ी से समय-सारणी बना रहे हैं। कृपया कुछ सेकंड प्रतीक्षा करें।",
    plannerInvalidJsonBody: "कृपया मान्य स्टडी प्लानर विवरण भेजें।",
    plannerUnavailable:
      "CampusGenie अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें।",
    planner429:
      "अस्थायी सीमा के कारण स्टडी प्लानर अभी व्यस्त है। कृपया कुछ सेकंड बाद फिर प्रयास करें।",
    planner503:
      "सहायक पर अभी अधिक मांग है। कृपया थोड़ी देर प्रतीक्षा करें और फिर प्रयास करें।",
    plannerTimeout:
      "समय-सारणी बनने से पहले अनुरोध का समय समाप्त हो गया। कृपया फिर प्रयास करें।",
    plannerGeneric:
      "अभी आपकी अध्ययन समय-सारणी नहीं बन सकी। कृपया फिर प्रयास करें।",
    plannerEmptyResult:
      "सहायक ने खाली समय-सारणी लौटाई। कृपया फिर प्रयास करें।",
    authSignInRequiredQuiz: "सिलेबस क्विज़ लेने के लिए कृपया साइन इन करें।",
    quizRateLimit:
      "आप बहुत तेज़ी से क्विज़ बना रहे हैं। कृपया कुछ सेकंड प्रतीक्षा करें और फिर प्रयास करें।",
    quizInvalidJsonBody: "कृपया एक मान्य क्विज़ अनुरोध भेजें।",
    quizUnavailable:
      "CampusGenie अस्थायी रूप से अनुपलब्ध है। कृपया बाद में प्रयास करें।",
    quizSearchFailed:
      "अभी अपलोड किया गया सिलेबस खोजा नहीं जा सका। कृपया फिर प्रयास करें।",
    quiz429:
      "अस्थायी सीमा के कारण क्विज़ सेवा अभी व्यस्त है। कृपया कुछ सेकंड बाद फिर प्रयास करें।",
    quiz503:
      "सहायक पर अभी अधिक मांग है। कृपया थोड़ी देर प्रतीक्षा करें और फिर प्रयास करें।",
    quizTimeout:
      "क्विज़ बनने से पहले अनुरोध का समय समाप्त हो गया। कृपया फिर प्रयास करें।",
    quizGeneric:
      "अभी आपका क्विज़ नहीं बन सका। कृपया फिर प्रयास करें।",
    conversationNotFound: "यह चैट नहीं मिली।",
    conversationForbidden: "यह चैट किसी अन्य ब्राउज़र सत्र की है।",
    conversationInvalidTitle:
      "कृपया 1 से 80 अक्षरों के बीच चैट का शीर्षक दर्ज करें।",
    conversationRenameFailed:
      "अभी इस चैट का नाम बदला नहीं जा सका। कृपया फिर प्रयास करें।",
    conversationDeleteFailed:
      "अभी यह चैट हटाई नहीं जा सकी। कृपया फिर प्रयास करें।",
  },
  mr: {
    authMissingFields: "कृपया तुमचा ईमेल आणि पासवर्ड दोन्ही टाका.",
    authInvalidCredentials:
      "चुकीचा ईमेल किंवा पासवर्ड. कृपया तपासून पुन्हा प्रयत्न करा.",
    authTooManyAttempts:
      "खूप जास्त साइन-इन प्रयत्न झाले. कृपया काही मिनिटे थांबा आणि पुन्हा प्रयत्न करा.",
    authUnavailable:
      "साइन इन सध्या तात्पुरते अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा.",
    authSignInRequiredChat: "CampusGenie ला विचारण्यासाठी कृपया साइन इन करा.",
    authSignInRequiredHistory:
      "तुमचा चॅट इतिहास पाहण्यासाठी कृपया साइन इन करा.",
    authSignInRequiredPlanner:
      "स्टडी प्लॅनर वापरण्यासाठी कृपया साइन इन करा.",
    originInvalid:
      "विनंतीचा स्रोत पडताळता आला नाही. पेज रिफ्रेश करून पुन्हा प्रयत्न करा.",
    chatRateLimit:
      "तुम्ही खूप वेगाने प्रश्न पाठवत आहात. कृपया काही सेकंद थांबून पुन्हा प्रयत्न करा.",
    chatInvalidRequest: "कृपया वैध प्रश्न विनंती पाठवा.",
    chatEmptyQuestion: "कृपया पाठवण्यापूर्वी प्रश्न टाइप करा.",
    chatQuestionTooLong:
      "तुमचा प्रश्न खूप मोठा आहे. कृपया तो 500 अक्षरांपेक्षा कमी ठेवा.",
    chatSessionInvalid:
      "तुमचे चॅट सत्र पडताळता आले नाही. रिफ्रेश करा आणि पुन्हा प्रयत्न करा.",
    chatUnavailable:
      "CampusGenie तात्पुरते अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा.",
    chatKbUnavailable:
      "कॅम्पस माहिती सध्या तात्पुरती अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा.",
    chatSearchFailed:
      "सध्या कॅम्पस माहिती शोधता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.",
    chatNoInfo: "अद्याप कोणतीही कॅम्पस माहिती उपलब्ध नाही. कृपया नंतर पहा.",
    chatHistoryReadFailed:
      "सध्या जतन केलेला चॅट इतिहास लोड करता आला नाही. थोड्या वेळाने पुन्हा प्रयत्न करा.",
    chatHistoryDeleteFailed:
      "सध्या चॅट इतिहास साफ करता आला नाही. कृपया पुन्हा प्रयत्न करा.",
    chatHistorySaveFailed:
      "हे उत्तर सध्या तुमच्या चॅट इतिहासात जतन करता आले नाही.",
    chatEmptyAnswer:
      "सहाय्यकाने रिकामे उत्तर दिले. कृपया प्रश्न बदलून किंवा पुन्हा प्रयत्न करा क्लिक करा.",
    gemini429:
      "तात्पुरत्या मर्यादेमुळे सहाय्यक सध्या व्यस्त आहे. कृपया काही सेकंद थांबून पुन्हा प्रयत्न करा.",
    gemini503:
      "सहाय्यकावर सध्या मोठा ताण आहे. कृपया थोडा वेळ थांबून पुन्हा प्रयत्न करा.",
    geminiAuth:
      "CampusGenie तात्पुरते अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा किंवा कॉलेज प्रशासनाशी संपर्क साधा.",
    gemini404:
      "CampusGenie सध्या तात्पुरते अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा.",
    geminiTimeout:
      "उत्तर पूर्ण होण्यापूर्वी कनेक्शन तुटले. कृपया पुन्हा प्रयत्न करा.",
    geminiGeneric:
      "CampusGenie सध्या उत्तर पूर्ण करू शकले नाही. कृपया पुन्हा प्रयत्न करा.",
    plannerRateLimit:
      "तुम्ही खूप वेगाने वेळापत्रक तयार करत आहात. कृपया काही सेकंद थांबा.",
    plannerInvalidJsonBody: "कृपया वैध स्टडी प्लॅनर तपशील पाठवा.",
    plannerUnavailable:
      "CampusGenie तात्पुरते अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा.",
    planner429:
      "तात्पुरत्या मर्यादेमुळे स्टडी प्लॅनर सध्या व्यस्त आहे. कृपया काही सेकंदांनंतर पुन्हा प्रयत्न करा.",
    planner503:
      "सहाय्यकावर सध्या मोठा ताण आहे. कृपया थोडा वेळ थांबून पुन्हा प्रयत्न करा.",
    plannerTimeout:
      "वेळापत्रक तयार होण्यापूर्वी विनंतीची वेळ संपली. कृपया पुन्हा प्रयत्न करा.",
    plannerGeneric:
      "सध्या तुमचे अभ्यास वेळापत्रक तयार होऊ शकले नाही. कृपया पुन्हा प्रयत्न करा.",
    plannerEmptyResult:
      "सहाय्यकाने रिकामे वेळापत्रक दिले. कृपया पुन्हा प्रयत्न करा.",
    authSignInRequiredQuiz: "अभ्यासक्रम क्विझ घेण्यासाठी कृपया साइन इन करा.",
    quizRateLimit:
      "तुम्ही खूप वेगाने क्विझ तयार करत आहात. कृपया काही सेकंद थांबा आणि पुन्हा प्रयत्न करा.",
    quizInvalidJsonBody: "कृपया वैध क्विझ विनंती पाठवा.",
    quizUnavailable:
      "CampusGenie तात्पुरते अनुपलब्ध आहे. कृपया नंतर प्रयत्न करा.",
    quizSearchFailed:
      "सध्या अपलोड केलेला अभ्यासक्रम शोधता आला नाही. कृपया पुन्हा प्रयत्न करा.",
    quiz429:
      "तात्पुरत्या मर्यादेमुळे क्विझ सेवा सध्या व्यस्त आहे. कृपया काही सेकंदांनंतर पुन्हा प्रयत्न करा.",
    quiz503:
      "सहाय्यकावर सध्या मोठा ताण आहे. कृपया थोडा वेळ थांबून पुन्हा प्रयत्न करा.",
    quizTimeout:
      "क्विझ तयार होण्यापूर्वी विनंतीची वेळ संपली. कृपया पुन्हा प्रयत्न करा.",
    quizGeneric:
      "सध्या तुमची क्विझ तयार होऊ शकली नाही. कृपया पुन्हा प्रयत्न करा.",
    conversationNotFound: "ही चॅट सापडली नाही.",
    conversationForbidden: "ही चॅट दुसऱ्या ब्राउझर सत्राची आहे.",
    conversationInvalidTitle:
      "कृपया 1 ते 80 अक्षरांदरम्यान चॅट शीर्षक टाका.",
    conversationRenameFailed:
      "सध्या या चॅटचे नाव बदलता आले नाही. कृपया पुन्हा प्रयत्न करा.",
    conversationDeleteFailed:
      "सध्या ही चॅट हटवता आली नाही. कृपया पुन्हा प्रयत्न करा.",
  },
  kn: {
    authMissingFields: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಎರಡನ್ನೂ ನಮೂದಿಸಿ.",
    authInvalidCredentials:
      "ತಪ್ಪು ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    authTooManyAttempts:
      "ಹಲವು ಬಾರಿ ಸೈನ್-ಇನ್ ಪ್ರಯತ್ನಗಳಾಗಿವೆ. ದಯವಿಟ್ಟು ಕೆಲವು ನಿಮಿಷ ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    authUnavailable:
      "ಸೈನ್ ಇನ್ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    authSignInRequiredChat: "CampusGenie ಗೆ ಕೇಳಲು ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    authSignInRequiredHistory:
      "ನಿಮ್ಮ ಚಾಟ್ ಇತಿಹಾಸವನ್ನು ನೋಡಲು ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    authSignInRequiredPlanner:
      "ಸ್ಟಡಿ ಪ್ಲಾನರ್ ಬಳಸಲು ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    originInvalid:
      "ವಿನಂತಿಯ ಮೂಲವನ್ನು ದೃಢೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಪುಟವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    chatRateLimit:
      "ನೀವು ತುಂಬಾ ವೇಗವಾಗಿ ಪ್ರಶ್ನೆಗಳನ್ನು ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    chatInvalidRequest: "ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಪ್ರಶ್ನೆ ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿ.",
    chatEmptyQuestion: "ದಯವಿಟ್ಟು ಕಳುಹಿಸುವ ಮೊದಲು ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ.",
    chatQuestionTooLong:
      "ನಿಮ್ಮ ಪ್ರಶ್ನೆ ತುಂಬಾ ಉದ್ದವಾಗಿದೆ. ದಯವಿಟ್ಟು 500 ಅಕ್ಷರಗಳ ಒಳಗೆ ಇರಿಸಿ.",
    chatSessionInvalid:
      "ನಿಮ್ಮ ಚಾಟ್ ಸೆಷನ್ ದೃಢೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    chatUnavailable:
      "CampusGenie ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    chatKbUnavailable:
      "ಕ್ಯಾಂಪಸ್ ಮಾಹಿತಿ ಸದ್ಯಕ್ಕೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    chatSearchFailed:
      "ಸದ್ಯಕ್ಕೆ ಕ್ಯಾಂಪಸ್ ಮಾಹಿತಿಯನ್ನು ಹುಡುಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    chatNoInfo: "ಇನ್ನೂ ಯಾವುದೇ ಕ್ಯಾಂಪಸ್ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪರಿಶೀಲಿಸಿ.",
    chatHistoryReadFailed:
      "ನಿಮ್ಮ ಉಳಿಸಿದ ಚಾಟ್ ಇತಿಹಾಸವನ್ನು ಈಗ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    chatHistoryDeleteFailed:
      "ಚಾಟ್ ಇತಿಹಾಸವನ್ನು ಈಗ ತೆರವುಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    chatHistorySaveFailed:
      "ಈ ಉತ್ತರವನ್ನು ಈಗ ನಿಮ್ಮ ಚಾಟ್ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
    chatEmptyAnswer:
      "ಸಹಾಯಕ ಖಾಲಿ ಉತ್ತರವನ್ನು ನೀಡಿದೆ. ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಬದಲಿಸಿ ಅಥವಾ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    gemini429:
      "ತಾತ್ಕಾಲಿಕ ಮಿತಿಯಿಂದಾಗಿ ಸಹಾಯಕ ಈಗ ಕಾರ್ಯನಿರತವಾಗಿದೆ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    gemini503:
      "ಸಹಾಯಕದಲ್ಲಿ ಈಗ ಹೆಚ್ಚಿನ ಬೇಡಿಕೆಯಿದೆ. ದಯವಿಟ್ಟು ಕ್ಷಣ ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    geminiAuth:
      "CampusGenie ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಕಾಲೇಜು ಆಡಳಿತವನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    gemini404:
      "CampusGenie ಸದ್ಯಕ್ಕೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    geminiTimeout:
      "ಉತ್ತರ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿತು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    geminiGeneric:
      "CampusGenie ಈಗ ಉತ್ತರವನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    plannerRateLimit:
      "ನೀವು ತುಂಬಾ ವೇಗವಾಗಿ ವೇಳಾಪಟ್ಟಿಗಳನ್ನು ರಚಿಸುತ್ತಿದ್ದೀರಿ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯಿರಿ.",
    plannerInvalidJsonBody: "ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಸ್ಟಡಿ ಪ್ಲಾನರ್ ವಿವರಗಳನ್ನು ಕಳುಹಿಸಿ.",
    plannerUnavailable:
      "CampusGenie ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    planner429:
      "ತಾತ್ಕಾಲಿಕ ಮಿತಿಯಿಂದಾಗಿ ಸ್ಟಡಿ ಪ್ಲಾನರ್ ಈಗ ಕಾರ್ಯನಿರತವಾಗಿದೆ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    planner503:
      "ಸಹಾಯಕದಲ್ಲಿ ಈಗ ಹೆಚ್ಚಿನ ಬೇಡಿಕೆಯಿದೆ. ದಯವಿಟ್ಟು ಕ್ಷಣ ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    plannerTimeout:
      "ವೇಳಾಪಟ್ಟಿ ರಚನೆ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಸಮಯ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    plannerGeneric:
      "ಈಗ ನಿಮ್ಮ ಅಧ್ಯಯನ ವೇಳಾಪಟ್ಟಿಯನ್ನು ರಚಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    plannerEmptyResult:
      "ಸಹಾಯಕ ಖಾಲಿ ವೇಳಾಪಟ್ಟಿಯನ್ನು ನೀಡಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    authSignInRequiredQuiz: "ಪಠ್ಯಕ್ರಮ ರಸಪ್ರಶ್ನೆ ತೆಗೆದುಕೊಳ್ಳಲು ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    quizRateLimit:
      "ನೀವು ತುಂಬಾ ವೇಗವಾಗಿ ರಸಪ್ರಶ್ನೆಗಳನ್ನು ರಚಿಸುತ್ತಿದ್ದೀರಿ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    quizInvalidJsonBody: "ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ರಸಪ್ರಶ್ನೆ ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿ.",
    quizUnavailable:
      "CampusGenie ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
    quizSearchFailed:
      "ಸದ್ಯಕ್ಕೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಪಠ್ಯಕ್ರಮವನ್ನು ಹುಡುಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    quiz429:
      "ತಾತ್ಕಾಲಿಕ ಮಿತಿಯಿಂದಾಗಿ ರಸಪ್ರಶ್ನೆ ಸೇವೆ ಈಗ ಕಾರ್ಯನಿರತವಾಗಿದೆ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      quiz503:
      "ಸಹಾಯಕದಲ್ಲಿ ಈಗ ಹೆಚ್ಚಿನ ಬೇಡಿಕೆಯಿದೆ. ದಯವಿಟ್ಟು ಕ್ಷಣ ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    quizTimeout:
      "ರಸಪ್ರಶ್ನೆ ರಚನೆ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಸಮಯ ಮೀರಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    quizGeneric:
      "ಈಗ ನಿಮ್ಮ ರಸಪ್ರಶ್ನೆಯನ್ನು ರಚಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    conversationNotFound: "ಸಂಭಾಷಣೆ ಕಂಡುಬಂದಿಲ್ಲ.",
    conversationForbidden: "ಈ ಸಂಭಾಷಣೆ ಬೇರೆ ಬ್ರೌಸರ್ ಸೆಷನ್‌ಗೆ ಸೇರಿದೆ.",
    conversationInvalidTitle:
      "ದಯವಿಟ್ಟು 1 ರಿಂದ 80 ಅಕ್ಷರಗಳ ನಡುವೆ ಚಾಟ್ ಶೀರ್ಷಿಕೆಯನ್ನು ನಮೂದಿಸಿ.",
    conversationRenameFailed:
      "ಈ ಸಂಭಾಷಣೆಯ ಹೆಸರನ್ನು ಈಗ ಬದಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    conversationDeleteFailed:
      "ಈ ಸಂಭಾಷಣೆಯನ್ನು ಈಗ ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
  },
};
