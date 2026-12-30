import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { LogDialog } from '@/components/widgets/log-dialog';

// The one prompt every empty café-side page offers, so home, Top, Tasters and Search ask alike.
export function LogDrinkButton() {
  return (
    <LogDialog
      trigger={
        <Button className="min-h-11">
          <Plus aria-hidden="true" />
          Rate a drink
        </Button>
      }
    />
  );
}
