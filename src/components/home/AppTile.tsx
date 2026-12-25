import Link from "next/link";
import { AppIcon } from "@/components/apps/AppIcon";

type AppTileProps = {
    id: string;
    name: string;
    description: string;
    href?: string;
    note?: string;
};

/** One app in a launcher grid. The whole tile opens the app. */
export function AppTile({ id, name, description, href, note }: AppTileProps) {
    const body = (
        <>
            <span className="nx-app-tile-icon">
                <AppIcon appId={id} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
                <strong>
                    {name}
                    {note ? <em>{note}</em> : null}
                </strong>
                <span>{description}</span>
            </span>
        </>
    );

    return href ? (
        <Link href={href} className="nx-app-tile">{body}</Link>
    ) : (
        <div className="nx-app-tile is-disabled">{body}</div>
    );
}
