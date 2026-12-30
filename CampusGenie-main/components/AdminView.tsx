"use client";

import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { COLLEGE_NAME, FAQ_CATEGORIES, SAMPLE_FAQS } from "@/lib/sample-data";
import {
  DOCUMENT_TYPE_OPTIONS,
  type DocumentType,
  type FaqCategory,
} from "@/lib/types";
import { AppShell } from "./AppShell";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB limit per docs/02
const ADMIN_PASSWORD_HEADER = "x-admin-password";
const UPLOAD_TIMEOUT_MS = 90_000;

interface LoadFaqResult {
  ok?: boolean;
  total?: number;
  inserted?: number;
  updated?: number;
  removed?: number;
  dimensions?: number;
  error?: string;
}

interface UploadResult {
  ok?: boolean;
  filename?: string;
  category?: string;
  documentType?: DocumentType;
  totalPages?: number;
  pagesWithText?: number;
  chunksSaved?: number;
  replacedChunks?: number;
  dimensions?: number;
  error?: string;
}

interface KnowledgeDocRow {
  source: string;
  category: string;
  documentType?: DocumentType | "faq";
  chunkCount: number;
  pageCount: number | null;
  isSample: boolean;
  addedAt: string;
}

interface DeleteDocResult {
  ok?: boolean;
  source?: string;
  deletedChunks?: number;
  error?: string;
}

interface CampusEventRow {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  description: string;
  isSample: boolean;
}

interface EventsApiResponse {
  events?: CampusEventRow[];
  event?: CampusEventRow;
  error?: string;
}

interface UnansweredQuestionRow {
  id: string;
  question: string;
  language: string;
  date: string;
  timesAsked: number;
  status: "open" | "resolved";
}

interface UnansweredApiResponse {
  questions?: UnansweredQuestionRow[];
  error?: string;
}

function formatLanguageTag(lang: string): string {
  if (lang === "hi") return "Hindi";
  if (lang === "mr") return "Marathi";
  if (lang === "kn") return "Kannada";
  return "English";
}

function formatDocumentTypeLabel(type?: DocumentType | "faq"): string {
  if (type === "handbook") return "Handbook";
  if (type === "syllabus") return "Syllabus";
  if (type === "events") return "Events";
  if (type === "faq") return "FAQ";
  return "Handbook";
}

interface DocumentsApiResponse {
  documents?: KnowledgeDocRow[];
  error?: string;
}

type UploadStatusKind = "idle" | "progress" | "success" | "rejected";

export function AdminView() {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Stage 4: Admin-only FAQ loader
  const [isLoadingFaqs, setIsLoadingFaqs] = useState(false);
  const [faqLoadStatus, setFaqLoadStatus] = useState<{
    kind: "idle" | "success" | "error";
    message: string;
  }>({ kind: "idle", message: "" });

  // Temporary one-click Pinecone raw dense_vector index creator
  const [isCreatingIndex, setIsCreatingIndex] = useState(false);
  const [createIndexStatus, setCreateIndexStatus] = useState<{
    kind: "idle" | "success" | "error";
    message: string;
  }>({ kind: "idle", message: "" });

  // Stage 5: Real PDF upload
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [documentType, setDocumentType] = useState<DocumentType>("handbook");
  const [category, setCategory] = useState<FaqCategory>("Academics");
  const [uploadState, setUploadState] = useState<UploadStatusKind>("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Protected document list from Pinecone (loaded only with ADMIN_PASSWORD)
  const [documents, setDocuments] = useState<KnowledgeDocRow[]>([]);
  const [hasLoadedDocs, setHasLoadedDocs] = useState(false);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [docsNotice, setDocsNotice] = useState<string | null>(null);
  const [pendingDeleteSource, setPendingDeleteSource] = useState<string | null>(null);
  const [deletingSource, setDeletingSource] = useState<string | null>(null);

  // Live events database manager (MongoDB events collection)
  const [events, setEvents] = useState<CampusEventRow[]>([]);
  const [hasLoadedEvents, setHasLoadedEvents] = useState(false);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventsNotice, setEventsNotice] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [eventVenue, setEventVenue] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventIsSample, setEventIsSample] = useState(false);
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [pendingDeleteEventId, setPendingDeleteEventId] = useState<string | null>(null);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);

  // Unanswered questions board (anonymous aggregated questions from MongoDB)
  const [unanswered, setUnanswered] = useState<UnansweredQuestionRow[]>([]);
  const [hasLoadedUnanswered, setHasLoadedUnanswered] = useState(false);
  const [isLoadingUnanswered, setIsLoadingUnanswered] = useState(false);
  const [unansweredError, setUnansweredError] = useState<string | null>(null);
  const [unansweredNotice, setUnansweredNotice] = useState<string | null>(null);
  const [updatingUnansweredId, setUpdatingUnansweredId] = useState<string | null>(null);
  const [pendingDeleteUnansweredId, setPendingDeleteUnansweredId] = useState<string | null>(null);
  const [deletingUnansweredId, setDeletingUnansweredId] = useState<string | null>(null);

  const clearFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const acceptSelectedFile = (file: File | null) => {
    if (!file) {
      setSelectedFile(null);
      setUploadState("idle");
      setStatusMessage("");
      return;
    }

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setSelectedFile(null);
      clearFileInput();
      setUploadState("rejected");
      setStatusMessage(
        `"${file.name}" was rejected because only text PDF files (.pdf) are accepted.`
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      clearFileInput();
      setUploadState("rejected");
      setStatusMessage(`"${file.name}" is empty. Please choose a valid PDF.`);
      return;
    }

    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      clearFileInput();
      setUploadState("rejected");
      setStatusMessage(
        `"${file.name}" is larger than 4 MB. Please pick a smaller PDF.`
      );
      return;
    }

    setSelectedFile(file);
    setUploadState("idle");
    setStatusMessage("");
  };

  const refreshDocuments = async (overridePassword?: string) => {
    const activePassword = overridePassword ?? password;
    if (!activePassword.trim()) {
      setDocsError("Enter your ADMIN_PASSWORD above first to load the document list.");
      return;
    }

    setIsLoadingDocs(true);
    try {
      const res = await fetch("/api/admin/documents", {
        cache: "no-store",
        headers: {
          [ADMIN_PASSWORD_HEADER]: activePassword,
        },
      });
      const data = (await res.json().catch(() => ({}))) as DocumentsApiResponse;
      if (!res.ok) {
        setDocsError(
          data.error || "Could not load document list from Pinecone."
        );
        return;
      }
      setDocsError(null);
      setHasLoadedDocs(true);
      setDocuments(Array.isArray(data.documents) ? data.documents : []);
    } catch {
      setDocsError("Could not reach the server to load the document list.");
    } finally {
      setIsLoadingDocs(false);
    }
  };

  const handleDeleteDocument = async (source: string) => {
    if (!password.trim()) {
      setDocsError("Enter your ADMIN_PASSWORD above first to delete a document.");
      setPendingDeleteSource(null);
      return;
    }

    setDeletingSource(source);
    setDocsError(null);
    setDocsNotice(null);

    try {
      const res = await fetch("/api/admin/documents", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          [ADMIN_PASSWORD_HEADER]: password,
        },
        body: JSON.stringify({ source }),
      });

      const data = (await res.json().catch(() => ({}))) as DeleteDocResult;
      if (!res.ok) {
        setDocsError(data.error || `Could not delete "${source}".`);
        return;
      }

      setPendingDeleteSource(null);
      setDocuments((prev) => prev.filter((doc) => doc.source !== source));
      setDocsNotice(
        `Deleted "${source}" and ${data.deletedChunks ?? 0} stored chunk${data.deletedChunks === 1 ? "" : "s"}.`
      );
    } catch {
      setDocsError("Could not reach the server to delete the document.");
    } finally {
      setDeletingSource(null);
    }
  };

  const refreshEvents = async (overridePassword?: string) => {
    const activePassword = overridePassword ?? password;
    if (!activePassword.trim()) {
      setEventsError("Enter your ADMIN_PASSWORD above first to load events.");
      return;
    }

    setIsLoadingEvents(true);
    setEventsError(null);
    try {
      const res = await fetch("/api/admin/events", {
        cache: "no-store",
        headers: { [ADMIN_PASSWORD_HEADER]: activePassword },
      });
      const data = (await res.json().catch(() => ({}))) as EventsApiResponse;
      if (!res.ok) {
        setEventsError(data.error || "Could not load events from MongoDB Atlas.");
        return;
      }
      setHasLoadedEvents(true);
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch {
      setEventsError("Could not reach the server to load events.");
    } finally {
      setIsLoadingEvents(false);
    }
  };

  const handleAddEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (isAddingEvent) return;

    if (!password.trim()) {
      setEventsError("Enter your ADMIN_PASSWORD above first to add an event.");
      return;
    }

    setIsAddingEvent(true);
    setEventsError(null);
    setEventsNotice(null);

    try {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [ADMIN_PASSWORD_HEADER]: password,
        },
        body: JSON.stringify({
          title: eventTitle,
          date: eventDate,
          time: eventTime,
          venue: eventVenue,
          description: eventDescription,
          isSample: eventIsSample,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as EventsApiResponse;
      if (!res.ok) {
        setEventsError(data.error || "Could not add this event.");
        return;
      }

      setEventsNotice(`Added event "${data.event?.title ?? eventTitle.trim()}".`);
      setEventTitle("");
      setEventDate("");
      setEventTime("");
      setEventVenue("");
      setEventDescription("");
      setEventIsSample(false);
      void refreshEvents(password);
    } catch {
      setEventsError("Could not reach the server while adding the event.");
    } finally {
      setIsAddingEvent(false);
    }
  };

  const handleDeleteEvent = async (id: string, title: string) => {
    if (!password.trim()) {
      setEventsError("Enter your ADMIN_PASSWORD above first to delete an event.");
      setPendingDeleteEventId(null);
      return;
    }

    setDeletingEventId(id);
    setEventsError(null);
    setEventsNotice(null);

    try {
      const res = await fetch("/api/admin/events", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          [ADMIN_PASSWORD_HEADER]: password,
        },
        body: JSON.stringify({ id }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setEventsError(data.error || `Could not delete "${title}".`);
        return;
      }

      setPendingDeleteEventId(null);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      setEventsNotice(`Deleted event "${title}".`);
    } catch {
      setEventsError("Could not reach the server to delete the event.");
    } finally {
      setDeletingEventId(null);
    }
  };

  const refreshUnanswered = async (overridePassword?: string) => {
    const activePassword = overridePassword ?? password;
    if (!activePassword.trim()) {
      setUnansweredError(
        "Enter your ADMIN_PASSWORD above first to load unanswered questions."
      );
      return;
    }

    setIsLoadingUnanswered(true);
    try {
      const res = await fetch("/api/admin/unanswered", {
        cache: "no-store",
        headers: {
          [ADMIN_PASSWORD_HEADER]: activePassword,
        },
      });
      const data = (await res.json().catch(() => ({}))) as UnansweredApiResponse;
      if (!res.ok) {
        setUnansweredError(
          data.error || "Could not load unanswered questions."
        );
        return;
      }
      setUnansweredError(null);
      setHasLoadedUnanswered(true);
      setUnanswered(Array.isArray(data.questions) ? data.questions : []);
    } catch {
      setUnansweredError(
        "Could not reach the server to load unanswered questions."
      );
    } finally {
      setIsLoadingUnanswered(false);
    }
  };

  const handleToggleUnansweredStatus = async (
    row: UnansweredQuestionRow,
    nextStatus: "open" | "resolved"
  ) => {
    if (!password.trim()) {
      setUnansweredError(
        "Enter your ADMIN_PASSWORD above first to update question status."
      );
      return;
    }

    setUpdatingUnansweredId(row.id);
    setUnansweredError(null);
    setUnansweredNotice(null);

    try {
      const res = await fetch("/api/admin/unanswered", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          [ADMIN_PASSWORD_HEADER]: password,
        },
        body: JSON.stringify({ id: row.id, status: nextStatus }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setUnansweredError(
          data.error || "Could not update unanswered question status."
        );
        return;
      }

      setUnanswered((prev) =>
        prev.map((q) => (q.id === row.id ? { ...q, status: nextStatus } : q))
      );
      setUnansweredNotice(
        nextStatus === "resolved"
          ? "Marked question as Resolved."
          : "Reopened question."
      );
    } catch {
      setUnansweredError("Could not reach the server to update status.");
    } finally {
      setUpdatingUnansweredId(null);
    }
  };

  const handleDeleteUnanswered = async (id: string) => {
    if (!password.trim()) {
      setUnansweredError(
        "Enter your ADMIN_PASSWORD above first to delete an unanswered question."
      );
      setPendingDeleteUnansweredId(null);
      return;
    }

    setDeletingUnansweredId(id);
    setUnansweredError(null);
    setUnansweredNotice(null);

    try {
      const res = await fetch("/api/admin/unanswered", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          [ADMIN_PASSWORD_HEADER]: password,
        },
        body: JSON.stringify({ id }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setUnansweredError(
          data.error || "Could not delete unanswered question."
        );
        return;
      }

      setPendingDeleteUnansweredId(null);
      setUnanswered((prev) => prev.filter((q) => q.id !== id));
      setUnansweredNotice("Deleted unanswered question.");
    } catch {
      setUnansweredError(
        "Could not reach the server to delete the unanswered question."
      );
    } finally {
      setDeletingUnansweredId(null);
    }
  };

  const handleLoadFaqs = async () => {
    if (isLoadingFaqs) return;

    if (!password.trim()) {
      setFaqLoadStatus({
        kind: "error",
        message: "Enter your ADMIN_PASSWORD first to load FAQ entries.",
      });
      return;
    }

    setIsLoadingFaqs(true);
    setFaqLoadStatus({ kind: "idle", message: "" });

    try {
      const response = await fetch("/api/admin/load-faqs", {
        method: "POST",
        headers: {
          [ADMIN_PASSWORD_HEADER]: password,
        },
      });

      const data = (await response.json().catch(() => ({}))) as LoadFaqResult;

      if (!response.ok) {
        setFaqLoadStatus({
          kind: "error",
          message:
            data.error || "Could not load FAQ entries into Pinecone.",
        });
        return;
      }

      setFaqLoadStatus({
        kind: "success",
        message: `Loaded ${data.total ?? SAMPLE_FAQS.length} FAQ entries into Pinecone (${data.inserted ?? 0} new, ${data.updated ?? 0} updated, ${data.removed ?? 0} removed) with ${data.dimensions ?? 768}-dimension embeddings.`,
      });
      void refreshDocuments(password);
    } catch {
      setFaqLoadStatus({
        kind: "error",
        message:
          "Could not reach the server. Please check your connection and try again.",
      });
    } finally {
      setIsLoadingFaqs(false);
    }
  };

  const handleCreatePineconeIndex = async () => {
    if (isCreatingIndex) return;

    if (!password.trim()) {
      setCreateIndexStatus({
        kind: "error",
        message: "Enter your ADMIN_PASSWORD above first.",
      });
      return;
    }

    setIsCreatingIndex(true);
    setCreateIndexStatus({ kind: "idle", message: "" });

    try {
      const response = await fetch("/api/admin/create-pinecone-index", {
        method: "POST",
        headers: {
          [ADMIN_PASSWORD_HEADER]: password,
        },
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setCreateIndexStatus({
          kind: "error",
          message:
            data.error ||
            data.message ||
            "Could not create the campusgenie-gemini index.",
        });
        return;
      }

      setCreateIndexStatus({
        kind: "success",
        message:
          data.message ||
          'Created "campusgenie-gemini" (768 dim, cosine, raw dense_vector). Set PINECONE_INDEX to "campusgenie-gemini" in Settings > Secrets and restart.',
      });
    } catch {
      setCreateIndexStatus({
        kind: "error",
        message:
          "Could not reach the server. Please check your connection and try again.",
      });
    } finally {
      setIsCreatingIndex(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    acceptSelectedFile(e.target.files?.[0] ?? null);
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (uploadState !== "progress") {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (uploadState !== "progress") {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploadState === "progress") return;
    const droppedFile = e.dataTransfer.files?.[0] ?? null;
    acceptSelectedFile(droppedFile);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (uploadState === "progress") return;

    if (!password.trim()) {
      setUploadState("rejected");
      setStatusMessage("Enter your ADMIN_PASSWORD first to upload a PDF.");
      return;
    }

    if (!selectedFile) {
      setUploadState("rejected");
      setStatusMessage("Choose a PDF file under 4 MB first.");
      return;
    }

    setUploadState("progress");
    setStatusMessage(
      `Uploading "${selectedFile.name}", extracting text page by page, creating embeddings, and storing vectors in Pinecone…`
    );

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("category", category);
      formData.append("documentType", documentType);

      const response = await fetch("/api/admin/upload", {
        method: "POST",
        headers: {
          [ADMIN_PASSWORD_HEADER]: password,
        },
        body: formData,
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as UploadResult;

      if (!response.ok) {
        setUploadState("rejected");
        setStatusMessage(
          data.error || "Upload failed. Please check the file and try again."
        );
        return;
      }

      const replacedNote =
        (data.replacedChunks ?? 0) > 0
          ? ` Replaced ${data.replacedChunks} old chunk${data.replacedChunks === 1 ? "" : "s"} with the same file name.`
          : "";

      setUploadState("success");
      setStatusMessage(
        `Saved "${data.filename}" as ${formatDocumentTypeLabel(data.documentType)} (${data.pagesWithText ?? 0}/${data.totalPages ?? 0} pages with text, ${data.chunksSaved ?? 0} chunks, ${data.dimensions ?? 768}-dim embeddings).${replacedNote}`
      );
      setSelectedFile(null);
      clearFileInput();
      void refreshDocuments(password);
    } catch (error) {
      setUploadState("rejected");
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatusMessage(
          "The upload took longer than 90 seconds and was stopped. Try splitting the PDF into fewer pages and uploading again."
        );
      } else {
        setStatusMessage(
          "Could not reach the server while uploading. Check your connection and try again."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  return (
    <AppShell activePath="/admin">
      <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12">
        <header className="mb-8">
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#9a9a9a]">
            <span>{COLLEGE_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>Admin tools</span>
          </div>
          <h1 className="text-[30px] sm:text-[40px] font-medium tracking-[-0.04em] leading-[1.12] text-white [text-wrap:balance]">
            Manage campus{" "}
            <span className="font-editorial text-[1.12em] text-[#b4b4bc]">
              documents.
            </span>
          </h1>
          <p className="mt-3 max-w-[600px] text-[14.5px] sm:text-[15px] leading-relaxed text-[#9a9a9a]">
            Enter your server <code className="text-[#d8d8de]">ADMIN_PASSWORD</code>{" "}
            to upload text-based PDFs (under 4 MB), reload the shared FAQ file, or
            view documents stored in Pinecone.
          </p>
        </header>

        {/* Shared Admin Password */}
        <section
          aria-labelledby="auth-heading"
          className="mb-6 rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6"
        >
          <h2 id="auth-heading" className="text-[15px] font-medium text-white mb-1">
            Admin access
          </h2>
          <p className="text-[12.5px] text-[#8d8d95] mb-3.5">
            This is your own app password (unrelated to your MongoDB Atlas
            password). It is checked on the server and never saved in your browser.
          </p>
          <div className="relative flex items-center">
            <label htmlFor="admin-password" className="sr-only">
              Admin password
            </label>
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter ADMIN_PASSWORD from your server secrets"
              autoComplete="off"
              className="h-11 w-full rounded-[8px] border border-white/14 bg-black/60 px-3.5 pr-16 text-[14px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2 rounded-[5px] px-2.5 py-1 text-[12px] font-medium text-[#a1a1aa] hover:text-white whitespace-nowrap"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </section>

        {/* Stage 5: Real PDF Upload form */}
        <section
          aria-labelledby="upload-heading"
          className="mb-6 rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6"
        >
          <div className="mb-5">
            <h2 id="upload-heading" className="text-[16px] font-medium text-white">
              Upload PDF document
            </h2>
            <p className="mt-1 text-[12.5px] text-[#8d8d95]">
              Text PDFs only · Max size 4 MB · Drag and drop or click Choose PDF ·
              Re-uploading the same file name replaces its old chunks
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {/* Document type & Category pickers */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pdf-document-type"
                  className="mb-1.5 block text-[13px] font-medium text-[#d8d8de]"
                >
                  Document type
                </label>
                <select
                  id="pdf-document-type"
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value as DocumentType)}
                  className="h-11 w-full rounded-[8px] border border-white/14 bg-black/70 px-3.5 text-[14px] text-white focus:border-white/40 focus:outline-none"
                >
                  {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#0b0b0e] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pdf-category"
                  className="mb-1.5 block text-[13px] font-medium text-[#d8d8de]"
                >
                  Category
                </label>
                <select
                  id="pdf-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FaqCategory)}
                  className="h-11 w-full rounded-[8px] border border-white/14 bg-black/70 px-3.5 text-[14px] text-white focus:border-white/40 focus:outline-none"
                >
                  {FAQ_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#0b0b0e] text-white">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Drag-and-drop + native label file picker */}
            <div>
              <label
                htmlFor="pdf-file"
                className="mb-1.5 block text-[13px] font-medium text-[#d8d8de]"
              >
                PDF file
              </label>
              <div
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex flex-col gap-3 rounded-[9px] border border-dashed p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                  isDragging
                    ? "border-white/60 bg-white/[0.08]"
                    : "border-white/20 bg-black/45"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[13.5px] text-white truncate">
                    {isDragging
                      ? "Drop your PDF here"
                      : selectedFile
                      ? selectedFile.name
                      : "No file selected"}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#8d8d95] tabular-nums">
                    {selectedFile
                      ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload`
                      : "Drag and drop a .pdf here, or click Choose PDF (max 4 MB)"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    id="pdf-file"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileChange}
                    disabled={uploadState === "progress"}
                    className="sr-only"
                  />
                  <label
                    htmlFor="pdf-file"
                    className={`btn-ghost h-10 px-3.5 text-[13px] whitespace-nowrap cursor-pointer ${
                      uploadState === "progress"
                        ? "pointer-events-none opacity-45"
                        : ""
                    }`}
                  >
                    Choose PDF
                  </label>
                  {selectedFile && uploadState !== "progress" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setUploadState("idle");
                        setStatusMessage("");
                        clearFileInput();
                      }}
                      className="text-[12.5px] text-[#9a9a9a] hover:text-white px-2 py-2 whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {uploadState !== "idle" && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-[8px] border px-4 py-3 text-[13px] leading-relaxed ${
                  uploadState === "rejected"
                    ? "border-red-400/35 bg-red-950/25 text-red-100"
                    : uploadState === "success"
                    ? "border-emerald-400/30 bg-emerald-950/20 text-emerald-100"
                    : "border-white/20 bg-white/[0.04] text-[#e5e5ea]"
                }`}
              >
                <div className="font-medium mb-1">
                  {uploadState === "progress" && "Processing PDF…"}
                  {uploadState === "success" && "Upload complete"}
                  {uploadState === "rejected" && "Upload rejected"}
                </div>
                <p
                  className={
                    uploadState === "rejected"
                      ? "text-red-200/85"
                      : uploadState === "success"
                      ? "text-emerald-200/85"
                      : "text-[#b8b8c0]"
                  }
                >
                  {statusMessage}
                </p>
                {uploadState === "progress" && (
                  <div
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                    aria-hidden="true"
                  >
                    <div className="cg-progress-bar h-full w-1/3 rounded-full bg-white/80" />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={uploadState === "progress"}
                className="btn-solid h-11 px-5 text-[13.5px] whitespace-nowrap"
              >
                {uploadState === "progress" ? "Uploading…" : "Upload PDF"}
              </button>
              <span className="text-[12px] text-[#8d8d95]">
                Scanned image PDFs with no selectable text are rejected.
              </span>
            </div>
          </form>
        </section>

        {/* Stage 4: FAQ vector loader */}
        <section
          aria-labelledby="faq-loader-heading"
          className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6"
        >
          <div className="mb-4">
            <h2
              id="faq-loader-heading"
              className="text-[16px] font-medium text-white"
            >
              Reload FAQ entries into Pinecone
            </h2>
            <p className="mt-1 text-[12.5px] text-[#8d8d95]">
              Reads <code className="text-[#c8c8ce]">data/faqs.json</code> (
              <span className="tabular-nums">{SAMPLE_FAQS.length}</span> entries)
              · Upserts without duplicates
            </p>
          </div>

          {faqLoadStatus.kind !== "idle" && (
            <div
              role="status"
              aria-live="polite"
              className={`mb-4 rounded-[8px] border px-4 py-3 text-[13px] leading-relaxed ${
                faqLoadStatus.kind === "error"
                  ? "border-red-400/35 bg-red-950/25 text-red-100"
                  : "border-emerald-400/30 bg-emerald-950/20 text-emerald-100"
              }`}
            >
              {faqLoadStatus.message}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleLoadFaqs()}
              disabled={isLoadingFaqs}
              className="btn-ghost h-10 px-4 text-[13px] whitespace-nowrap"
            >
              {isLoadingFaqs ? "Loading FAQ embeddings…" : "Load FAQ entries into Pinecone"}
            </button>
            <span className="text-[12px] text-[#8d8d95]">
              Index: <code className="text-[#c8c8ce]">PINECONE_INDEX</code>{" "}
              (768 dims, cosine)
            </span>
          </div>

          {/* Temporary one-click raw dense_vector index creation */}
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="mb-2.5 text-[12.5px] text-[#8d8d95]">
              Temporary setup tool: create{" "}
              <code className="text-[#c8c8ce]">campusgenie-gemini</code> with a
              true raw <code className="text-[#c8c8ce]">dense_vector</code> field
              (768 dim, cosine) for Gemini embeddings.
            </p>

            {createIndexStatus.kind !== "idle" && (
              <div
                role="status"
                aria-live="polite"
                className={`mb-3 rounded-[8px] border px-4 py-3 text-[13px] leading-relaxed ${
                  createIndexStatus.kind === "error"
                    ? "border-red-400/35 bg-red-950/25 text-red-100"
                    : "border-emerald-400/30 bg-emerald-950/20 text-emerald-100"
                }`}
              >
                {createIndexStatus.message}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleCreatePineconeIndex()}
              disabled={isCreatingIndex}
              className="btn-ghost h-9 px-3.5 text-[12.5px] whitespace-nowrap"
            >
              {isCreatingIndex
                ? "Creating campusgenie-gemini…"
                : "Create campusgenie-gemini index (temporary)"}
            </button>
          </div>
        </section>

        {/* Protected document list from Pinecone */}
        <section aria-labelledby="documents-heading" className="mt-10">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="documents-heading" className="text-[16px] font-medium text-white">
              Documents in Pinecone
            </h2>
            <div className="flex items-center gap-3">
              {hasLoadedDocs && (
                <span className="text-[12.5px] text-[#8d8d95] tabular-nums whitespace-nowrap">
                  {documents.length} source{documents.length === 1 ? "" : "s"}
                </span>
              )}
              <button
                type="button"
                onClick={() => void refreshDocuments()}
                disabled={isLoadingDocs}
                className="btn-ghost h-8 px-3 text-[12px] whitespace-nowrap"
              >
                {hasLoadedDocs ? "Refresh" : "Load list"}
              </button>
            </div>
          </div>

          {docsNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-[12px] border border-emerald-400/30 bg-emerald-950/20 px-5 py-3.5 text-[13px] text-emerald-100"
            >
              {docsNotice}
            </div>
          )}

          {docsError ? (
            <div className="rounded-[12px] border border-amber-300/25 bg-amber-950/20 px-5 py-4 text-[13px] text-amber-100">
              {docsError}
            </div>
          ) : isLoadingDocs ? (
            <div className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 px-5 py-8 text-center text-[13.5px] text-[#9a9a9a]">
              Loading documents from Pinecone…
            </div>
          ) : !hasLoadedDocs ? (
            <div className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 px-5 py-8 text-center text-[13.5px] text-[#9a9a9a]">
              Protected by your admin password. Enter{" "}
              <code className="text-[#d8d8de]">ADMIN_PASSWORD</code> above and
              click <span className="text-white">Load list</span>.
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 px-5 py-8 text-center text-[13.5px] text-[#9a9a9a]">
              No documents or FAQ entries are stored in Pinecone yet. Upload a
              PDF or load <code className="text-[#d8d8de]">data/faqs.json</code>{" "}
              above.
            </div>
          ) : (
            <div className="overflow-hidden rounded-[12px] border border-white/14 bg-[#0b0b0e]/90">
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11.5px] font-medium uppercase tracking-[0.05em] text-[#8d8d95]">
                      <th className="px-5 py-3">Document</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Pages</th>
                      <th className="px-4 py-3 text-right">Chunks</th>
                      <th className="px-4 py-3 text-right">Updated</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] text-[13.5px]">
                    {documents.map((doc) => {
                      const isConfirming = pendingDeleteSource === doc.source;
                      const isDeleting = deletingSource === doc.source;
                      return (
                        <tr
                          key={doc.source}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="px-5 py-3.5 font-medium text-white">
                            <div className="flex items-center gap-2.5">
                              <span className="truncate">{doc.source}</span>
                              {doc.isSample && (
                                <span className="sample-tag shrink-0">Sample</span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-[#d8d8de] whitespace-nowrap">
                            {formatDocumentTypeLabel(doc.documentType)}
                          </td>
                          <td className="px-4 py-3.5 text-[#a1a1aa]">{doc.category}</td>
                          <td className="px-4 py-3.5 text-right text-[#d8d8de] tabular-nums">
                            {doc.pageCount ?? "—"}
                          </td>
                          <td className="px-4 py-3.5 text-right text-[#a1a1aa] tabular-nums">
                            {doc.chunkCount}
                          </td>
                          <td className="px-4 py-3.5 text-right text-[#8d8d95] tabular-nums whitespace-nowrap">
                            {doc.addedAt}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDeleteDocument(doc.source)}
                                  className="rounded-[6px] border border-red-400/50 bg-red-950/50 px-2.5 py-1 text-[12px] font-medium text-red-100 hover:bg-red-900/60 disabled:opacity-50"
                                >
                                  {isDeleting ? "Deleting…" : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setPendingDeleteSource(null)}
                                  className="px-1.5 py-1 text-[12px] text-[#9a9a9a] hover:text-white"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setDocsNotice(null);
                                  setPendingDeleteSource(doc.source);
                                }}
                                className="rounded-[6px] border border-white/12 px-2.5 py-1 text-[12px] text-[#b4b4bc] hover:border-red-400/45 hover:text-red-200 transition-colors"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-white/[0.08] sm:hidden">
                {documents.map((doc) => {
                  const isConfirming = pendingDeleteSource === doc.source;
                  const isDeleting = deletingSource === doc.source;
                  return (
                    <li key={doc.source} className="px-4 py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13.5px] font-medium text-white break-all">
                          {doc.source}
                        </span>
                        {doc.isSample && <span className="sample-tag shrink-0">Sample</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#8d8d95] tabular-nums">
                        <span className="text-[#d8d8de]">
                          {formatDocumentTypeLabel(doc.documentType)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {doc.pageCount ? `${doc.pageCount} pages` : "FAQ"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.chunkCount} chunks</span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.addedAt}</span>
                      </div>
                      <div>
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteDocument(doc.source)}
                              className="rounded-[6px] border border-red-400/50 bg-red-950/50 px-3 py-1.5 text-[12px] font-medium text-red-100 disabled:opacity-50"
                            >
                              {isDeleting ? "Deleting…" : "Confirm delete"}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setPendingDeleteSource(null)}
                              className="px-2 py-1.5 text-[12px] text-[#9a9a9a] hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDocsNotice(null);
                              setPendingDeleteSource(doc.source);
                            }}
                            className="rounded-[6px] border border-white/12 px-3 py-1.5 text-[12px] text-[#b4b4bc] hover:border-red-400/45 hover:text-red-200"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {/* Live Events Database Manager */}
        <section
          aria-labelledby="events-heading"
          className="mt-10 rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6"
        >
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="events-heading" className="text-[16px] font-medium text-white">
                Manage campus events
              </h2>
              <p className="mt-1 text-[12.5px] text-[#8d8d95]">
                Stored in MongoDB <code className="text-[#c8c8ce]">events</code>{" "}
                collection · Queried live by chat using{" "}
                <code className="text-[#c8c8ce]">Asia/Kolkata</code> date
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshEvents()}
              disabled={isLoadingEvents}
              className="btn-ghost h-8 px-3 text-[12px] whitespace-nowrap"
            >
              {hasLoadedEvents ? "Refresh events" : "Load events"}
            </button>
          </div>

          <form
            onSubmit={(e) => void handleAddEvent(e)}
            className="mb-6 space-y-3 rounded-[10px] border border-white/10 bg-black/45 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="event-title"
                  className="mb-1 block text-[12px] text-[#b8b8c0]"
                >
                  Title
                </label>
                <input
                  id="event-title"
                  type="text"
                  maxLength={120}
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="e.g., AI Coding Workshop"
                  className="h-10 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13.5px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="event-venue"
                  className="mb-1 block text-[12px] text-[#b8b8c0]"
                >
                  Venue
                </label>
                <input
                  id="event-venue"
                  type="text"
                  maxLength={120}
                  value={eventVenue}
                  onChange={(e) => setEventVenue(e.target.value)}
                  placeholder="e.g., Seminar Hall"
                  className="h-10 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13.5px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="event-date"
                  className="mb-1 block text-[12px] text-[#b8b8c0]"
                >
                  Date
                </label>
                <input
                  id="event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="h-10 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13.5px] text-white focus:border-white/40 focus:outline-none [color-scheme:dark]"
                />
              </div>

              <div>
                <label
                  htmlFor="event-time"
                  className="mb-1 block text-[12px] text-[#b8b8c0]"
                >
                  Time
                </label>
                <input
                  id="event-time"
                  type="text"
                  maxLength={40}
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  placeholder="e.g., 10:30 AM"
                  className="h-10 w-full rounded-[7px] border border-white/14 bg-black/65 px-3 text-[13.5px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="event-description"
                className="mb-1 block text-[12px] text-[#b8b8c0]"
              >
                Description
              </label>
              <textarea
                id="event-description"
                rows={2}
                maxLength={500}
                value={eventDescription}
                onChange={(e) => setEventDescription(e.target.value)}
                placeholder="Short summary of the event (max 500 characters)"
                className="w-full rounded-[7px] border border-white/14 bg-black/65 px-3 py-2 text-[13.5px] text-white placeholder:text-[#6f6f78] focus:border-white/40 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#d8d8de] cursor-pointer">
                <input
                  type="checkbox"
                  checked={eventIsSample}
                  onChange={(e) => setEventIsSample(e.target.checked)}
                  className="h-4 w-4 rounded border-white/25 bg-black accent-white"
                />
                <span>Mark as SAMPLE event</span>
              </label>

              <button
                type="submit"
                disabled={isAddingEvent}
                className="btn-solid h-10 px-4 text-[13px] whitespace-nowrap"
              >
                {isAddingEvent ? "Adding…" : "Add event"}
              </button>
            </div>
          </form>

          {eventsNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-[8px] border border-emerald-400/30 bg-emerald-950/20 px-4 py-3 text-[13px] text-emerald-100"
            >
              {eventsNotice}
            </div>
          )}

          {eventsError && (
            <div
              role="alert"
              className="mb-4 rounded-[8px] border border-amber-300/25 bg-amber-950/20 px-4 py-3 text-[13px] text-amber-100"
            >
              {eventsError}
            </div>
          )}

          {isLoadingEvents ? (
            <div className="py-6 text-center text-[13.5px] text-[#9a9a9a]">
              Loading events…
            </div>
          ) : !hasLoadedEvents ? (
            <div className="py-6 text-center text-[13.5px] text-[#9a9a9a]">
              Enter <code className="text-[#d8d8de]">ADMIN_PASSWORD</code> above
              and click <span className="text-white">Load events</span> to view or
              delete saved events.
            </div>
          ) : events.length === 0 ? (
            <div className="py-6 text-center text-[13.5px] text-[#9a9a9a]">
              No events stored yet. Add one above.
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.08] rounded-[10px] border border-white/10 bg-black/35">
              {events.map((ev) => {
                const isConfirming = pendingDeleteEventId === ev.id;
                const isDeleting = deletingEventId === ev.id;
                return (
                  <li
                    key={ev.id}
                    className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-medium text-white">
                          {ev.title}
                        </span>
                        {ev.isSample && <span className="sample-tag">Sample</span>}
                      </div>
                      <div className="text-[12px] text-[#b4b4bc] tabular-nums">
                        {ev.date} · {ev.time} · {ev.venue}
                      </div>
                      <p className="text-[12.5px] text-[#8d8d95] leading-relaxed">
                        {ev.description}
                      </p>
                    </div>
                    <div className="shrink-0 pt-1 sm:pt-0">
                      {isConfirming ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteEvent(ev.id, ev.title)}
                            className="rounded-[6px] border border-red-400/50 bg-red-950/50 px-2.5 py-1 text-[12px] font-medium text-red-100 disabled:opacity-50"
                          >
                            {isDeleting ? "Deleting…" : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setPendingDeleteEventId(null)}
                            className="px-1.5 py-1 text-[12px] text-[#9a9a9a] hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEventsNotice(null);
                            setPendingDeleteEventId(ev.id);
                          }}
                          className="rounded-[6px] border border-white/12 px-2.5 py-1 text-[12px] text-[#b4b4bc] hover:border-red-400/45 hover:text-red-200 transition-colors"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Unanswered Questions Board (anonymous aggregated questions) */}
        <section className="rounded-[12px] border border-white/14 bg-[#0b0b0e]/90 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-medium text-white">
                Unanswered questions board
              </h2>
              <p className="mt-1 text-[13px] text-[#9a9a9a]">
                Anonymous campus questions that received &ldquo;I don&rsquo;t
                know&rdquo;, grouped by topic and sorted most-asked first.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshUnanswered()}
              disabled={isLoadingUnanswered}
              className="btn-ghost h-8 px-3 text-[12px] whitespace-nowrap"
            >
              {hasLoadedUnanswered ? "Refresh board" : "Load board"}
            </button>
          </div>

          {unansweredNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-[8px] border border-emerald-400/30 bg-emerald-950/20 px-4 py-3 text-[13px] text-emerald-100"
            >
              {unansweredNotice}
            </div>
          )}

          {unansweredError && (
            <div
              role="alert"
              className="mb-4 rounded-[8px] border border-amber-300/25 bg-amber-950/20 px-4 py-3 text-[13px] text-amber-100"
            >
              {unansweredError}
            </div>
          )}

          {isLoadingUnanswered ? (
            <div className="py-6 text-center text-[13.5px] text-[#9a9a9a]">
              Loading unanswered questions…
            </div>
          ) : !hasLoadedUnanswered ? (
            <div className="py-6 text-center text-[13.5px] text-[#9a9a9a]">
              Enter <code className="text-[#d8d8de]">ADMIN_PASSWORD</code> above
              and click <span className="text-white">Load board</span> to view
              unanswered student questions.
            </div>
          ) : unanswered.length === 0 ? (
            <div className="py-6 text-center text-[13.5px] text-[#9a9a9a]">
              No unanswered campus questions recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.08] rounded-[10px] border border-white/10 bg-black/35">
              {unanswered.map((item) => {
                const isResolved = item.status === "resolved";
                const isUpdating = updatingUnansweredId === item.id;
                const isConfirming = pendingDeleteUnansweredId === item.id;
                const isDeleting = deletingUnansweredId === item.id;

                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p
                        className={`text-[14px] leading-snug break-words ${
                          isResolved
                            ? "text-[#9a9a9a] line-through decoration-white/25"
                            : "font-medium text-white"
                        }`}
                      >
                        {item.question}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#9a9a9a] tabular-nums">
                        <span className="rounded-[5px] border border-white/14 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-white">
                          Asked {item.timesAsked}{" "}
                          {item.timesAsked === 1 ? "time" : "times"}
                        </span>
                        <span>{formatLanguageTag(item.language)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.date}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 text-[10.5px] font-medium ${
                            isResolved
                              ? "border-emerald-400/35 bg-emerald-950/30 text-emerald-200"
                              : "border-amber-400/35 bg-amber-950/30 text-amber-200"
                          }`}
                        >
                          {isResolved ? "Resolved" : "Open"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isUpdating || isDeleting}
                        onClick={() =>
                          void handleToggleUnansweredStatus(
                            item,
                            isResolved ? "open" : "resolved"
                          )
                        }
                        className={`rounded-[6px] border px-2.5 py-1 text-[12px] font-medium transition-colors disabled:opacity-50 ${
                          isResolved
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25"
                            : "border-white/14 bg-white/[0.04] text-[#d8d8de] hover:border-emerald-400/45 hover:text-emerald-100"
                        }`}
                      >
                        {isUpdating
                          ? "Saving…"
                          : isResolved
                          ? "Reopen"
                          : "Resolved"}
                      </button>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeleting || isUpdating}
                            onClick={() => void handleDeleteUnanswered(item.id)}
                            className="rounded-[6px] border border-red-400/50 bg-red-950/50 px-2.5 py-1 text-[12px] font-medium text-red-100 disabled:opacity-50"
                          >
                            {isDeleting ? "Deleting…" : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setPendingDeleteUnansweredId(null)}
                            className="px-1.5 py-1 text-[12px] text-[#9a9a9a] hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => {
                            setUnansweredNotice(null);
                            setPendingDeleteUnansweredId(item.id);
                          }}
                          className="rounded-[6px] border border-white/12 px-2.5 py-1 text-[12px] text-[#b4b4bc] hover:border-red-400/45 hover:text-red-200 transition-colors disabled:opacity-50"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
