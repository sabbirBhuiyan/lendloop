'use client';

import { api } from '@convex/_generated/api';
import { useMutation, useQuery } from 'convex/react';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  RotateCw,
  ShieldAlert,
} from 'lucide-react';
import type { ReactNode } from 'react';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SkeletonList,
} from '@/components/ui/primitives';
import {
  activityLabel,
  formatPeriod,
  STATUS_TONE,
  timeAgo,
} from '@/lib/format';
import { usePerform } from '@/lib/use-perform';

/**
 * Admin console. The role check here only avoids rendering a page that
 * would fail: every admin query and mutation re-checks the role in Convex.
 */
export function AdminView() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <SkeletonList />;
  if (me?.role !== 'admin') {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-8" />}
        title="Administrators only"
      >
        You don’t have access to this page.
      </EmptyState>
    );
  }
  return (
    <>
      <PageHeader
        title="Admin"
        description="Moderation, trusted lenders, all loans and automation health."
      />
      <div className="space-y-10">
        <AutomationHealth />
        <AllLoans />
        <Users />
        <AuditLog />
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-lg font-semibold text-stone-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

function AutomationHealth() {
  const health = useQuery(api.admin.automationHealth);
  const retry = useMutation(api.admin.retryDelivery);
  const { perform, isPending } = usePerform();
  if (!health) return <SkeletonList rows={1} />;

  const isHealthy =
    health.counts.dead === 0 && health.workflowFailures.length === 0;
  return (
    <Section title="Automation (n8n)">
      {!health.isWebhookConfigured ? (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <AlertTriangle className="size-4" aria-hidden />
          Notification webhook is not configured. Events are queued and will be
          retried; see README → n8n setup.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat
          label="Status"
          value={isHealthy ? 'Healthy' : 'Needs attention'}
          icon={
            isHealthy ? (
              <CheckCircle2 className="text-brand-600 size-5" />
            ) : (
              <AlertTriangle className="size-5 text-red-600" />
            )
          }
        />
        <Stat
          label="Queued / retrying"
          value={String(health.counts.pending + health.counts.delivering)}
          hint={
            health.oldestPendingSince
              ? `oldest ${timeAgo(health.oldestPendingSince)}`
              : undefined
          }
        />
        <Stat label="Failed deliveries" value={String(health.counts.dead)} />
        <Stat
          label="Last delivered"
          value={health.lastDeliveredAt ? timeAgo(health.lastDeliveredAt) : '—'}
        />
      </div>

      {health.deadLetters.length > 0 ? (
        <Card className="mt-4 divide-y divide-stone-100">
          {health.deadLetters.map((event) => (
            <div
              key={event._id}
              className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"
            >
              <Badge tone="red">{event.type}</Badge>
              <span className="font-mono text-xs text-stone-500">
                {event.eventId}
              </span>
              <span className="text-stone-600">
                {event.attempts} attempt{event.attempts === 1 ? '' : 's'} ·{' '}
                {event.lastError ?? 'unknown error'} ·{' '}
                {timeAgo(event.createdAt)}
              </span>
              <Button
                size="sm"
                variant="secondary"
                className="ml-auto"
                isPending={isPending(event._id)}
                onClick={() =>
                  perform(
                    event._id,
                    () => retry({ outboxId: event._id }),
                    'Re-queued for delivery.',
                  )
                }
              >
                <RotateCw className="size-3.5" aria-hidden /> Retry
              </Button>
            </div>
          ))}
        </Card>
      ) : null}

      {health.workflowFailures.length > 0 ? (
        <Card className="mt-4 divide-y divide-stone-100">
          <p className="px-5 py-3 text-sm font-medium text-stone-800">
            Failed n8n executions (from the error workflow)
          </p>
          {health.workflowFailures.map((failure) => (
            <div key={failure._id} className="px-5 py-3 text-sm">
              <p className="font-medium text-stone-800">
                {failure.workflowName}
                {failure.failedNode ? (
                  <span className="font-normal text-stone-500">
                    {' '}
                    · node “{failure.failedNode}”
                  </span>
                ) : null}
                <span className="font-normal text-stone-400">
                  {' '}
                  · {timeAgo(failure.occurredAt)}
                </span>
              </p>
              <p className="mt-0.5 font-mono text-xs break-all text-red-700">
                {failure.message}
              </p>
            </div>
          ))}
        </Card>
      ) : null}
    </Section>
  );
}

function Stat({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-stone-900">
        {icon}
        {value}
      </p>
      {hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
    </Card>
  );
}

function AllLoans() {
  const loans = useQuery(api.admin.listLoans);
  if (!loans) return <SkeletonList rows={2} />;
  return (
    <Section title={`All loans (${loans.length})`}>
      {loans.length === 0 ? (
        <EmptyState
          icon={<Activity className="size-8" />}
          title="No loans yet"
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Tool</th>
                <th className="px-4 py-3 font-medium">Lender → Borrower</th>
                <th className="px-4 py-3 font-medium">Dates</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Latest automation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loans.map((loan) => {
                const latest = loan.activity[0];
                return (
                  <tr key={loan._id}>
                    <td className="px-4 py-3 font-medium text-stone-800">
                      {loan.toolName}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {loan.lender.displayName} → {loan.borrower.displayName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-stone-600">
                      {formatPeriod(loan.startDate, loan.endDate)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <Badge tone={STATUS_TONE[loan.status]}>
                          {loan.status}
                        </Badge>
                        {loan.phase === 'overdue' ? (
                          <Badge tone="red">{loan.daysOverdue}d overdue</Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {latest
                        ? `${activityLabel(latest).text} · ${timeAgo(latest.occurredAt)}`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </Section>
  );
}

function Users() {
  const users = useQuery(api.admin.listUsers);
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const { perform, isPending } = usePerform();
  if (!users) return <SkeletonList rows={2} />;
  return (
    <Section title="Neighbours & trusted lenders">
      <Card className="divide-y divide-stone-100">
        {users.map((user) => (
          <div
            key={user._id}
            className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-medium text-stone-800">
                {user.displayName}
                {user.isTrustedLender ? (
                  <BadgeCheck
                    className="text-brand-600 size-4"
                    aria-label="Trusted lender"
                  />
                ) : null}
                {user.role === 'admin' ? (
                  <Badge tone="violet">admin</Badge>
                ) : null}
                {user.isSelf ? (
                  <span className="text-xs font-normal text-stone-400">
                    (you)
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-stone-500">
                {user.email ?? 'no verified email'} · {user.activeListings}{' '}
                active listing{user.activeListings === 1 ? '' : 's'}
              </p>
            </div>
            <Button
              size="sm"
              variant={user.isTrustedLender ? 'secondary' : 'primary'}
              isPending={isPending(user._id)}
              onClick={() =>
                perform(
                  user._id,
                  () =>
                    setTrusted({
                      userId: user._id,
                      isTrusted: !user.isTrustedLender,
                    }),
                  user.isTrustedLender
                    ? 'Trusted lender badge removed.'
                    : `${user.displayName} is now a Trusted Lender.`,
                )
              }
            >
              {user.isTrustedLender ? 'Revoke trusted' : 'Mark trusted lender'}
            </Button>
          </div>
        ))}
      </Card>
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
  if (!entries) return <SkeletonList rows={1} />;
  return (
    <Section title="Audit log">
      {entries.length === 0 ? (
        <p className="text-sm text-stone-500">No privileged actions yet.</p>
      ) : (
        <Card className="divide-y divide-stone-100">
          {entries.map((entry) => (
            <p key={entry._id} className="px-5 py-2.5 text-sm text-stone-700">
              <span className="font-medium">{entry.actor}</span> ·{' '}
              {AUDIT_LABEL[entry.action] ?? entry.action}
              {entry.reason ? (
                <span className="text-stone-500"> — “{entry.reason}”</span>
              ) : null}
              <span className="text-stone-400"> · {timeAgo(entry.at)}</span>
            </p>
          ))}
        </Card>
      )}
    </Section>
  );
}
