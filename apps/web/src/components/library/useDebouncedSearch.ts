'use client';

import { useEffect, useState } from 'react';

const SEARCH_DELAY_MS = 300;

// What she is typing, and what is actually searched once she pauses.
const useDebouncedSearch = () => {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  return { search, setSearch, term };
};

export { useDebouncedSearch };
