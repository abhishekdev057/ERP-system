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
    closing: {
        file: "campus-group",
        widths: [2000, 1000],
        width: 2000,
        height: 1334,
        alt: "A group of students and teachers sit laughing together under a campus tree",
        source: pexels(39006532),
    },
} satisfies Record<string, LandingPhoto>;

export type LandingPhotoId = keyof typeof LANDING_PHOTOS;
