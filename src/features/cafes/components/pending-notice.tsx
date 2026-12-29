interface PendingNoticeProps {
  // "café" or "drink", for the sentence.
  kind: 'café' | 'drink';
  // The viewer added it, and so may rate it before anyone else can.
  mine?: boolean;
}

// Shown only to whoever can already see a pending item (its submitter, or an admin): RLS 404s
// everyone else. It stands where the score would be.
export function PendingNotice({ kind, mine = false }: PendingNoticeProps) {
  const now =
    kind === 'café' ? 'You can add its drinks and rate them now.' : 'You can rate it now.';
  return (
    <div role="status" className="bg-muted rounded-2xl px-5 py-4 text-sm">
      <p className="font-semibold">Awaiting review</p>
      <p className="text-muted-foreground mt-1">
        {mine
          ? `Only you and our team can see this ${kind}. It goes public once we have checked it. ${now}`
          : `Only its submitter and our team can see this ${kind}. It goes public once we have checked it, and rating opens to everyone then.`}
      </p>
    </div>
  );
}
