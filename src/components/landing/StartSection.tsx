import { Plus } from "lucide-react";

const STEPS = [
    { title: "Your institute gets its ID", body: "We create the institute in Nexora. It has a six-digit ID, and one person becomes its first admin." },
    { title: "Your admin adds the staff", body: "Each person signs in with their Google email, or with a username and password." },
    { title: "Classes and students go in", body: "Set up classes and batches, add the students, and take the first roll call." },
];

const QUESTIONS = [
    { q: "Who is Nexora for?", a: "Schools, colleges, coaching institutes and independent educators. The institute type is chosen when the account is made." },
    { q: "Do we have to install anything?", a: "No. Nexora opens in the browser, on a computer or a phone." },
    { q: "Can it read Hindi question papers?", a: "Yes. The extractor picks out questions in Hindi and English, and gives them back as a Word or PDF file." },
    { q: "Are the teacher and parent apps ready?", a: "They are built for an institute when it asks for them. Tools marked “Built on request” in the list above work the same way." },
];

export function StartSection() {
    return (
        <section id="start" className="ld-section ld-start">
            <div className="ld-wrap">
                <h2 data-reveal className="ld-h2">Getting started takes three steps</h2>
                <ol data-reveal className="ld-steps">
                    {STEPS.map((step) => (
                        <li key={step.title}>
                            <h3>{step.title}</h3>
                            <p>{step.body}</p>
                        </li>
                    ))}
                </ol>
                <div data-reveal className="ld-questions">
                    <h3>Before you ask</h3>
                    <div>
                        {QUESTIONS.map(({ q, a }) => (
                            <details key={q}>
                                <summary>{q}<Plus aria-hidden="true" /></summary>
                                <p>{a}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
