'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const SubtitleValue = createContext('');
const SubtitleSetter = createContext<(text: string) => void>(() => {});

const HeaderSubtitleProvider = ({ children }: { children: ReactNode }) => {
  const [subtitle, setSubtitle] = useState('');
  return (
    <SubtitleSetter value={setSubtitle}>
      <SubtitleValue value={subtitle}>{children}</SubtitleValue>
    </SubtitleSetter>
  );
};

/** Lets a page write under its title, for example a count. */
const useHeaderSubtitle = (text: string) => {
  const set = useContext(SubtitleSetter);
  useEffect(() => {
    set(text);
    return () => set('');
  }, [set, text]);
};

const useCurrentSubtitle = () => useContext(SubtitleValue);

export { HeaderSubtitleProvider, useCurrentSubtitle, useHeaderSubtitle };
