<script>
  // SwiftUI: ProgressView() (indeterminate spinner), optionally with a label.
  /** @type {{ label?: string, size?: string }} */
  let { label = "", size = "1.4em" } = $props();
</script>

<span class="progress" role="status" aria-label={label || "Loading"}>
  <svg class="spin" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
    {#each Array(8) as _, i}
      <line x1="12" y1="3" x2="12" y2="6.5" transform="rotate({i * 45} 12 12)" opacity={0.2 + i * 0.1} />
    {/each}
  </svg>
  {#if label}<span>{label}</span>{/if}
</span>

<style>
  .progress {
    display: inline-flex;
    align-items: center;
    gap: 0.6em;
    color: var(--label2);
  }
  .spin {
    animation: spin 0.8s steps(8) infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
