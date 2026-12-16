'use client';

import type { FoodDto } from '@app/shared';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { foodsApi } from '@/lib/api/foods';
import { messages } from '@/lib/messages/es-MX';

type RemoveFoodProps = { food: FoodDto; disabled: boolean; onRemoved: () => void };

const text = messages.library.food;

const RemoveFood = ({ food, disabled, onRemoved }: RemoveFoodProps) => {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const notify = useToast();

  const remove = async () => {
    setBusy(true);
    setFailure('');
    try {
      await foodsApi.remove(food.id);
      notify(text.confirmRemove.done);
      onRemoved();
    } catch (error) {
      setFailure(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="danger" disabled={disabled} onClick={() => setAsking(true)}>
        <TrashIcon weight="bold" size={18} aria-hidden="true" />
        {text.remove}
      </Button>
      <ConfirmDialog
        open={asking}
        title={text.confirmRemove.title(food.name)}
        text={text.confirmRemove.text}
        confirm={text.confirmRemove.confirm}
        busyText={text.confirmRemove.busy}
        busy={busy}
        error={failure}
        variant="danger"
        onConfirm={remove}
        onClose={() => {
          setAsking(false);
          setFailure('');
        }}
      />
    </>
  );
};

export { RemoveFood };
