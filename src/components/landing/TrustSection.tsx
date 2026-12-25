"use client";

import { useState } from "react";
import { Check, Lock } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";

// Each line describes something the app does today. Keep it that way when editing.
const FACTS = [
    { title: "Your records stay yours", body: "Every student, fee and result is saved against one institute. Staff of another institute cannot open it." },
    { title: "Nobody signs up on their own", body: "An account works only after an admin has added that person. Anyone else is turned away, even with a Google account." },
    { title: "Staff see only what you give them", body: "A member gets only the tools your admin picks, and any of them can be taken back later." },
    { title: "Entries carry a name", body: "Roll calls, fee entries and parent conversations show who saved them." },
    { title: "Copied every night", body: "The whole database is backed up each night, and pages always travel over an encrypted connection." },
];

const TOOLS = [
    { id: "students", label: "Students and fees" },
    { id: "attendance", label: "Attendance" },
    { id: "timetable", label: "Timetable" },
    { id: "omr-evaluation", label: "OMR results" },
    { id: "pdf-to-pdf", label: "Question papers" },
    { id: "whatsapp", label: "Parent messages" },
    { id: "media-studio", label: "Posters and videos" },
    { id: "members", label: "Staff accounts" },
];

const ROLES = [
    { id: "teacher", label: "Teacher", tools: ["attendance", "timetable", "omr-evaluation", "pdf-to-pdf"] },
    { id: "office", label: "Front office", tools: ["students", "attendance", "timetable", "whatsapp"] },
    { id: "media", label: "Social media", tools: ["media-studio"] },
];

export function TrustSection() {
    const [roleId, setRoleId] = useState(ROLES[0].id);
    const role = ROLES.find((item) => item.id === roleId) || ROLES[0];

    return (
        <section id="trust" className="ld-section">
            <div className="ld-wrap ld-trust">
                <div data-reveal>
                    <h2 className="ld-h2">Built to be trusted with your students’ records</h2>
                    <dl className="ld-facts">
                        {FACTS.map((fact) => (
                            <div key={fact.title}>
                                <dt>{fact.title}</dt>
                                <dd>{fact.body}</dd>
                            </div>
                        ))}
                    </dl>
                </div>

                <div data-reveal className="ld-access">
                    <h3>Who can open what</h3>
                    <p>Pick a person to see their Nexora.</p>
                    <div className="ld-switch" role="group" aria-label="Choose a staff member">
                        {ROLES.map((item) => (
                            <button key={item.id} type="button" aria-pressed={item.id === roleId} onClick={() => setRoleId(item.id)}>{item.label}</button>
                        ))}
                    </div>
                    <ul aria-live="polite">
                        {TOOLS.map((tool) => {
                            const open = role.tools.includes(tool.id);
                            return (
                                <li key={tool.id} data-open={open}>
                                    <AppIcon appId={tool.id} className="h-5 w-5" />
                                    <span>{tool.label}</span>
                                    <b>{open ? <><Check aria-hidden="true" /> Open</> : <><Lock aria-hidden="true" /> Locked</>}</b>
                                </li>
                            );
                        })}
                    </ul>
                    <small>An example. Your admin decides the real list for each person.</small>
                </div>
            </div>
        </section>
    );
}
