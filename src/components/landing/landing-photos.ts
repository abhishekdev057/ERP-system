// Real photographs used on the public landing page, stored in public/landing.
// All are free for commercial use without attribution (Pexels / Unsplash
// licences); `source` records where each one came from.
export type LandingPhoto = {
    file: string;
    /** Widths available on disk, largest first. */
    widths: [number, number];
    width: number;
    height: number;
    alt: string;
    source: string;
};

const pexels = (id: number) => `https://www.pexels.com/photo/${id}/`;
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}`;

export const LANDING_PHOTOS = {
    screenTimetable: {
        file: "screen-timetable",
        widths: [2200, 1100],
        width: 2200,
        height: 1375,
        alt: "The Nexora timetable: a week of periods for Class 11, Batch A, with subject, teacher and room",
        source: "Captured from the app with made-up names",
    },
    screenAttendance: {
        file: "screen-attendance-phone",
        widths: [780, 390],
        width: 780,
        height: 1600,
        alt: "Taking attendance on a phone: each student has present, absent, late and leave buttons",
        source: "Captured from the app with made-up names",
    },
    campus: {
        file: "campus-walk",
        widths: [1400, 700],
        width: 1400,
        height: 875,
        alt: "Four students in blazers walk and talk on their campus",
        source: unsplash("1737825101103-c35677e6bd45"),
    },
    reader: {
        file: "library-reader",
        widths: [2000, 1000],
        width: 2000,
        height: 1600,
        alt: "A young woman reads beside a library shelf",
        source: pexels(16504587),
    },
    teaching: {
        file: "lecture-hall",
        widths: [1400, 800],
        width: 1400,
        height: 933,
        alt: "A teacher addresses a full lecture hall of adult students",
        source: pexels(40259557),
    },
    smartClass: {
        file: "smart-class",
        widths: [1400, 800],
        width: 1400,
        height: 933,
        alt: "A teacher uses a digital board in front of students in maroon uniforms",
        source: pexels(35551059),
    },
    frontDesk: {
        file: "office-computer",
        widths: [1400, 800],
        width: 1400,
        height: 933,
        alt: "An office worker smiles at her desk beside a computer",
        source: pexels(31112232),
    },
    parent: {
        file: "message-smile",
        widths: [1200, 700],
        width: 1200,
        height: 1500,
        alt: "A woman smiles while reading a message on her phone",
        source: unsplash("1633099795938-c06a0c65d5be"),
    },
    teacher: {
        file: "teacher-circle",
        widths: [900, 480],
        width: 900,
        height: 600,
        alt: "A teacher explains something to students gathered around him",
        source: pexels(22616347),
    },
    attendance: {
        file: "classroom-morning",
        widths: [1400, 800],
        width: 1400,
        height: 933,
        alt: "Students seated in rows of desks in a sunlit classroom",
        source: unsplash("1719159381916-062fa9f435a6"),
    },
    omr: {
        file: "omr-sheet",
        widths: [1400, 800],
        width: 1400,
        height: 1050,
        alt: "A student fills in the bubbles of a pink OMR answer sheet",
        source: pexels(31115182),
    },
    studio: {
        file: "lesson-studio",
        widths: [1400, 800],
        width: 1400,
        height: 648,
        alt: "A presenter records a lesson at a desk in front of a camera and studio light",
        source: pexels(36917952),
    },
    brickLibrary: {
        file: "brick-library",
        widths: [2000, 900],
        width: 2000,
        height: 1500,
        alt: "A young woman reads alone under warm lamps in a library",
        source: unsplash("1544456203-0af5a69f5789"),
    },
    blazers: {
        file: "students-blazers",
        widths: [900, 480],
        width: 900,
        height: 506,
        alt: "College students in blazers read their notes in a lecture hall",
        source: pexels(41816745),
    },
    writing: {
        file: "children-writing",
        widths: [900, 480],
        width: 900,
        height: 506,
        alt: "Two children in blue uniforms write in their notebooks",
        source: unsplash("1692269725911-87697c558be1"),
    },
    trio: {
        file: "library-trio",
        widths: [900, 480],
        width: 900,
        height: 600,
        alt: "Three students study one book together in a library",
        source: pexels(16420457),
    },
    counsellor: {
        file: "office-counsellor",
        widths: [900, 480],
        width: 900,
        height: 510,
        alt: "A staff member sits at an office desk with a laptop",
        source: unsplash("1770627016447-cb9d29ed0398"),
    },
} satisfies Record<string, LandingPhoto>;

export type LandingPhotoId = keyof typeof LANDING_PHOTOS;
