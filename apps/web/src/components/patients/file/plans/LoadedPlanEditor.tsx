'use client';

import { useState } from 'react';
import { plansApi } from '@/lib/api/plans';
import { useResource } from '@/lib/api/useResource';
import { LoadError } from '../../LoadError';
import { PlanEditor } from './PlanEditor';
import { PlanEditorSkeleton } from './PlanEditorSkeleton';

type LoadedPlanEditorProps = Omit<Parameters<typeof PlanEditor>[0], 'plan' | 'onReplaced'> & { planId: string };

const LoadedPlanEditor = ({ planId, ...props }: LoadedPlanEditorProps) => {
  const plan = useResource(planId, () => plansApi.get(planId));
  // A new number remounts the editor, so it starts again from the plan the API gave back.
  const [generation, setGeneration] = useState(0);

  if (plan.data) {
    return (
      <PlanEditor
        key={generation}
        {...props}
        plan={plan.data}
        onReplaced={(replaced) => {
          plan.setData(replaced);
          props.onDirty(false);
          setGeneration((value) => value + 1);
        }}
      />
    );
  }
  if (plan.error) return <LoadError message={plan.error} onRetry={plan.retry} />;
  return <PlanEditorSkeleton />;
};

export { LoadedPlanEditor };
export type { LoadedPlanEditorProps };
