'use client';

import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { messages } from '@/lib/messages/es-MX';
import type { TemplateKind } from '@/lib/plans/templateDraft';
import { SearchBox } from '../SearchBox';
import { TemplateDialog, type TemplateTarget } from './TemplateDialog';
import { TemplateResults } from './TemplateResults';
import { useTemplateList } from './useTemplateList';

const text = messages.library.templates;
const kinds = [
  { value: 'routine', label: text.routine },
  { value: 'diet', label: text.diet },
] as const;

const TemplateList = () => {
  const [kind, setKind] = useState<TemplateKind>('routine');
  // Goes up after every change, so the list is read again.
  const [revision, setRevision] = useState(0);
  const list = useTemplateList(kind, revision);
  const [target, setTarget] = useState<TemplateTarget>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="self-start">
        <SegmentedControl label={text.kinds} options={kinds} value={kind} onChange={setKind} />
      </div>
      <div className="flex">
        <SearchBox label={text.search} value={list.search} onChange={list.setSearch} />
      </div>
      <Button className="w-full" onClick={() => setTarget({ kind, item: null })}>
        <PlusIcon weight="bold" size={18} aria-hidden="true" />
        {text.new}
      </Button>
      <TemplateResults list={list} onOpen={(item) => setTarget({ kind, item })} onCreate={() => setTarget({ kind, item: null })} />
      <TemplateDialog target={target} onChanged={() => setRevision((value) => value + 1)} onClose={() => setTarget(null)} />
    </div>
  );
};

export { TemplateList };
