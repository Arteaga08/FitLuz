'use client';

import type { FoodDto } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { FoodForm } from './FoodForm';

/** The food being edited, a new one, or nothing. */
type FoodTarget = FoodDto | 'new' | null;

type FoodDialogProps = { target: FoodTarget; onChanged: () => void; onClose: () => void };

const text = messages.library.food;

const FoodDialog = ({ target, onChanged, onClose }: FoodDialogProps) => {
  const food = target === 'new' ? null : target;

  return (
    <Dialog open={target !== null} onClose={onClose} title={food ? text.editTitle : text.newTitle} keepOnBackdrop>
      <FoodForm food={food} onChanged={onChanged} onClose={onClose} />
    </Dialog>
  );
};

export { FoodDialog };
export type { FoodTarget };
