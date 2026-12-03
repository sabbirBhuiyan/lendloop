'use client';

import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import { BadgeCheck, BadgeX, RotateCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import {
  Button,
  Chip,
  EmptyState,
  PageHeader,
  SkeletonRows,
  cx,
} from '@/components/ui/primitives';
import {
  ActivityList,
  LoanDates,
  LoanStatusChip,
} from '@/features/loans/loan-card';
import { timeAgo } from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

import { TrustDialog, type TrustChange } from './trust-dialog';

/**
 * Admin console. The role check here only avoids rendering a page that
 * would fail: every admin query and mutation re-checks the role in Convex.
 */
export function AdminView() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <SkeletonRows />;
  if (me?.role !== 'admin') {
    return (
      <EmptyState title="Administrators only">
        You don’t have access to this page.
      </EmptyState>
    );
  }
  return (
    <>
      <PageHeader
        title="Admin"
        description="Moderation, trusted lenders, every loan, and the health of the n8n automations."
      />
      <div className="space-y-14">
        <AutomationHealth />
        <AllLoans />
        <Users />
        <AuditLog />
      </div>
    </>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-title mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Figure({
  label,
  value,
  unit,
  isAlert = false,
}: {
  label: string;
  value: string;
  unit?: string;
  isAlert?: boolean;
}) {
  return (
    // Two by two until there's room for a row of four.
    <div className="border-rule px-4 py-4 even:border-l nth-[n+3]:border-t sm:px-5 lg:border-t-0 lg:border-l lg:first:border-l-0">
      <dt className="text-sm">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span
          className={cx(
            'font-display text-2xl leading-tight font-semibold sm:text-3xl',
            isAlert
              ? 'bg-accent text-accent-ink rounded-[var(--radius-pill)] px-2'
              : 'text-ink',
          )}
        >
          {value}
        </span>
        {unit ? <span className="text-sm">{unit}</span> : null}
      </dd>
    </div>
  );
}

function AutomationHealth() {
  const health = useQuery(api.admin.automationHealth);
  const retry = useMutation(api.admin.retryDelivery);
  const { perform, isPending } = usePerform();
  if (!health) return <SkeletonRows rows={2} />;

  const queued = health.counts.pending + health.counts.delivering;
  return (
    <Section id="automation-heading" title="Automation">
      {!health.isWebhookConfigured ? (
        <p className="sheet border-l-accent mb-4 border-l-4 px-5 py-4">
          The notification webhook isn’t configured. Events wait in the queue
          and are retried; see the README section on n8n setup.
        </p>
      ) : null}
      <dl className="sheet grid grid-cols-2 lg:grid-cols-4">
        <Figure
          label="Failed deliveries"
          value={String(health.counts.dead)}
          unit={health.counts.dead === 1 ? 'event' : 'events'}
          isAlert={health.counts.dead > 0}
        />
        <Figure
          label="Failed n8n runs"
          value={String(health.workflowFailures.length)}
          unit={health.workflowFailures.length === 1 ? 'run' : 'runs'}
          isAlert={health.workflowFailures.length > 0}
        />
        <Figure
          label="Queued or retrying"
          value={String(queued)}
          unit={
            health.oldestPendingSince
              ? `oldest ${timeAgo(health.oldestPendingSince)}`
              : 'events'
          }
        />
        <Figure
          label="Last delivered"
          value={
            health.lastDeliveredAt ? timeAgo(health.lastDeliveredAt) : 'Never'
          }
        />
      </dl>

      {health.deadLetters.length > 0 ? (
        <div className="sheet mt-4 overflow-x-clip">
          <table className="ruled-table">
            <caption className="visually-hidden">Failed deliveries</caption>
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col">Attempts</th>
                <th scope="col">Last error</th>
                <th scope="col">Created</th>
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {health.deadLetters.map((event) => (
                <tr key={event._id}>
                  <td>
                    <p className="text-ink font-medium">{event.type}</p>
                    <p className="num text-xs">{event.eventId}</p>
                  </td>
                  <td data-label="Attempts" className="num">
                    {event.attempts}
                  </td>
                  <td data-label="Last error" className="num text-sm">
                    {event.lastError ?? 'unknown'}
                  </td>
                  <td data-label="Created" className="text-sm">
                    {timeAgo(event.createdAt)}
                  </td>
                  <td className="text-right max-md:text-left">
                    <Button
                      isPending={isPending(event._id)}
                      onClick={() =>
                        perform(event._id, () => retry({ outboxId: event._id }))
                      }
                    >
                      <RotateCw className="size-3.5" aria-hidden /> Retry
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {health.workflowFailures.length > 0 ? (
        <div className="sheet mt-4 overflow-x-clip">
          <table className="ruled-table">
            <caption className="visually-hidden">
              Failed n8n runs, reported by the error workflow
            </caption>
            <thead>
              <tr>
                <th scope="col">Workflow</th>
                <th scope="col">Failed node</th>
                <th scope="col">Message</th>
                <th scope="col">When</th>
              </tr>
            </thead>
            <tbody>
              {health.workflowFailures.map((failure) => (
                <tr key={failure._id}>
                  <td className="text-ink font-medium">
                    {failure.workflowName}
                  </td>
                  <td data-label="Failed node" className="text-sm">
                    {failure.failedNode ?? 'n/a'}
                  </td>
                  <td
                    data-label="Message"
                    data-wide
                    className="num text-sm break-all"
                  >
                    {failure.message}
                  </td>
                  <td data-label="When" className="text-sm whitespace-nowrap">
                    {timeAgo(failure.occurredAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Section>
  );
}

function AllLoans() {
  const loans = useQuery(api.admin.listLoans);
  if (!loans) return <SkeletonRows rows={3} />;
  return (
    <Section id="loans-heading" title={`All loans (${loans.length})`}>
      {loans.length === 0 ? (
        <EmptyState title="No loans yet">
          Requests appear here as soon as a neighbour makes one.
        </EmptyState>
      ) : (
        <div className="sheet overflow-x-clip">
          <table className="ruled-table">
            <caption className="visually-hidden">All loans</caption>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                <th scope="col">Lender to borrower</th>
                <th scope="col">Dates</th>
                <th scope="col">Status</th>
                <th scope="col">Latest automation</th>
              </tr>
            </thead>
            <tbody>
              {loans.map((loan) => (
                <tr key={loan._id}>
                  <td className="text-ink font-medium">{loan.toolName}</td>
                  <td data-label="Lender to borrower" className="text-sm">
                    {loan.lender.displayName} to {loan.borrower.displayName}
                  </td>
                  <td data-label="Dates">
                    <LoanDates loan={{ ...loan, tool: null, activity: [] }} />
                  </td>
                  <td data-label="Status">
                    <LoanStatusChip
                      loan={{ ...loan, tool: null, activity: [] }}
                    />
                  </td>
                  <td data-label="Latest automation" data-wide>
                    <ActivityList items={loan.activity.slice(0, 1)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Users() {
  const users = useQuery(api.admin.listUsers);
  const [change, setChange] = useState<TrustChange | null>(null);
  if (!users) return <SkeletonRows rows={2} />;
  return (
    <Section id="users-heading" title="Neighbours and trusted lenders">
      <div className="sheet overflow-x-clip">
        <table className="ruled-table">
          <caption className="visually-hidden">Neighbours</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Listings</th>
              <th scope="col">
                <span className="visually-hidden">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user._id}>
                <td>
                  <span className="text-ink inline-flex flex-wrap items-center gap-2 font-medium">
                    {user.displayName}
                    {user.isSelf ? (
                      <span className="text-muted text-sm font-normal">
                        you
                      </span>
                    ) : null}
                    {user.isTrustedLender ? (
                      <Chip tone="in">
                        <BadgeCheck className="size-3.5" aria-hidden /> Trusted
                      </Chip>
                    ) : null}
                    {user.role === 'admin' ? (
                      <Chip tone="ink">Admin</Chip>
                    ) : null}
                  </span>
                </td>
                <td data-label="Email" data-wide className="text-sm break-all">
                  {user.email ?? 'no verified email'}
                </td>
                <td data-label="Listings" className="num">
                  {user.activeListings}
                </td>
                <td className="text-right max-md:text-left">
                  <Button
                    onClick={() =>
                      setChange({
                        userId: user._id,
                        name: user.displayName,
                        isTrusted: !user.isTrustedLender,
                      })
                    }
                  >
                    {user.isTrustedLender ? (
                      <>
                        <BadgeX className="size-3.5" aria-hidden /> Revoke trust
                      </>
                    ) : (
                      <>
                        <BadgeCheck className="size-3.5" aria-hidden /> Mark
                        trusted
                      </>
                    )}
                    {/* Every row has this button; say whose it is. */}
                    <span className="visually-hidden">
                      , {user.displayName}
                    </span>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TrustDialog change={change} onClose={() => setChange(null)} />
    </Section>
  );
}

const AUDIT_LABEL: Record<string, string> = {
  'tool.removed_by_admin': 'Removed a listing',
  'user.trusted_lender_granted': 'Granted Trusted Lender',
  'user.trusted_lender_revoked': 'Revoked Trusted Lender',
  'user.role_changed': 'Changed a role',
  'outbox.retried': 'Retried a failed notification',
};

function AuditLog() {
  const entries = useQuery(api.admin.auditLog);
  if (!entries) return <SkeletonRows rows={1} />;
  return (
    <Section id="audit-heading" title="Audit log">
      {entries.length === 0 ? (
        <p>No privileged actions yet.</p>
      ) : (
        <div className="sheet overflow-x-clip">
          <table className="ruled-table">
            <caption className="visually-hidden">Audit log</caption>
            <thead>
              <tr>
                <th scope="col">Who</th>
                <th scope="col">Action</th>
                <th scope="col">Reason</th>
                <th scope="col">When</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry._id}>
                  <td className="text-ink font-medium">{entry.actor}</td>
                  <td data-label="Action">
                    {AUDIT_LABEL[entry.action] ?? entry.action}
                  </td>
                  <td data-label="Reason" data-wide className="text-sm">
                    {entry.reason ?? 'n/a'}
                  </td>
                  <td data-label="When" className="text-sm whitespace-nowrap">
                    {timeAgo(entry.at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
