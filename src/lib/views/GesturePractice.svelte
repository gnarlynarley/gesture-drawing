<script lang="ts">
  import Button from "$lib/components/Button.svelte";
  import {
    ArrowBigRightIcon,
    ArrowBigRightDashIcon,
    LogOutIcon,
    PauseIcon,
    PlayIcon,
    RefreshCcwIcon,
    FlipHorizontal2Icon,
    PaletteIcon,
    FlipVertical2Icon,
    CogIcon,
  } from "@lucide/svelte";
  import { type Schedule } from "$lib/utils/schedule";
  import Timebar from "$lib/components/Timebar.svelte";
  import { ScheduleQueue } from "$lib/utils/queue.svelte";
  import formatTime from "$lib/utils/formatTime";
  import type { ImageFileHandle } from "$lib/models";
  import Charr from "$lib/components/Charr.svelte";
  import FileHandleImageGrid from "$lib/components/FileHandleImageGrid.svelte";
  import FileImage from "$lib/components/FileImage.svelte";
  import Spinner from "$lib/components/Spinner.svelte";
  import createImage from "$lib/utils/createImage";
  import PageLayout from "$lib/components/PageLayout.svelte";
  import ScheduleProgress from "$lib/components/ScheduleProgress.svelte";
  import { confirm as _confirm } from "$lib/utils/confirm";
  import beep from "$lib/utils/beep";

  type Props = {
    files: ImageFileHandle[];
    stopPractice: () => void;
    schedules: Schedule[];
    intermissionTime: number;
    autoPlay: boolean;
    sound: boolean;
  };

  const { files, stopPractice, schedules, intermissionTime, autoPlay }: Props =
    $props();

  const queue = $derived(new ScheduleQueue(files, schedules));
  let currentFile = $state<File | null>(null);
  let totalTime = $state(0);
  let time = $state(0);
  const currentTime = $derived(totalTime - time);

  async function confirm(question: string) {
    const originalPlaying = $state.snapshot(playing);
    playing = false;
    const answer = await _confirm(question);
    playing = originalPlaying;

    return answer;
  }

  type ViewState =
    | {
        type: "drawing" | "intermission" | "pending" | "end";
      }
    | {
        type: "break";
        label: string;
      };

  let view = $state<ViewState>({ type: "drawing" });
  let playing = $state(true);

  async function loadImage(handle: ImageFileHandle | null) {
    try {
      if (handle === null) {
        currentFile = null;
      } else {
        const file = await handle.getFile();
        const src = URL.createObjectURL(file);
        await createImage(src);
        URL.revokeObjectURL(src);
        currentFile = file;
      }
    } catch {
      if (handle) {
        alert(`Error loading "${handle.name}"`);
        const skipped = queue.skip();
        if (skipped?.type === "picture") {
          return loadImage(skipped.image);
        }
      }
      currentFile = null;
    }
  }

  async function next(skipIntermission = false) {
    if (view.type === "pending") return;
    playing = true;

    // Check if current or next item is a break to skip intermission
    const currentIsBreak = queue.current?.type === "break";
    const nextItem = queue.getNext();
    const nextIsBreak = nextItem?.type === "break";

    const isIntermission = !(
      !autoPlay ||
      skipIntermission ||
      view.type === "intermission" ||
      currentIsBreak ||
      nextIsBreak ||
      intermissionTime === 0
    );

    // if intermission, set the practice. Else set the intermission state
    if (isIntermission) {
      const next = queue.getNext();
      if (next !== null) {
        view = { type: "intermission" };
        totalTime = intermissionTime * 1000;
        time = intermissionTime * 1000;
      } else {
        playing = false;
        view = { type: "end" };
      }
      return;
    }

    queue.next();

    if (queue.reachedEnd || !queue.current) {
      playing = false;
      view = { type: "end" };
      return;
    }

    if (queue.current.type === "break") {
      currentFile = null;
      totalTime = queue.current.duration * 1000;
      time = queue.current.duration * 1000;
      view = {
        type: "break",
        label: queue.current.label,
      };

      return;
    }

    view = { type: "pending" };
    await loadImage(queue.current.image);
    totalTime = queue.current.duration * 1000;
    time = queue.current.duration * 1000;
    view = { type: "drawing" };
  }

  async function skip() {
    if (!queue.current) return;
    if (queue.current.type === "break") {
      next(true);
      return;
    }
    queue.skip();
    view = { type: "pending" };
    await loadImage(queue.current.image);
    view = { type: "drawing" };
    time = queue.current.duration * 1000;
  }

  function reset() {
    queue.reset();
    playing = true;
    next();
  }

  next(true);

  function togglePlay() {
    playing = !playing;
  }

  $effect(() => {
    if (!playing) return;
    if (
      !(
        view.type === "intermission" ||
        view.type === "break" ||
        view.type === "drawing"
      )
    )
      return;
    let lastTime = performance.now();
    let soundPlayed = false;
    const intervalId = setInterval(() => {
      const currentTime = performance.now();
      const ellapsed = currentTime - lastTime;
      lastTime = currentTime;
      time -= ellapsed;

      if (time <= 0) {
        if (!soundPlayed) {
          beep();
          soundPlayed = true;
        }

        if (autoPlay) {
          next();
        }
      }
    }, 10);

    return () => {
      clearTimeout(intervalId);
    };
  });

  let flipped = $state(false);
  let flippedVertical = $state(false);
  let grayscale = $state(false);

  function toggleFlip() {
    flipped = !flipped;
  }
  function toggleFlipVertical() {
    flippedVertical = !flippedVertical;
  }

  function toggleGrayscale() {
    grayscale = !grayscale;
  }

  function onkeydown(ev: KeyboardEvent) {
    const key = ev.key.toLowerCase();
    switch (document.activeElement?.nodeName.toLowerCase()) {
      case "input":
      case "textarea":
      case "select":
      case "button": {
        return;
      }
    }
    if (key === " ") {
      togglePlay();
    }
    if (view.type !== "drawing" && view.type !== "break") return;
    switch (key) {
      case "arrowright": {
        next();
        break;
      }
      case "f": {
        toggleFlip();
        break;
      }
    }
  }

  async function exit() {
    if (await confirm("Are you sure you want to exit?")) {
      view = { type: "end" };
    }
  }
</script>

<svelte:window {onkeydown} />

{#snippet defaultToolbar()}
  <div class="toolbar">
    <Button onclick={beep}>Beep</Button>
    {#if view.type === "end"}
      <Button onclick={reset}>
        <RefreshCcwIcon />
      </Button>
    {/if}
    {#if view.type === "break"}
      <Button
        onclick={togglePlay}
        tooltip={playing ? "Pause (Spacebar)" : "Play (Spacebar)"}
      >
        {#if playing}
          <PauseIcon width="3" />
        {:else}
          <PlayIcon />
        {/if}
      </Button>

      <Button onclick={() => next(true)} tooltip="Next (right)">
        <ArrowBigRightIcon />
      </Button>

      {#if queue.current}
        <div class="text">
          <span class="highlighted">{formatTime(currentTime / 1000)} </span>
          <span>/</span>
          <span>{formatTime(queue.current.duration)}</span>
        </div>
      {/if}
    {:else if view.type === "drawing" || view.type === "pending"}
      <Button
        onclick={togglePlay}
        tooltip={playing ? "Pause (Spacebar)" : "Play (Spacebar)"}
      >
        {#if playing}
          <PauseIcon width="3" />
        {:else}
          <PlayIcon />
        {/if}
      </Button>

      <Button onclick={() => next(true)} tooltip="Next (right)">
        <ArrowBigRightIcon />
      </Button>

      <div class="divider"></div>

      <Button
        onclick={toggleFlip}
        primary={flipped}
        bordered
        tooltip="Toggle flip (F)"
      >
        <FlipHorizontal2Icon />
      </Button>

      <Button
        onclick={toggleFlipVertical}
        primary={flippedVertical}
        bordered
        tooltip="Toggle vertical flip"
      >
        <FlipVertical2Icon />
      </Button>

      <Button
        onclick={toggleGrayscale}
        primary={grayscale}
        bordered
        tooltip="Toggle grayscale"
      >
        <PaletteIcon />
      </Button>
      {#if queue.current}
        <div class="text">
          <span class="highlighted">{formatTime(currentTime / 1000)} </span>
          <span>/</span>
          <span>{formatTime(queue.current.duration)}</span>
        </div>
      {/if}
    {/if}

    <div class="push">
      {#if queue.current}
        <ScheduleProgress {queue} />
      {/if}
    </div>

    <Button
      onclick={skip}
      tooltip="Skip the current and replace with a new image"
    >
      <ArrowBigRightDashIcon />
    </Button>

    {#if view.type === "end"}
      <Button
        onclick={stopPractice}
        title="Back to setup"
        tooltip="Back to setup"
      >
        <CogIcon />
      </Button>
    {:else}
      <Button onclick={exit} title="Stop practice" tooltip="Stop practice">
        <LogOutIcon />
      </Button>
    {/if}
  </div>
{/snippet}

<div
  class="wrapper"
  class:playing
  class:flipped
  class:flippedVertical
  class:grayscale
  class:exceeded-time={currentTime > totalTime}
>
  <PageLayout scroll={view.type === "end"}>
    {#snippet toolbar()}
      {@render defaultToolbar()}
    {/snippet}

    <div class="content">
      {#if view.type === "intermission"}
        <Charr />
        <h1>Intermission</h1>
        <Button onclick={() => next()}>Skip</Button>
      {:else if view.type === "break"}
        <Charr />
        <h1>{view.label}</h1>
        <Button onclick={() => next()}>Start next</Button>
      {:else if view.type === "pending"}
        <Spinner />
      {:else if view.type === "end"}
        <h1>Reached the end</h1>
        <FileHandleImageGrid
          entries={queue.queue.slice(0, queue.currentIndex + 1)}
        />
        <Button onclick={stopPractice}>Go to setup</Button>
      {:else if view.type === "drawing" && currentFile}
        <div class="image">
          <FileImage cover file={currentFile} />
        </div>
      {/if}
    </div>

    {#if view.type !== "end"}
      <Timebar {totalTime} {currentTime} />
    {/if}
  </PageLayout>
</div>

<style lang="scss">
  .wrapper {
    display: contents;
  }

  .toolbar {
    display: contents;

    .text {
      flex-shrink: 0;

      .exceeded-time & .highlighted {
        color: var(--color-primary);
      }
    }

    .push {
      width: 100%;
      display: flex;
      justify-content: flex-end;
    }

    .divider {
      width: 2px;
      height: 50%;
      background-color: var(--color-accent);
    }
  }

  .content {
    display: flex;
    flex-direction: column;
    position: relative;
    padding: var(--spacing);
    gap: var(--gutter);

    .wrapper:not(.scroll) & {
      align-items: center;
      justify-content: center;
    }

    .image {
      position: relative;
      width: 100%;
      height: 100%;

      .wrapper.flipped & {
        scale: -1 1;
      }
      .wrapper.flippedVertical & {
        scale: 1 -1;
      }
      .wrapper.flipped.flippedVertical & {
        scale: -1 -1;
      }
      .wrapper.grayscale & {
        filter: saturate(0%);
      }
    }
  }
</style>
