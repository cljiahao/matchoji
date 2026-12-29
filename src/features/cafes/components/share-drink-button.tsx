'use client';

import { Share2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

interface ShareDrinkButtonProps {
  // The drink page's path; made absolute when shared.
  path: string;
  title: string;
}

// The device's share sheet where the browser has one; otherwise the link is copied, and the
// status line, mounted from the start so screen readers hear it, says how that went.
export function ShareDrinkButton({ path, title }: ShareDrinkButtonProps) {
  const [message, setMessage] = useState('');

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
      } catch {
        // Dismissing the sheet rejects with AbortError; there is nothing to recover.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copied');
    } catch {
      setMessage('Could not copy the link');
    }
  }

  return (
    <div>
      <Button type="button" variant="outline" size="lg" onClick={share} className="min-h-11 w-full">
        <Share2 aria-hidden="true" />
        Share
      </Button>
      <p role="status" className="text-muted-foreground text-center text-sm">
        {message}
      </p>
    </div>
  );
}
