'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { SignInDialog } from '../components/sign-in-dialog';
import { signInWithGoogle } from '../lib/sign-in-with-google';

interface PromptOptions {
  // Defaults to the current page and its query, so the visitor comes back to what they were doing.
  nextPath?: string;
  reason?: string;
}

type Prompt = (options?: PromptOptions) => void;

const currentPath = () => `${window.location.pathname}${window.location.search}`;

// Outside the provider (isolated component tests) there is no dialog to open, so the
// prompt falls back to going straight to Google.
const SignInPromptContext = createContext<Prompt>((options) => {
  void signInWithGoogle(options?.nextPath ?? currentPath());
});

export function SignInPromptProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [request, setRequest] = useState<PromptOptions | null>(null);

  // The query is read when the visitor asks, as filters change it without a new page.
  const prompt = useCallback<Prompt>(
    (options = {}) =>
      setRequest({
        ...options,
        nextPath: options.nextPath ?? `${pathname}${window.location.search}`,
      }),
    [pathname]
  );
  const value = useMemo(() => prompt, [prompt]);

  return (
    <SignInPromptContext.Provider value={value}>
      {children}
      <SignInDialog
        open={request !== null}
        onOpenChange={(open) => !open && setRequest(null)}
        nextPath={request?.nextPath ?? pathname}
        reason={request?.reason}
      />
    </SignInPromptContext.Provider>
  );
}

export function useSignInPrompt(): Prompt {
  return useContext(SignInPromptContext);
}
