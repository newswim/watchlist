import { randomBytes } from "node:crypto";

// A static relay keeps provider credentials and the Watchlist session out of the popup.
export function GET() {
  const nonce = randomBytes(16).toString("base64");
  return new Response(
    `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Watchlist · MDBList</title>
  <p>Return to Watchlist to check your connection. You can close this window.</p>
  <script nonce="${nonce}">
  const params=new URLSearchParams(location.search);
  history.replaceState(null,"",location.pathname);
  const state=params.get("state");
  if(state && /^[a-zA-Z0-9_-]{43}$/.test(state)){
    const channel=new BroadcastChannel("mdblist:"+state);
    channel.postMessage({state,code:params.get("code")});
    channel.close();
    window.close();
  }
  </script></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; frame-ancestors 'none'; script-src 'nonce-" + nonce + "'",
      },
    },
  );
}
