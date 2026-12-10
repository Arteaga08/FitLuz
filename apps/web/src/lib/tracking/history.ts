/** A page of columns over a list that goes from newest to oldest. `older` and `newer` are where each button leads. */
const historyWindow = <T>(items: readonly T[], offset: number, size: number) => {
  const start = offset < items.length ? offset : Math.max(items.length - size, 0);
  return {
    start,
    items: items.slice(start, start + size),
    older: start + size < items.length ? start + size : null,
    newer: start > 0 ? Math.max(start - size, 0) : null,
  };
};

export { historyWindow };
