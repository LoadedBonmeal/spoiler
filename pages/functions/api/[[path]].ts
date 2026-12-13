/** The public address is a Pages site; API calls go to the Worker behind it. */
export const onRequest = ({ request, env }: { request: Request; env: { API: Fetcher } }) => env.API.fetch(request)
