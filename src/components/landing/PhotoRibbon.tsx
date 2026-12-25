import { Photo } from "@/components/landing/Photo";
import type { LandingPhotoId } from "@/components/landing/landing-photos";

const RIBBON: LandingPhotoId[] = ["girls", "trio", "friends", "blazers", "helping", "ribbons", "heritage", "writing", "chalkboard", "listening"];

export function PhotoRibbon() {
    return (
        <div className="ld-ribbon">
            <div className="ld-ribbon-track">
                {/* The second copy only exists to make the loop seamless. */}
                {[false, true].map((copy) => (
                    <ul key={String(copy)} aria-hidden={copy}>
                        {RIBBON.map((id) => (
                            <li key={id}>
                                <Photo id={id} sizes="340px" decorative={copy} position={id === "chalkboard" ? "50% 48%" : undefined} />
                            </li>
                        ))}
                    </ul>
                ))}
            </div>
        </div>
    );
}
