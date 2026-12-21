<script>
  // SwiftUI: TextField(_:text:) with .textFieldStyle(.roundedBorder-like glass), .textInputAutocapitalization(.never),
  // .keyboardType(.URL), .onSubmit { }. `invalid` marks the error state (red edge) with aria-invalid.
  /** @type {{ value?: string, placeholder?: string, label: string, type?: string, invalid?: boolean, onsubmit?: () => void, id?: string, describedby?: string, hideLabel?: boolean, inputmode?: 'url'|'text'|'email' }} */
  let { value = $bindable(""), placeholder = "", label, type = "text", invalid = false, onsubmit, id = "tf", describedby, hideLabel = true, inputmode = "text" } = $props();
</script>

<div class="tf">
  <label for={id} class:vh={hideLabel}>{label}</label>
  <input
    {id}
    {type}
    {inputmode}
    {placeholder}
    bind:value
    aria-invalid={invalid || undefined}
    aria-describedby={describedby}
    autocapitalize="off"
    autocomplete="off"
    spellcheck="false"
    onkeydown={(e) => e.key === "Enter" && onsubmit?.()}
  />
</div>

<style>
  .tf {
    display: flex;
    flex-direction: column;
    gap: 0.3em;
  }
  label:not(.vh) {
    font-size: 0.82em;
    color: var(--label2);
  }
  .vh {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  input {
    min-height: var(--control-h);
    box-sizing: border-box;
    width: 100%;
    padding: 0 1em;
    border: 0;
    border-radius: var(--control-radius);
    background: var(--cell);
    box-shadow: inset 0 0 0 0.5px var(--sep);
    font: inherit;
    color: var(--label);
  }
  input::placeholder {
    color: var(--label3);
  }
  input:focus {
    outline: none;
    box-shadow: inset 0 0 0 0.12em var(--tint);
  }
  input[aria-invalid="true"] {
    box-shadow: inset 0 0 0 0.12em var(--red);
  }
</style>
