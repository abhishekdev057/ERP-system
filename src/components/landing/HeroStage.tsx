import { Photo } from "@/components/landing/Photo";

/** Two real Nexora screens, captured from the app with sample data, in front of a library. */
export function HeroStage() {
    return (
        <div className="ld-stage">
            <div className="ld-stage-photo"><Photo id="brickLibrary" sizes="100vw" position="50% 30%" priority decorative /></div>
            <figure className="ld-stage-screens">
                <div className="ld-window"><Photo id="screenTimetable" sizes="(min-width: 1280px) 1120px, 92vw" priority /></div>
                <div className="ld-phone"><Photo id="screenAttendance" sizes="280px" priority /></div>
                <figcaption>Timetable and attendance as they look in Nexora, filled with sample data.</figcaption>
            </figure>
        </div>
    );
}
