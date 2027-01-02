'use client';

import { useId, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  BASE_LABELS,
  SERVING_LABELS,
  STYLE_LABELS,
  cityBySlug,
  formatPrice,
} from '@/features/cafes';
import { createClient } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

import {
  approveCafeWithDrinks,
  listPublishedPages,
  mergeCafe,
  mergeDrink,
  reviewCafe,
  reviewDrink,
} from '../api/admin-service';
import type { AdminCafe, AdminDrink, CatalogueTea, PublishedPage, ReviewDecision } from '../types';
import { CafeEditor } from './cafe-edit-form';
import { DrinkEditor } from './drink-edit-form';
import { Decision, dateLabel, useAction } from './moderation-controls';
import { ShareLinks } from './share-links';
import { TeaSelect } from './tea-select';

type Publish = (ids: { cafeId?: string; drinkIds?: string[] }) => Promise<void>;

const STATUS_LABELS = {
  pending: 'Café waiting for review',
  approved: 'Café listed',
  rejected: 'Café rejected',
};

const drinks = (n: number) => (n === 1 ? '1 drink' : `${n} drinks`);

function Fields({ fields }: { fields: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      {fields.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="min-w-0 break-words">
            {value ?? <span className="text-muted-foreground">Not given</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// Only https is made clickable: the address came from whoever suggested the café.
function External({ href, children }: { href: string; children: ReactNode }) {
  if (!href.startsWith('https://')) return children;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-block py-1 break-all underline"
    >
      {children}
    </a>
  );
}

function added(item: { createdAt: string; addedByName: string | null }) {
  const by = item.addedByName ? ` by ${item.addedByName}` : '';
  return `Added ${dateLabel(item.createdAt)}${by}`;
}

function EditToggle({
  editing,
  name,
  onToggle,
}: {
  editing: boolean;
  name: string;
  onToggle: () => void;
}) {
  return (
    <Button
      type="button"
      size="lg"
      variant="outline"
      className="min-h-11"
      aria-expanded={editing}
      aria-label={editing ? `Close editing ${name}` : `Edit ${name}`}
      onClick={onToggle}
    >
      {editing ? 'Close' : 'Edit'}
    </Button>
  );
}

function MergeControl({
  label,
  targets,
  busy,
  onMerge,
}: {
  label: string;
  targets: { id: string; name: string; brand: string }[];
  busy: boolean;
  onMerge: (keep: string) => void;
}) {
  const [keep, setKeep] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <TeaSelect
        aria-label={label}
        className="h-11 min-w-0 flex-1"
        teas={targets}
        value={keep}
        onChange={setKeep}
        placeholder="Duplicate of…"
      />
      <Button
        type="button"
        size="lg"
        className="min-h-11"
        variant="outline"
        disabled={busy || !keep}
        onClick={() => onMerge(keep)}
      >
        Merge
      </Button>
    </div>
  );
}

function DrinkItem({
  drink,
  approved,
  teas,
  publish,
  editing,
  onEditing,
}: {
  drink: AdminDrink;
  approved: AdminDrink[];
  teas: CatalogueTea[];
  publish: Publish;
  editing: boolean;
  onEditing: (editing: boolean) => void;
}) {
  const { busy, run } = useAction();
  const supabase = createClient();
  const listed = drink.cafeStatus === 'approved';
  const tea = teas.find((t) => t.id === drink.teaProductId);

  function decide(decision: ReviewDecision, note?: string) {
    run(
      async () => {
        await reviewDrink(supabase, drink.id, decision, note);
        if (decision === 'approved') await publish({ drinkIds: [drink.id] });
      },
      decision === 'approved' ? `${drink.name} is live.` : `${drink.name} rejected.`
    );
  }

  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold break-words">{drink.name}</h4>
          <p className="text-muted-foreground text-sm">{added(drink)}</p>
        </div>
        <EditToggle editing={editing} name={drink.name} onToggle={() => onEditing(!editing)} />
      </div>
      {editing ? (
        <DrinkEditor drink={drink} teas={teas} onSaved={() => onEditing(false)} photoHeading="h5" />
      ) : (
        <>
          <Fields
            fields={[
              ['Tea', BASE_LABELS[drink.base]],
              ['Style', STYLE_LABELS[drink.style]],
              ['Served', SERVING_LABELS[drink.serving]],
              ['Price', drink.price === null ? null : formatPrice(drink.price, drink.currency)],
              ...(tea ? [['Made with', tea.name] as [string, ReactNode]] : []),
              ...(drink.photoUrl
                ? [
                    [
                      'Photo',
                      <External key="photo" href={drink.photoUrl}>
                        {drink.photoCredit ?? drink.photoUrl}
                      </External>,
                    ] as [string, ReactNode],
                  ]
                : []),
            ]}
          />
          {!listed && (
            <p className="text-muted-foreground text-sm">
              It can be approved once its café is listed.
            </p>
          )}
          <Decision
            label={drink.name}
            busy={busy}
            approveLabel={listed ? undefined : null}
            onDecide={decide}
          />
          <MergeControl
            label={`Drink that ${drink.name} duplicates`}
            busy={busy}
            targets={approved
              .filter((d) => d.id !== drink.id && d.cafeId === drink.cafeId)
              .map((d) => ({ id: d.id, name: d.name, brand: d.cafeName }))}
            onMerge={(keep) =>
              run(
                () => mergeDrink(supabase, drink.id, keep),
                `${drink.name} merged; its reviews moved.`
              )
            }
          />
        </>
      )}
    </li>
  );
}

function CafeDecision({
  cafe,
  waiting,
  approved,
  publish,
  blockedBy,
}: {
  blockedBy?: string;
  cafe: AdminCafe;
  waiting: AdminDrink[];
  approved: AdminCafe[];
  publish: Publish;
}) {
  const { busy, run } = useAction();
  const supabase = createClient();
  const n = waiting.length;

  function decide(decision: ReviewDecision, note?: string) {
    run(
      async () => {
        await reviewCafe(supabase, cafe.id, decision, note);
        if (decision === 'approved') await publish({ cafeId: cafe.id });
      },
      decision === 'approved' ? `${cafe.name} is live.` : `${cafe.name} rejected.`
    );
  }

  function approveAll() {
    const drinkIds = waiting.map((d) => d.id);
    run(
      async () => {
        await approveCafeWithDrinks(supabase, cafe.id, drinkIds);
        await publish({ cafeId: cafe.id, drinkIds });
      },
      `${cafe.name} and ${drinks(n)} are live.`
    );
  }

  return (
    <div className="space-y-3">
      {n > 0 && (
        <>
          <Button
            type="button"
            size="lg"
            className="min-h-11 max-w-full"
            aria-label={`Approve ${cafe.name} and ${drinks(n)}`}
            disabled={busy || blockedBy !== undefined}
            aria-describedby={blockedBy}
            onClick={approveAll}
          >
            Approve café and {drinks(n)}
          </Button>
          <p className="text-muted-foreground text-sm">
            Rejecting the café also rejects its {drinks(n)}, with the same reason.
          </p>
        </>
      )}
      <Decision
        label={cafe.name}
        busy={busy}
        approveLabel={n > 0 ? 'Approve café only' : undefined}
        approveVariant={n > 0 ? 'outline' : 'default'}
        approveBlockedBy={blockedBy}
        onDecide={decide}
      />
      <MergeControl
        label={`Café that ${cafe.name} duplicates`}
        busy={busy}
        targets={approved
          .filter((c) => c.id !== cafe.id)
          .map((c) => ({ id: c.id, name: c.name, brand: c.area ?? c.citySlug }))}
        onMerge={(keep) =>
          run(() => mergeCafe(supabase, cafe.id, keep), `${cafe.name} merged; its drinks moved.`)
        }
      />
    </div>
  );
}

interface Group {
  id: string;
  name: string;
  status: AdminCafe['status'];
  // Set while the café itself is waiting.
  cafe: AdminCafe | null;
  drinks: AdminDrink[];
}

function CafeGroup({
  group,
  approvedCafes,
  approvedDrinks,
  teas,
  publish,
}: {
  group: Group;
  approvedCafes: AdminCafe[];
  approvedDrinks: AdminDrink[];
  teas: CatalogueTea[];
  publish: Publish;
}) {
  const [editing, setEditing] = useState(false);
  const [editingDrinks, setEditingDrinks] = useState<string[]>([]);
  const blockedId = useId();
  const { cafe } = group;
  // Approving over an unsaved rename would freeze the old name's slug for good.
  const blocked = editing || group.drinks.some((d) => editingDrinks.includes(d.id));
  return (
    <li className="space-y-3 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 className="text-lg font-bold break-words">{group.name}</h3>
          <p
            className={cn(
              'inline-block rounded-full px-2 py-0.5 text-xs font-semibold',
              group.status === 'pending' ? 'bg-primary text-primary-foreground' : 'bg-muted'
            )}
          >
            {STATUS_LABELS[group.status]}
          </p>
          {cafe && <p className="text-muted-foreground text-sm">{added(cafe)}</p>}
        </div>
        {cafe && (
          <EditToggle editing={editing} name={cafe.name} onToggle={() => setEditing(!editing)} />
        )}
      </div>
      {cafe && (
        <div>
          {editing ? (
            <CafeEditor cafe={cafe} onSaved={() => setEditing(false)} photoHeading="h5" />
          ) : (
            <div className="space-y-3">
              <Fields
                fields={[
                  ['City', cityBySlug(cafe.citySlug)?.name ?? cafe.citySlug],
                  ['Area', cafe.area],
                  ['Address', cafe.address],
                  ['Coordinates', cafe.lat === null ? null : `${cafe.lat}, ${cafe.lng}`],
                  [
                    'Instagram',
                    cafe.instagramHandle && (
                      <External href={`https://www.instagram.com/${cafe.instagramHandle}/`}>
                        @{cafe.instagramHandle}
                      </External>
                    ),
                  ],
                  [
                    'Website',
                    cafe.websiteUrl && (
                      <External href={cafe.websiteUrl}>{cafe.websiteUrl}</External>
                    ),
                  ],
                ]}
              />
              <CafeDecision
                cafe={cafe}
                waiting={group.drinks}
                approved={approvedCafes}
                publish={publish}
                blockedBy={blocked ? blockedId : undefined}
              />
            </div>
          )}
          {/* Always rendered, so screen readers announce the text when it appears. Empty, it
              is only visually hidden: display:none would drop it from the accessibility tree. */}
          <p id={blockedId} role="status" className="mt-3 text-sm font-medium empty:sr-only">
            {blocked && 'Save or close the open editor before approving this café.'}
          </p>
        </div>
      )}
      {group.drinks.length > 0 && (
        <ul aria-label={`Drinks waiting at ${group.name}`} className="divide-y border-t pl-3">
          {group.drinks.map((drink) => (
            <DrinkItem
              key={drink.id}
              drink={drink}
              approved={approvedDrinks}
              teas={teas}
              publish={publish}
              editing={editingDrinks.includes(drink.id)}
              onEditing={(open) =>
                setEditingDrinks((ids) =>
                  open ? [...ids, drink.id] : ids.filter((id) => id !== drink.id)
                )
              }
            />
          ))}
        </ul>
      )}
    </li>
  );
}

// Every waiting café with its waiting drinks, then the drinks waiting at other cafés.
function groupByCafe(cafes: AdminCafe[], waiting: AdminDrink[]): Group[] {
  const groups = new Map<string, Group>(
    cafes.map((cafe) => [
      cafe.id,
      { id: cafe.id, name: cafe.name, status: cafe.status, cafe, drinks: [] },
    ])
  );
  for (const drink of waiting) {
    const group = groups.get(drink.cafeId) ?? {
      id: drink.cafeId,
      name: drink.cafeName,
      status: drink.cafeStatus,
      cafe: null,
      drinks: [],
    };
    group.drinks.push(drink);
    groups.set(drink.cafeId, group);
  }
  return [...groups.values()];
}

interface SubmissionQueueProps {
  cafes: AdminCafe[];
  drinks: AdminDrink[];
  approvedCafes: AdminCafe[];
  approvedDrinks: AdminDrink[];
  teas: CatalogueTea[];
  siteUrl: string;
}

export function SubmissionQueue({
  cafes,
  drinks: waiting,
  approvedCafes,
  approvedDrinks,
  teas,
  siteUrl,
}: SubmissionQueueProps) {
  // Held here because an approved item leaves the queue, and its link is what the admin wants next.
  const [published, setPublished] = useState<PublishedPage[]>([]);
  const publish: Publish = async (ids) => {
    // The approval has already happened, so a failed lookup must not report it as failed.
    const pages = await listPublishedPages(createClient(), ids).catch(() => {
      toast.error('Approved, but the link did not load. Copy it from the edit forms below.');
      return [];
    });
    setPublished((before) => [
      ...pages,
      ...before.filter((p) => !pages.some((n) => n.path === p.path)),
    ]);
  };
  const groups = groupByCafe(cafes, waiting);

  return (
    <div className="space-y-8">
      {published.length > 0 && (
        <section aria-labelledby="just-approved" className="space-y-3">
          <h2 id="just-approved" className="text-2xl font-bold tracking-tight">
            Just approved
          </h2>
          <ul className="divide-y rounded-2xl border">
            {published.map((page) => (
              <li
                key={page.path}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"
              >
                <p className="min-w-0 font-semibold break-words">{page.label}</p>
                <ShareLinks page={page} siteUrl={siteUrl} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="queue-places" className="space-y-3">
        <h2 id="queue-places" className="text-2xl font-bold tracking-tight">
          Cafés and drinks awaiting review ({cafes.length + waiting.length})
        </h2>
        {groups.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nothing to review.</p>
        ) : (
          <ul className="divide-y rounded-2xl border">
            {groups.map((group) => (
              <CafeGroup
                key={group.id}
                group={group}
                approvedCafes={approvedCafes}
                approvedDrinks={approvedDrinks}
                teas={teas}
                publish={publish}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
