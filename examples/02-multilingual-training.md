# Example 2 — Multilingual training deck

**Prompt**

> What Japanese and English voices are installed? Render the onboarding deck twice, once per
> language, to `onboarding.ja.mp4` and `onboarding.en.mp4`.

**Expected tool sequence**

1. `list_voices({})` → group by language; pick `kokoro:jf_gongitsune` (ja) and `kokoro:af_heart` (en).
2. `extract_ppt_script({ ppt_path })` → confirm the slide count.
3. `render_ppt_video({ ppt_path, output_path: "...ja.mp4", language: "ja", voice_id: "kokoro:jf_gongitsune" })`
4. `render_ppt_video({ ppt_path, output_path: "...en.mp4", language: "en", voice_id: "kokoro:af_heart" })`

**Expected result**

Two MP4s with the same visuals and different narration. One render runs at a time; the second may
queue with a `job_id`.

**Caveat**

The MCP bridge renders languages that already exist in the deck. Translating a deck is a desktop-app
feature (`project` / translation), not an MCP tool in v1. For translated narration, pass
`script_overrides` with the translated text per slide.
