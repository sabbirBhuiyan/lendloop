'use client';

import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import { BadgeCheck, BadgeX, RotateCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import {
  PillMarker,
  PillTab,
  usePillMarker,
} from '@/components/ui/pill-marker';
import { ScrollRow } from '@/components/ui/scroll-row';
import { SearchField } from '@/components/ui/search-field';

import {
  Button,
  Chip,
  EmptyState,
  PageHeader,
  SectionHeading,
  SkeletonRows,
  cx,
} from '@/components/ui/primitives';
import {
  ActivityList,
  LoanDates,
  LoanStatusChip,
} from '@/features/loans/loan-card';
import {
  LOAN_FILTER_LABELS,
  LOAN_FILTERS,
  loanFilterOf,
  matchesWords,
  timeAgo,
  type LoanFilter,
} from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

import { AttentionStrip } from './attention-strip';
import { TrustDialog, type TrustChange } from './trust-dialog';

/**
 * Admin console. The role check here only avoids rendering a page that
 * would fail: every admin query and mutation re-checks the role in Convex.
 */
export function AdminView() {
  const me = useQuery(api.users.me);
  // Lifted so the attention strip can open the loans on "Overdue".
  const [loanFilter, setLoanFilter] = useState<LoanFilter>('all');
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
        description="Moderation, Trusted Lenders, every loan, and the health of the n8n automations."
      />
      <div className="space-y-14">
        <AttentionStrip onOverdue={() => setLoanFilter('overdue')} />
        <AutomationHealth />
        <AllLoans filter={loanFilter} onFilter={setLoanFilter} />
        <Users />
        <AuditLog />
      </div>
    </>
  );
}

function Section({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <SectionHeading id={id} title={title} count={count} />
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
        <div id="failed-deliveries" className="sheet mt-4 overflow-x-clip">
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
        <div id="failed-runs" className="sheet mt-4 overflow-x-clip">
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

function AllLoans({
  filter,
  onFilter: setFilter,
}: {
  filter: LoanFilter;
  onFilter: (filter: LoanFilter) => void;
}) {
  const loans = useQuery(api.admin.listLoans);
  const [query, setQuery] = useState('');
  const tabsRef = usePillMarker<HTMLDivElement>(filter);
  if (!loans) return <SkeletonRows rows={3} />;
  const counts = new Map<LoanFilter, number>([['all', loans.length]]);
  for (const loan of loans) {
    const key = loanFilterOf(loan);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const shown = loans.filter(
    (loan) =>
      (filter === 'all' || loanFilterOf(loan) === filter) &&
      matchesWords(query, [
        loan.toolName,
        loan.lender.displayName,
        loan.borrower.displayName,
      ]),
  );
  return (
    <Section id="loans-heading" title="All loans" count={loans.length}>
      {loans.length === 0 ? (
        <EmptyState title="No loans yet">
          Requests appear here as soon as a neighbour makes one.
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-center">
            <SearchField
              id="loans-find"
              label="Find a loan"
              placeholder="Tool, lender or borrower"
              value={query}
              onChange={setQuery}
            />
            <ScrollRow rowRef={tabsRef} activeKey={filter}>
              <div
                ref={tabsRef}
                role="group"
                aria-label="Filter by status"
                className="scroll-row relative -mx-1 flex gap-1 overflow-x-auto px-1 py-1"
              >
                <PillMarker />
                {LOAN_FILTERS.filter(
                  (key) => key === 'all' || counts.has(key),
                ).map((key) => (
                  <PillTab
                    key={key}
                    isActive={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {LOAN_FILTER_LABELS[key]}
                    <span className="pill-count">{counts.get(key)}</span>
                  </PillTab>
                ))}
              </div>
            </ScrollRow>
          </div>
          {shown.length === 0 ? (
            <EmptyState title="No loans match">
              Try another name, or show all loans.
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
                  {shown.map((loan) => (
                    <tr key={loan._id}>
                      <td className="text-ink font-medium">{loan.toolName}</td>
                      <td data-label="Lender to borrower" className="text-sm">
                        {loan.lender.displayName} to {loan.borrower.displayName}
                      </td>
                      <td data-label="Dates">
                        <LoanDates
                          loan={{ ...loan, tool: null, activity: [] }}
                        />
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
        </>
      )}
    </Section>
  );
}

function Users() {
  const users = useQuery(api.admin.listUsers);
  const [change, setChange] = useState<TrustChange | null>(null);
  const [query, setQuery] = useState('');
  if (!users) return <SkeletonRows rows={2} />;
  const shown = users.filter((user) =>
    matchesWords(query, [user.displayName, user.email]),
  );
  return (
    <Section id="users-heading" title="Neighbours and Trusted Lenders">
      <div className="mb-4 max-w-80">
        <SearchField
          id="users-find"
          label="Find a neighbour"
          placeholder="Name or email"
          value={query}
          onChange={setQuery}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState title={`No one called “${query.trim()}”`}>
          Try part of their name or email.
        </EmptyState>
      ) : (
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
              {shown.map((user) => (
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
                          <BadgeCheck className="size-3.5" aria-hidden />{' '}
                          Trusted
                        </Chip>
                      ) : null}
                      {user.role === 'admin' ? (
                        <Chip tone="ink">Admin</Chip>
                      ) : null}
                    </span>
                  </td>
                  <td
                    data-label="Email"
                    data-wide
                    className="text-sm break-all"
                  >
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
                          <BadgeX className="size-3.5" aria-hidden /> Revoke
                          trust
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
      )}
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
