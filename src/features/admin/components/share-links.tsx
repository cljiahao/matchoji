'use client';

import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import type { PublishedPage } from '../types';

export function ShareLinks({ page, siteUrl }: { page: PublishedPage; siteUrl: string }) {
  const url = new URL(page.sharePath, siteUrl).toString();
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied.');
    } catch {
      // The address itself, so it can still be copied by hand.
      toast.error(`Could not copy. The link is ${url}`);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild size="lg" variant="outline" className="min-h-11">
        {/* A new tab keeps the queue and any half-filled form. */}
        <Link
          href={page.path}
          target="_blank"
          rel="noopener"
          aria-label={`View page, ${page.label}`}
        >
          View page
        </Link>
      </Button>
      <Button
        type="button"
        size="lg"
        variant="outline"
        className="min-h-11"
        aria-label={`Copy link, ${page.label}`}
        onClick={copy}
      >
        Copy link
      </Button>
    </div>
  );
}
