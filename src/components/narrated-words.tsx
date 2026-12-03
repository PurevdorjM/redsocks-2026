import { Fragment, type ReactNode } from "react";
import { narrationParagraphs, splitWords } from "@/lib/narration";

/**
 * The welcome text, rendered on the server word by word so it reads normally without JavaScript.
 * Each word carries its position in the narration (`data-nw`), which the audio timings refer to.
 */
export function narratedWelcome() {
  let counter = 0;
  const words = (text: string): ReactNode => splitWords(text).map((word, i, all) => (
    <Fragment key={i}><span className="nw" data-nw={counter++}>{word}</span>{i < all.length - 1 ? " " : null}</Fragment>
  ));
  const out: Record<string, ReactNode> = {};
  for (const paragraph of narrationParagraphs) {
    out[paragraph.id] = paragraph.lines.map((line, i) => (
      <Fragment key={i}>
        {i > 0 ? <br /> : null}
        {line.em ? <em>{words(line.text)}</em> : words(line.text)}
        {line.strongTail ? <> <strong>{words(line.strongTail)}</strong></> : null}
      </Fragment>
    ));
  }
  return out as Record<"title" | "greeting" | "event" | "note" | "signature", ReactNode>;
}
