<script lang="ts">
  import type { QueueItem } from "$lib/utils/queue.svelte";
  import downloadBlob from "$lib/utils/downloadBlob";
  import formatTime from "$lib/utils/formatTime";
  import { type FileEntry, zipFiles } from "$lib/utils/zipFiles";
  import Button from "./Button.svelte";
  import FileHandleImage from "./FileImage.svelte";
  import FilePath from "./FilePath.svelte";

  type Props = {
    entries: QueueItem[];
  };

  type Item = {
    image: File;
    thumbnail: File;
    path: string;
  };
  type ScheduleItem = {
    kind: "pictures" | "break";
    files: Item[];
    promises: Promise<Item>[];
    duration: number;
  };

  const { entries }: Props = $props();
  let selectedFile = $state<Item | null>(null);

  const groupedPromise = $derived(
    Promise.all(
      entries
        .reduce<ScheduleItem[]>((acc, entry) => {
          let prevItem = acc[acc.length - 1];
          if (entry.type === "break") {
            acc.push({
              kind: "break",
              duration: entry.duration,
              files: [],
              promises: [],
            });

            return acc;
          }
          if (
            !prevItem ||
            prevItem.kind === "break" ||
            prevItem.duration !== entry.duration
          ) {
            prevItem = {
              kind: "pictures",
              duration: entry.duration,
              files: [],
              promises: [],
            };
            acc.push(prevItem);
          }
          prevItem.promises.push(
            new Promise<Item>(async (resolve) => {
              resolve({
                image: await entry.image.getFile(),
                thumbnail: await entry.image.getThumbnail(),
                path: entry.image.path,
              });
            }),
          );
          return acc;
        }, [])
        .map(async (entry) => {
          const files = await Promise.all(entry.promises);

          return {
            ...entry,
            files,
          };
        }),
    ),
  );

  async function downloadAll() {
    let count = 0;
    const files = await Promise.all(
      entries.map<Promise<FileEntry | null>>(async (entry, index) => {
        if (entry.type === "break") return null;
        count++;
        const extension = entry.image.extension;
        const name = `${count.toString().padStart(4, "0")} (${formatTime(entry.duration, "written")})${extension}`;
        const blob = await entry.image.getFile();

        return { blob, name };
      }),
    );
    const filtered = files.filter((e) => e !== null);
    const zipBlob = await zipFiles(filtered);
    downloadBlob(`Practice files.zip`, zipBlob);
  }

  function onImageClick(file: Item) {
    selectedFile = file;
  }

  function onImageClose() {
    selectedFile = null;
  }

  function onkeydown(ev: KeyboardEvent) {
    switch (ev.key) {
      case "Escape": {
        onImageClose();
        break;
      }
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="wrapper">
  {#await groupedPromise then grouped}
    {#each grouped as item}
      {#if item.kind === "pictures"}
        <div class="item">
          <h2>Duration: {formatTime(item.duration)}</h2>
          <div class="grid">
            {#each item.files as file, index}
              <button
                class="image"
                type="button"
                onclick={() => onImageClick(file)}
              >
                <span class="label">
                  Picture #{index + 1}
                </span>
                <FileHandleImage file={file.thumbnail} />
              </button>
            {/each}
          </div>
        </div>
      {:else}
        <h1>Break of {formatTime(item.duration)}</h1>
      {/if}
    {/each}
  {/await}
</div>

<Button disabled={entries.length === 0} onclick={downloadAll}>
  Download all
</Button>

{#if selectedFile}
  <button type="button" class="fullscreen" onclick={onImageClose}>
    <div class="inner">
      <FileHandleImage fit cover file={selectedFile.image} />
    </div>
    <div class="path">
      <FilePath path={selectedFile.path} />
    </div>
  </button>
{/if}

<style>
  .wrapper {
    display: grid;
    gap: var(--spacing);
    width: 100%;
  }

  .item {
    display: grid;
    gap: var(--gutter);
    border: 2px solid var(--color-accent);
    border-radius: var(--border-radius);
    padding: var(--gutter);
    background-color: var(--color-background);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: var(--gutter);
    align-content: stretch;
  }

  .image {
    display: flex;
    flex-direction: column;
    gap: var(--gutter);

    :global(image) {
      flex-grow: 1;
    }
  }

  .fullscreen {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 2;
    width: 100dvw;
    height: 100dvh;
    background-color: color-mix(
      in oklab,
      var(--color-background),
      transparent 10%
    );
    display: grid;
    grid-template-rows: 1fr auto;
    gap: var(--gutter);

    .inner {
      position: relative;
      width: 100dvw;
    }

    .path {
      margin-inline: auto;
      padding: var(--gutter);
      background: var(--color-background);
      width: 100%;
      display: grid;
      justify-content: center;
    }
  }
</style>
