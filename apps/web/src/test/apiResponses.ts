const success = (data?: unknown) => new Response(JSON.stringify({ status: 'success', message: 'OK', data }));
const failure = (status: number, message: string) =>
  new Response(JSON.stringify({ status: 'error', message }), { status });

export { failure, success };
