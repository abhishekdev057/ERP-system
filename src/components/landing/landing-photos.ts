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
    hero: {
        file: "hero-classroom",
        widths: [2400, 1200],
        width: 2400,
        height: 1602,
        alt: "A teacher in a sari walks past rows of uniformed students writing in a bright yellow classroom",
        source: unsplash("1709290749293-c6152a187b14"),
    },
    bus: {
        file: "school-bus",
        widths: [1200, 700],
        width: 1200,
        height: 1600,
        alt: "A yellow school bus parked in a yard after rain",
        source: pexels(28203486),
    },
    attendance: {
        file: "classroom-morning",
        widths: [1400, 800],
        width: 1400,
        height: 933,
        alt: "Students seated in rows of desks in a sunlit classroom",
        source: unsplash("1719159381916-062fa9f435a6"),
    },
    teaching: {
        file: "whiteboard-lesson",
        widths: [1400, 800],
        width: 1400,
        height: 970,
        alt: "A teacher solves an equation on a whiteboard while a student raises a hand",
        source: pexels(18870255),
    },
    library: {
        file: "library-books",
        widths: [1400, 800],
        width: 1400,
        height: 1120,
        alt: "A young woman reads a textbook beside full library shelves",
        source: pexels(16504587),
    },
    omr: {
        file: "omr-sheet",
        widths: [1400, 800],
        width: 1400,
        height: 1050,
        alt: "A student fills in the bubbles of a pink OMR answer sheet",
        source: pexels(31115182),
    },
    frontDesk: {
        file: "front-desk",
        widths: [1400, 800],
        width: 1400,
        height: 970,
        alt: "A staff member takes notes while talking with a student across a desk",
        source: pexels(18870246),
    },
    studio: {
        file: "lesson-studio",
        widths: [1400, 800],
        width: 1400,
        height: 648,
        alt: "A presenter records a lesson at a desk in front of a camera and studio light",
        source: pexels(36917952),
    },
    parent: {
        file: "parent-phone",
        widths: [1200, 700],
        width: 1200,
        height: 1799,
        alt: "An older man in a turquoise turban smiles while reading a message on his phone",
        source: pexels(14798015),
    },
    misty: {
        file: "misty-road",
        widths: [2200, 1100],
        width: 2200,
        height: 1235,
        alt: "Two students in uniform walk to school through tall grass on a misty morning",
        source: unsplash("1718199885029-6ba9e8b8cf79"),
    },
    brickLibrary: {
        file: "brick-library",
        widths: [2000, 900],
        width: 2000,
        height: 1500,
        alt: "A young woman reads alone under warm lamps in a library",
        source: unsplash("1544456203-0af5a69f5789"),
    },
    girls: {
        file: "class-listening",
        widths: [900, 480],
        width: 900,
        height: 600,
        alt: "Girls with braided hair listen closely in a full classroom",
        source: unsplash("1573894998033-c0cef4ed722b"),
    },
    blazers: {
        file: "students-blazers",
        widths: [900, 480],
        width: 900,
        height: 506,
        alt: "College students in blazers read their notes in a lecture hall",
        source: pexels(41816745),
    },
    ribbons: {
        file: "girl-red-ribbons",
        widths: [900, 480],
        width: 900,
        height: 600,
        alt: "A schoolgirl with red ribbons in her hair stands in her classroom",
        source: unsplash("1572847748080-bac263fae977"),
    },
    listening: {
        file: "woman-listening",
        widths: [900, 480],
        width: 900,
        height: 600,
        alt: "A woman in a green dupatta listens during a class",
        source: pexels(39910357),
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
    chalkboard: {
        file: "student-chalkboard",
        widths: [900, 480],
        width: 900,
        height: 1350,
        alt: "A student laughs at his desk in front of a chalkboard",
        source: pexels(14180701),
    },
    friends: {
        file: "friends-uniform",
        widths: [900, 480],
        width: 900,
        height: 602,
        alt: "A group of schoolboys in uniform laugh together outdoors",
        source: unsplash("1569173675610-42c361a86e37"),
    },
    heritage: {
        file: "heritage-campus",
        widths: [900, 480],
        width: 900,
        height: 675,
        alt: "A red brick heritage college building behind a green lawn",
        source: pexels(38797889),
    },
    helping: {
        file: "teacher-helping",
        widths: [900, 480],
        width: 900,
        height: 623,
        alt: "A teacher leans over a desk to help two students",
        source: pexels(18870256),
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
