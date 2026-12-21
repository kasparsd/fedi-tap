<script>
  // The system keyboard on iPhone, drawn so a compose sheet is judged with the space it really has (about 40% of the
  // sheet is left once it is up). Not a component of ours: iOS presents it for any focused TextField / TextEditor. The
  // composer's own controls live in the accessory bar above it (ToolbarItemGroup(placement: .keyboard)).
  import Icon from "./Icon.svelte";

  const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
</script>

<div class="kb" aria-hidden="true">
  <div class="predict"><span>I</span><span>The</span><span>I’m</span></div>
  <div class="keys">
    {#each rows as r, i}
      <div class="row r{i}">
        {#if i === 2}<span class="key fn sh"><Icon name="chevron.up.chevron.down" size="0.9em" /></span>{/if}
        {#each r as k}<span class="key">{k}</span>{/each}
        {#if i === 2}<span class="key fn del"><Icon name="chevron.left" size="0.9em" /></span>{/if}
      </div>
    {/each}
    <div class="row bottom">
      <span class="key fn wide">123</span>
      <span class="key fn"><Icon name="globe" size="1em" /></span>
      <span class="key space">space</span>
      <span class="key fn wide ret">return</span>
    </div>
  </div>
  <div class="mic"><Icon name="mic" size="1.1em" /></div>
</div>

<style>
  .kb {
    flex: none;
    position: relative;
    box-sizing: border-box;
    font-size: 17px;
    height: calc(17.4em + var(--safe-bottom, 0px) * 0.2);
    padding-top: 0.15em;
    background: var(--kb-bg, #d1d3d9);
    margin-bottom: calc(var(--safe-bottom, 0px) * -1);
    padding-bottom: var(--safe-bottom, 0px);
    z-index: 4;
  }
  .predict {
    display: flex;
    height: 2.6em;
    align-items: center;
  }
  .predict span {
    flex: 1;
    text-align: center;
    font-size: 0.95em;
    border-left: 0.5px solid var(--kb-sep, rgba(0, 0, 0, 0.15));
  }
  .predict span:first-child {
    border-left: 0;
  }
  .keys {
    display: flex;
    flex-direction: column;
    gap: 0.65em;
    padding: 0.35em 0.3em 0;
  }
  .row {
    display: flex;
    gap: 0.4em;
    justify-content: center;
  }
  .r1 {
    padding: 0 1.1em;
  }
  .r2 {
    padding: 0;
    gap: 0.45em;
  }
  .key {
    flex: 1;
    height: 2.45em;
    display: grid;
    place-items: center;
    border-radius: 0.38em;
    background: var(--kb-key, #fff);
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);
    font-size: 1.12em;
    color: var(--label);
  }
  .key.fn {
    background: var(--kb-fn, #adb1ba);
    font-size: 0.9em;
    flex: 0 0 2.6em;
  }
  .key.sh,
  .key.del {
    flex: 0 0 2.9em;
    margin: 0 0.35em;
  }
  .key.wide {
    flex: 0 0 4.6em;
  }
  .key.ret {
    flex: 0 0 5.8em;
    background: var(--kb-fn, #adb1ba);
  }
  .key.space {
    font-size: 0.95em;
  }
  .bottom {
    margin-top: 0;
  }
  .mic {
    position: absolute;
    right: 1.1em;
    bottom: calc(var(--safe-bottom, 0px) * 0.15 + 0.1em);
    color: var(--label);
    display: none;
  }
</style>
