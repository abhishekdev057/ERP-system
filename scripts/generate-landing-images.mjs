// Generates the realistic photos used by the public landing page via the same
// Gemini image API the app already uses, then optimizes them into
// public/landing/*.webp. The landing page renders crafted illustrations until
// these files exist, so this can be run (and re-run) at any time:
//
//   npm run landing:images
//
// Requires GEMINI_API_KEY in .env with image-generation credit available.
import { readFileSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "landing");
mkdirSync(OUT, { recursive: true });

const env = readFileSync(path.join(ROOT, ".env"), "utf8");
const apiKey = env.match(/^GEMINI_API_KEY\s*=\s*"?([^"\n]+)"?/m)?.[1]?.trim();
if (!apiKey) throw new Error("GEMINI_API_KEY not found in .env");

const BASE = "https://generativelanguage.googleapis.com/v1beta";
const MODELS = ["gemini-3.1-flash-image", "gemini-2.5-flash-image"];

const GRADE =
    "Photorealistic editorial photograph, shot on 35mm film, warm amber and cream color grade, " +
    "soft natural window light, shallow depth of field, authentic Indian coaching institute setting, " +
    "candid documentary style. Absolutely no text, no captions, no watermarks, no logos, no signage with readable words.";

const JOBS = [
    {
        file: "hero-classroom",
        aspect: "4:5",
        width: 1100,
        prompt:
            "A young Indian woman teacher in a smart kurta stands at a whiteboard with hand-drawn diagrams (abstract shapes only, no readable text), mid-explanation, smiling, in a bright modern coaching institute classroom. Three or four teenage students visible from behind in soft focus, notebooks open, morning sunlight streaming through windows on the left. " +
            GRADE,
    },
    {
        file: "feature-media",
        aspect: "4:3",
        width: 1280,
        prompt:
            "Over-the-shoulder view of a young Indian man at a wooden desk designing a colorful marigold-and-navy poster layout on a laptop screen (abstract shapes and color blocks on screen, no readable text), a cup of chai, printed color swatches and a notebook beside the laptop, warm creative studio corner. " +
            GRADE,
    },
    {
        file: "feature-students",
        aspect: "4:3",
        width: 1280,
        prompt:
            "The reception desk of an Indian coaching institute: a friendly staff member handing an admission form clipboard to a mother and her teenage son, a thick cloth-bound register and marigold flowers on the wooden counter, warm afternoon light, welcoming atmosphere. " +
            GRADE,
    },
    {
        file: "feature-publish",
        aspect: "4:3",
        width: 1280,
        prompt:
            "A small recording corner in an Indian coaching institute: a male teacher recording a lesson in front of a smartphone mounted on a tripod with a ring light, a whiteboard with abstract diagram shapes behind him (no readable text), warm tungsten and window light mixing. " +
            GRADE,
    },
    {
        file: "cta-evening",
        aspect: "21:9",
        width: 1800,
        prompt:
            "Wide cinematic shot of a modest Indian coaching institute building facade at dusk, warm golden light glowing from its classroom windows, a few students with backpacks chatting outside near parked bicycles and scooters, deep blue evening sky. Building signboard is a blank warm-lit rectangle with no readable text. " +
            GRADE,
    },
];

async function generate(job) {
    for (const model of MODELS) {
        for (const withAspectConfig of [true, false]) {
            try {
                const body = {
                    contents: [
                        {
                            parts: [
                                { text: `${job.prompt} Composition aspect ratio ${job.aspect}.` },
                            ],
                        },
                    ],
                    generationConfig: withAspectConfig
                        ? { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: job.aspect } }
                        : { responseModalities: ["TEXT", "IMAGE"] },
                };
                const res = await fetch(`${BASE}/models/${model}:generateContent`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
                    body: JSON.stringify(body),
                });
                if (!res.ok) {
                    console.error(`  ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
                    continue;
                }
                const payload = await res.json();
                const parts = payload?.candidates?.[0]?.content?.parts || [];
                const img = parts.map((p) => p.inlineData || p.inline_data).find(Boolean);
                if (!img?.data) {
                    console.error(`  ${model}: response had no image part`);
                    continue;
                }
                return Buffer.from(img.data, "base64");
            } catch (error) {
                console.error(`  ${model} error: ${error.message}`);
            }
        }
    }
    throw new Error(`All attempts failed for ${job.file} — check Gemini billing/credits.`);
}

for (const job of JOBS) {
    console.log(`Generating ${job.file} (${job.aspect})...`);
    const raw = await generate(job);
    const outFile = path.join(OUT, `${job.file}.webp`);
    await sharp(raw).resize({ width: job.width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(outFile);
    console.log(`  saved ${path.relative(ROOT, outFile)}`);
}

rmSync(path.join(OUT, ".gitkeep"), { force: true });
console.log("All landing images generated.");
