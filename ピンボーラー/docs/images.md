# ピンボーラーの画像素材

[作品紹介](../README.md)　·　[開発ガイド](./development.md)　·　[出典と同梱ソフトウェア](../NOTICE.md)

画像生成ツール image_gen で制作した図案を使っています。アイコン、文字と計器、盤面の印刷線、立体物はプログラムで描画します。

## 使用箇所

| パス | 役割 |
| --- | --- |
| [assets/images/title.png](../assets/images/title.png) | メインメニュー |
| [assets/images/playfield.png](../assets/images/playfield.png) | 台の印刷面 |
| [assets/images/space.png](../assets/images/space.png) | 周囲の宇宙 |
| [assets/images/crest.png](../assets/images/crest.png) | バックグラス |

## 制作時の指定

以下は制作時のプロンプトです。実行に必要な画像は `assets/images/` に収録済みで、プレイやビルドのために再生成する必要はありません。

### title.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: illustration-story
Asset type: Full bleed 16:9 WIDESCREEN title background artwork for an original action arcade game about riding a silver pinball. Text and menus will be added separately. An illustration ONLY.
Primary request: A single massive sleek eastern space dragon of cobalt blue and glacier-white armor, gold swept back horns, blazing amber slit eye, long orange whiskers and a mane of cyan energy dives fiercely from upper right toward a fast sparkling CHROME pinball on the right half of the frame. The pinball is a perfectly round polished MIRROR SILVER STEEL SPHERE, flying toward camera in lower right of center, reflecting electric rails, with an incandescent orange comet trail curling up behind it. The dragon almost catches the ball with its claws. You can feel the incredible speed.
Composition: keep the LEFT 44 percent of the picture very dark indigo open space, a few stars and faint speed streaks, enough quiet empty area to add a large logo and menu. The dragon's face, mouth with sharp fangs, sweeping horns, claw and chrome ball are ALL IN THE RIGHT 56 percent. Put chrome ball around (64% across, 68% down) diameter 23% of image height. Head near (77% across, 34% down). Background of arcing orbital tracks, tiny flaring sparks, distant blue planet horizon in far right edge. Opulent hand-painted Japanese arcade cabinet side art, dynamic manga foreshortening, strong intentional chunky black ink contours, sharp angular graphic shapes, bright specular highlights, airbrushed cel shading, polished detailed screen print. Rich black, bright cobalt and electric cyan, accented with vivid flame orange, warm white and gold. Strong silhouette, high contrast, thrilling kinetic graphic composition.
No text, no letters, no typography, no numbers, no logo, no border, no interface, no game screen, no people, no dice, no other balls or marbles. Landscape 1792x1024.
```

</details>

### playfield.png

参照画像は [title.png](../assets/images/title.png) です。

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: illustration-story
Asset type: Original flat print illustration on the floor of a pinball table. Portrait 1:2 vertical image. This is ONLY the printed graphic underneath all the game equipment.
Input image: the provided picture is a design reference for the dragon character and illustration technique. Make a completely new view of the same dragon.
Primary request: a richly gilded Japanese electric blue eastern dragon with white plated belly, gold antler-like horns, narrow orange eyes, long golden whiskers and swept cyan flame mane coils around a ring of fire seen straight on. The striking snarling dragon's detailed head in 3/4 view facing left is the main focal point in the middle LOWER half of the image, centered at 60 percent down and 50 percent across, no bigger than 55% of the width. A crisp golden circular ring frames the head like an emblem, diameter 65% of width. From there its long scaly serpentine body winds into the upper background in an S shape. Japanese cosmic blue wave crests like ribbons, dark indigo stars, fine sweeping copper arcs, wisps of cyan flame curling at the sides. Near the bottom everything fades to midnight blue. Entirely flat illustration on midnight navy, delicately detailed like vintage silkscreen arcade cabinet art. Deep cobalt blue, midnight indigo dominant, touches of fiery gold, electric blue and white highlights. Distinct bright accents against rich dark shadows. Bold confident black contours, painterly cel shading like the reference image. Balanced and iconic. Print ready portrait 1024x2048.
Constraints: full bleed artwork from edge to edge. NO BALL. No text, kanji, typographic elements, lettering, HUDs, frames, numbers, pinball machine, table, bumpers, metal rails, border or other objects. No extra head.
```

</details>

### space.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept
Asset type: 2:1 wraparound equirectangular space sky texture for a 3D arcade pinball game.
Primary request: An enormous cinematic vista of OUTER SPACE in breathtaking painterly Japanese science fiction art. Dark inky indigo-black sky, clouds of subtle midnight blue and purple gas nebulae, wispy Milky Way ribbons, crisp pinpoint stars of varying brightness. Slightly left of center at the vertical horizon, the enormous curved bright blue rim of a distant shadowed ocean planet with white cloud patterns on a sliver of daylight and tiny warm clusters of city lights on the night side. Tiny blue-white sun peeking from behind, restrained bloom. Far across on the right at 75 percent width, a small copper colored ringed moon and sparse fine gold stellar dust. Leave nearly all of the upper and lower areas deep midnight speckled star fields. The bottom half of the frame should be especially dark, luxurious violet star mist in a vast dark void. Rich depth in shadows, ultramarine and electric blue light. A scene of pure deep space, bold yet restful, painterly astronomical anime background. Wide 2048x1024 equirectangular skybox, full bleed. Keep left and right edges dark and nearly empty so they meet when wrapped on a sphere. No space ships, no structures, no abstract foreground, no frames, no light rays or speed lines, no people, no text, no UI.
```

</details>

### crest.png

参照画像は [title.png](../assets/images/title.png) です。

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: illustration-story
Asset type: Isolated symmetrical dragon crest for the illuminated backglass of an original 3D pinball machine, TRANSPARENT background.
Input image: use the design and palette of the dragon in this illustration as reference.
Primary request: Create a single iconically powerful new illustration of just the HEAD of the same dragon, exact symmetrical FRONT view, facing the viewer, in the style of a spectacular Japanese arcade game marquee. Wide horizontal silhouette, full head including horns and whiskers entirely in frame. Two luminous amber eyes under a ferocious angular white brow. Cobalt blue scales on the forehead and cheeks, flaring cyan blue lightning-like flame mane, gleaming white snout, gold crown horns swept up and outward, long orange whiskers curving wide to the sides. Roaring mouth, bright white fangs framing a deep dark opening. Warm gold line accents. Bold clean ink contours and luminous high-contrast painted cel shading. Very legible from a distance.
Composition: Centered roaring dragon head only. Broad crown with short horns, sweeping whiskers, extremely wide spread of mane on both sides. Landscape format 3:2. Keep everything including the tips INSIDE the image with a small margin. A precisely cut out silhouette, transparent all around the dragon. No text, no ball, no body, no border, no emblem or badge shape behind, no other objects or backdrop.
```

</details>
