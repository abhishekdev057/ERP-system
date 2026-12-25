"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, CheckCircle2, UserPlus } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { Panel, formatAdminDate } from "@/components/admin/AdminUI";
import { getToolLabel } from "@/lib/tool-registry";

type OpenRequest = {
  id: string;
  toolId: string;
  status: string;
  requestedAt: string;
  organization: { name: string };
};

const SHOWN = 3;

/** App requests that still need a system admin, plus the two everyday jobs. */
export function WaitingForYou() {
  const [requests, setRequests] = useState<OpenRequest[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/app-requests")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((json: { requests?: OpenRequest[] }) => {
        if (!cancelled) setRequests((json.requests || []).filter((item) => item.status === "REQUESTED" || item.status === "IN_PROGRESS"));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hidden = (requests?.length || 0) - SHOWN;

  return (
    <Panel title="Waiting for you" className="h-full">
      {failed ? (
        <p className="text-sm leading-6 text-ink-soft">App requests could not be loaded. Open the App requests page to try again.</p>
      ) : !requests ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((row) => <div key={row} className="h-12 animate-pulse rounded-xl bg-parchment-deep" />)}
        </div>
      ) : requests.length === 0 ? (
        <p className="flex items-center gap-3 text-sm leading-6 text-ink-soft">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-forest" aria-hidden="true" />
          No open app requests. New ones show up here.
        </p>
      ) : (
        <ul>
          {requests.slice(0, SHOWN).map((request) => (
            <li key={request.id}>
              <Link href="/admin/app-requests" className="adm-task">
                <span className="adm-icon"><AppIcon appId={request.toolId} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-ink">{getToolLabel(request.toolId, "full")}</span>
                  <span className="block truncate text-[13px] text-ink-soft">{request.organization.name}, {formatAdminDate(request.requestedAt)}</span>
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-ink-soft">{request.status === "REQUESTED" ? "New" : "In progress"}</span>
              </Link>
            </li>
          ))}
          {hidden > 0 ? (
            <li><Link href="/admin/app-requests" className="mt-1 inline-flex items-center gap-1.5 py-1 text-sm font-bold text-marigold-700 hover:underline">{hidden} more <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></li>
          ) : null}
        </ul>
      )}

      <div className="mt-5 grid gap-2 border-t border-parchment-line pt-5 sm:grid-cols-2">
        <Link href="/admin/workspaces#create-institute" className="btn btn-secondary"><Building2 className="h-4 w-4" aria-hidden="true" /> New institute</Link>
        <Link href="/admin/users#create-user" className="btn btn-secondary"><UserPlus className="h-4 w-4" aria-hidden="true" /> New user</Link>
      </div>
    </Panel>
  );
}
