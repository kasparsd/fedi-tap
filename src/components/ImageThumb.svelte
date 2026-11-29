<script>
  // A small square preview of a picked image, drawn on a canvas: the page's policy allows no blob: or
  // data: addresses, so an <img> can't show a file the person has just chosen. An image the browser
  // can't decode leaves the square empty; the file name beside it still says what it is.
  let { file } = $props();
  let canvas = $state();
  const SIZE = 160;

  $effect(() => {
    if (!canvas) return;
    let current = true;
    createImageBitmap(file)
      .then((bitmap) => {
        if (current) {
          const side = Math.min(bitmap.width, bitmap.height);
          canvas
            .getContext("2d")
            .drawImage(
              bitmap,
              (bitmap.width - side) / 2,
              (bitmap.height - side) / 2,
              side,
              side,
              0,
              0,
              SIZE,
              SIZE,
            );
        }
        bitmap.close();
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  });
</script>

<canvas bind:this={canvas} class="thumb" width={SIZE} height={SIZE} aria-hidden="true"></canvas>
