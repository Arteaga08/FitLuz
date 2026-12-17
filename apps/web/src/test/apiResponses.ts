const success = (data?: unknown) => new Response(JSON.stringify({ status: 'success', message: 'OK', data }));
const failure = (status: number, message: string, code?: string) =>
  new Response(JSON.stringify({ status: 'error', message, code }), { status });

export { failure, success };
