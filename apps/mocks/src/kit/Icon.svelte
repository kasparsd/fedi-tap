<script>
  // SF Symbols stand-ins (the real symbols aren't redistributable): `name` is the SF Symbol it
  // draws, so the SwiftUI counterpart is `Image(systemName: name)`. Every key below must exist in SF Symbols 7
  // (check in the SF Symbols app before adding one); an unknown name logs an error that `npm run screenshots -- --check`
  // reports. Hand-drawn strokes resemble the symbols; weights match the 1.8 stroke, not the text weight.
  /** @type {{ name: string, size?: string, label?: string, filled?: boolean }} */
  let { name, size = "1.1em", label = "", filled = false } = $props();

  const P = {
    heart: "M12 20.5s-7.8-4.7-9.2-9.6C1.9 7.600 4 4.800 7.100 4.800c1.900 0 3.500 1.100 4.900 3 1.400-1.900 3-3 4.900-3 3.100 0 5.200 2.800 4.300 6.100-1.400 4.900-9.200 9.600-9.200 9.600z",
    "arrow.2.squarepath": "M4 11V9.500A3.500 3.500 0 0 1 7.500 6H19m0 0-3-3m3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5m0 0 3 3m-3-3 3-3",
    bookmark: "M6.500 3.500h11v17.500L12 16.700 6.500 21z",
    "arrowshape.turn.up.left": "M10 5 3.500 11.500 10 18v-3.800c4.800-.2 8 1.200 10.500 4.800-.6-6.500-4.200-10.800-10.500-11.200z",
    "person.badge.plus": "M9.500 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.500 20.500c0-3.600 3.100-6 7-6s7 2.400 7 6M19 7.500v6M16 10.500h6",
    "person.fill.checkmark": "M9.500 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.500 20.500c0-3.600 3.100-6 7-6s7 2.400 7 6M16 10.500l2.200 2.200L22 8.800",
    "person.badge.clock": "M9.500 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.500 20.500c0-3.600 3.100-6 7-6 1.200 0 2.300.2 3.300.6M18 21a4.200 4.200 0 1 0 0-8.400 4.200 4.200 0 0 0 0 8.400zM18 14.800v2.400l1.600.9",
    "person.crop.circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 12.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM6 18.500c1-2.400 3.200-3.600 6-3.600s5 1.200 6 3.600",
    xmark: "M6 6l12 12M18 6 6 18",
    "chevron.right": "M9 5l7 7-7 7",
    "chevron.left": "M15 5l-7 7 7 7",
    "chevron.down": "M5 9l7 7 7-7",
    "chevron.up.chevron.down": "M8 9.500l4-4 4 4M8 14.500l4 4 4-4",
    ellipsis: "M5 12h.01M12 12h.01M19 12h.01",
    "square.and.arrow.up": "M12 14.500V3M8 7l4-4 4 4M7 10H6a1.500 1.500 0 0 0-1.500 1.500v8A1.500 1.500 0 0 0 6 21h12a1.500 1.500 0 0 0 1.500-1.500v-8A1.500 1.500 0 0 0 18 10h-1",
    plus: "M12 4.500v15M4.500 12h15",
    link: "M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1",
    photo: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3.500 17l5-5 4 4 3-3 5 5M8.500 10a1 1 0 1 0 0-.01",
    gearshape: "M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100",
    "square.and.pencil": "M11 5H5.500A1.500 1.500 0 0 0 4 6.500v12A1.500 1.500 0 0 0 5.500 20h12a1.500 1.500 0 0 0 1.500-1.500V13M17.500 3.500l3 3L12 15l-4 1 1-4z",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.500 2.500 3.500 5.500 3.500 9S14.500 18.500 12 21c-2.500-2.500-3.500-5.500-3.500-9S9.500 5.500 12 3z",
    checkmark: "M5 12.500l4.500 4.500L19 7",
    "checkmark.circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM7.800 12.300l3 3 5.400-6",
    "exclamationmark.triangle": "M12 4 2.500 20h19zM12 10v4.500M12 17.500v.01",
    "wifi.exclamationmark": "M2.500 9a14 14 0 0 1 11.500-3.800M5.500 12.500a9.500 9.500 0 0 1 6-2.500M9 16a5 5 0 0 1 3.500-1.400M10 19.500v.01M19 9.500v5M19 18v.01",
    "person.crop.circle.badge.exclamationmark": "M12 21a9 9 0 1 1 8.700-11.300M12 12.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM6 18.500c1-2.400 3.200-3.600 6-3.600 1.100 0 2 .2 2.800.6M19 14v4M19 21v.01",
    "exclamationmark.circle.fill": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "wifi.slash": "M3 3l18 18M2 9a15 15 0 0 1 5-3M22 9a15 15 0 0 0-8-3.800M5.500 12.500a10 10 0 0 1 3-1.800M18.500 12.500a10 10 0 0 0-3.500-2M9 16a5 5 0 0 1 6 0M12 19.500v.01",
    icloud: "M7 18.500a4.500 4.500 0 0 1-.7-8.900 6 6 0 0 1 11.600 1.400A3.800 3.800 0 0 1 17.500 18.500z",
    lock: "M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 8 0v3",
    trash: "M4.500 7h15M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v6M14 11v6",
    "info.circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.800v.01",
    magnifyingglass: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500l5 5",
    bolt: "M13 2.500 4.500 14H11l-1 7.500L19 10h-6.500z",
    house: "M4 11 12 4l8 7M6 9.500V20h4.500v-5h3v5H18V9.500",
    "text.quote": "M7 7.500h3.500v4.500c0 2.800-1 4-3.500 4.800M14.500 7.500H18v4.500c0 2.800-1 4-3.500 4.800",
    "arrow.up.forward.app": "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
    at: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM16 12v1.500a2.500 2.500 0 0 0 5 0V12a9 9 0 1 0-3.500 7.100",
    eye: "M2 12s3.800-7 10-7 10 7 10 7-3.800 7-10 7S2 12 2 12zM12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    "arrow.clockwise": "M20 5v5h-5M20 10a8 8 0 1 0 1 4.500",
    "arrow.uturn.backward": "M9 14 4 9l5-5M4 9h9.500a6.500 6.500 0 0 1 0 13H10",
    safari: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.500 8.500 13.500 13.500 8.500 15.500 10.500 10.500z",
    "doc.on.clipboard": "M9 4h6v3H9zM7 5.500H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.500a1 1 0 0 0-1-1h-1",
    "list.bullet": "M8.500 7H20M8.500 12H20M8.500 17H20M4 7h.01M4 12h.01M4 17h.01",
    "sidebar.left": "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 5v14",
    "slider.horizontal.3": "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5",
    mic: "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 11.500a6 6 0 0 0 12 0M12 17.500V21",
    "hand.tap": "M9 12V6.500a1.500 1.500 0 0 1 3 0V11l5 1.200a2 2 0 0 1 1.500 2L18 18.500c-.2 1.500-1.300 2.500-2.800 2.500H11a3 3 0 0 1-2.400-1.200L5 15.500a1.500 1.500 0 0 1 2.300-1.900z",
    star: "M12 3.500l2.600 5.500 6 .8-4.400 4.100 1.100 5.900L12 16.900 6.700 19.800l1.100-5.900L3.400 9.800l6-.8z",
    tray: "M3.500 13l2-7a1.500 1.500 0 0 1 1.400-1h10.200a1.500 1.500 0 0 1 1.400 1l2 7v5a1.500 1.500 0 0 1-1.500 1.500h-14A1.500 1.500 0 0 1 3.500 18zM3.500 13H9a3 3 0 0 0 6 0h5.500",
    "doc.on.doc": "M8.500 8h9.500a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8.500a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM5 16V5a1 1 0 0 1 1-1h9",
    book: "M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13",
    "plus.square": "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 8v8M8 12h8",
    "xmark.circle.fill": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "globe.americas": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 6.500c1.500 1 2.500 2.500 4 2.500s1 2 0 3-3 1-3 3l-1.500 2M13.500 3.300c0 2 1 3 3 3.500s2.500 2 4.300 2.200M15 20.500c0-2 1-3 2.500-3.500",
    "lock.open": "M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 7.700-1.500",
    "checkmark.seal": "M12 2.800l2.200 1.600 2.700-.1.900 2.600 2.200 1.500-.8 2.600.8 2.600-2.200 1.500-.9 2.600-2.700-.1L12 21.200l-2.200-1.600-2.700.1-.9-2.600-2.200-1.500.8-2.600-.8-2.600 2.200-1.500.9-2.600 2.700.1zM8.500 12.200l2.500 2.500 4.500-5",
    "character.bubble": "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-4.500 3.500V17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.500 13l2.500-6 2.500 6M9.300 11h3.400",
    "photo.on.rectangle": "M7 7.500V6a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-1.500M4 9h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM3.500 17l4-4 3 3 2-2 3 3",
    command: "M9 9h6v6H9zM9 9V6.500A2.500 2.500 0 1 0 6.500 9zM15 9V6.500A2.500 2.500 0 1 1 17.500 9zM9 15v2.500A2.500 2.500 0 1 1 6.500 15zM15 15v2.500a2.500 2.500 0 1 0 2.500-2.500z",
  };
  /** Solid discs: the glyph is cut out in the surface colour. */
  const cut = { "xmark.circle.fill": "M9 9l6 6M15 9l-6 6", "exclamationmark.circle.fill": "M12 7.500v5.500M12 16.200v.01" };
  const filledOk = ["heart", "bookmark", "star"];
  $effect(() => {
    if (!P[name]) console.error(`Icon: "${name}" is not a known SF Symbol stand-in`);
  });
  const d = $derived(P[name] ?? "");
  const solid = $derived(name in cut);
  const isFilled = $derived(filled && filledOk.includes(name));
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={isFilled ? "currentColor" : "none"}
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  role={label ? "img" : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : "true"}
>
  <path d={d} fill={solid ? "currentColor" : undefined} stroke={solid ? "none" : undefined} />
  {#if solid}<path d={cut[name]} stroke="var(--cell, #fff)" stroke-width="2" />{/if}
</svg>

<style>
  .icon {
    flex: none;
    display: inline-block;
    vertical-align: -0.2em;
  }
</style>
