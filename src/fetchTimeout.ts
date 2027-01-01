/** Word 2016 and 2019 have no AbortController, so a stalled download is ended with a timer. */
const TIMEOUT_MS = 45000;

export function fetchWithTimeout(url: string, timeout = TIMEOUT_MS): Promise<Response> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${url}: timeout`)), timeout);
    fetch(url).then(
      (response) => {
        clearTimeout(timer);
        resolve(response);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
