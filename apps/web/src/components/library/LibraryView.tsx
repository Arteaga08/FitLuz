'use client';

import { Tabs } from '@/components/ui/Tabs';
import { messages } from '@/lib/messages/es-MX';
import { ExerciseList } from './ExerciseList';
import { FoodList } from './FoodList';
import { useLibraryTab } from './useLibraryTab';

const text = messages.library;
const tabs = [
  { id: 'ejercicios', label: text.tabs.exercises },
  { id: 'alimentos', label: text.tabs.foods },
] as const;

const LibraryView = () => {
  const { tab, selectTab } = useLibraryTab();

  return (
    <Tabs label={text.sections} tabs={tabs} value={tab} onChange={selectTab}>
      {tab === 'ejercicios' ? <ExerciseList /> : <FoodList />}
    </Tabs>
  );
};

export { LibraryView };
