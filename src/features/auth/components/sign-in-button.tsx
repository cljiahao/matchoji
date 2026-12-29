'use client';

import { Button } from '@/components/ui/button';

import { useSignInPrompt } from '../hooks/use-sign-in-prompt';

interface SignInButtonProps {
  // The navbar shows it as secondary so "Log a tasting" stays the one primary action.
  variant?: 'default' | 'outline';
  label?: string;
  // Where to come back to, when it is not simply this page; read on click.
  nextPath?: () => string;
}

// type="button" so it never submits a surrounding form.
export function SignInButton({
  variant = 'default',
  label = 'Sign in',
  nextPath,
}: SignInButtonProps) {
  const prompt = useSignInPrompt();
  return (
    <Button
      type="button"
      variant={variant}
      onClick={() => prompt({ nextPath: nextPath?.() })}
      className="min-h-11 md:min-h-0"
    >
      {label}
    </Button>
  );
}
