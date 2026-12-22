<script>
  // The notice about one account, at the bottom of that account's card, below its buttons or in their place: a divider
  // like a list row's, an SF Symbol in the avatar's column, a short Title Case status (a fragment, no full stop: "Can't
  // Reach tiny.example", "Signed Out", "Couldn't Like", "Reply Sent") in the footnote style aligned with the name, and at
  // most one plain-tint action at the end (Try Again, Sign In, View Reply). Symbol and status are secondaryLabel; systemRed
  // (`error`) only for a failed action the person must retry, as Messages' "Not Delivered". No bold lead-in, no box of its
  // own. One of the four notice treatments (README).
  // SwiftUI: inside the account's `Section`, a last row `Label { Text(sentence).font(.footnote).foregroundStyle(.secondary) }
  // icon: { Image(systemName:).foregroundStyle(.secondary) }` with `.labelStyle(AvatarColumnLabelStyle())` and a trailing
  // `Button(action) { … }.buttonStyle(.plain).foregroundStyle(.tint)`; `.accessibilityElement(children: .combine)`.
  import Icon from "./Icon.svelte";
  import Progress from "./Progress.svelte";

  /** @type {{ icon?: string, error?: boolean, busy?: boolean, action?: string, onaction?: () => void, children: import('svelte').Snippet }} */
  let { icon = "info.circle", error = false, busy = false, action = "", onaction, children } = $props();
</script>

<div class="notice" role={error ? "alert" : "status"}>
  <span class="sym" class:error>{#if busy}<Progress size="1.1em" />{:else}<Icon name={icon} size="1.1em" />{/if}</span>
  <span class="txt" class:error>{@render children()}</span>
  {#if action}<button class="act" type="button" onclick={onaction}>{action}</button>{/if}
</div>

<style>
  /* The card has 0.35em of its own padding; the divider starts where a list row's does (1em) and the symbol column is
     as wide as the avatar (2.3em), so the sentence lines up with the account's name. */
  .notice {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.8em;
    min-height: 3.3em;
    margin: 0.12em 0 0 0.79em;
    padding: 0.73em 0.79em 0.73em 0;
    box-sizing: border-box;
    border-top: 0.5px solid var(--sep);
    font-size: var(--t-footnote, 0.82em);
    line-height: 1.3;
    color: var(--label2);
  }
  .sym {
    flex: none;
    width: 2.3em;
    display: inline-flex;
    justify-content: center;
    color: var(--label2);
  }
  .sym.error {
    color: var(--red);
  }
  .txt.error {
    color: var(--red);
  }
  .txt {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .act {
    flex: none;
    min-height: 44px;
    margin: -0.73em 0;
    padding: 0 0.5em;
    border: 0;
    border-radius: 0.6em;
    background: transparent;
    color: var(--tint);
    font: inherit;
    font-size: 1.08em;
  }
  .act:active {
    background: var(--fill);
  }
  .act:hover {
    background: var(--hover);
  }
</style>
