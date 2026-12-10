// Only catches typos before sending; the API has the final say.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isValidLogin = (email: string, password: string): boolean => EMAIL.test(email.trim()) && password !== '';

export { isValidLogin };
