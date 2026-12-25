import type { LandingPhotoId } from "@/components/landing/landing-photos";

export type DayStopId = "bus" | "attendance" | "teach" | "paper" | "omr" | "desk" | "publish" | "parents";

export type DayStop = {
    id: DayStopId;
    /** 24-hour time; drives both the label and the clock hands. */
    hour: number;
    minute: number;
    title: string;
    body: string;
    tools: string[];
    photo: LandingPhotoId;
    /** Focal point when the photo is cropped. */
    position: string;
};

export const DAY_STOPS: DayStop[] = [
    {
        id: "bus",
        hour: 7,
        minute: 15,
        title: "Know who is on which bus",
        body: "Keep routes, vehicles, drivers and riders in one list, so the office can answer a parent’s call without ringing the driver.",
        tools: ["transport"],
        photo: "bus",
        position: "50% 72%",
    },
    {
        id: "attendance",
        hour: 8,
        minute: 0,
        title: "Take attendance in one round",
        body: "Open the batch, mark who is absent, late or on leave, and save. The timetable sits next to it and warns you when a teacher is booked for two classes at once.",
        tools: ["attendance", "timetable", "classes"],
        photo: "attendance",
        position: "42% 50%",
    },
    {
        id: "teach",
        hour: 10,
        minute: 0,
        title: "Teach on the board, then keep the board",
        body: "Write on the whiteboard, present your slides, and save the board when the bell rings. Open the same board again for revision.",
        tools: ["whiteboard", "slides"],
        photo: "teaching",
        position: "62% 50%",
    },
    {
        id: "paper",
        hour: 12,
        minute: 30,
        title: "Turn a PDF into a question paper",
        body: "Upload a book chapter or an old paper. Nexora picks out the questions, in Hindi and English, and exports a clean set in Word, or in PDF with your logo on it.",
        tools: ["pdf-to-pdf", "library"],
        photo: "library",
        position: "72% 50%",
    },
    {
        id: "omr",
        hour: 14,
        minute: 0,
        title: "Check OMR sheets with a phone camera",
        body: "Photograph or scan the answer sheets and upload them. Nexora reads the bubbles, shows you the ones it is unsure about, and totals the marks.",
        tools: ["omr-evaluation"],
        photo: "omr",
        position: "22% 50%",
    },
    {
        id: "desk",
        hour: 16,
        minute: 0,
        title: "Answer every question from one record",
        body: "Batch, fees, documents and past conversations open together for each student. Whoever is at the front desk sees the same history.",
        tools: ["students", "members", "task-followups"],
        photo: "frontDesk",
        position: "40% 50%",
    },
    {
        id: "publish",
        hour: 18,
        minute: 0,
        title: "Record once, post everywhere",
        body: "Make posters and videos that carry your institute’s logo, put them on the calendar, and publish to YouTube, Instagram, Facebook and X.",
        tools: ["media-studio", "media-scheduler", "youtube", "instagram"],
        photo: "studio",
        position: "46% 50%",
    },
    {
        id: "parents",
        hour: 20,
        minute: 0,
        title: "Reach parents where they already are",
        body: "Send results, notices and files on WhatsApp and Telegram, and read the WhatsApp replies in the same inbox.",
        tools: ["whatsapp", "telegram"],
        photo: "parent",
        position: "50% 34%",
    },
];

export function formatStopTime(stop: DayStop) {
    const hour = stop.hour % 12 || 12;
    return `${hour}:${String(stop.minute).padStart(2, "0")} ${stop.hour < 12 ? "am" : "pm"}`;
}
