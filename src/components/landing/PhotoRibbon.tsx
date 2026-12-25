import { Photo } from "@/components/landing/Photo";
import type { LandingPhotoId } from "@/components/landing/landing-photos";

const RIBBON: LandingPhotoId[] = ["csmt", "smartClass", "walking", "girls", "seaLink", "friends", "teacher", "blazers", "university", "writing", "ribbons"];

export function PhotoRibbon() {
    return (
        <div className="ld-ribbon">
            <div className="ld-ribbon-track">
                {/* The second copy only exists to make the loop seamless. */}
                {[false, true].map((copy) => (
                    <ul key={String(copy)} aria-hidden={copy}>
                        {RIBBON.map((id) => (
                            <li key={id}>
                                <Photo id={id} sizes="340px" decorative={copy} position={id === "university" ? "50% 34%" : id === "walking" ? "50% 56%" : undefined} />
                            </li>
                        ))}
                    </ul>
                ))}
            </div>
        </div>
    );
}
