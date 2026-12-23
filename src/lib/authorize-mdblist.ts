import type { API } from "./api";

export async function authorize(api: API, signal: AbortSignal, onConsent: () => void) {
  const popup = window.open("about:blank", "_blank", "popup,width=540,height=720");
  if (!popup) throw Error("Allow popups for Watchlist and try again.");
  popup.opener = null;
  try {
    const start = await api.mdblist({ action: "start" });
    signal.throwIfAborted();
    if (start.status !== "authorize" || new URL(start.url).origin !== "https://mdblist.com")
      throw Error("MDBList connection unavailable.");
    const code = await new Promise<string>((resolve, reject) => {
      const channel = new BroadcastChannel("mdblist:" + start.state);
      const timeout = window.setTimeout(cancel, 600000);

      // MDBList isolates its browsing context, so popup.closed can be true during consent.

      function cleanup() {
        clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
        channel.close();
      }

      function cancel() {
        cleanup();
        reject(Error("Connection cancelled. Try again when ready."));
      }

      signal.addEventListener("abort", cancel, { once: true });
      channel.onmessage = ({ data }) => {
        if (data?.state !== start.state) return;
        if (!data.code) return cancel();
        cleanup();
        resolve(data.code);
      };
      popup.location.replace(start.url);
    });
    signal.throwIfAborted();
    onConsent();
    const result = await api.mdblist({
      action: "finish",
      ticket: start.ticket,
      state: start.state,
      code,
    });
    if (result.status !== "connected") throw Error("Could not connect. Please try again.");
  } finally {
    if (!popup.closed) popup.close();
  }
}
