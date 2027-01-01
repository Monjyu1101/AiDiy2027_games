# アンダーファンタジーの背景画とキャラクターデザイン

[作品紹介](../README.md)　·　[開発ガイド](./development.md)　·　[出典と同梱ソフトウェア](../NOTICE.md)

画像生成ツール image_gen で、タイトル、4地域の遠景、モナ、エンディングのイラストを制作しました。手前の植物や足場、ルウ、ピコ、魔物、金貨などは、ゲーム内で組み立てた立体モデルです。

## 使用箇所

| ファイル | 用途 |
| --- | --- |
| [assets/images/title.png](../assets/images/title.png) | タイトルと主人公のデザイン |
| [assets/images/dew.png](../assets/images/dew.png) | しずくの洞窟 |
| [assets/images/honey.png](../assets/images/honey.png) | はちみつ茸の森 |
| [assets/images/chime.png](../assets/images/chime.png) | 鈴鳴り水晶窟 |
| [assets/images/luna.png](../assets/images/luna.png) | 星降る地底宮 |
| [assets/images/mona.png](../assets/images/mona.png) | ４次元ショップのモナ |
| [assets/images/dawn.png](../assets/images/dawn.png) | エンディング |

## 制作時の指定

以下は制作時のプロンプトです。実行に必要な画像は `assets/images/` に収録済みで、プレイやビルドのために再生成する必要はありません。

### タイトルと主人公のデザイン

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Asset type: original Japanese side-scrolling game title screen, panoramic landscape 16:9, full bleed illustration with no text. Masterfully painted, an airy and bright PASTEL FANTASY inside a colossal enchanting crystal CAVERN, lush, comforting sense of adventure, very charming, soft luminous gouache and polished cel shaded 3D shapes like a storybook diorama, crisp elegant artistic detail. On the RIGHT THIRD, a single iconic small fantasy knight traveler standing heroically on a mint grassy stone ledge, looking to the LEFT into the wondrous cave, three-quarter view of front, whole body and feet visible, large enough to be the focus (height ~60% of canvas). Character design: round mint turquoise hood with a large soft point folding back and a small cream feather, gold star pin, inside it a smooth deep midnight blue face in shadow with only two glowing oval warm yellow eyes, no mouth, no skin; huge fluttering coral salmon scarf blowing right, teal coat with brass trim, chocolate boots and gloves. Slightly chibi, three heads tall. One hand holds up a glowing little gold lantern on a ring handle to the left. Other hand holds a very distinct shiny short silver sword pointing down to right. Golden diamond-shaped sparks drift from the lantern. Pink glowing mushroom clusters, peach blossoms and big translucent lavender crystals frame the right and bottom. Arching scalloped pastel lilac cave walls and pendant stalactites of opal fill the top. At center in the background waterfalls fall in ribbons through tiers of soft blue stone bridges, diminutive round posy cottages with tiny amber windows built into limestone, cerulean mist and vivid shafts of pearl sunlight, a luminous underground sea. A tiny pale pink winged star companion flits near the traveler. Crucial composition for placing typography later: ENTIRE LEFT 42% should be a quiet, very LIGHT sky blue and misty ivory cavern atmosphere with only subtle soft distant details, an illuminated spacious smooth gradient. Absolutely no lettering, logo, watermark, UI, border, or panels. Avoid black shadows, dull colors, night, realism, clutter or overly dark background.
```

</details>

### しずくの洞窟

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Asset type: 2.6:1 ultrawide horizontal panorama, distant background painting for an original Japanese 3D side-scrolling action game. Full bleed widescreen. Completely inside an immense, magical underground cave. An opalescent turquoise, sky-blue, mint and pearly lilac limestone grotto, magical shafts of soft cream light slant through the ceiling into glowing mist, long thin waterfalls tumble from high arched bridges through layers of hanging moss, sheer fluted curtains of translucent blue flowstone. Faraway little round white houses with conical teal roofs and tiny golden windows are set into moss-covered speleothems in a few spots midway up the picture, amid wispy pink and violet blossoms. Lovely prismatic crystal clusters. A tranquil pale turquoise underground lake fills the bottom quarter. Dreamy and inviting. Beautiful airy bright PASTEL FANTASY world painted in luminous gouache with softly faceted 3D forms like a handcrafted storybook diorama. Gentle atmospheric perspective in many layers, elegant details, color-rich soft highlights with a little soft shimmering dust. Very polished, great depth. The whole view is distant scenery seen side on, evenly distributed interest across the entire width, rhythm like a long unbroken frieze. The cavern ceiling with stalactites along the whole top edge is important. No sky, strictly subterranean. No ground, no ledge or floor in front, leave the nearest plane completely empty. No foreground frame or border. No characters, no creatures, no people, no action, no text anywhere, no UI elements or platforms. No dark vignette, no realism. The outer left and right edges of the scene will be mirrored at runtime so keep them simple and similar.
```

</details>

### はちみつ茸の森

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Asset type: 2.6:1 ultrawide horizontal panorama, distant background painting for an original Japanese 3D side-scrolling action game. Full bleed widescreen. Completely inside an immense, magical underground cave. A world of fairytale mushroom forests in a pastel apricot and lavender-pink grotto. Enormous parasol-shaped coral and raspberry toadstools with ivory dots, golden yellow gills, some so large there are little round amber cottage windows and balconies and small wooden bridges connecting the stems. A few twisting trunks support pools of honey glowing on tiered hills. Pink wisteria vines drip from dense tufts of moss caught on hanging stalactites. Pools of light in the depths shine in soft lemon yellow and pale peach, through shafts of sunlit rose mist punctuated with mint green and periwinkle edges. Dreamy, a magical confectionery color scheme. Beautiful airy bright PASTEL FANTASY world painted in luminous gouache with softly faceted 3D forms like a handcrafted storybook diorama. Gentle atmospheric perspective in many layers, elegant details, color-rich soft highlights with a little soft shimmering dust. Very polished, great depth. The whole view is distant scenery seen side on, evenly distributed interest across the entire width, rhythm like a long unbroken frieze. The cavern ceiling with stalactites along the whole top edge is important. No sky, strictly subterranean. No ground, no ledge or floor in front, leave the nearest plane completely empty. No foreground frame or border. No characters, no creatures, no people, no action, no text anywhere, no UI elements or platforms. No dark vignette, no realism. The outer left and right edges of the scene will be mirrored at runtime so keep them simple and similar.
```

</details>

### 鈴鳴り水晶窟

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Asset type: 2.6:1 ultrawide horizontal panorama, distant background painting for an original Japanese 3D side-scrolling action game. Full bleed widescreen. Completely inside an immense, magical underground cave. A vast cathedral of glistening amethyst and periwinkle quartz crystals. Polished facets and clear opal edges reflect pastel rainbows. Between these organ pipes of gently ringing crystals are elegant ancient arcades of pearl and pale gold, golden wind bells hanging on threads and harp-like ruins with flowing ribbons; crystals float serenely in luminous mist with scattered small golden orbs. A subterranean stream in the distance catches the light from shafts of warm peach glow from the violet ceiling. Pale lavender, hyacinth, opalescent ice-blue, mint, pale gold and hints of candy pink. Evoke a serene and gentle painted underground dreamscape. Beautiful airy bright PASTEL FANTASY world painted in luminous gouache with softly faceted 3D forms like a handcrafted storybook diorama. Gentle atmospheric perspective in many layers, elegant details, color-rich soft highlights with a little soft shimmering dust. Very polished, great depth. The whole view is distant scenery seen side on, evenly distributed interest across the entire width, rhythm like a long unbroken frieze. The cavern ceiling with stalactites along the whole top edge is important. No sky, strictly subterranean. No ground, no ledge or floor in front, leave the nearest plane completely empty. No foreground frame or border. No characters, no creatures, no people, no action, no text anywhere, no UI elements or platforms. No dark vignette, no realism. The outer left and right edges of the scene will be mirrored at runtime so keep them simple and similar.
```

</details>

### 星降る地底宮

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Asset type: 2.6:1 ultrawide horizontal panorama, distant background painting for an original Japanese 3D side-scrolling action game. Full bleed widescreen. Completely inside an immense, magical underground cave. Deepest cavern of the four. A magically star-lit vast underground city of white and gold, above a deep shimmering teal lake. A luminous grand fairy-tale moon palace with high conical periwinkle rooftops, crescent finials, spires, arches, aqueducts and stained glass, floating pearl islands, golden and opalescent brass armillary spheres with little shining stars in orbits. Constellations drawn in golden light on the majestic blue mineral walls, long iridescent stalactites hanging across the top. Twilight yet very pastel cobalt, cerulean, soft lilac and rose quartz. Warm peach-glowing windows and glowing waterfalls, merry gold reflections twinkling on the water. Hazy atmospheric distance. Beautiful airy bright PASTEL FANTASY world painted in luminous gouache with softly faceted 3D forms like a handcrafted storybook diorama. Gentle atmospheric perspective in many layers, elegant details, color-rich soft highlights with a little soft shimmering dust. Very polished, great depth. The whole view is distant scenery seen side on, evenly distributed interest across the entire width, rhythm like a long unbroken frieze. The cavern ceiling with stalactites along the whole top edge is important. No sky, strictly subterranean. No ground, no ledge or floor in front, leave the nearest plane completely empty. No foreground frame or border. No characters, no creatures, no people, no action, no text anywhere, no UI elements or platforms. No dark vignette, no realism. The outer left and right edges of the scene will be mirrored at runtime so keep them simple and similar.
```

</details>

### ４次元ショップのモナ

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: illustration-story. Asset type: portrait vertical 4:5 scene card, borderless painting for the traveling fourth-dimensional shop of a very polished, original Japanese 3D action adventure. Gorgeous bright PASTEL FANTASY, hand-painted soft colorful gouache, refined jewels, modelled like a 3D storybook diorama, warm and luminous, tactile painterly details. A single small absolutely adorable fluffy midnight-indigo cat shopkeeper smiles straight at the viewer from behind a gilded wooden counter. Mid-shot of the cat, its head and two paws on the counter large and centered. Cute cheeks, tiny pink nose, bright aqua eyes with golden starlights in them and expressive triangular ears. A tilted lavender mini beret with a big golden crescent and a mint feather, peach ribbon and small round spectacles, tiny elegant violet cape. The cat proudly presents a levitating magical gold wireframe tesseract, smaller cube inside a glowing hovering tilted cube, above one front paw to one side. Sparkling magical particles, shiny gold coins, a fancy glass flask with pink strawberry potion and a small winged shoe. Shelves of mysterious colorful bottles and books curve impossibly into an enchanting, glowing lilac and candy pink starry portal behind the merchant, opalescent glowing arc, turquoise rim light, honey colored paper lanterns. Friendly, sweet and full of wonder. Important: no words, no symbols for writing, no letters anywhere, no watermark, no interface, no frame. Full bleed image.
```

</details>

### エンディング

参照画像は [title.png](../assets/images/title.png) と [mona.png](../assets/images/mona.png) です。

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: illustration-story. New original image. Asset: a beautiful edge-to-edge widescreen 16:9 painting for the closing chapter of a colorful Japanese side scrolling action game. Image 1 is the character and art direction reference of the adventurer. Image 2 is the reference for the indigo cat, her crescent hat and spectacles. Show these same two original characters together in a NEW scene and new poses. Sunset celebration in a bright pastel underground magical village. The tiny knight in the light mint pointy hood with star and feather, coral scarf and two simple gold eyes in a shadow face, the cute cat shopkeeper Mona in her lilac beret and her cape, and a tiny glowing pink winged star, are resting on a flower-covered crystal ledge on the left side, smiling and watching a festival of flying lanterns illuminating a majestic underground cavern. The knight holds up one large gold lantern casting four colored trails of light into the sky beyond. Backlit wings of sparkling light, mint waterfalls and little lights in the town. Glowing yellow paper sky lanterns, misty peach, soft rose sky light reflected on the underground lake, pale purple crystalline stalactites high overhead, a flood of soft golden light. Dreamy and deeply moving, painterly, elegant detail, polished luminous fantasy storybook. The two main characters close and large in the LEFT HALF, the RIGHT 40 percent of the picture opens onto the distant magical vista, airy and bright, with generous space for text overlay later. Full bleed scene. No lettering, no logos, no text, no UI, no border.
```

</details>
