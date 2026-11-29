<script>
  // The two things to do, above everything else: React (open a post or profile and act on it) and Post (a
  // new post, with no reference). Real tabs: Left and Right (reversed in right-to-left text), Home and End
  // move between them, and only the selected tab is in the Tab order. Both panels stay in the page.
  import { app, selectTab } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";

  const TABS = [
    { id: "react", label: "React", icon: "like" },
    { id: "post", label: "Post", icon: "write" },
  ];

  function move(event, index) {
    const reversed = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = { ArrowRight: reversed ? -1 : 1, ArrowLeft: reversed ? 1 : -1 }[event.key];
    const target =
      step !== undefined
        ? (index + step + TABS.length) % TABS.length
        : { Home: 0, End: TABS.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectTab(TABS[target].id);
    document.getElementById(`tab-${TABS[target].id}`)?.focus();
  }
</script>

<div class="tabs" role="tablist" aria-label="What to do">
  {#each TABS as tab, index (tab.id)}
    <button
      type="button"
      role="tab"
      id="tab-{tab.id}"
      aria-selected={app.tab === tab.id ? "true" : "false"}
      aria-controls="panel-{tab.id}"
      tabindex={app.tab === tab.id ? 0 : -1}
      onclick={() => selectTab(tab.id)}
      onkeydown={(event) => move(event, index)}
    >
      <ActionIcon name={tab.icon} />{tab.label}
    </button>
  {/each}
</div>
