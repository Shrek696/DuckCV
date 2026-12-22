# How the design agent was made and tested

## How it works

The model gets the wish and the current design settings. It never gets CV text or photos. It answers with one small JSON object: template, color, two fonts, columns, spacing, header style and a short reason.

- **Fixed choices.** For every setting the model can only choose between allowed values. The answer is then checked again against the same list. A wrong answer is tried once more, and after that you see an error.
- **Words you write are followed by code.** If the wish says “purple”, “two columns” or “tidslinje”, the model cannot choose something else.
- **Code checks the result.** It keeps contrast at 4.5:1 or better and text at 9 pt or larger. For “one page”, the real layout engine counts the pages while spacing, margins and text size shrink.

## Which model

Three open models had the same 25 wishes on an NVIDIA RTX 2060, with the same early version of the prompt.

| Model | Download | Valid JSON | Sensible design | Time for one design | License |
| --- | --- | --- | --- | --- | --- |
| **Qwen3.5 0.8B** | 489 MB | 25 of 25 | 21 of 25 | 1.4 s | Apache-2.0 |
| Qwen3 0.6B | 579 MB | 25 of 25 | 16 of 25 | 1.1 s | Apache-2.0 |
| SmolLM2 1.7B | 1111 MB | 25 of 25 | 19 of 25 | 1.0 s | Apache-2.0 |

Qwen3.5 0.8B understood the most and is the smallest download. All three give valid JSON because they can only choose allowed values.

## The 25 wishes

The finished agent gave 25 valid and 25 sensible designs of 25. **These wishes were also used to improve the agent, so expect worse results with your own words.**

As a fairer test, 10 new wishes were written after the prompt was done. 9 of 10 were sensible the first time. The miss was “make the font more modern”, which changed the color. That was fixed afterwards, and then 10 of 10 were sensible.

“Sensible” means that a rule written for each wish was met, for example that “burgundy serif” gives a burgundy color and a serif font. It does not measure taste. Only the first of the three suggestions was counted.

| Wish | Main choices | Valid | Sensible |
| --- | --- | --- | --- |
| modern, blue, for an IT job | modern, blue, DM Sans, 1, airy | yes | yes |
| classic black and white for a law firm | academic, black, Source Serif 4, 1, balanced | yes | yes |
| creative and colorful, I am a graphic designer | creative, orange, Outfit, 2, balanced | yes | yes |
| minimalist, lots of white space | minimalist, black, Playfair Display, 1, airy | yes | yes |
| elegant serif style with burgundy | elegant, burgundy, Lora, 1, balanced | yes | yes |
| two columns with a green sidebar | sidebar, green, Outfit, 2, balanced | yes | yes |
| timeline layout in purple | timeline, purple, Playfair Display, 1, balanced | yes | yes |
| compact and technical, code font for headings | technical, dark blue, JetBrains Mono, 1, tight | yes | yes |
| serious look for a finance director | academic, black, Source Serif 4, 1, balanced | yes | yes |
| friendly and warm, I am a preschool teacher | creative, orange, Playfair Display, 2, balanced | yes | yes |
| one simple column, no decoration | simple, orange, Outfit, 1, tight | yes | yes |
| less color | black | yes | yes |
| make it fit one page | tight | yes | yes |
| modern och blå, jag söker jobb som systemutvecklare | modern, blue, DM Sans, 1, tight | yes | yes |
| klassisk och svartvit för en juriststudent | academic, black, Source Serif 4, 1, balanced | yes | yes |
| kreativ med två kolumner, jag är UX-designer | creative, orange, Outfit, 2, balanced | yes | yes |
| akademisk och luftig | academic, gray, Playfair Display, 1, airy | yes | yes |
| enkel och stilren i grönt | minimalist, green, Playfair Display, 1, tight | yes | yes |
| varm och personlig, jag jobbar på café | creative, orange, Playfair Display, 1, balanced | yes | yes |
| seriös för ett jobb på bank, mörkblå | academic, dark blue, Work Sans, 1, tight | yes | yes |
| elegant tidningskänsla | editorial, black, EB Garamond, 1, balanced | yes | yes |
| turkos sidospalt och modernt typsnitt | sidebar, turquoise, Outfit, 2, balanced | yes | yes |
| mindre färg | gray | yes | yes |
| byt till ett typsnitt med serifer | Lora | yes | yes |
| mer luft mellan raderna | airy | yes | yes |

New wishes, first run:

| Wish | Main choices | Valid | Sensible |
| --- | --- | --- | --- |
| professional look for a nurse, light and calm | academic, blue, Work Sans, 1, balanced | yes | yes |
| bold newspaper style in red | editorial, red, Playfair Display, 1, tight | yes | yes |
| I am an architect and want something clean | minimalist, gray, DM Sans, 1, tight | yes | yes |
| fun and pink for a hairdresser | creative, pink, Playfair Display, 2, balanced | yes | yes |
| make the font more modern | blue | yes | **no** |
| stilren i svart för en advokat | academic, black, Source Serif 4, 1, balanced | yes | yes |
| glad och färgstark, jag är barnskötare | creative, orange, Outfit, 2, balanced | yes | yes |
| teknisk och kompakt för en elektriker | technical, orange, Work Sans, 1, tight | yes | yes |
| professionell med brun ton | editorial, brown, Playfair Display, 1, tight | yes | yes |
| gör den lila | purple | yes | yes |

## Known limits

- The short reason can be a little wrong or clumsy.
- Suggestions two and three are more random than the first one.
- For small changes there are sometimes fewer than three different designs. The agent then says so.
- Only one graphics card has been tested. Slower ones take longer.

Run the tests yourself with `npm run test:model` after `npm run build`. It needs a graphics card and downloads the model once.
