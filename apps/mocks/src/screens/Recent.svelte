<script>
  // The Recent destination (iPad and Mac sidebar): a plain list of what you posted and did from this device.
  // SwiftUI: NavigationStack { List { Section … } .navigationTitle("Recent") }.
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import RecentList from "./RecentList.svelte";
</script>

<div class="recent">
  <NavigationBar title="Recent" large />
  <List label="Recent"><RecentList /></List>
</div>

<style>
  .recent {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
</style>
