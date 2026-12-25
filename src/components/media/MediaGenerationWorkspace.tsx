"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
  ArrowUp,
  CalendarClock,
  Download,
  FolderOpen,
  ImagePlus,
  Images,
  Menu,
  Play,
  Share2,
  Sparkles,
  Square,
  SquarePen,
  Video,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageShell } from "@/components/ui/PageShell";
import type { OrganizationAsset } from "@/lib/organization-assets";
import { OrganizationAssetPicker } from "./OrganizationAssetPicker";
import { SocialPublishModal, type PublishConfig } from "./SocialPublishModal";
import "./media-studio.css";

type StudioMedia = {
  id: string;
  type: "image" | "video";
  title: string;
  assetUrl: string;
  aspectRatio: string;
  prompt: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  media?: StudioMedia;
  attachments?: string[];
  failed?: boolean;
};

type Chat = { id: string; title: string; updatedAt: string; messages: ChatMessage[] };

/** A photo or video waiting to be sent: a file from this device or one the institute already has. */
type Attachment = { id: string; name: string; isVideo: boolean; preview?: string; file?: File; assetKey?: string };

type Making = { chatId: string; kind?: "image" | "video"; title?: string; aspectRatio?: string };

const MAX_ATTACHMENTS = 6;
const EXAMPLES = [
  "Admission poster for our new Class 11 batch",
  "Hindi mein ek motivational post, exam se pehle ke liye",
  "A 10 second reel that welcomes new students",
];

const createId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const ratioStyle = (ratio?: string) => {
  const [width, height] = String(ratio || "").split(":").map(Number);
  return width && height ? { aspectRatio: `${width} / ${height}`, "--ms-ratio": width / height } as React.CSSProperties : undefined;
};

function readChats(storageKey: string): Chat[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
    return Array.isArray(parsed) ? parsed.filter((chat) => chat?.id && Array.isArray(chat.messages)) : [];
  } catch {
    return [];
  }
}

function toStudioMedia(item: any): StudioMedia | null {
  if (!item?.assetUrl || (item.type !== "image" && item.type !== "video")) return null;
  return {
    id: String(item.id),
    type: item.type,
    title: String(item.prompt || "").slice(0, 80),
    assetUrl: String(item.assetUrl),
    aspectRatio: String(item.aspectRatio || ""),
    prompt: String(item.prompt || ""),
  };
}

export function MediaGenerationWorkspace() {
  const { data: session, status } = useSession();
  const user = session?.user as { id?: string; role?: string; allowedTools?: string[] } | undefined;
  const hasAccess = user?.role === "SYSTEM_ADMIN" || Boolean(user?.allowedTools?.includes("media-studio"));
  const storageKey = user?.id ? `nexora-media-chats:${user.id}` : null;

  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [recent, setRecent] = useState<StudioMedia[] | null>(null);
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [making, setMaking] = useState<Making | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [publishConfig, setPublishConfig] = useState<PublishConfig | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const chat = useMemo(() => chats.find((item) => item.id === chatId) || null, [chats, chatId]);
  const messages = chat?.messages || [];
  const makingHere = making && making.chatId === chatId ? making : null;

  // Chats stay on this device, separately for each person who signs in.
  useEffect(() => {
    if (!storageKey) return;
    setChats(readChats(storageKey));
    setChatId(null);
    setLoadedKey(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || loadedKey !== storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(chats.slice(0, 60)));
    } catch {
      // Storage is full or blocked; the chat still works until the page closes.
    }
  }, [chats, loadedKey, storageKey]);

  useEffect(() => {
    if (!hasAccess) return;
    fetch("/api/content-studio/media-generate?historyOnly=1&limit=8", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("history"))))
      .then((data) => setRecent((data.savedMedia || []).map(toStudioMedia).filter(Boolean)))
      .catch(() => setRecent([]));
  }, [hasAccess]);

  useEffect(() => {
    if (!making) return;
    setSeconds(0);
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [making?.chatId, making?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, makingHere?.kind, chatId]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 200)}px`;
  }, [text, chatId]);

  const addMessage = useCallback((id: string, message: ChatMessage) => {
    setChats((current) =>
      current
        .map((item) => (item.id === id ? { ...item, updatedAt: message.createdAt, messages: [...item.messages, message] } : item))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    );
  }, []);

  const addAttachments = (next: Attachment[]) => {
    if (attachments.length + next.length > MAX_ATTACHMENTS) toast.error(`You can add up to ${MAX_ATTACHMENTS} at a time.`);
    setAttachments((current) => [...current, ...next].slice(0, MAX_ATTACHMENTS));
    inputRef.current?.focus();
  };

  const addFiles = (files: FileList | File[]) => {
    const usable = Array.from(files).filter((file) => /^(image|video)\//.test(file.type));
    if (usable.length < files.length) toast.error("Only photos and videos can be added here.");
    if (usable.length) {
      addAttachments(usable.map((file) => ({
        id: createId(),
        name: file.name,
        isVideo: file.type.startsWith("video/"),
        preview: URL.createObjectURL(file),
        file,
      })));
    }
  };

  const addRecent = (media: StudioMedia) =>
    addAttachments([{ id: createId(), name: media.title || "Earlier media", isVideo: media.type === "video", preview: media.assetUrl, assetKey: `media:${media.id}` }]);

  const startNewChat = () => {
    setChatId(null);
    setListOpen(false);
    setText("");
    setAttachments([]);
    inputRef.current?.focus();
  };

  const send = async (override?: string) => {
    const message = (override ?? text).trim();
    if (!message || making) return;

    const now = new Date().toISOString();
    const id = chat?.id || createId();
    const history = messages
      .filter((item) => !item.failed)
      .slice(-12)
      .map((item) => ({ role: item.role, content: item.content, media: item.media && { id: item.media.id, type: item.media.type, title: item.media.title } }));
    const userMessage: ChatMessage = { id: createId(), role: "user", content: message, createdAt: now, attachments: attachments.map((item) => item.name) };

    if (chat) addMessage(id, userMessage);
    else {
      setChats((current) => [{ id, title: message.length > 60 ? `${message.slice(0, 59)}…` : message, updatedAt: now, messages: [userMessage] }, ...current]);
      setChatId(id);
    }
    const sent = attachments;
    setText("");
    setAttachments([]);
    setMaking({ chatId: id });

    const answer = (content: string, extra: Partial<ChatMessage> = {}) =>
      addMessage(id, { id: createId(), role: "assistant", content, createdAt: new Date().toISOString(), ...extra });
    const controller = new AbortController();
    abortRef.current = controller;
    let startedMaking = false;

    try {
      const form = new FormData();
      form.append("message", message);
      form.append("history", JSON.stringify(history));
      sent.forEach((item) => (item.file ? form.append("files", item.file) : form.append("assetKeys", item.assetKey || "")));

      const response = await fetch("/api/content-studio/media-chat", { method: "POST", body: form, signal: controller.signal });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        answer(data.error || "This could not be sent. Please try again.", { failed: true });
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      const handle = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line);
        if (event.type === "making") {
          startedMaking = true;
          setMaking({ chatId: id, kind: event.kind, title: event.title, aspectRatio: event.aspectRatio });
        } else if (event.type === "reply") {
          finished = true;
          answer(event.reply);
        } else if (event.type === "made") {
          finished = true;
          answer(event.reply, { media: event.media });
          setRecent((current) => [event.media, ...(current || [])].slice(0, 8));
        } else if (event.type === "error") {
          finished = true;
          answer(event.error, { failed: true });
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        lines.forEach(handle);
        if (done) break;
      }
      handle(buffer);
      if (!finished) throw new Error("The answer ended early.");
    } catch (error) {
      if (controller.signal.aborted) {
        answer(startedMaking ? "Stopped. If it was nearly done, it will still show up in the Gallery." : "Stopped.", { failed: true });
      } else {
        console.error(error);
        answer(startedMaking ? "The connection dropped. If it finished, you will find it in the Gallery." : "The connection dropped. Please try again.", { failed: true });
      }
    } finally {
      abortRef.current = null;
      setMaking(null);
    }
  };

  if (status === "loading") return <div className="ms-root" aria-busy="true" />;
  if (!hasAccess) {
    return (
      <PageShell width="workspace" className="py-6">
        <EmptyState icon={Sparkles} title="You don't have Media Studio yet" description="Ask your institute admin to switch it on for you." size="lg" />
      </PageShell>
    );
  }

  const composer = (
    <form
      className="ms-composer"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {attachments.length ? (
        <ul className="ms-attachments">
          {attachments.map((item) => (
            <li key={item.id}>
              {item.isVideo ? <Video aria-hidden /> : item.preview ? <img src={item.preview} alt="" /> : <Images aria-hidden />}
              <span>{item.name}</span>
              <button type="button" aria-label={`Remove ${item.name}`} onClick={() => setAttachments((current) => current.filter((entry) => entry.id !== item.id))}>
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        ref={inputRef}
        value={text}
        rows={1}
        aria-label="Message"
        placeholder={messages.length ? "Ask for a change, or something new" : "Describe a poster, a reel, a thumbnail…"}
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => {
          if (event.clipboardData.files.length) {
            event.preventDefault();
            addFiles(event.clipboardData.files);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void send();
          }
        }}
      />
      <div className="ms-composer-bar">
        <label className="ms-tool">
          <ImagePlus aria-hidden /> Add photo
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={(event) => {
              if (event.target.files?.length) addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <button type="button" className="ms-tool" onClick={() => setPickerOpen(true)}>
          <FolderOpen aria-hidden /> Institute files
        </button>
        {making ? (
          <button type="button" className="ms-send" aria-label="Stop" onClick={() => abortRef.current?.abort()}>
            <Square aria-hidden fill="currentColor" />
          </button>
        ) : (
          <button type="submit" className="ms-send" aria-label="Send" disabled={!text.trim()}>
            <ArrowUp aria-hidden />
          </button>
        )}
      </div>
    </form>
  );

  return (
    <div
      className="ms-root"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        setDragging(false);
        addFiles(event.dataTransfer.files);
      }}
    >
      {publishConfig ? <SocialPublishModal config={publishConfig} onClose={() => setPublishConfig(null)} /> : null}

      {listOpen ? <button type="button" className="ms-scrim" aria-label="Close chats" onClick={() => setListOpen(false)} /> : null}
      <aside className="ms-chats" data-open={listOpen} aria-label="Your chats">
        <button type="button" className="ms-new" onClick={startNewChat}>
          <SquarePen aria-hidden /> New chat
        </button>
        <nav>
          {chats.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={item.id === chatId ? "true" : undefined}
              onClick={() => {
                setChatId(item.id);
                setListOpen(false);
              }}
            >
              {item.title}
            </button>
          ))}
          {!chats.length ? <p>Your chats will be listed here.</p> : null}
        </nav>
        <div className="ms-links">
          <Link href="/content-studio/media/gallery"><Images aria-hidden /> Gallery</Link>
          <Link href="/content-studio/media/scheduler"><CalendarClock aria-hidden /> Scheduler</Link>
        </div>
      </aside>

      <section className="ms-main">
        <button type="button" className="ms-menu" onClick={() => setListOpen(true)}>
          <Menu aria-hidden /> Chats
        </button>

        {!chat ? (
          <div className="ms-start">
            <h1>What should we <em>make</em> today?</h1>
            <p>Say it the way you would tell a designer, in any language. Add a photo if you have one.</p>
            {composer}
            {recent?.length ? (
              <div className="ms-recent">
                <h2>Made recently</h2>
                <ul>
                  {recent.slice(0, 6).map((media) => (
                    <li key={media.id}>
                      <button type="button" title={media.prompt} aria-label={`Use in a new chat: ${media.prompt}`} onClick={() => addRecent(media)}>
                        {media.type === "video" ? (
                          <>
                            <video src={`${media.assetUrl}#t=0.5`} preload="metadata" muted playsInline />
                            <Play aria-hidden fill="currentColor" />
                          </>
                        ) : (
                          <img src={media.assetUrl} alt="" loading="lazy" onError={(event) => event.currentTarget.closest("li")?.remove()} />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : recent ? (
              <ul className="ms-examples">
                {EXAMPLES.map((example) => (
                  <li key={example}>
                    <button type="button" onClick={() => { setText(example); inputRef.current?.focus(); }}>{example}</button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <>
            <div className="ms-thread" aria-live="polite">
              <div className="ms-column">
                {messages.map((message) =>
                  message.role === "user" ? (
                    <div key={message.id} className="ms-user">
                      <p>{message.content}</p>
                      {message.attachments?.length ? <span><Images aria-hidden /> {message.attachments.join(", ")}</span> : null}
                    </div>
                  ) : (
                    <div key={message.id} className="ms-answer" data-failed={message.failed || undefined}>
                      {message.media ? (
                        <MediaCard
                          media={message.media}
                          onShare={() => setPublishConfig({
                            assetUrl: message.media!.assetUrl,
                            assetKey: `media:${message.media!.id}`,
                            platform: message.media!.type === "video" ? "youtube" : "instagram",
                            action: "",
                            prompt: message.media!.prompt,
                            type: message.media!.type,
                          })}
                        />
                      ) : null}
                      <p>{message.content}</p>
                    </div>
                  ),
                )}
                {makingHere ? (
                  <div className="ms-answer">
                    {makingHere.kind ? (
                      <div className="ms-frame ms-making" style={ratioStyle(makingHere.aspectRatio)}>
                        <div>
                          <strong>{makingHere.title || (makingHere.kind === "video" ? "Your video" : "Your image")}</strong>
                          <span>{makingHere.kind === "video" ? "Filming. This takes a minute or two." : "Drawing. This takes under a minute."}</span>
                          <span className="ms-clock">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="ms-thinking">Reading your message</p>
                    )}
                  </div>
                ) : null}
                <div ref={endRef} />
              </div>
            </div>
            <div className="ms-dock">{composer}</div>
          </>
        )}
      </section>

      {dragging ? <div className="ms-drop">Drop photos or videos to add them</div> : null}

      {pickerOpen ? (
        <div className="ms-picker" role="dialog" aria-modal="true" aria-label="Choose from institute files" onMouseDown={(event) => { if (event.target === event.currentTarget) setPickerOpen(false); }}>
          <div>
            <header>
              <h2>Institute files</h2>
              <button type="button" aria-label="Close" onClick={() => setPickerOpen(false)}><X aria-hidden /></button>
            </header>
            <OrganizationAssetPicker
              allowedKinds={["image", "video"]}
              onSelect={(asset: OrganizationAsset | null) => {
                if (!asset) return;
                addAttachments([{ id: createId(), name: asset.name, isVideo: asset.kind === "video", preview: asset.kind === "image" ? asset.previewUrl : undefined, assetKey: asset.assetKey }]);
                setPickerOpen(false);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MediaCard({ media, onShare }: { media: StudioMedia; onShare: () => void }) {
  const [missing, setMissing] = useState(false);
  if (missing) return <div className="ms-missing">This file is no longer on the server.</div>;
  return (
    <figure className="ms-media">
      <div className="ms-frame" style={media.type === "video" ? ratioStyle(media.aspectRatio) : undefined}>
        {media.type === "video" ? (
          <video src={`${media.assetUrl}#t=0.1`} controls playsInline preload="metadata" onError={() => setMissing(true)} />
        ) : (
          <img src={media.assetUrl} alt={media.title || media.prompt} onError={() => setMissing(true)} />
        )}
      </div>
      <figcaption>
        <a href={media.assetUrl} download={`${(media.title || "nexora").replace(/[\\/:*?"<>|]+/g, " ").trim()}.${media.assetUrl.split(".").pop()}`}>
          <Download aria-hidden /> Download
        </a>
        <button type="button" onClick={onShare}><Share2 aria-hidden /> Share</button>
      </figcaption>
    </figure>
  );
}
