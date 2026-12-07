import type { Attachment } from "svelte/attachments";
import { press, release, load, type SoundName } from "button-sounds";
import { settings } from "$lib/stores/setting.svelte";

const SOUND_MAP = {
  button: "raddy-low",
  checkbox: "raddy-high",
} satisfies Record<string, SoundName>;

type ButtonSoundName = keyof typeof SOUND_MAP;

for (const value of Object.values(SOUND_MAP)) {
  load(value);
}

export function buttonSounds(
  name: ButtonSoundName = "button",
): Attachment<HTMLElement> {
  return (node) => {
    const ab = new AbortController();
    let enabled = false;

    const unsubscribeSettings = settings.subscribe((state) => {
      enabled = state.soundEnabled;
    });

    node.addEventListener(
      "pointerdown",
      () => {
        if (enabled) {
          press(SOUND_MAP[name]);
        }
      },
      {
        signal: ab.signal,
      },
    );
    node.addEventListener(
      "pointerup",
      () => {
        if (enabled) {
          release(SOUND_MAP[name]);
        }
      },
      {
        signal: ab.signal,
      },
    );

    return () => {
      ab.abort();
      unsubscribeSettings();
    };
  };
}
