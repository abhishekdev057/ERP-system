import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import puppeteer from "puppeteer";

const rootDir = process.cwd();
const artifactDir = path.join(rootDir, ".artifacts", "operator-sop");
const outputHtml = path.join(artifactDir, "nexora-operator-sop.html");
const outputPdf = path.join(artifactDir, "Nexora_Operator_SOP_Bilingual.pdf");
const legacyPdfAlias = path.join(artifactDir, "Nexora_Operator_SOP.pdf");
const contactSheetHtml = path.join(artifactDir, "contact-sheet.html");
const execFileAsync = promisify(execFile);

const slideWidth = 1600;
const slideHeight = 900;
const pageWidth = "13.333in";
const pageHeight = "7.5in";

const image = (relativePath) => `file://${path.join(artifactDir, relativePath)}`;
const publicImage = (relativePath) => `file://${path.join(rootDir, "public", relativePath)}`;

const assets = {
    logo: publicImage("nexora-logo.png"),
    signin: image("screens/signin.png"),
    suite: image("screens/institute-suite-b.png"),
    ops: image("screens/institute-suite-c.png"),
    sourcePage1: publicImage("uploads/pdf-pages/cmn8q5o7700014n87yoskt9g5/biology-2--page-1-26fbe9a82938.jpg"),
    sourcePage2: publicImage("uploads/pdf-pages/cmn8q5o7700014n87yoskt9g5/biology-2--page-2-414c0d42b4ec.jpg"),
};

function iconSvg(type) {
    const common = `viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
    const icons = {
        cap: `<svg ${common}><path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 11.5v4.2c0 .7.4 1.3 1 1.7 1 .6 2.3 1 4 1s3-.4 4-1c.6-.4 1-1 1-1.7v-4.2"/></svg>`,
        layers: `<svg ${common}><path d="m12 3 8 4.5-8 4.5-8-4.5L12 3Z"/><path d="m4 12 8 4.5 8-4.5"/><path d="m4 16.5 8 4.5 8-4.5"/></svg>`,
        workflow: `<svg ${common}><rect x="3" y="4.5" width="6.5" height="5.5" rx="1.2"/><rect x="14.5" y="4.5" width="6.5" height="5.5" rx="1.2"/><rect x="8.75" y="14" width="6.5" height="5.5" rx="1.2"/><path d="M9.5 7.25h5"/><path d="M12 10v4"/></svg>`,
        shield: `<svg ${common}><path d="M12 3 5 6v5c0 4.5 2.8 7.6 7 10 4.2-2.4 7-5.5 7-10V6l-7-3Z"/><path d="m9.2 12.2 1.9 1.9 4-4.2"/></svg>`,
        signin: `<svg ${common}><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l4-4-4-4"/><path d="M14 12H4"/></svg>`,
        extractor: `<svg ${common}><path d="M8 3h8l4 4v14H8z"/><path d="M8 3v4h4"/><path d="M5 8v11a2 2 0 0 0 2 2h8"/><path d="M11 12h5"/><path d="M11 16h4"/></svg>`,
        slides: `<svg ${common}><rect x="3" y="5" width="18" height="11.5" rx="2"/><path d="M8 20h8"/><path d="M12 16.5V20"/><path d="M7 9h10"/><path d="M7 12h6"/></svg>`,
        media: `<svg ${common}><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="8.5" cy="9" r="1.7"/><path d="m7 16 3.5-3.5 2.5 2.5 3.5-4 3.5 5"/></svg>`,
        publish: `<svg ${common}><path d="M14 4h6v6"/><path d="M10 14 20 4"/><path d="M20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"/></svg>`,
        message: `<svg ${common}><path d="M20 12a7.5 7.5 0 0 1-7.5 7.5H6l-3 2V12A8 8 0 1 1 20 12Z"/><path d="M8 10h8"/><path d="M8 14h5"/></svg>`,
        people: `<svg ${common}><path d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20"/><circle cx="10" cy="7.5" r="3.5"/><path d="M20 20v-1a3.8 3.8 0 0 0-3.1-3.8"/><path d="M15.5 4.3a3.5 3.5 0 0 1 0 6.4"/></svg>`,
        building: `<svg ${common}><path d="M4 21V5.5A1.5 1.5 0 0 1 5.5 4H12v17"/><path d="M12 9h8v12"/><path d="M7.5 8h1"/><path d="M7.5 12h1"/><path d="M7.5 16h1"/><path d="M15.5 12h1"/><path d="M15.5 16h1"/></svg>`,
        library: `<svg ${common}><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H20v18H7.5A2.5 2.5 0 0 0 5 23"/><path d="M5 5.5V21"/><path d="M9 7h6"/><path d="M9 11h7"/></svg>`,
        review: `<svg ${common}><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
        quality: `<svg ${common}><path d="M12 3 2.8 19a1.2 1.2 0 0 0 1 2h16.4a1.2 1.2 0 0 0 1-2L12 3Z"/><path d="M12 9v5"/><circle cx="12" cy="17" r="1"/></svg>`,
        checklist: `<svg ${common}><path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><path d="m3.5 6.5 1.4 1.4L7.5 5"/><path d="m3.5 12.5 1.4 1.4L7.5 11"/><path d="m3.5 18.5 1.4 1.4L7.5 17"/></svg>`,
        handover: `<svg ${common}><path d="M8 7h8"/><path d="M8 12h8"/><path d="M8 17h5"/><rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="m14.5 3.5-.6 3h-3.8l-.6-3"/></svg>`,
    };
    return icons[type];
}

function renderBilingual(en, hi, className = "") {
    return `
        <div class="bi-copy ${className}">
            <div class="en">${en}</div>
            <div class="hi">${hi}</div>
        </div>
    `;
}

function renderBulletItems(items) {
    return items
        .map(
            (item) => `
                <li>
                    <div class="en">${item.en}</div>
                    <div class="hi">${item.hi}</div>
                </li>
            `
        )
        .join("");
}

function renderMetric(metric) {
    return `
        <article class="metric-card">
            <div class="metric-value">${metric.value}</div>
            ${renderBilingual(metric.en, metric.hi, "metric-copy")}
        </article>
    `;
}

const workflowSteps = [
    {
        en: "Receive input: PDF, scanned page, exam paper, or institute brief.",
        hi: "Input lo: PDF, scanned page, exam paper, ya institute brief.",
    },
    {
        en: "Open Institute Suite and select the correct lane before starting.",
        hi: "Institute Suite kholo aur kaam se pehle sahi lane select karo.",
    },
    {
        en: "Extract or reopen the correct workspace document.",
        hi: "Naya extract karo ya sahi saved workspace dobara kholo.",
    },
    {
        en: "Review structure, language, diagrams, and correctness.",
        hi: "Structure, language, diagram, aur correctness ko review karo.",
    },
    {
        en: "Save the cleaned workspace before moving to the next tool.",
        hi: "Agla tool kholne se pehle cleaned workspace save karo.",
    },
    {
        en: "Generate the final asset: slides, media, publishing, or review output.",
        hi: "Final asset banao: slides, media, publishing, ya review output.",
    },
];

const toolLanes = [
    {
        titleEn: "Capture Layer",
        titleHi: "Capture Layer - source intake",
        count: "1",
        tone: "blue",
        summaryEn: "Fresh academic source material enters here.",
        summaryHi: "Naya academic source material yahin se system me aata hai.",
        tools: ["Question Extractor"],
    },
    {
        titleEn: "Creative Layer",
        titleHi: "Creative Layer - transformation",
        count: "2",
        tone: "indigo",
        summaryEn: "Reviewed documents turn into slides and visuals.",
        summaryHi: "Reviewed documents yahin slides aur visuals me badalte hain.",
        tools: ["Slides Workspace", "Media Studio"],
    },
    {
        titleEn: "Publishing Layer",
        titleHi: "Publishing Layer - outward channels",
        count: "4",
        tone: "violet",
        summaryEn: "Social, live, and broadcast-facing publishing desks.",
        summaryHi: "Social, live, aur outward publishing desks isi layer me hote hain.",
        tools: ["YouTube Workspace", "Instagram Workspace", "Facebook Workspace", "X Workspace"],
    },
    {
        titleEn: "Operations Layer",
        titleHi: "Operations Layer - automation and people flow",
        count: "4",
        tone: "emerald",
        summaryEn: "Communication desks and organization operations stay here.",
        summaryHi: "Communication desks aur organization operations yahin rehte hain.",
        tools: ["WhatsApp Workspace", "Telegram Workspace", "Students Hub", "Staff Members"],
    },
    {
        titleEn: "Knowledge Layer",
        titleHi: "Knowledge Layer - references",
        count: "1",
        tone: "amber",
        summaryEn: "Long-term books, notes, and reference assets.",
        summaryHi: "Long-term books, notes, aur reference assets yahan stored rehte hain.",
        tools: ["Library"],
    },
    {
        titleEn: "Review Layer",
        titleHi: "Review Layer - markup and explanation",
        count: "1",
        tone: "rose",
        summaryEn: "Human review, markup, and board-based explanation work.",
        summaryHi: "Human review, markup, aur board-based explanation yahin hota hai.",
        tools: ["Whiteboard"],
    },
];

const topLevelGrants = [
    { value: "4", en: "Master grants", hi: "Top-level access areas" },
    { value: "13", en: "Operator workspaces", hi: "Visible workspace desks" },
    { value: "6", en: "Suite layers", hi: "Layer groups inside hub" },
    { value: "2", en: "Permission checks", hi: "Org grant plus member grant" },
];

const roles = [
    {
        titleEn: "System Admin",
        titleHi: "System-wide control",
        badge: "Admin",
        tone: "amber",
        bodyEn: "Creates institutes, manages tenant lifecycle, and grants top-level tools to organizations.",
        bodyHi: "Institute create karta hai, tenant lifecycle sambhalta hai, aur organizations ko top-level tools grant karta hai.",
        usesEn: "Admin dashboard, institutes, users, tool grants",
        usesHi: "Admin dashboard, institutes, users, tool grants",
    },
    {
        titleEn: "Workspace Admin",
        titleHi: "Organization control",
        badge: "Admin",
        tone: "blue",
        bodyEn: "Tunes the institution profile, members, and member-level tool access inside the organization.",
        bodyHi: "Organization ke andar profile, members, aur member-level tool access control karta hai.",
        usesEn: "My Org, Tool Access, Staff, Students",
        usesHi: "My Org, Tool Access, Staff, Students",
    },
    {
        titleEn: "Operator",
        titleHi: "Daily production role",
        badge: "Operator",
        tone: "indigo",
        bodyEn: "Runs extraction, slides, media, publishing, and review workflows using granted lanes.",
        bodyHi: "Granted lanes ke andar extraction, slides, media, publishing, aur review workflows chalata hai.",
        usesEn: "Institute Suite and the granted workspaces",
        usesHi: "Institute Suite aur assigned workspaces",
    },
    {
        titleEn: "Member / Staff",
        titleHi: "Limited execution role",
        badge: "Member",
        tone: "emerald",
        bodyEn: "Uses only the specific tools assigned by the organization admin.",
        bodyHi: "Sirf wahi tools use karta hai jo organization admin ne assign kiye hon.",
        usesEn: "Only their permitted workspace lanes",
        usesHi: "Sirf unke permitted workspace lanes",
    },
];

const extractorSteps = [
    {
        en: "Open Question Extractor from the Capture Layer.",
        hi: "Capture Layer se Question Extractor kholo.",
    },
    {
        en: "Upload PDF or image input. Single and multi-page flows are supported.",
        hi: "PDF ya image upload karo. Single aur multi-page dono flows supported hain.",
    },
    {
        en: "Wait for the workspace to build question blocks and page structure.",
        hi: "Workspace ko question blocks aur page structure banane do.",
    },
    {
        en: "Review page order, crops, missing questions, answers, and bilingual language quality.",
        hi: "Page order, crops, missing questions, answers, aur bilingual language quality review karo.",
    },
    {
        en: "Save the reviewed workspace document before export or downstream use.",
        hi: "Export ya downstream use se pehle reviewed workspace document save karo.",
    },
    {
        en: "Use the saved document for Slides, Media Studio, or publishing flows.",
        hi: "Saved document ko Slides, Media Studio, ya publishing flows me use karo.",
    },
];

const qualityChecks = [
    {
        en: "Page order is correct and no page is missing.",
        hi: "Page order sahi ho aur koi page missing na ho.",
    },
    {
        en: "Diagram crops are readable and complete.",
        hi: "Diagram crops readable aur complete hon.",
    },
    {
        en: "Question-answer logic is academically correct.",
        hi: "Question-answer logic academically sahi ho.",
    },
    {
        en: "Hindi-English text formatting is clean and readable.",
        hi: "Hindi-English formatting clean aur readable ho.",
    },
    {
        en: "Workspace is saved before switching tools.",
        hi: "Tool switch karne se pehle workspace save ho.",
    },
];

const escalationRows = [
    {
        issueEn: "Tool not visible",
        issueHi: "Tool dikh nahi raha",
        checkEn: "Check org grant and member grant first.",
        checkHi: "Sabse pehle org grant aur member grant check karo.",
        ownerEn: "Workspace Admin or System Admin",
        ownerHi: "Workspace Admin ya System Admin",
    },
    {
        issueEn: "Extraction looks wrong",
        issueHi: "Extraction galat lag raha hai",
        checkEn: "Review source quality, page order, and missed crops.",
        checkHi: "Source quality, page order, aur missed crops review karo.",
        ownerEn: "Academic lead or content reviewer",
        ownerHi: "Academic lead ya content reviewer",
    },
    {
        issueEn: "Slide or media output misses the brief",
        issueHi: "Slide ya media output brief se mismatch hai",
        checkEn: "Confirm the loaded document and prompt clarity.",
        checkHi: "Loaded document aur prompt clarity verify karo.",
        ownerEn: "Creative lead or workspace admin",
        ownerHi: "Creative lead ya workspace admin",
    },
    {
        issueEn: "Publishing desk fails",
        issueHi: "Publishing desk fail ho raha hai",
        checkEn: "Check connected account, channel, or token state.",
        checkHi: "Connected account, channel, ya token state check karo.",
        ownerEn: "Workspace Admin",
        ownerHi: "Workspace Admin",
    },
];

const startOfDay = [
    {
        en: "Sign in and confirm the correct organization account.",
        hi: "Sign in karke sahi organization account confirm karo.",
    },
    {
        en: "Open Institute Suite and note which tools are currently visible.",
        hi: "Institute Suite kholkar dekho ki abhi kaun se tools visible hain.",
    },
    {
        en: "Check pending workspaces, campaigns, or review tasks.",
        hi: "Pending workspaces, campaigns, aur review tasks check karo.",
    },
    {
        en: "Clarify whether the day is extraction, slides, media, publishing, or admin-heavy.",
        hi: "Pehle clear karo ki aaj extraction, slides, media, publishing, ya admin-heavy kaam hai.",
    },
];

const duringWork = [
    {
        en: "Keep document names clear with subject, date, and context.",
        hi: "Document names ko subject, date, aur context ke saath clear rakho.",
    },
    {
        en: "Save reviewed work before switching tools or tabs.",
        hi: "Tool ya tab switch karne se pehle reviewed work save karo.",
    },
    {
        en: "Escalate blockers early instead of carrying wrong output forward.",
        hi: "Galat output ko aage le jaane ke bajaay blocker jaldi escalate karo.",
    },
    {
        en: "Do not publish, delete, or reassign access casually.",
        hi: "Publish, delete, ya access reassign casually mat karo.",
    },
];

const endOfDay = [
    {
        en: "Save all active workspaces and close unfinished screens cleanly.",
        hi: "Sabhi active workspaces save karo aur unfinished screens cleanly close karo.",
    },
    {
        en: "Write a short handover note for any pending or blocked work.",
        hi: "Pending ya blocked work ke liye short handover note likho.",
    },
    {
        en: "Flag approval waits, source issues, and account connection problems.",
        hi: "Approval wait, source issue, aur account connection problems flag karo.",
    },
    {
        en: "Log out if the machine is shared.",
        hi: "Machine shared ho to logout karo.",
    },
];

function toolPills(tools) {
    return tools.map((tool) => `<span class="tool-pill">${tool}</span>`).join("");
}

function slideFrame(index, config) {
    return `
        <section class="slide">
            <div class="slide-count">${index} / ${slides.length}</div>
            <div class="sheet">
                <header class="sheet-head">
                    <div class="head-lockup">
                        <div class="head-icon">${iconSvg(config.icon)}</div>
                        <div>
                            <h2 class="section-title">${config.titleEn}</h2>
                            ${renderBilingual(config.subtitleEn, config.subtitleHi, "section-subtitle")}
                        </div>
                    </div>
                    <div class="status-pill ${config.statusTone || "blue"}">${config.status}</div>
                </header>
                <div class="sheet-body ${config.bodyClass || ""}">
                    ${config.body}
                </div>
            </div>
        </section>
    `;
}

const slides = [
    () => `
        <section class="slide slide-cover">
            <div class="slide-count">1 / ${slides.length}</div>
            <div class="cover-shell">
                <div class="cover-status">
                    <span class="dot"></span>
                    Active
                </div>
                <div class="cover-center">
                    <div class="cover-brand">
                        <img src="${assets.logo}" alt="Nexora logo" class="cover-logo" />
                        <div>
                            <div class="cover-brand-name">NEXORA</div>
                            <div class="cover-brand-sub">by Sigma Fusion</div>
                        </div>
                    </div>
                    <h1 class="cover-title">Operator SOP Manual</h1>
                    ${renderBilingual(
                        "Complete guide for institute management, daily operations, and end-to-end workflow from source intake to output delivery.",
                        "Institute management, daily operations, aur source intake se final output delivery tak ka complete practical guide.",
                        "cover-subtitle"
                    )}
                    <div class="version-pill">Version 28 April 2026</div>
                    <div class="cover-card-row">
                        <article class="cover-card">
                            <div class="cover-card-icon">${iconSvg("people")}</div>
                            <strong>For Hiring</strong>
                            <div class="cover-card-copy">Onboarding new operators</div>
                            <div class="cover-card-hi">Naye operator ko samjhane aur onboard karne ke liye.</div>
                        </article>
                        <article class="cover-card">
                            <div class="cover-card-icon">${iconSvg("workflow")}</div>
                            <strong>For Operations</strong>
                            <div class="cover-card-copy">Daily workflow guidance</div>
                            <div class="cover-card-hi">Roz ke kaam ka step-by-step working flow.</div>
                        </article>
                        <article class="cover-card">
                            <div class="cover-card-icon">${iconSvg("handover")}</div>
                            <strong>For Handover</strong>
                            <div class="cover-card-copy">Shift change procedures</div>
                            <div class="cover-card-hi">Pending work aur shift transfer ko clean rakhne ke liye.</div>
                        </article>
                    </div>
                </div>
            </div>
        </section>
    `,
    (index) =>
        slideFrame(index, {
            icon: "layers",
            titleEn: "Platform Overview",
            subtitleEn: "What Nexora does and how the system works end to end",
            subtitleHi: "Nexora kya karta hai aur system source se output tak kaise kaam karta hai",
            status: "Active",
            statusTone: "green",
            bodyClass: "tight",
            body: `
                <div class="metric-row">
                    ${topLevelGrants.map(renderMetric).join("")}
                </div>
                <div class="two-column wide-left">
                    <div class="panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("layers")}</div>
                            <div>
                                <div class="panel-title">Core Modules</div>
                                <div class="panel-subtitle">System ke major kaam karne wale module</div>
                            </div>
                        </div>
                        <div class="module-grid">
                            <article class="module-card">
                                <strong>Question Extractor</strong>
                                <p>Turns PDFs and images into structured question workspaces.</p>
                                <div class="hi">PDF aur image input ko structured question workspace me badalta hai.</div>
                            </article>
                            <article class="module-card">
                                <strong>Slides Workspace</strong>
                                <p>Loads reviewed documents, previews decks, and exports final PDFs.</p>
                                <div class="hi">Reviewed document load karke deck preview aur final PDF export deta hai.</div>
                            </article>
                            <article class="module-card">
                                <strong>Media Studio</strong>
                                <p>Generates institution-ready posters, thumbnails, and visual drafts.</p>
                                <div class="hi">Institute-ready posters, thumbnails, aur visual drafts banata hai.</div>
                            </article>
                            <article class="module-card">
                                <strong>Publishing Desks</strong>
                                <p>YouTube, Instagram, Facebook, X, WhatsApp, and Telegram execution surfaces.</p>
                                <div class="hi">YouTube, Instagram, Facebook, X, WhatsApp, aur Telegram ke execution desks.</div>
                            </article>
                        </div>
                        <div class="visual-note">
                            <strong>Also included later</strong>
                            <span>Organization Ops, Library, and Whiteboard get dedicated SOP coverage in later slides. - Organization Ops, Library, aur Whiteboard ki detail next slides me separately di gayi hai.</span>
                        </div>
                    </div>
                    <div class="panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("workflow")}</div>
                            <div>
                                <div class="panel-title">End-to-End Workflow</div>
                                <div class="panel-subtitle">Default operator flow jo repeatable aur safe hai</div>
                            </div>
                        </div>
                        <div class="workflow-stack">
                            ${workflowSteps
                                .map(
                                    (step, stepIndex) => `
                                        <article class="workflow-step">
                                            <div class="step-number">${stepIndex + 1}</div>
                                            ${renderBilingual(step.en, step.hi)}
                                        </article>
                                    `
                                )
                                .join("")}
                        </div>
                    </div>
                </div>
                <div class="note-banner">
                    <strong>Core Operating Idea</strong>
                    <span>One operator can move from intake to review, save, reuse, publish, and track inside the same ecosystem. - Ek operator source se output tak poora kaam isi ecosystem ke andar complete kar sakta hai.</span>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "signin",
            titleEn: "Role-Based Access and Sign-In",
            subtitleEn: "Who uses what, how login works, and who controls tool visibility",
            subtitleHi: "Kaun kya use karta hai, login kaise hota hai, aur tool visibility ka control kis ke paas hota hai",
            status: "Secure",
            statusTone: "blue",
            body: `
                <div class="two-column split-signin">
                    <div class="panel signin-panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("signin")}</div>
                            <div>
                                <div class="panel-title">Sign-In Modes</div>
                                <div class="panel-subtitle">Platform par entry ke practical modes</div>
                            </div>
                        </div>
                        <div class="signin-shot">
                            <img src="${assets.signin}" alt="Sign-in screen" />
                        </div>
                        <ul class="stack-list compact-list">
                            ${renderBulletItems([
                                {
                                    en: "Google Account for System Admin and invited linked users.",
                                    hi: "Google Account System Admin aur invited linked users ke liye hota hai.",
                                },
                                {
                                    en: "Organization credentials for institute-side operator login.",
                                    hi: "Organization credentials institute-side operator login ke liye hote hain.",
                                },
                                {
                                    en: "First-time org users may pass through onboarding before normal work.",
                                    hi: "First-time org users ko normal work se pehle onboarding se guzarna pad sakta hai.",
                                },
                            ])}
                        </ul>
                    </div>
                    <div class="panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("shield")}</div>
                            <div>
                                <div class="panel-title">Role Breakdown Matrix</div>
                                <div class="panel-subtitle">Role-wise power, kaam, aur visible screens</div>
                            </div>
                        </div>
                        <div class="role-grid">
                            ${roles
                                .map(
                                    (role) => `
                                        <article class="role-card ${role.tone}">
                                            <div class="role-badge ${role.tone}">${role.badge}</div>
                                            <strong>${role.titleEn}</strong>
                                            <div class="role-hi">${role.titleHi}</div>
                                            <p>${role.bodyEn}</p>
                                            <div class="hi">${role.bodyHi}</div>
                                        </article>
                                    `
                                )
                                .join("")}
                        </div>
                    </div>
                </div>
                <div class="rule-strip">
                    <div><strong>Rule 1:</strong> Organization only sees tools granted by System Admin. <span class="hi-inline">System Admin jo tools grant karega, organization sirf wahi dekhegi.</span></div>
                    <div><strong>Rule 2:</strong> Workspace Admin can assign only those granted tools to members. <span class="hi-inline">Workspace Admin members ko sirf granted tools hi assign kar sakta hai.</span></div>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "workflow",
            titleEn: "Institute Suite Control Desk",
            subtitleEn: "How operators should read the hub before opening any workspace",
            subtitleHi: "Kisi bhi workspace ko kholne se pehle operator ko hub kaise read karna chahiye",
            status: "Live",
            statusTone: "green",
            bodyClass: "tight",
            body: `
                <div class="two-column suite-grid">
                    <div class="panel">
                        <div class="suite-mosaic">
                            <div class="screen-rail-card">
                                <img src="${assets.suite}" alt="Institute Suite sidebar" class="crop crop-suite-rail" />
                            </div>
                            <div class="suite-right-stack">
                                <div class="screen-banner-card">
                                    <img src="${assets.suite}" alt="Institute Suite selected workspace" class="crop crop-suite-top" />
                                </div>
                                <div class="screen-row">
                                    <div class="screen-small-card">
                                        <img src="${assets.suite}" alt="Institute Suite workspace art" class="crop crop-suite-art" />
                                    </div>
                                    <div class="screen-small-card">
                                        <img src="${assets.suite}" alt="Institute Suite lane badges" class="crop crop-suite-badges" />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="screenshot-caption">Reference view of Institute Suite body. Visible lanes still depend on actual access grants.</div>
                    </div>
                    <div class="stack-panel">
                        <article class="panel quick-panel">
                            <div class="panel-title-row">
                                <div class="mini-icon">${iconSvg("workflow")}</div>
                                <div>
                                    <div class="panel-title">How to Read the Hub</div>
                                    <div class="panel-subtitle">Operator ki default reading order</div>
                                </div>
                            </div>
                            <ul class="stack-list">
                                ${renderBulletItems([
                                    {
                                        en: "Use the left rail to pick the correct layer and workspace.",
                                        hi: "Left rail se sahi layer aur workspace select karo.",
                                    },
                                    {
                                        en: "Use the center spotlight to confirm the selected workspace is correct.",
                                        hi: "Center spotlight se confirm karo ki selected workspace sahi hai.",
                                    },
                                    {
                                        en: "Only visible and granted tools should be treated as available.",
                                        hi: "Sirf visible aur granted tools ko hi available samjho.",
                                    },
                                    {
                                        en: "Start from the hub first, then open the execution workspace.",
                                        hi: "Pehle hub se start karo, phir execution workspace kholo.",
                                    },
                                ])}
                            </ul>
                        </article>
                        <article class="panel lane-guide-panel">
                            <div class="panel-title-row">
                                <div class="mini-icon">${iconSvg("layers")}</div>
                                <div>
                                    <div class="panel-title">Lane Meaning</div>
                                    <div class="panel-subtitle">Har layer ka asli kaam</div>
                                </div>
                            </div>
                            <div class="lane-legend">
                                ${toolLanes
                                    .map(
                                        (lane) => `
                                            <div class="lane-legend-item ${lane.tone}">
                                                <div class="lane-count">${lane.count}</div>
                                                <div>
                                                    <div class="legend-en">${lane.titleEn}</div>
                                                    <div class="legend-hi">${lane.summaryHi}</div>
                                                </div>
                                            </div>
                                        `
                                    )
                                    .join("")}
                            </div>
                        </article>
                    </div>
                </div>
                <div class="note-banner soft">
                    <strong>Access reminder</strong>
                    <span>Top-level grants appear as Institute Suite, Media Studio, Library, and Whiteboard. Inside the hub, child workspaces still follow org grant plus member grant. - Hub ke andar bhi visible desks permission-based hi rehte hain.</span>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "layers",
            titleEn: "Workspace Map",
            subtitleEn: "All 13 workspaces arranged across 6 layers for operators",
            subtitleHi: "Operator ke liye saare 13 workspaces 6 layers me arranged hain",
            status: "Mapped",
            statusTone: "blue",
            bodyClass: "roomy",
            body: `
                <div class="note-banner compact">
                    <strong>Important structure</strong>
                    <span>Institute Suite is the hub, but the operator experience is layer-based. Each lane below represents the real work surface the user opens. - Institute Suite hub hai, par actual kaam lane-wise workspaces ke andar hota hai.</span>
                </div>
                <div class="lane-grid">
                    ${toolLanes
                        .map(
                            (lane) => `
                                <article class="lane-card ${lane.tone}">
                                    <div class="lane-card-top">
                                        <div>
                                            <div class="lane-card-title">${lane.titleEn}</div>
                                            <div class="lane-card-hi">${lane.titleHi}</div>
                                        </div>
                                        <div class="lane-card-count">${lane.count}</div>
                                    </div>
                                    <p>${lane.summaryEn}</p>
                                    <div class="lane-card-summary-hi">${lane.summaryHi}</div>
                                    <div class="tool-pill-row">${toolPills(lane.tools)}</div>
                                </article>
                            `
                        )
                        .join("")}
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "extractor",
            titleEn: "Question Extractor SOP",
            subtitleEn: "The most important production workflow for PDFs, images, and structured question review",
            subtitleHi: "PDF, image, aur structured question review ke liye sabse critical production workflow",
            status: "Priority",
            statusTone: "amber",
            bodyClass: "tight",
            body: `
                <div class="two-column wide-right">
                    <div class="panel extractor-visual-panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("extractor")}</div>
                            <div>
                                <div class="panel-title">Source Intake Example</div>
                                <div class="panel-subtitle">Real source pages jaisa input extractor me aata hai</div>
                            </div>
                        </div>
                        <div class="source-grid">
                            <img src="${assets.sourcePage1}" alt="Sample source page 1" class="source-page" />
                            <img src="${assets.sourcePage2}" alt="Sample source page 2" class="source-page" />
                        </div>
                        <div class="visual-note">
                            <strong>Input types</strong>
                            <span>PDF, scanned page, photo, ya compiled exam paper. - PDF, scanned page, photo, ya compiled paper sab supported input types hain.</span>
                        </div>
                    </div>
                    <div class="panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("workflow")}</div>
                            <div>
                                <div class="panel-title">Operator Steps</div>
                                <div class="panel-subtitle">Extractor ko draft nahi, review desk ki tarah treat karo</div>
                            </div>
                        </div>
                        <div class="workflow-stack">
                            ${extractorSteps
                                .map(
                                    (step, stepIndex) => `
                                        <article class="workflow-step">
                                            <div class="step-number">${stepIndex + 1}</div>
                                            ${renderBilingual(step.en, step.hi)}
                                        </article>
                                    `
                                )
                                .join("")}
                        </div>
                    </div>
                </div>
                <div class="quality-band">
                    <div class="quality-title">Quality checks before save or export</div>
                    <div class="quality-pill-row">
                        ${qualityChecks
                            .map(
                                (item) => `
                                    <div class="quality-pill">
                                        <div class="en">${item.en}</div>
                                        <div class="hi">${item.hi}</div>
                                    </div>
                                `
                            )
                            .join("")}
                    </div>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "publish",
            titleEn: "Output Lanes and Asset Delivery",
            subtitleEn: "How reviewed documents move into slides, media, and channel-specific publishing desks",
            subtitleHi: "Reviewed documents slides, media, aur channel-specific publishing desks me kaise move karte hain",
            status: "Production",
            statusTone: "green",
            bodyClass: "tighter",
            body: `
                <div class="two-column">
                    <div class="panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("workflow")}</div>
                            <div>
                                <div class="panel-title">Safe Production Sequence</div>
                                <div class="panel-subtitle">Reviewed document se final delivery tak ka best path</div>
                            </div>
                        </div>
                        <div class="sequence-card-row">
                            <div class="sequence-card">
                                <div class="sequence-step">1</div>
                                ${renderBilingual("Reviewed document is ready.", "Reviewed workspace ready ho gaya hai.")}
                            </div>
                            <div class="sequence-arrow">></div>
                            <div class="sequence-card">
                                <div class="sequence-step">2</div>
                                ${renderBilingual("Open Slides or Media Studio.", "Slides ya Media Studio kholo.")}
                            </div>
                            <div class="sequence-arrow">></div>
                            <div class="sequence-card">
                                <div class="sequence-step">3</div>
                                ${renderBilingual("Preview, refine, and approve the asset.", "Asset ko preview, refine, aur approve karo.")}
                            </div>
                            <div class="sequence-arrow">></div>
                            <div class="sequence-card">
                                <div class="sequence-step">4</div>
                                ${renderBilingual("Send into the correct publishing desk if required.", "Zarurat ho to sahi publishing desk me bhejo.")}
                            </div>
                        </div>
                        <div class="hero-screen">
                            <img src="${assets.suite}" alt="Media Studio crop" class="crop crop-suite-media-hero" />
                        </div>
                    </div>
                    <div class="stack-panel">
                        <article class="panel quick-panel">
                            <div class="panel-title-row">
                                <div class="mini-icon">${iconSvg("slides")}</div>
                                <div>
                                    <div class="panel-title">Slides Workspace</div>
                                    <div class="panel-subtitle">Deck Builder and final PDF output</div>
                                </div>
                            </div>
                            <ul class="stack-list">
                                ${renderBulletItems([
                                    {
                                        en: "Load the latest reviewed extractor document.",
                                        hi: "Latest reviewed extractor document hi load karo.",
                                    },
                                    {
                                        en: "Preview in HD before final export.",
                                        hi: "Final export se pehle HD preview zaroor check karo.",
                                    },
                                    {
                                        en: "Use for classroom decks, teaching PDFs, and exam explanations.",
                                        hi: "Classroom deck, teaching PDF, aur exam explanation ke liye use karo.",
                                    },
                                ])}
                            </ul>
                        </article>
                        <article class="panel quick-panel">
                            <div class="panel-title-row">
                                <div class="mini-icon">${iconSvg("media")}</div>
                                <div>
                                    <div class="panel-title">Media Studio</div>
                                    <div class="panel-subtitle">AI visuals and institute-ready creatives</div>
                                </div>
                            </div>
                            <ul class="stack-list">
                                ${renderBulletItems([
                                    {
                                        en: "Use clear prompts tied to the institution and audience.",
                                        hi: "Prompt ko institution aur audience ke hisaab se clear likho.",
                                    },
                                    {
                                        en: "Generate posters, thumbnails, promo visuals, and campaign assets.",
                                        hi: "Poster, thumbnail, promo visual, aur campaign assets yahin bante hain.",
                                    },
                                    {
                                        en: "Save strong outputs so other publishing desks can reuse them.",
                                        hi: "Achhe outputs save karo taaki dusre desks unhe reuse kar saken.",
                                    },
                                ])}
                            </ul>
                        </article>
                        <article class="panel quick-panel">
                            <div class="panel-title-row">
                                <div class="mini-icon">${iconSvg("publish")}</div>
                                <div>
                                    <div class="panel-title">Publishing Desks</div>
                                    <div class="panel-subtitle">Channel-specific execution surfaces</div>
                                </div>
                            </div>
                            <div class="platform-chip-row">
                                <span class="platform-chip">YouTube polls</span>
                                <span class="platform-chip">YouTube comments</span>
                                <span class="platform-chip">WhatsApp templates</span>
                                <span class="platform-chip">Telegram broadcasts</span>
                                <span class="platform-chip">Instagram feed</span>
                                <span class="platform-chip">Facebook posts</span>
                                <span class="platform-chip">X posts</span>
                            </div>
                            <div class="platform-note">Only publish after the content is approved and the connected account is healthy. - Publish tab hi karo jab content approved ho aur connected account theek se working ho.</div>
                        </article>
                    </div>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "building",
            titleEn: "Organization Operations",
            subtitleEn: "Students, staff, institution profile, and per-member tool control",
            subtitleHi: "Students, staff, institution profile, aur per-member tool control ek hi operating layer me",
            status: "Admin-ready",
            statusTone: "blue",
            bodyClass: "roomy",
            body: `
                <div class="two-column">
                    <div class="panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("people")}</div>
                            <div>
                                <div class="panel-title">Core Organization Workspaces</div>
                                <div class="panel-subtitle">Institution control ke 4 practical blocks</div>
                            </div>
                        </div>
                        <div class="module-grid org-grid">
                            <article class="module-card">
                                <strong>Students Hub</strong>
                                <p>Lead capture, enrollment pipeline, conversations, and address tracking.</p>
                                <div class="hi">Lead capture, enrollment pipeline, conversations, aur address tracking.</div>
                            </article>
                            <article class="module-card">
                                <strong>Staff Management</strong>
                                <p>Roles, onboarding visibility, salary references, and tool context.</p>
                                <div class="hi">Roles, onboarding visibility, salary references, aur tool context.</div>
                            </article>
                            <article class="module-card">
                                <strong>My Org</strong>
                                <p>Institute profile, tone, branding, and AI context.</p>
                                <div class="hi">Institute profile, tone, branding, aur AI context.</div>
                            </article>
                            <article class="module-card">
                                <strong>Tool Access</strong>
                                <p>Assign only the tools already granted to the organization.</p>
                                <div class="hi">Sirf wahi tools assign karo jo organization ko pehle se grant mile hon.</div>
                            </article>
                        </div>
                        <div class="note-banner soft compact">
                            <strong>Critical rule</strong>
                            <span>Org admins cannot create new tool access. They only distribute what the System Admin has already granted.</span>
                            <div class="hi">Org admin naya tool access create nahi kar sakta; sirf pehle se granted access ko distribute kar sakta hai.</div>
                        </div>
                    </div>
                    <div class="stack-panel">
                        <div class="panel">
                            <div class="hero-screen ops-screen">
                                <img src="${assets.ops}" alt="Staff Members workspace crop" class="crop crop-ops-top" />
                            </div>
                        </div>
                        <div class="note-banner soft compact">
                            <strong>Admin Boundaries</strong>
                            <span>Use Students Hub, Staff Management, and My Org for records, profile setup, and people tracking.</span>
                            <div class="hi">Students Hub, Staff Management, aur My Org ko records, profile setup, aur people tracking ke liye use karo.</div>
                            <span>Use Tool Access only for real permission changes, and check org grants before escalating missing tools.</span>
                            <div class="hi">Tool Access sirf real permission changes ke liye use karo, aur missing tool ko escalate karne se pehle org grant check karo.</div>
                        </div>
                    </div>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "library",
            titleEn: "Library and Whiteboard",
            subtitleEn: "Reference material, markup work, and review-first surfaces",
            subtitleHi: "Reference material, markup work, aur review-first surfaces ko sahi tarah use karne ka guide",
            status: "Knowledge + Review",
            statusTone: "indigo",
            bodyClass: "roomy",
            body: `
                <div class="two-column">
                    <article class="panel quick-panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("library")}</div>
                            <div>
                                <div class="panel-title">Library</div>
                                <div class="panel-subtitle">Institution knowledge repository</div>
                            </div>
                        </div>
                        <ul class="stack-list">
                            ${renderBulletItems([
                                {
                                    en: "Stores books, notes, and reference PDFs for long-term reuse.",
                                    hi: "Books, notes, aur reference PDFs ko long-term reuse ke liye store karta hai.",
                                },
                                {
                                    en: "Useful when the operator needs source context beyond a one-off upload.",
                                    hi: "Jab operator ko one-off upload se zyada source context chahiye ho tab useful hota hai.",
                                },
                                {
                                    en: "Can feed searchable material back into AI-assisted tools and study workflows.",
                                    hi: "Searchable material ko AI-assisted tools aur study workflows me wapas feed kar sakta hai.",
                                },
                            ])}
                        </ul>
                    </article>
                    <article class="panel quick-panel">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("review")}</div>
                            <div>
                                <div class="panel-title">Whiteboard</div>
                                <div class="panel-subtitle">Markup, explanation, and human review lane</div>
                            </div>
                        </div>
                        <ul class="stack-list">
                            ${renderBulletItems([
                                {
                                    en: "Use for annotation, freeform explanation, and page-level review.",
                                    hi: "Annotation, freeform explanation, aur page-level review ke liye use karo.",
                                },
                                {
                                    en: "Best when structured extraction is not enough and human markup is needed.",
                                    hi: "Jab structured extraction kaafi na ho aur human markup ki zarurat ho tab best hai.",
                                },
                                {
                                    en: "Saved board sessions can be reopened and continued later.",
                                    hi: "Saved board sessions ko baad me dobara khola aur continue kiya ja sakta hai.",
                                },
                            ])}
                        </ul>
                    </article>
                </div>
                <div class="two-column wide-left">
                    <div class="panel compact-screen-panel review-shot">
                        <img src="${assets.ops}" alt="Library and review sidebar crop" class="crop crop-review-sidebar" />
                    </div>
                    <div class="stack-panel">
                        <article class="panel quick-panel">
                            <div class="panel-title-row">
                                <div class="mini-icon">${iconSvg("review")}</div>
                                <div>
                                    <div class="panel-title">How to choose</div>
                                    <div class="panel-subtitle">Kaunsi surface kis situation me better rahegi</div>
                                </div>
                            </div>
                            <ul class="stack-list">
                                ${renderBulletItems([
                                    {
                                        en: "Use Library when the source material needs to stay reusable and searchable.",
                                        hi: "Library tab use karo jab source material ko reusable aur searchable rakhna ho.",
                                    },
                                    {
                                        en: "Use Whiteboard when human explanation, annotation, or markup is needed.",
                                        hi: "Whiteboard tab use karo jab human explanation, annotation, ya markup chahiye ho.",
                                    },
                                    {
                                        en: "Use both together when the operator must reference source content and explain changes side by side.",
                                        hi: "Dono ko saath tab use karo jab operator ko source dekhte hue changes explain bhi karne hon.",
                                    },
                                ])}
                            </ul>
                        </article>
                        <div class="note-banner soft compact">
                            <strong>Cross-tool value</strong>
                            <span>Library builds institutional memory, while Whiteboard captures the review notes and teaching logic around that source.</span>
                            <div class="hi">Library institutional memory banati hai, aur Whiteboard us source ke around review notes aur teaching logic capture karta hai.</div>
                        </div>
                    </div>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "quality",
            titleEn: "Quality Rules and Escalation",
            subtitleEn: "The safety rules that prevent bad output, wrong publishing, and access mistakes",
            subtitleHi: "Woh safety rules jo galat output, wrong publishing, aur access mistakes ko rokate hain",
            status: "Guardrails",
            statusTone: "amber",
            bodyClass: "roomy",
            body: `
                <div class="two-column">
                    <article class="panel rule-panel good">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("checklist")}</div>
                            <div>
                                <div class="panel-title">Always Do</div>
                                <div class="panel-subtitle">Har shift me follow karne wale rules</div>
                            </div>
                        </div>
                        <ul class="stack-list">
                            ${renderBulletItems([
                                {
                                    en: "Start from the correct workspace lane and confirm the task first.",
                                    hi: "Sahi workspace lane se start karo aur task ko pehle confirm karo.",
                                },
                                {
                                    en: "Save reviewed workspaces before moving to the next tool.",
                                    hi: "Agla tool kholne se pehle reviewed workspaces save karo.",
                                },
                                {
                                    en: "Name files clearly with subject, date, and context.",
                                    hi: "Files ko subject, date, aur context ke saath clear naam do.",
                                },
                                {
                                    en: "Keep a handover note for anything unfinished.",
                                    hi: "Jo kaam pending ho uska handover note zaroor rakho.",
                                },
                            ])}
                        </ul>
                    </article>
                    <article class="panel rule-panel bad">
                        <div class="panel-title-row">
                            <div class="mini-icon">${iconSvg("quality")}</div>
                            <div>
                                <div class="panel-title">Never Do</div>
                                <div class="panel-subtitle">In actions se quality aur trust dono toot sakte hain</div>
                            </div>
                        </div>
                        <ul class="stack-list">
                            ${renderBulletItems([
                                {
                                    en: "Do not treat unreviewed extraction as final content.",
                                    hi: "Unreviewed extraction ko final content mat mano.",
                                },
                                {
                                    en: "Do not publish before approval and account verification.",
                                    hi: "Approval aur account verification se pehle publish mat karo.",
                                },
                                {
                                    en: "Do not casually change org settings or member access.",
                                    hi: "Org settings ya member access casually mat badlo.",
                                },
                                {
                                    en: "Do not delete files or workspaces without admin confirmation.",
                                    hi: "Admin confirmation ke bina files ya workspaces delete mat karo.",
                                },
                            ])}
                        </ul>
                    </article>
                </div>
                <div class="note-banner soft">
                    <strong>Final gate before output</strong>
                    <span>Nothing gets exported or published until the content is reviewed, the correct account is confirmed, and the workspace is saved. - Review, correct account, aur saved workspace ke bina export ya publish mat karo.</span>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "shield",
            titleEn: "Escalation Matrix",
            subtitleEn: "Who to check first when access, extraction, or publishing issues appear",
            subtitleHi: "Access, extraction, ya publishing issue aaye to pehle kya check karna hai aur kis tak escalate karna hai",
            status: "Resolve fast",
            statusTone: "blue",
            bodyClass: "roomy",
            body: `
                <div class="three-up-row">
                    <div class="mini-callout">
                        <strong>1. Identify the lane</strong>
                        <p>First classify the issue as access, content quality, or publishing/account related.</p>
                        <div class="hi">Pehle issue ko access, content quality, ya publishing/account category me rakho.</div>
                    </div>
                    <div class="mini-callout">
                        <strong>2. Check the obvious first</strong>
                        <p>Grant visibility, source quality, and account connection state should be checked before escalation.</p>
                        <div class="hi">Grant visibility, source quality, aur account connection state pehle verify karo.</div>
                    </div>
                    <div class="mini-callout">
                        <strong>3. Escalate early</strong>
                        <p>Do not keep forwarding wrong output when the blocker is already visible.</p>
                        <div class="hi">Jab blocker clearly visible ho to galat output ko aage mat badhao.</div>
                    </div>
                </div>
                <div class="panel">
                    <div class="panel-title-row">
                        <div class="mini-icon">${iconSvg("shield")}</div>
                        <div>
                            <div class="panel-title">Issue To Owner Map</div>
                            <div class="panel-subtitle">Issue aaye to kis cheez ko check karo aur kis ko bolo</div>
                        </div>
                    </div>
                    <div class="issue-table">
                        <div class="issue-head">Issue</div>
                        <div class="issue-head">First check</div>
                        <div class="issue-head">Escalate to</div>
                        ${escalationRows
                            .map(
                                (row) => `
                                    <div class="issue-cell">
                                        <div class="en">${row.issueEn}</div>
                                        <div class="hi">${row.issueHi}</div>
                                    </div>
                                    <div class="issue-cell">
                                        <div class="en">${row.checkEn}</div>
                                        <div class="hi">${row.checkHi}</div>
                                    </div>
                                    <div class="issue-cell">
                                        <div class="en">${row.ownerEn}</div>
                                        <div class="hi">${row.ownerHi}</div>
                                    </div>
                                `
                            )
                            .join("")}
                    </div>
                </div>
            `,
        }),
    (index) =>
        slideFrame(index, {
            icon: "handover",
            titleEn: "Daily Checklist and Handover",
            subtitleEn: "A ready-to-use shift routine for every operator from start to finish",
            subtitleHi: "Har operator ke liye shift start se end tak ka ready-to-use routine",
            status: "Ready to use",
            statusTone: "green",
            bodyClass: "tight",
            body: `
                <div class="three-card-grid">
                    <article class="panel checklist-panel">
                        <div class="panel-title">Start of Day</div>
                        <div class="panel-subtitle">Shift shuru hote hi</div>
                        <ul class="stack-list">${renderBulletItems(startOfDay)}</ul>
                    </article>
                    <article class="panel checklist-panel">
                        <div class="panel-title">During Work</div>
                        <div class="panel-subtitle">Kaam ke beech me</div>
                        <ul class="stack-list">${renderBulletItems(duringWork)}</ul>
                    </article>
                    <article class="panel checklist-panel">
                        <div class="panel-title">End of Day</div>
                        <div class="panel-subtitle">Shift close karte waqt</div>
                        <ul class="stack-list">${renderBulletItems(endOfDay)}</ul>
                    </article>
                </div>
                <div class="panel handover-panel">
                    <div class="panel-title-row">
                        <div class="mini-icon">${iconSvg("handover")}</div>
                        <div>
                            <div class="panel-title">Suggested Handover Note Format</div>
                            <div class="panel-subtitle">Pending work ko clean transfer karne ke liye yeh 4 blocks use karo</div>
                        </div>
                    </div>
                    <div class="handover-grid">
                        <article class="handover-card">
                            <strong>Completed Today</strong>
                            <p>Finished workspaces, exports, and any published items.</p>
                            <div class="hi">Aaj ke finished workspaces, exports, aur published items.</div>
                        </article>
                        <article class="handover-card">
                            <strong>Pending Items</strong>
                            <p>Exact job names still waiting for review, source fix, or approval.</p>
                            <div class="hi">Wahi exact jobs jo abhi review, source fix, ya approval ke wait me hain.</div>
                        </article>
                        <article class="handover-card">
                            <strong>Blockers</strong>
                            <p>Access issues, unreadable source, broken channel connection, or uncertain answer keys.</p>
                            <div class="hi">Access issue, unreadable source, broken channel connection, ya uncertain answer key.</div>
                        </article>
                        <article class="handover-card">
                            <strong>Next Owner</strong>
                            <p>Name the next action owner: operator, reviewer, workspace admin, or system admin.</p>
                            <div class="hi">Agla kaam kis ke paas jayega - operator, reviewer, workspace admin, ya system admin.</div>
                        </article>
                    </div>
                </div>
                <div class="final-strip">
                    <div>
                        <span>Recommended onboarding</span>
                        <strong>1 guided session + 2 supervised working days</strong>
                    </div>
                    <div>
                        <span>Document state</span>
                        <strong>Accurate to 28 April 2026 product flow</strong>
                    </div>
                    <div>
                        <span>Best use</span>
                        <strong>Send to every new operator before live work begins</strong>
                    </div>
                </div>
            `,
        }),
];

function buildHtml() {
    const body = slides.map((renderSlide, index) => renderSlide(index + 1)).join("\n");

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Nexora Operator SOP Manual</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Outfit:wght@600;700;800&family=Noto+Sans+Devanagari:wght@500;600;700&display=swap");
    @page { size: ${pageWidth} ${pageHeight}; margin: 0; }
    :root {
      --bg-deep: #091126;
      --bg-mid: #101935;
      --ink: #131b32;
      --muted: #5f6d8a;
      --line: rgba(152, 167, 201, 0.24);
      --blue: #5a73ff;
      --blue-2: #4a5ad1;
      --green: #2fb67b;
      --amber: #f2b545;
      --violet: #8f63ff;
      --rose: #f0719b;
      --panel: rgba(255, 255, 255, 0.94);
      --panel-soft: rgba(246, 249, 255, 0.9);
      --shadow: 0 28px 60px -32px rgba(9, 17, 38, 0.42);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg-deep);
      color: var(--ink);
      font-family: "Manrope", sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body { counter-reset: deck-page; }
    .slide {
      width: ${pageWidth};
      height: ${pageHeight};
      min-height: ${pageHeight};
      position: relative;
      overflow: hidden;
      page-break-after: always;
      page-break-inside: avoid;
      background:
        radial-gradient(circle at 15% 15%, rgba(90, 115, 255, 0.14), transparent 22%),
        radial-gradient(circle at 85% 75%, rgba(47, 182, 123, 0.12), transparent 20%),
        linear-gradient(180deg, #0a1228 0%, #0d1630 100%);
      counter-increment: deck-page;
    }
    .slide:last-child { page-break-after: auto; }
    .slide::before {
      content: "";
      position: absolute;
      inset: 32px;
      border-radius: 30px;
      background:
        linear-gradient(135deg, rgba(17, 26, 53, 0.94) 0%, rgba(12, 19, 42, 0.92) 100%);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
      pointer-events: none;
    }
    .slide::after {
      content: "Nexora by Sigma Fusion - Operator SOP";
      position: absolute;
      right: 56px;
      bottom: 28px;
      color: rgba(210, 221, 255, 0.42);
      font-size: 12px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      font-weight: 700;
    }
    .slide-count {
      position: absolute;
      left: 54px;
      top: 30px;
      color: rgba(221, 229, 255, 0.52);
      font-size: 16px;
      font-weight: 700;
      z-index: 3;
    }
    .sheet {
      position: relative;
      z-index: 2;
      margin: 68px 48px 46px;
      height: calc(100% - 114px);
      border-radius: 28px;
      overflow: hidden;
      background: linear-gradient(180deg, #fcfdff 0%, #f5f8ff 100%);
      box-shadow: var(--shadow);
    }
    .sheet-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      padding: 24px 30px 22px;
      background: linear-gradient(135deg, #171d40 0%, #192148 58%, #223268 100%);
      color: white;
    }
    .head-lockup {
      display: flex;
      gap: 18px;
      align-items: flex-start;
      min-width: 0;
    }
    .head-icon,
    .mini-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
      border-radius: 18px;
      color: white;
      background: linear-gradient(160deg, rgba(255,255,255,0.14), rgba(255,255,255,0.08));
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.12);
    }
    .head-icon {
      width: 58px;
      height: 58px;
    }
    .head-icon svg,
    .mini-icon svg {
      width: 26px;
      height: 26px;
    }
    .mini-icon {
      width: 42px;
      height: 42px;
      background: linear-gradient(160deg, rgba(90,115,255,0.14), rgba(90,115,255,0.06));
      color: var(--blue-2);
    }
    .mini-icon svg {
      width: 20px;
      height: 20px;
    }
    h1, h2, strong, .panel-title, .cover-brand-name, .cover-title, .metric-value, .lane-card-title, .section-title {
      font-family: "Outfit", sans-serif;
    }
    .section-title {
      margin: 0;
      font-size: 28px;
      line-height: 1.05;
      letter-spacing: -0.03em;
    }
    .bi-copy { display: grid; gap: 4px; }
    .bi-copy .en {
      font-size: 14px;
      line-height: 1.45;
      color: inherit;
    }
    .bi-copy .hi,
    .hi,
    .cover-card-hi,
    .legend-hi,
    .lane-card-hi,
    .lane-card-summary-hi,
    .panel-subtitle,
    .section-subtitle .hi {
      font-family: "Noto Sans Devanagari", sans-serif;
    }
    .section-subtitle { margin-top: 8px; }
    .section-subtitle .en {
      color: rgba(255,255,255,0.78);
      font-size: 14px;
      line-height: 1.45;
    }
    .section-subtitle .hi {
      color: rgba(194, 215, 255, 0.92);
      font-size: 12px;
      line-height: 1.55;
    }
    .status-pill {
      flex: 0 0 auto;
      padding: 10px 18px;
      border-radius: 18px;
      font-size: 13px;
      font-weight: 800;
      border: 1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.08);
      color: #f7fbff;
    }
    .status-pill.green { background: rgba(47, 182, 123, 0.12); color: #cff9e3; }
    .status-pill.blue { background: rgba(90, 115, 255, 0.14); color: #d8e0ff; }
    .status-pill.amber { background: rgba(242, 181, 69, 0.14); color: #ffe7af; }
    .status-pill.indigo { background: rgba(143, 99, 255, 0.14); color: #e0d3ff; }
    .sheet-body {
      height: calc(100% - 122px);
      padding: 18px 24px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      --body-scale: 0.69;
      transform: scale(var(--body-scale));
      transform-origin: top left;
      width: calc(100% / var(--body-scale));
      background:
        radial-gradient(circle at top right, rgba(90,115,255,0.06), transparent 22%),
        linear-gradient(180deg, #fbfcff 0%, #f4f7ff 100%);
    }
    .sheet-body.roomy { --body-scale: 0.72; }
    .sheet-body.tight { --body-scale: 0.64; }
    .sheet-body.tighter { --body-scale: 0.61; }
    .metric-row,
    .two-column,
    .module-grid,
    .lane-grid,
    .role-grid,
    .source-grid,
    .screen-row,
    .three-up-row,
    .three-card-grid,
    .handover-grid,
    .quality-pill-row {
      display: grid;
      gap: 14px;
    }
    .metric-row { grid-template-columns: repeat(4, 1fr); }
    .two-column { grid-template-columns: 1fr 1fr; }
    .two-column.wide-left { grid-template-columns: 1.12fr 0.88fr; }
    .two-column.wide-right { grid-template-columns: 0.9fr 1.1fr; }
    .two-column.split-signin { grid-template-columns: 0.82fr 1.18fr; }
    .module-grid { grid-template-columns: repeat(2, 1fr); }
    .org-grid .module-card { min-height: 134px; }
    .lane-grid { grid-template-columns: repeat(3, 1fr); }
    .role-grid { grid-template-columns: repeat(4, 1fr); align-items: stretch; }
    .source-grid { grid-template-columns: 1fr 1fr; }
    .screen-row { grid-template-columns: 1fr 1fr; }
    .three-up-row,
    .three-card-grid { grid-template-columns: repeat(3, 1fr); }
    .handover-grid { grid-template-columns: repeat(2, 1fr); }
    .quality-pill-row { grid-template-columns: repeat(5, 1fr); }
    .stack-panel { display: grid; gap: 14px; }
    .panel,
    .metric-card,
    .lane-card,
    .role-card,
    .workflow-step,
    .sequence-card,
    .cover-card,
    .quality-pill,
    .handover-card {
      border-radius: 22px;
      border: 1px solid var(--line);
      background: var(--panel);
      box-shadow: 0 20px 46px -34px rgba(16, 25, 53, 0.3);
    }
    .panel,
    .lane-card,
    .role-card,
    .metric-card,
    .cover-card,
    .handover-card,
    .quality-pill {
      padding: 16px;
    }
    .metric-card {
      min-height: 94px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: linear-gradient(180deg, rgba(255,255,255,0.98), rgba(246,249,255,0.94));
    }
    .metric-value {
      font-size: 34px;
      line-height: 1;
      color: var(--ink);
    }
    .metric-copy .en {
      font-size: 13px;
      font-weight: 700;
      color: #2b3756;
    }
    .metric-copy .hi {
      font-size: 11px;
      color: var(--muted);
    }
    .panel-title-row {
      display: flex;
      gap: 12px;
      align-items: center;
      margin-bottom: 12px;
    }
    .panel-title {
      font-size: 18px;
      color: var(--ink);
      line-height: 1.1;
    }
    .panel-subtitle {
      font-size: 11px;
      color: var(--muted);
      margin-top: 4px;
      line-height: 1.5;
    }
    .module-card {
      padding: 14px;
      border-radius: 18px;
      background: linear-gradient(180deg, #ffffff 0%, #f7f9ff 100%);
      border: 1px solid rgba(152,167,201,0.22);
      min-height: 116px;
    }
    .module-card strong,
    .lane-card-title,
    .panel strong,
    .role-card strong,
    .workflow-step strong,
    .cover-card strong,
    .handover-card strong {
      display: block;
      font-size: 15px;
      line-height: 1.2;
      color: var(--ink);
      margin-bottom: 8px;
    }
    .module-card p,
    .panel p,
    .mini-callout p,
    .platform-note,
    .screenshot-caption,
    .visual-note span,
    .final-strip span,
    .issue-cell .en {
      margin: 0;
      font-size: 12px;
      line-height: 1.48;
      color: #30405f;
    }
    .module-card .hi,
    .role-card .hi,
    .mini-callout .hi,
    .visual-note .hi,
    .platform-note,
    .issue-cell .hi,
    .stack-list li .hi,
    .quality-pill .hi,
    .handover-card .hi {
      font-size: 10.5px;
      line-height: 1.48;
      color: var(--muted);
      margin-top: 4px;
    }
    .workflow-stack {
      display: grid;
      gap: 10px;
    }
    .workflow-step {
      display: grid;
      grid-template-columns: 42px 1fr;
      gap: 12px;
      align-items: start;
      padding: 14px;
      background: linear-gradient(180deg, #ffffff 0%, #f7f9ff 100%);
    }
    .step-number,
    .sequence-step,
    .lane-count,
    .lane-card-count {
      width: 42px;
      height: 42px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      font-weight: 800;
      color: white;
      background: linear-gradient(135deg, var(--blue), var(--blue-2));
      box-shadow: 0 14px 24px -16px rgba(74, 90, 209, 0.78);
    }
    .note-banner,
    .rule-strip,
    .quality-band,
    .final-strip {
      border-radius: 22px;
      border: 1px solid var(--line);
      padding: 14px 16px;
    }
    .note-banner {
      display: grid;
      gap: 6px;
      background: linear-gradient(180deg, rgba(229,236,255,0.64), rgba(245,248,255,0.92));
    }
    .note-banner.compact { padding: 12px 14px; }
    .note-banner.soft { background: linear-gradient(180deg, rgba(236,241,255,0.88), rgba(248,250,255,0.96)); }
    .note-banner strong,
    .quality-title {
      font-size: 15px;
      color: var(--ink);
    }
    .note-banner span,
    .rule-strip div,
    .final-strip span {
      font-size: 12px;
      line-height: 1.5;
      color: #30405f;
    }
    .hi-inline {
      font-family: "Noto Sans Devanagari", sans-serif;
      font-size: 11px;
      color: var(--muted);
      margin-left: 6px;
    }
    .signin-panel { display: grid; gap: 12px; }
    .signin-shot {
      border-radius: 18px;
      border: 1px solid rgba(152,167,201,0.22);
      background: #f5f8ff;
      padding: 8px;
    }
    .signin-shot img {
      width: 100%;
      display: block;
      border-radius: 14px;
      object-fit: contain;
      background: white;
    }
    .signin-mode-list { display: grid; gap: 10px; }
    .mode-card {
      padding: 12px 14px;
      border-radius: 18px;
      background: linear-gradient(180deg, #ffffff, #f7f9ff);
      border: 1px solid rgba(152,167,201,0.22);
    }
    .compact-list {
      margin-top: 0;
      gap: 8px;
    }
    .mode-card strong { display: block; font-size: 14px; color: var(--ink); margin-bottom: 5px; }
    .mode-card p { margin: 0; font-size: 11.5px; line-height: 1.45; color: #30405f; }
    .role-card {
      min-height: 236px;
      display: flex;
      flex-direction: column;
      background: linear-gradient(180deg, rgba(255,255,255,0.98), rgba(246,249,255,0.9));
    }
    .role-badge {
      align-self: flex-start;
      padding: 7px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 800;
      margin-bottom: 12px;
    }
    .role-badge.amber { background: rgba(242,181,69,0.16); color: #8d5c00; }
    .role-badge.blue { background: rgba(90,115,255,0.16); color: #3452d0; }
    .role-badge.indigo { background: rgba(108,99,255,0.16); color: #4f46e5; }
    .role-badge.emerald { background: rgba(47,182,123,0.18); color: #19784e; }
    .role-hi {
      font-family: "Noto Sans Devanagari", sans-serif;
      font-size: 10.5px;
      color: var(--muted);
      margin-bottom: 8px;
    }
    .role-uses-label {
      margin-top: auto;
      padding-top: 10px;
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #6f7e9f;
      font-weight: 800;
    }
    .role-uses {
      font-size: 11px;
      line-height: 1.45;
      color: #30405f;
      margin-top: 6px;
    }
    .rule-strip {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      background: linear-gradient(180deg, rgba(244,247,255,0.96), rgba(252,253,255,0.96));
    }
    .suite-grid { grid-template-columns: 1.08fr 0.92fr; }
    .suite-mosaic {
      display: grid;
      gap: 12px;
      grid-template-columns: 240px 1fr;
      align-items: stretch;
    }
    .screen-rail-card,
    .screen-banner-card,
    .screen-small-card,
    .hero-screen,
    .compact-screen-panel {
      border-radius: 20px;
      overflow: hidden;
      background: #edf2ff;
      border: 1px solid rgba(152,167,201,0.18);
    }
    .screen-rail-card { min-height: 392px; }
    .suite-right-stack { display: grid; gap: 12px; }
    .screen-banner-card { min-height: 182px; }
    .screen-small-card { min-height: 184px; }
    .hero-screen { min-height: 182px; margin-top: 12px; }
    .hero-screen.ops-screen { min-height: 236px; margin-top: 0; }
    .compact-screen-panel { min-height: 146px; padding: 0; }
    .crop {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
    }
    .crop-suite-rail { object-position: 7% 68%; }
    .crop-suite-top { object-position: 56% 26%; }
    .crop-suite-art { object-position: 82% 34%; }
    .crop-suite-badges { object-position: 58% 42%; }
    .crop-suite-media-hero { object-position: 62% 22%; }
    .crop-ops-top { object-position: 55% 22%; }
    .crop-ops-sidebar { object-position: 8% 64%; }
    .crop-review-sidebar { object-position: 8% 91%; }
    .screenshot-caption {
      margin-top: 10px;
      color: var(--muted);
    }
    .stack-list {
      margin: 0;
      padding-left: 20px;
      display: grid;
      gap: 8px;
    }
    .stack-list li .en {
      font-size: 12px;
      line-height: 1.45;
      color: #30405f;
    }
    .lane-legend { display: grid; gap: 8px; }
    .lane-legend-item {
      display: grid;
      grid-template-columns: 42px 1fr;
      gap: 10px;
      align-items: center;
      padding: 10px 12px;
      border-radius: 18px;
      background: linear-gradient(180deg, #ffffff, #f7f9ff);
      border: 1px solid rgba(152,167,201,0.2);
    }
    .legend-en {
      font-size: 12px;
      font-weight: 800;
      color: var(--ink);
    }
    .legend-hi {
      font-size: 10px;
      color: var(--muted);
      margin-top: 4px;
    }
    .lane-card {
      min-height: 162px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: linear-gradient(180deg, rgba(255,255,255,0.98), rgba(246,249,255,0.94));
    }
    .lane-card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .lane-card-title {
      font-size: 16px;
      line-height: 1.1;
      color: var(--ink);
    }
    .lane-card-hi {
      font-size: 10px;
      color: var(--muted);
      margin-top: 4px;
    }
    .lane-card-count {
      width: 38px;
      height: 38px;
      font-size: 14px;
    }
    .lane-card p {
      margin: 0;
      font-size: 12px;
      color: #30405f;
      line-height: 1.45;
    }
    .lane-card-summary-hi {
      font-size: 10.5px;
      line-height: 1.45;
      color: var(--muted);
      margin-top: -2px;
    }
    .tool-pill-row,
    .platform-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: auto;
    }
    .tool-pill,
    .platform-chip {
      display: inline-flex;
      align-items: center;
      padding: 6px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: #eef3ff;
      color: #3c4d74;
      border: 1px solid rgba(152,167,201,0.2);
    }
    .lane-card.blue { border-top: 3px solid rgba(90,115,255,0.7); }
    .lane-card.indigo { border-top: 3px solid rgba(74,90,209,0.7); }
    .lane-card.violet { border-top: 3px solid rgba(143,99,255,0.72); }
    .lane-card.emerald { border-top: 3px solid rgba(47,182,123,0.72); }
    .lane-card.amber { border-top: 3px solid rgba(242,181,69,0.78); }
    .lane-card.rose { border-top: 3px solid rgba(240,113,155,0.74); }
    .extractor-visual-panel { display: grid; gap: 12px; }
    .source-page {
      width: 100%;
      height: 228px;
      border-radius: 18px;
      object-fit: cover;
      border: 1px solid rgba(152,167,201,0.22);
      background: white;
    }
    .visual-note {
      padding: 12px 14px;
      border-radius: 18px;
      background: linear-gradient(180deg, #ffffff, #f7f9ff);
      border: 1px solid rgba(152,167,201,0.2);
      display: grid;
      gap: 5px;
    }
    .visual-note strong { font-size: 14px; color: var(--ink); }
    .quality-band {
      background: linear-gradient(180deg, rgba(22,29,64,0.96), rgba(18,24,52,0.98));
      color: white;
    }
    .quality-title {
      color: white;
      margin-bottom: 12px;
    }
    .quality-pill {
      background: rgba(255,255,255,0.08);
      border-color: rgba(255,255,255,0.1);
      padding: 10px;
    }
    .quality-pill .en {
      font-size: 11px;
      line-height: 1.45;
      color: #f5f8ff;
    }
    .quality-pill .hi {
      color: rgba(220,229,255,0.72);
    }
    .sequence-card-row {
      display: grid;
      grid-template-columns: 1fr auto 1fr auto 1fr auto 1fr;
      gap: 8px;
      align-items: center;
    }
    .sequence-card {
      padding: 12px;
      min-height: 112px;
      display: grid;
      gap: 8px;
      background: linear-gradient(180deg, #ffffff, #f7f9ff);
    }
    .sequence-step {
      width: 34px;
      height: 34px;
      font-size: 13px;
    }
    .sequence-arrow {
      color: #7484a8;
      font-size: 22px;
      font-weight: 800;
    }
    .platform-note { margin-top: 10px; }
    .padded { padding-top: 12px; }
    .mini-callout {
      padding: 16px;
      border-radius: 20px;
      border: 1px solid rgba(152,167,201,0.2);
      background: linear-gradient(180deg, #ffffff, #f7f9ff);
    }
    .mini-callout strong {
      display: block;
      font-size: 15px;
      margin-bottom: 8px;
      color: var(--ink);
    }
    .rule-panel.good {
      background: linear-gradient(180deg, rgba(240,254,248,0.98), rgba(255,255,255,0.94));
    }
    .rule-panel.bad {
      background: linear-gradient(180deg, rgba(255,244,246,0.98), rgba(255,255,255,0.94));
    }
    .issue-table {
      display: grid;
      grid-template-columns: 0.86fr 1.12fr 0.82fr;
      border-radius: 18px;
      overflow: hidden;
      border: 1px solid rgba(152,167,201,0.2);
    }
    .issue-head {
      padding: 12px 12px 10px;
      background: #eef3ff;
      color: #4a5c82;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      border-bottom: 1px solid rgba(152,167,201,0.2);
    }
    .issue-cell {
      padding: 12px;
      background: #ffffff;
      border-bottom: 1px solid rgba(152,167,201,0.18);
      border-right: 1px solid rgba(152,167,201,0.14);
      min-height: 78px;
    }
    .issue-cell:nth-last-child(-n + 3) { border-bottom: 0; }
    .issue-table > div:nth-child(3n) { border-right: 0; }
    .checklist-panel {
      min-height: 238px;
    }
    .handover-panel {
      display: grid;
      gap: 12px;
    }
    .handover-card {
      min-height: 98px;
      background: linear-gradient(180deg, #ffffff, #f7f9ff);
    }
    .final-strip {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      background: linear-gradient(180deg, rgba(240,244,255,0.9), rgba(255,255,255,0.96));
    }
    .final-strip span {
      display: block;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-size: 10px;
      font-weight: 800;
      color: #6f7e9f;
      margin-bottom: 8px;
    }
    .final-strip strong {
      display: block;
      font-size: 15px;
      color: var(--ink);
      line-height: 1.45;
    }
    .slide-cover::before,
    .slide-cover::after { content: ""; }
    .cover-shell {
      position: relative;
      z-index: 2;
      margin: 68px 48px 46px;
      height: calc(100% - 114px);
      border-radius: 30px;
      overflow: hidden;
      display: grid;
      grid-template-rows: auto 1fr;
      padding: 26px 32px 30px;
      background:
        linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px),
        radial-gradient(circle at 50% 20%, rgba(90,115,255,0.24), transparent 18%),
        linear-gradient(135deg, #171d40 0%, #202d5d 55%, #26396d 100%);
      background-size: 62px 62px, 62px 62px, auto, auto;
      border: 1px solid rgba(255,255,255,0.08);
      box-shadow: var(--shadow);
    }
    .cover-status {
      justify-self: end;
      display: inline-flex;
      gap: 10px;
      align-items: center;
      border-radius: 999px;
      padding: 10px 16px;
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(255,255,255,0.12);
      color: #f8fbff;
      font-size: 14px;
      font-weight: 700;
    }
    .cover-status .dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      background: #5ec882;
    }
    .cover-center {
      display: grid;
      justify-items: center;
      align-content: center;
      text-align: center;
      gap: 14px;
      padding: 8px 56px 24px;
    }
    .cover-brand {
      display: flex;
      gap: 18px;
      align-items: center;
    }
    .cover-logo {
      width: 74px;
      height: 74px;
      object-fit: contain;
      border-radius: 22px;
      box-shadow: 0 26px 42px -24px rgba(90,115,255,0.8);
    }
    .cover-brand-name {
      font-size: 30px;
      line-height: 1;
      color: white;
      letter-spacing: -0.02em;
    }
    .cover-brand-sub {
      margin-top: 6px;
      font-size: 13px;
      color: rgba(225,232,255,0.84);
      font-weight: 700;
    }
    .cover-title {
      margin: 0;
      font-size: 58px;
      line-height: 0.95;
      letter-spacing: -0.05em;
      color: white;
      text-shadow: 0 18px 38px rgba(9,17,38,0.28);
    }
    .cover-subtitle {
      max-width: 870px;
    }
    .cover-subtitle .en {
      font-size: 16px;
      line-height: 1.45;
      color: rgba(233,239,255,0.84);
    }
    .cover-subtitle .hi {
      font-size: 13px;
      line-height: 1.5;
      color: rgba(205,220,255,0.8);
    }
    .version-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      padding: 12px 20px;
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(255,255,255,0.14);
      color: white;
      font-size: 17px;
      font-weight: 700;
    }
    .cover-card-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      width: 100%;
      max-width: 980px;
      margin-top: 16px;
    }
    .cover-card {
      min-height: 112px;
      background: rgba(248,250,255,0.98);
      border-color: rgba(174,191,235,0.48);
      color: var(--ink);
      box-shadow: 0 24px 40px -30px rgba(7, 12, 28, 0.72);
    }
    .cover-card-icon {
      width: 40px;
      height: 40px;
      border-radius: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(90,115,255,0.18);
      color: #4a5ad1;
      margin-bottom: 10px;
    }
    .cover-card-icon svg {
      width: 22px;
      height: 22px;
    }
    .cover-card strong {
      color: var(--ink);
      font-size: 16px;
      margin-bottom: 6px;
    }
    .cover-card-copy {
      font-size: 14px;
      color: #42516f;
      line-height: 1.35;
    }
    .cover-card-hi {
      font-size: 11px;
      line-height: 1.45;
      color: #61718f;
      margin-top: 6px;
    }
  </style>
</head>
<body>
  ${body}
</body>
</html>`;
}

function buildContactSheetHtml(pageCount) {
    const items = Array.from({ length: pageCount }, (_, index) => {
        const fileName = `page-${String(index + 1).padStart(2, "0")}.png`;
        return `
            <figure class="sheet-item">
                <img src="file://${path.join(artifactDir, fileName)}" alt="Preview ${index + 1}" />
                <figcaption>Page ${index + 1}</figcaption>
            </figure>
        `;
    }).join("");

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Nexora SOP Contact Sheet</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px;
      background: #0b1228;
      color: white;
      font-family: Arial, sans-serif;
    }
    h1 {
      margin: 0 0 24px;
      font-size: 28px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
    .sheet-item {
      margin: 0;
      padding: 14px;
      border-radius: 18px;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.08);
    }
    img {
      width: 100%;
      display: block;
      border-radius: 12px;
      background: white;
    }
    figcaption {
      margin-top: 10px;
      font-size: 13px;
      color: rgba(230,238,255,0.82);
    }
  </style>
</head>
<body>
  <h1>Nexora Operator SOP - Preview Contact Sheet</h1>
  <div class="grid">${items}</div>
</body>
</html>`;
}

async function removeOldPreviews() {
    const existing = await fs.readdir(artifactDir).catch(() => []);
    await Promise.all(
        existing
            .filter(
                (fileName) =>
                    /^page-\d{2}\.png$/.test(fileName) ||
                    /^page-preview-\d+\.png$/.test(fileName) ||
                    fileName === "contact-sheet.png" ||
                    fileName === "contact-sheet.html"
            )
            .map((fileName) => fs.unlink(path.join(artifactDir, fileName)))
    );
}

async function renderPreviewsFromPdf() {
    const previewPrefix = path.join(artifactDir, "page-preview");
    await execFileAsync("pdftoppm", ["-png", outputPdf, previewPrefix]);

    const existing = await fs.readdir(artifactDir);
    const previewFiles = existing
        .filter((fileName) => /^page-preview-\d+\.png$/.test(fileName))
        .sort((left, right) => {
            const leftNumber = Number(left.match(/(\d+)\.png$/)?.[1] || 0);
            const rightNumber = Number(right.match(/(\d+)\.png$/)?.[1] || 0);
            return leftNumber - rightNumber;
        });

    for (let index = 0; index < previewFiles.length; index += 1) {
        const source = path.join(artifactDir, previewFiles[index]);
        const target = path.join(artifactDir, `page-${String(index + 1).padStart(2, "0")}.png`);
        await fs.rename(source, target);
    }

    await fs.writeFile(contactSheetHtml, buildContactSheetHtml(previewFiles.length), "utf8");
}

async function main() {
    await fs.mkdir(artifactDir, { recursive: true });
    await removeOldPreviews();

    const html = buildHtml();
    await fs.writeFile(outputHtml, html, "utf8");

    const browser = await puppeteer.launch({ headless: "new" });

    const pdfPage = await browser.newPage({
        viewport: { width: slideWidth, height: slideHeight, deviceScaleFactor: 1.5 },
    });
    await pdfPage.goto(`file://${outputHtml}`, { waitUntil: "load" });
    await pdfPage.waitForSelector(".slide");
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await pdfPage.pdf({
        path: outputPdf,
        width: pageWidth,
        height: pageHeight,
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
    await pdfPage.close();
    await fs.copyFile(outputPdf, legacyPdfAlias);
    await browser.close();
    await renderPreviewsFromPdf();

    console.log(`HTML: ${outputHtml}`);
    console.log(`PDF: ${outputPdf}`);
    console.log(`Alias PDF: ${legacyPdfAlias}`);
    console.log(`Preview index: ${contactSheetHtml}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
