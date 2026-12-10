// A full page load: the router keeps visited screens in memory, and "Back" must not bring them again.
const leaveTo = (path: string): void => window.location.replace(path);

export { leaveTo };
