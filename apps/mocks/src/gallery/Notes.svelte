<script>
  // Step notes: UX considerations, SwiftUI APIs, risks and open questions for the product owner.
  /** @type {{ notes: string[] }} */
  let { notes } = $props();
  const kinds = { UX: "UX", SwiftUI: "SwiftUI", Risk: "Risk", Q: "Question", Credit: "Credit" };

  /** @param {string} n */
  function parse(n) {
    const m = n.match(/^(UX|SwiftUI|Risk|Q|Credit): ([\s\S]*)$/);
    return { kind: m ? m[1] : "UX", text: m ? m[2] : n };
  }
  /** Split `code` spans. @param {string} t */
  const parts = (t) => t.split(/(`[^`]+`)/).map((p) => ({ code: p.startsWith("`"), t: p.replace(/`/g, "") }));
</script>

<section class="notes" aria-label="Notes">
  {#each notes as n}
    {@const p = parse(n)}
    <div class="note {p.kind}">
      <span class="tag">{kinds[p.kind]}</span>
      <p>{#each parts(p.text) as s}{#if s.code}<code>{s.t}</code>{:else}{s.t}{/if}{/each}</p>
    </div>
  {/each}
</section>

<style>
  .notes {
    display: flex;
    flex-direction: column;
    gap: 0.7em;
  }
  .note {
    font-size: 0.93em;
    line-height: 1.4;
  }
  .tag {
    display: inline-block;
    font-size: 0.72em;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    padding: 0.05em 0.5em;
    border-radius: 0.4em;
    background: rgba(128, 128, 128, 0.2);
  }
  .SwiftUI .tag {
    background: rgba(10, 132, 255, 0.2);
    color: #0a6fe0;
  }
  .Risk .tag {
    background: rgba(255, 149, 0, 0.25);
    color: #b36b00;
  }
  .Q .tag {
    background: rgba(175, 82, 222, 0.22);
    color: #8a3cb8;
  }
  p {
    margin: 0.2em 0 0;
  }
  code {
    font: 0.88em ui-monospace, "SF Mono", Menlo, monospace;
    background: rgba(128, 128, 128, 0.18);
    padding: 0.05em 0.3em;
    border-radius: 0.3em;
  }
</style>
