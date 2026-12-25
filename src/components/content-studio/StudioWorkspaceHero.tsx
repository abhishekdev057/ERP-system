import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

type WorkspaceHeroAction = {
  href: string;
  label: string;
};

type StudioWorkspaceHeroProps = {
  title: string;
  description: string;
  /** Closely related pages. Everything else is already in the sidebar. */
  actions?: WorkspaceHeroAction[];
};

/** The one page header every workspace opens with, so the work starts right below it. */
export function StudioWorkspaceHero({ title, description, actions = [] }: StudioWorkspaceHeroProps) {
  return (
    <header className="page-header nx-workspace-header">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions.length > 0 ? (
        <nav className="nx-related" aria-label="Related pages">
          {actions.map((action) => (
            <Link key={`${action.href}-${action.label}`} href={action.href}>
              {action.label}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
