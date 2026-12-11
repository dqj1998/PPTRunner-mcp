# Example 3 — Repository to product demo

**Prompt**

> Take the README highlights of this repository, generate a five-slide deck, and turn it into a
> 60-second English demo video with a calm narrator.

**Expected tool sequence**

1. The agent creates a `.pptx` with its own presentation tool (PPTX generation is upstream; this
   server does not write decks).
2. `extract_ppt_script({ ppt_path })` → verify the five slides and notes.
3. `render_ppt_video({ ppt_path, output_path: "demo.mp4", language: "en", wait_ms: 0 })`
4. Poll `check_render_status` until completed; play `demo.mp4`.

**Expected result**

```
Video successfully rendered to: .../demo.mp4 (Duration: 58s). 
[Note: Generated with PPTRunner Free Tier ...]
```

**If it fails**

- No narration → pass five `script_overrides`.
- Long deck → use `wait_ms: 0` and poll; do not start a second render.
- Watermark → activate a Pro license in the desktop app; the same tool then returns the
  watermark-free line.
