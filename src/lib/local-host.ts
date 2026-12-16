// A port is optional; any other name could be a rebound domain
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i

export const isLocalHost = (host: string | null): boolean =>
  host !== null && LOCAL_HOST.test(host)

// Both, as a page may send its own X-Forwarded-Host
export const isLocalRequest = (headers: Headers): boolean => {
  const forwarded = headers.get('x-forwarded-host')
  return (
    isLocalHost(headers.get('host')) &&
    (forwarded === null || isLocalHost(forwarded))
  )
}
