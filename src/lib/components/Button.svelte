<script lang="ts">
  import type {
    HTMLButtonAttributes,
    MouseEventHandler,
  } from "svelte/elements";
  import Tooltip from "./Tooltip.svelte";
  import { buttonSounds } from "$lib/attachments/sounds";

  type Props = HTMLButtonAttributes & {
    primary?: boolean;
    bare?: boolean;
    bordered?: boolean;
    tooltip?: string;
    large?: boolean;
    padding?: "sm";
  };

  const {
    primary,
    bare,
    bordered,
    children,
    type = "button",
    tooltip,
    onclick,
    large,
    padding,
    ...props
  }: Props = $props();
  let pending = $state(false);

  const onclickHandler: MouseEventHandler<HTMLButtonElement> = async (ev) => {
    try {
      pending = true;
      await onclick?.(ev);
    } catch (err) {
      throw err;
    } finally {
      pending = false;
    }
  };
</script>

{#snippet button()}
  <button
    {type}
    class:pending
    class:primary
    class:bare
    class:bordered
    class:large
    class:paddingSmall={padding === "sm"}
    onclick={onclickHandler}
    aria-label={tooltip}
    {...props}
    {@attach buttonSounds()}
  >
    <span class="inner">
      {@render children?.()}
    </span>
  </button>
{/snippet}

{#if tooltip}
  <Tooltip text={tooltip}>
    {@render button()}
  </Tooltip>
{:else}
  {@render button()}
{/if}

<style lang="scss">
  button:not(.bare) {
    --button-color: var(--color-accent);
    --color: var(--button-color);
    padding: var(--gutter);
    background-color: var(--color);
    text-align: center;
    border-radius: var(--border-radius);
    flex-shrink: 0;
    border: 2px solid var(--color);
    color: var(--color-text);
    position: relative;
    line-height: 1;

    &.paddingSmall {
      padding: calc(var(--gutter) * 0.25);
    }

    &.pending {
      &::after {
        --size: 1em;
        content: "";
        display: block;
        width: 1em;
        height: 1em;
        border: 3px solid currentColor;
        border-top-color: transparent;
        position: absolute;
        top: calc(50% - (var(--size) * 0.5));
        left: calc(50% - (var(--size) * 0.5));
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      .inner {
        opacity: 0;
      }
    }

    :global(svg) {
      display: block;
    }

    &.primary {
      --button-color: var(--color-primary);
      color: var(--color-primary-text);
    }

    &.large {
      font-size: 1.4em;
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }

    &:active {
      translate: 0 1px;
    }

    &:hover {
      --color: color-mix(in oklab, var(--button-color), white 15%);
    }

    &[disabled] {
      --button-color: color-mix(
        in oklab,
        var(--color-accent),
        var(--color-background) 50%
      );
      color: var(--color-accent);
      cursor: not-allowed;
    }

    &.bordered {
      border-color: var(--color);
      background-color: transparent;
      color: var(--color);

      &:hover {
        background-color: transparent;
      }
    }
  }

  @keyframes spin {
    from {
      rotate: 0deg;
    }
    to {
      rotate: 360deg;
    }
  }
</style>
