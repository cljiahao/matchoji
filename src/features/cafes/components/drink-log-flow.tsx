'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSession, useSignInPrompt } from '@/features/auth';

import { useCafeSearch } from '../hooks/use-cafe-search.query';
import { useCafeStatus } from '../hooks/use-cafe-status.query';
import { useDrinkSearch } from '../hooks/use-drink-search.query';
import { useIsTrustedTaster } from '../hooks/use-trusted-taster.query';
import { cityBySlug } from '../lib/city';
import { drinkHref } from '../lib/hrefs';
import { BASE_LABELS, SERVING_LABELS, STYLE_LABELS } from '../lib/labels';
import { logReturnPath, type LogIntent } from '../lib/log-intent';
import type { Cafe, Drink, FlowCafe, FlowDrink } from '../types';
import { AddCafeForm } from './add-cafe-form';
import { AddDrinkForm } from './add-drink-form';
import { DrinkReviewForm } from './drink-review-form';
import { SearchCombobox } from './search-combobox';
import { ShareDrinkButton } from './share-drink-button';

type Step = 'cafe' | 'add-cafe' | 'drink' | 'add-drink' | 'rate' | 'done';

interface DrinkLogFlowProps {
  // Set when logging from a drink's own page: skips straight to rating it.
  initialDrink?: FlowDrink;
  // Set when logging from a café's page: opens on its drinks.
  initialCafe?: FlowCafe;
  // Set from an empty café list: opens on the add-café form, since there is nothing to pick.
  startAtAddCafe?: boolean;
  // The café name typed before sign-in, carried back to the add-café form.
  initialCafeName?: string;
  // Offered beside the café search, where the caller also has the tea flow to switch to.
  onBrewedAtHome?: () => void;
  onDone: () => void;
}

type RateTarget = Pick<Drink, 'id' | 'name' | 'slug' | 'base' | 'status'>;

function cafeDetail(cafe: Cafe): string {
  const place = [cafe.area, cityBySlug(cafe.citySlug)?.name].filter(Boolean).join(', ');
  return cafe.status === 'pending' ? `${place} · awaiting review` : place;
}

function drinkDetail(drink: Drink): string {
  const parts = [BASE_LABELS[drink.base], STYLE_LABELS[drink.style], SERVING_LABELS[drink.serving]];
  if (drink.status === 'pending') parts.push('awaiting review');
  return parts.join(' · ');
}

function openingStep({ initialDrink, initialCafe, startAtAddCafe }: DrinkLogFlowProps): Step {
  if (initialDrink) return 'rate';
  if (initialCafe) return 'drink';
  return startAtAddCafe ? 'add-cafe' : 'cafe';
}

function openingCafe({ initialDrink, initialCafe }: DrinkLogFlowProps): FlowCafe | undefined {
  if (!initialDrink) return initialCafe;
  const { slug, name } = initialDrink.cafe;
  return { id: initialDrink.cafeId, slug, name };
}

function pendingNote(cafe: FlowCafe, drink: RateTarget): string | null {
  const waiting = [
    cafe.status === 'pending' ? 'café' : null,
    drink.status === 'pending' ? 'drink' : null,
  ].filter(Boolean);
  if (waiting.length === 0) return null;
  const subject = `The ${waiting.join(' and the ')}`;
  return `${subject} ${waiting.length > 1 ? 'are' : 'is'} being checked, so others cannot see your rating yet. We'll notify you here on Matchoji.`;
}

function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      className="min-h-11 justify-self-start"
    >
      <ArrowLeft aria-hidden="true" />
      Back
    </Button>
  );
}

// The café-drink path of the log dialog: pick or add a café, pick or add a drink, then rate it.
// Closing unmounts it, so each opening starts fresh. A signed-out person can pick the café and
// drink, and signs in before rating or adding. Items they add wait for review but are theirs to
// rate straight away.
export default function DrinkLogFlow(props: DrinkLogFlowProps) {
  const { initialDrink, onBrewedAtHome, onDone } = props;
  const [chosenStep, setStep] = useState<Step>(() => openingStep(props));
  const [cafe, setCafe] = useState<FlowCafe | undefined>(() => openingCafe(props));
  const [target, setTarget] = useState<RateTarget | undefined>(initialDrink);
  const [cafeQuery, setCafeQuery] = useState(props.initialCafeName ?? '');
  const [drinkQuery, setDrinkQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string>();
  // A save that lands after the person has moved on to another drink confirms nothing here.
  const step: Step =
    chosenStep === 'rate' && savedId === target?.id && target ? 'done' : chosenStep;

  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();

  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);

  const { isTaster, isError: tasterError, refetch: retryTaster } = useIsTrustedTaster();
  const cafes = useCafeSearch(cafeQuery);
  const drinks = useDrinkSearch(cafe?.id ?? '', drinkQuery);
  const openingCafeStatus = useCafeStatus(
    initialDrink?.status === 'pending' ? initialDrink.cafe.slug : undefined
  );

  // The comboboxes autofocus themselves; the other steps replace the form the person was in, so
  // focus moves to the new heading rather than being dropped on the dialog.
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    if (step !== 'cafe' && step !== 'drink') headingRef.current?.focus();
  }, [step]);

  function pickCafe(picked: Cafe) {
    setCafe(picked);
    setDrinkQuery('');
    setStep('drink');
  }

  // A new café has no drinks to search, so it goes straight to adding one.
  function addedCafe(added: Cafe) {
    pickCafe(added);
    setStep('add-drink');
  }

  // Sign-in is a full page load, so what was picked rides back in the URL.
  function signIn(intent: LogIntent, reason: string) {
    promptSignIn({ reason, nextPath: logReturnPath(window.location, intent) });
  }

  // The add buttons wait for the session, so these always know which way to go.
  function addCafe() {
    if (session) setStep('add-cafe');
    else signIn({ log: 'add-cafe', logName: cafeQuery.trim() }, 'Sign in to add a café.');
  }

  function addDrink() {
    if (session) setStep('add-drink');
    else signIn({ log: 'drink', logCafe: cafe?.slug }, 'Sign in to add a drink.');
  }

  function pickDrink(picked: Drink) {
    setTarget(picked);
    setSavedId(undefined);
    setStep('rate');
  }

  function showDrinks() {
    setDrinkQuery('');
    setStep('drink');
  }

  let title = 'Rate a drink';
  if (step === 'rate' && target) title = `Rate ${target.name}`;
  if (step === 'done') title = 'Rating saved';
  const note =
    step === 'done' && cafe && target
      ? pendingNote({ status: openingCafeStatus, ...cafe }, target)
      : null;

  return (
    <>
      <DialogHeader>
        <DialogTitle ref={headingRef} tabIndex={-1} className="outline-none">
          {title}
        </DialogTitle>
        <DialogDescription>
          {step === 'cafe' && 'Which café was it at?'}
          {step === 'add-cafe' &&
            "Add the café. You can rate its drinks now; it joins Matchoji once we've checked it."}
          {step === 'drink' && `What did you have at ${cafe?.name}?`}
          {step === 'add-drink' &&
            "Add the drink. You can rate it now; it's listed once we've checked it."}
          {step === 'rate' && (session || sessionLoading ? 'How was it?' : 'Sign in to rate it.')}
          {step === 'done' && `You rated ${target?.name} at ${cafe?.name}.`}
        </DialogDescription>
      </DialogHeader>

      {step === 'drink' && <BackButton onClick={() => setStep('cafe')} />}
      {step === 'rate' && cafe && <BackButton onClick={showDrinks} disabled={saving} />}

      {step === 'cafe' && (
        <SearchCombobox
          label="Search cafés"
          placeholder="Search for a café…"
          listLabel="Matching cafés"
          query={cafeQuery}
          onQueryChange={setCafeQuery}
          options={(cafes.data ?? []).map((c) => ({
            id: c.id,
            label: c.name,
            detail: cafeDetail(c),
          }))}
          isSearching={cafes.isSearching}
          isError={cafes.isError}
          searchable={cafeQuery.trim().length >= 2 && !sessionLoading}
          onSelect={(id) => {
            const picked = cafes.data?.find((c) => c.id === id);
            if (picked) pickCafe(picked);
          }}
          addLabel="Add this café"
          onAddNew={addCafe}
        />
      )}

      {step === 'cafe' && onBrewedAtHome && (
        <Button
          type="button"
          variant="link"
          onClick={onBrewedAtHome}
          className="text-muted-foreground min-h-11 justify-self-center"
        >
          I brewed a tea at home
        </Button>
      )}

      {step === 'add-cafe' && (
        <AddCafeForm
          initialName={cafeQuery.trim()}
          onAdded={addedCafe}
          onCancel={() => setStep('cafe')}
        />
      )}

      {step === 'drink' && cafe && (
        <SearchCombobox
          label="Search drinks"
          placeholder="Search this café's drinks…"
          listLabel="Matching drinks"
          query={drinkQuery}
          onQueryChange={setDrinkQuery}
          options={(drinks.data ?? []).map((d) => ({
            id: d.id,
            label: d.name,
            detail: drinkDetail(d),
          }))}
          isSearching={drinks.isSearching}
          isError={drinks.isError}
          searchable={!sessionLoading}
          onSelect={(id) => {
            const picked = drinks.data?.find((d) => d.id === id);
            if (picked) pickDrink(picked);
          }}
          addLabel="Add a drink"
          onAddNew={addDrink}
        />
      )}

      {step === 'add-drink' && cafe && (
        <AddDrinkForm
          cafeId={cafe.id}
          initialName={drinkQuery.trim()}
          onAdded={pickDrink}
          onCancel={() => setStep('drink')}
        />
      )}

      {step === 'rate' && target && cafe && !session && !sessionLoading && (
        <div className="space-y-3">
          <p className="text-sm">Your café and drink will still be picked when you come back.</p>
          <Button
            type="button"
            size="lg"
            className="min-h-11 w-full"
            onClick={() =>
              signIn(
                { log: 'drink', logCafe: cafe.slug, logDrink: target.slug },
                'Sign in to rate café drinks.'
              )
            }
          >
            Sign in to rate
          </Button>
        </div>
      )}

      {step === 'rate' && target && tasterError && (
        <div role="alert" className="space-y-3">
          <p className="text-sm">
            Could not check your tasting badge, so we cannot show the right form.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void retryTaster()}
            className="min-h-11"
          >
            Try again
          </Button>
        </div>
      )}
      {step === 'rate' &&
        target &&
        (session || sessionLoading) &&
        !tasterError &&
        isTaster === undefined && <p className="text-muted-foreground text-sm">Loading…</p>}
      {step === 'rate' && target && session && isTaster !== undefined && (
        <DrinkReviewForm
          drink={target}
          isTaster={isTaster}
          onLogged={() => setSavedId(target.id)}
          onSavingChange={setSaving}
        />
      )}

      {step === 'done' && cafe && target && (
        <div className="space-y-3">
          {note && <p className="bg-muted rounded-2xl px-5 py-4 text-sm">{note}</p>}
          <Button asChild size="lg" className="min-h-11 w-full">
            <Link href={drinkHref(cafe.slug, target.slug)} onClick={onDone}>
              See the drink
            </Link>
          </Button>
          {/* Only its adder can open a page still being checked, so there is no link to give. */}
          {!note && (
            <ShareDrinkButton
              path={drinkHref(cafe.slug, target.slug)}
              title={`${target.name} at ${cafe.name}`}
            />
          )}
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={showDrinks}
            className="min-h-11 w-full"
          >
            Rate another here
          </Button>
        </div>
      )}
    </>
  );
}
