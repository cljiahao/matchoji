// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient } from '../../../../test/support/fake-browser-client';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({ usePathname: () => '/cafes' }));

import { SignInButton } from '../components/sign-in-button';
import { SignInPromptProvider } from './use-sign-in-prompt';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('sign-in prompt', () => {
  it('keeps the query string on the way back', async () => {
    window.history.replaceState(null, '', '/cafes?city=johor-bahru');
    const fake = createFakeBrowserClient();
    supabase.current = fake.client;
    render(
      <SignInPromptProvider>
        <SignInButton />
      </SignInPromptProvider>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    const callback = new URL(fake.auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe('/cafes?city=johor-bahru');
  });
});
