<script>
  // The Recent destination (the iPhone's second tab; an iPad and Mac sidebar item): what you posted and did from this
  // device. New Post is the toolbar button.
  // SwiftUI: NavigationStack { List { … } .navigationTitle("Recent") .toolbar { New Post } }.
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import ComposeButton from "./ComposeButton.svelte";
  import RecentList from "./RecentList.svelte";
</script>

<div class="recent">
  <NavigationBar title="Recent" large>
    {#snippet trailing()}<ComposeButton />{/snippet}
  </NavigationBar>
  <List label="Recent"><RecentList /></List>
</div>

<style>
  .recent {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .recent :global(.list) {
    --list-bottom: 7em;
  }
</style>
