import type { CSSProperties } from "react";
import { LANDING_PHOTOS, type LandingPhotoId } from "@/components/landing/landing-photos";

export function Photo({
    id,
    sizes,
    className,
    position,
    priority = false,
    decorative = false,
}: {
    id: LandingPhotoId;
    sizes: string;
    className?: string;
    position?: string;
    priority?: boolean;
    decorative?: boolean;
}) {
    const photo = LANDING_PHOTOS[id];
    const url = (width: number) => `/landing/${photo.file}-${width}.webp`;
    const style: CSSProperties | undefined = position ? { objectPosition: position } : undefined;

    return (
        // Files are already resized webp, so the image optimizer would add nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={url(photo.widths[1])}
            srcSet={photo.widths.map((width) => `${url(width)} ${width}w`).join(", ")}
            sizes={sizes}
            width={photo.width}
            height={photo.height}
            alt={decorative ? "" : photo.alt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className={className}
            style={style}
        />
    );
}
