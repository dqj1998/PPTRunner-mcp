# Example 1 — Deck to video

**Prompt**

> Render `~/Docs/Q3-review.pptx` to `~/Docs/Q3-review.mp4` with the calm English narrator. If the
> deck has speaker notes, keep them as the script; otherwise write a short narration from the slide
> text.

**Expected tool sequence**

1. `list_voices({ language: "en" })` → pick a voice such as `kokoro:af_heart`.
2. `extract_ppt_script({ ppt_path: "/Users/me/Docs/Q3-review.pptx" })` → inspect titles/notes.
3. `render_ppt_video({ ppt_path: "...", output_path: "...", voice_id: "kokoro:af_heart", wait_ms: 0 })`
4. If the result is `202`, poll `check_render_status({ job_id })` until it returns
   `Video successfully rendered to: ...`.

**Expected result**

```
Video successfully rendered to: /Users/me/Docs/Q3-review.mp4 (Duration: 42s, Watermark-free Pro export).
```

**If it fails**

- `E5002` → open PPTRunner and download the English voice pack.
- `E1102` → the app restarted; call `render_ppt_video` again.
- `E1001 no narration` → pass `script_overrides` (one string per visible slide).
