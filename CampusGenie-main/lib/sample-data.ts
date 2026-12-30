import faqsData from "@/data/faqs.json";
import type {
  CampusDocument,
  ChatMessageItem,
  FaqCategory,
  FaqItem,
  Persona,
  SourceCitation,
} from "./types";

export const COLLEGE_NAME = "KLE Society's College of BCA, Gokak";
export const COLLEGE_SHORT_NAME = "KLE BCA Gokak";

export const UNKNOWN_ANSWER =
  "I don't know based on the available campus information.";

export const FAQ_CATEGORIES: FaqCategory[] = [
  "Admissions",
  "Fees",
  "Departments",
  "Academics",
  "Facilities",
  "Events",
  "Contact",
];

export const SAMPLE_SUGGESTIONS: Record<Persona, string[]> = {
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
};

export interface SampleAnswerEntry {
  keywords: string[];
  category: FaqCategory;
  studentText: string;
  facultyText: string;
  sources: SourceCitation[];
}

export const SAMPLE_QA_ENTRIES: SampleAnswerEntry[] = [
  {
    keywords: ["admission", "document", "apply", "eligib"],
    category: "Admissions",
    studentText:
      "SAMPLE answer: For BCA admission, students generally submit their 10th and 12th/PUC marks cards, transfer certificate, passport-size photos, and ID proof at the admissions desk. Always verify the current checklist with the college office.",
    facultyText:
      "SAMPLE answer: Under the sample admissions handbook, applicants are asked to provide 10th and 12th/PUC marks cards, transfer certificate, photographs, and valid ID proof. Please confirm the current academic-year circular with the admissions office.",
    sources: [
      {
        id: "src-adm-1",
        source: "FAQ",
        category: "Admissions",
        excerpt: "What documents are needed during BCA admission?",
        isSample: true,
      },
    ],
  },
  {
    keywords: ["lab", "computer", "library", "facility", "open", "timing", "capacity"],
    category: "Facilities",
    studentText:
      "SAMPLE answer: The placeholder schedule lists the computer lab and library as open on working weekdays from 9:00 AM to 5:00 PM. Actual hours change during exams, so check the notice board for real timings.",
    facultyText:
      "SAMPLE answer: In the placeholder facilities sheet, computer labs operate from 9:00 AM to 5:00 PM on working weekdays with sample seating for one batch per lab session. Please refer to the current timetable office for official room allocations.",
    sources: [
      {
        id: "src-fac-1",
        source: "FAQ",
        category: "Facilities",
        excerpt: "What are the computer lab and library timings?",
        isSample: true,
      },
    ],
  },
];

export const SAMPLE_FAQS: FaqItem[] = faqsData as FaqItem[];

export const SAMPLE_DOCUMENTS: CampusDocument[] = [
  {
    id: "doc-1",
    name: "SAMPLE_BCA_Prospectus_2026.pdf",
    category: "Admissions",
    pages: 12,
    sizeMb: "1.4 MB",
    uploadedAt: "2026-08-12",
    isSample: true,
  },
  {
    id: "doc-2",
    name: "SAMPLE_Student_Handbook.pdf",
    category: "Facilities",
    pages: 18,
    sizeMb: "2.1 MB",
    uploadedAt: "2026-08-15",
    isSample: true,
  },
  {
    id: "doc-3",
    name: "SAMPLE_Academic_Calendar.pdf",
    category: "Academics",
    pages: 16,
    sizeMb: "0.9 MB",
    uploadedAt: "2026-08-18",
    isSample: true,
  },
];

export function formatTimeLabel(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function buildSampleReply(
  question: string,
  persona: Persona
): ChatMessageItem {
  const lower = question.toLowerCase();

  // Trigger honest unknown state when no sample entry matches
  if (
    lower.includes("hostel") ||
    lower.includes("mess") ||
    lower.includes("curfew") ||
    lower.includes("leave approval") ||
    lower.includes("bus pass")
  ) {
    return {
      id: `msg-${Date.now()}-a`,
      role: "assistant",
      text: UNKNOWN_ANSWER,
      timestamp: formatTimeLabel(),
      variant: "unknown",
      isSample: true,
    };
  }

  const matched = SAMPLE_QA_ENTRIES.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );

  if (!matched) {
    return {
      id: `msg-${Date.now()}-a`,
      role: "assistant",
      text: UNKNOWN_ANSWER,
      timestamp: formatTimeLabel(),
      variant: "unknown",
      isSample: true,
    };
  }

  return {
    id: `msg-${Date.now()}-a`,
    role: "assistant",
    text: persona === "faculty" ? matched.facultyText : matched.studentText,
    timestamp: formatTimeLabel(),
    sources: matched.sources,
    variant: "normal",
    isSample: true,
  };
}

export function createSampleConversation(persona: Persona): ChatMessageItem[] {
  const reply = buildSampleReply(
    "What documents are needed for BCA admission?",
    persona
  );
  return [
    {
      id: "demo-u-1",
      role: "user",
      text: "What documents are needed for BCA admission?",
      timestamp: "09:42",
    },
    {
      ...reply,
      id: "demo-a-1",
      timestamp: "09:42",
    },
  ];
}
