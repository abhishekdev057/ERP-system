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
    tower: {
        file: "rajabai-tower",
        widths: [1300, 700],
        width: 1300,
        height: 1762,
        alt: "The Rajabai Clock Tower at the University of Mumbai",
        source: pexels(36873642),
    },
    university: {
        file: "mumbai-university",
        widths: [1000, 520],
        width: 1000,
        height: 1334,
        alt: "Stone buildings and the clock tower of the University of Mumbai",
        source: pexels(28837947),
    },
    csmt: {
        file: "csmt-mumbai",
        widths: [900, 480],
        width: 900,
        height: 724,
        alt: "The clock and stone facade of Chhatrapati Shivaji Maharaj Terminus in Mumbai",
        source: unsplash("1670067495998-d1185c92a025"),
    },
    seaLink: {
        file: "sea-link",
        widths: [900, 480],
        width: 900,
        height: 600,
        alt: "The Bandra-Worli Sea Link in Mumbai at dusk",
        source: unsplash("1776964176666-b44e86f5f45c"),
    },
    marineDrive: {
        file: "marine-drive",
        widths: [2200, 1100],
        width: 2200,
        height: 1650,
        alt: "The lights of Marine Drive in Mumbai curving along the sea at night",
        source: unsplash("1666843527155-14ec5f016802"),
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
    walking: {
        file: "blazers-walking",
        widths: [900, 480],
        width: 900,
        height: 1350,
        alt: "Four students in blazers walk across their campus",
        source: unsplash("1737825101103-c35677e6bd45"),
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
    friends: {
        file: "friends-uniform",
        widths: [900, 480],
        width: 900,
        height: 602,
        alt: "A group of schoolboys in uniform laugh together outdoors",
        source: unsplash("1569173675610-42c361a86e37"),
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
