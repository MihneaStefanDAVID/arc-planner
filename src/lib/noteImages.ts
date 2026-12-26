import { appDataDir, join } from "@tauri-apps/api/path";
import { mkdir, writeFile, exists } from "@tauri-apps/plugin-fs";
import { convertFileSrc } from "@tauri-apps/api/core";
import { newId } from "./id";

const NOTE_IMAGES_DIR = "note-images";

/**
 * Images dropped/pasted/picked into a day note are saved as real files under
 * the app's data directory and referenced via Tauri's asset protocol —
 * NOT embedded as base64 in the note's HTML. Embedding large base64 blobs
 * directly in a SQL text column turned out to silently fail to persist
 * (likely an IPC/parameter size limit), which is why pasted images were
 * disappearing after reopening a note. Storing them as files sidesteps that
 * entirely and keeps the database small.
 */
export async function saveNoteImage(file: File): Promise<string> {
  const dir = await join(await appDataDir(), NOTE_IMAGES_DIR);
  if (!(await exists(dir))) {
    await mkdir(dir, { recursive: true });
  }
  const ext = (file.type.split("/")[1] || "png").split("+")[0].toLowerCase();
  const path = await join(dir, `${newId()}.${ext}`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  await writeFile(path, bytes);
  return convertFileSrc(path);
}
