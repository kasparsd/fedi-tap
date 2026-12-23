<script>
  // One request the app made, with its answer and a `curl` command for it.
  import { curlCommand, purpose, requestText, responseText } from "../lib/debug/probes.js";

  let { request, heading = true } = $props();
  let message = $state("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(curlCommand(request, location.origin));
      message = "Copied";
    } catch {
      message = "Couldn’t copy";
    }
  }
</script>

<div class="exchange">
  {#if heading}<h4>{purpose(request)}</h4>{/if}
  <p class="quiet">Request</p>
  <pre><code>{requestText(request)}</code></pre>
  <p class="quiet">Response</p>
  <pre><code>{responseText(request)}</code></pre>
  <button type="button" class="copy-curl" onclick={copy}>{message || "Copy as curl"}</button>
</div>
