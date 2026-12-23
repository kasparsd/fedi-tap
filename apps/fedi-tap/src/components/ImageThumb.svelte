<script>
  // A preview of a picked image, drawn on a canvas: the page's policy allows no blob: or data: addresses, so
  // an <img> can't show a file the person has just chosen. The whole picture is drawn, since it is what the
  // description is about. One the browser can't decode leaves the box empty; its file name still says what
  // it is.
  let { file } = $props();
  let canvas = $state();
  const LONGEST = 800;

  $effect(() => {
    if (!canvas) return;
    let current = true;
    createImageBitmap(file)
      .then((bitmap) => {
        if (current) {
          const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        }
        bitmap.close();
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  });
</script>

<canvas bind:this={canvas} class="thumb" aria-hidden="true"></canvas>
