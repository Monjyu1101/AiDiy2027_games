# ドッグファイターの画像素材

[作品紹介](../README.md)　·　[開発ガイド](./development.md)　·　[出典と同梱ソフトウェア](../NOTICE.md)

空と雲、植生、岩肌、タイトル画に、画像生成ツールで制作した素材を使っています。機体、海、地形、建物、計器、エフェクトはプログラムで構成し、3D 描画時に太陽光や雲の配置、天候による色の変化を加えます。

## 使用箇所

| ファイル | 用途 |
| --- | --- |
| [assets/images/title.png](../assets/images/title.png) | タイトル画 |
| [assets/images/cumulus.png](../assets/images/cumulus.png) | 積雲 |
| [assets/images/blue.png](../assets/images/blue.png) | 晴天の空 |
| [assets/images/amber.png](../assets/images/amber.png) | 夕空 |
| [assets/images/squall.png](../assets/images/squall.png) | 嵐の空 |
| [assets/images/dawn.png](../assets/images/dawn.png) | 夜明けの空 |
| [assets/images/grove.png](../assets/images/grove.png) | 樹林のテクスチャー |
| [assets/images/crag.png](../assets/images/crag.png) | 岩肌のテクスチャー |

## 制作時の指定

以下は制作時のプロンプトです。実行に必要な画像は `assets/images/` に収録済みで、プレイやビルドのために再生成する必要はありません。

### title.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Asset type: full-bleed title screen key art for an original Japanese console air combat game. Generate a very wide 16:9 landscape cinematic image, 2560 x 1440. Pure artwork without type.
An absolutely striking close air-to-air photograph of one fictional high performance twin-tail, twin-engine interceptor jet carving a turn above a turquoise archipelago and towering sunlit cumulus, captured with the speed, bank angle and beautifully clear fine detail of premium aviation photography. Hero plane's whole silhouette fits in the right two thirds of the image, centered on 70% width, 47% height, nose pointed diagonally lower LEFT toward the viewer in dramatic three-quarter front top view, slightly foreshortened. Its metallic pointed nose cone stops at 40% width. Its tails and tips stay inside the image. It is banking steeply so we see the top surface of the graceful swept angular wings, broad blended fuselage, twin canted fins, faceted side air intakes, single long amber tinted reflective canopy, small helmeted pilot inside. Beautifully detailed cool pearl gray panels, midnight navy spine and navy tail fins with distinctive bright vermilion-orange diagonal stripes across both wings and tail tips. Engineered, plausible jet, subtle weathering and stencil details, no text, no flags or recognizable insignia. Elegant thin curving wingtip condensation streaks dissolve behind the jet into the upper right, a much smaller distant wingman silhouetted high at right. Sunlight from high right glints gold on the canopy and rim of the aircraft, cool sky fill. Deep cobalt blue high-altitude sky, soft cloud shadows on distant green volcanic islands in jewel blue sea, tilted horizon. Keep LEFT THIRD visually quiet and darker blue sky with haze and ocean in shadow as negative space for a menu to be added later. No harsh division, no gradient to black. Luminous, exhilarating, authentic. Avoid lettering, logos, overlays, frames, HUD, lens grime, explosions, cartoons, lens distortion and sci-fi elements.
```

</details>

### cumulus.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: stylized-concept. Background extraction game texture. A high resolution texture atlas with exactly FOUR separate photographs of very realistic cumulus clouds, each isolated floating cloud with genuine transparency around it. Transparent background. Arrange in an invisible regular 2 x 2 grid, one cloud centered in each quadrant, no overlap, clear transparent margin at all edges and a clear transparent gutter down the middle both directions. Landscape aspect ratio. Each entire cloud in the frame seen from the side at altitude, THREE TIMES as wide as high. Top left: massive majestic towering cumulus on a wider fluffy base. Top right: medium windswept wide cumulus horizontal cloud bank with fraying edges. Bottom left: irregular medium cloud with several tall turrets on the right. Bottom right: low flat loose small fluffy cumulus cloud cluster with translucent wisps. Breathtaking realistic atmospheric lighting, rich three-dimensional sculpted volumes, intricate soft organic details all scales. Brilliant snow-white sunlit tops, pale bluish silver shadow tones, medium steel blue gray shadow undersides, sun from upper right, diffuse, no sharp outlines. Soft natural partially transparent edges. No sky, scenery, ground, sun, water, aircraft, icons, frames, shadows on background, lettering or labels.
```

</details>

### blue.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: photorealistic-natural. Very wide landscape panorama texture of open blue sky, 3:1 aspect, 3072 x 1024. Camera level on an aircraft at 1700m altitude over a tropical ocean. Exquisitely detailed realistic shot with a full cloudscape: vast gradient from deep cobalt blue zenith sky with a few fine high feathered streaks of translucent cirrus down to very pale ice blue at a DEAD LEVEL horizon 82 percent from top. Lower quarter of image along the horizon has a distant row of brilliant realistic white cumulus cloud banks with soft detailed cool blue gray undersides, intermittent gaps, varying in height, tallest one reaches 46 percent from top, smaller wisps at 65 percent. Tiny strip of hazy blue ocean along bottom. Top half is mostly clear negative space of deep blue. Atmosphere clear and luminous, sun off frame, light from above, no individual hotspot, shading consistent across image, left and right edges have matching open sky for use as seamless horizontal tile. No clouds cut off at left or right edge, no sun disk, no lens flare, no aircraft, islands, land, no objects, no text, borders or UI. For a distant video game skybox.
```

</details>

### amber.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: photorealistic-natural. Skybox texture for a video game. Very wide horizontal panorama 3:1 aspect 3072 x 1024 of a luminous orange and amber sunset sky above a calm open ocean from a camera at 1700m altitude. DEAD LEVEL far distant horizon at 90 percent of image height, only a very thin strip of ocean at bottom. The panorama looks away from the sun at sunset. No visible sun itself. Top deep indigo blue fading through cornflower blue into peach, apricot and fiery golden orange by the horizon. Glorious widescreen meteorological photograph with dramatic streaks of delicate windblown cirrus painted by golden light, and smaller banks of towering scattered cumulus in the bottom third just above horizon with exquisitely bright orange lit sides and deep dusky mauve shadow undersides. Varied cloud shapes and sizes with blue evening sky in between. Striking, exquisite and vivid but natural. Both left and right edges should match in lighting and color for tiling. No bright central hotspot, no airplane, no land, stars, sun disk, solar reflections, moon, islands, ships, text, HUD, watermarks or borders.
```

</details>

### squall.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: photorealistic-natural. A skybox texture for a video game. Very wide horizontal panorama 3:1 aspect 3072 x 1024 of the edge of a summer thunderstorm breaking over a calm open sea from airplane altitude at 1700 meters. DEAD LEVEL straight far horizon at 91 percent of frame height. Almost all sky, tiny strip of hazy sea at bottom. Cinematic, beautiful dramatic realistic photograph. Immense slate and smoky dark indigo storm cloud ceiling high above with undulating soft organic detail and brilliant silver linings, hanging virga in distance. Two striking breaks in the cloud deck reveal glimpses of bright azure blue and diffused bright pale gold almost white sunlight streaming through shafts, shining on intricate enormous distant cumulus cloud banks, misty atmospheric depth. Varied, powerful, rich chiaroscuro, atmospheric perspective, breathtakingly luminous strip along horizon. Left and right edges must match in brightness and color for tiling. No lightning bolts, no objects, no sun disk, no warm sunset, no land, no islands, no plane, no ship, no rain on lens, no text, UI or frames.
```

</details>

### dawn.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: photorealistic-natural. A 3:1 wide landscape panorama 3072 x 1024, realistic aerial photography for skybox in a video game. Looking towards open sea from a mountain at 1800m altitude during an exquisite luminous early morning. DEAD LEVEL straight horizon at 92% from top, a thin sliver of calm pale blue distant ocean only. Vast mostly clear gradient sky from deep pure sapphire through vivid light cyan to pale cream yellow near the horizon with a tint of rosy pink. Extraordinary luminous strands of soft pink and peach cirrus clouds and scattered altocumulus ripples catching the morning light across the blue, some smaller distant piles of billowing soft white and lavender pink cumulus cloud resting just above far horizon, sun off frame, shafts of bright golden light coming from the right, mood hopeful, exhilarating, serene and breathtaking. Top strip of sky deep blue. Left and right edges similar for tiling. No visible sun, no land, aircraft, boats, objects, mountains, text, watermark, borders or framing.
```

</details>

### grove.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: photorealistic-natural. Square 1536x1536 seamless repeatable video game ground albedo texture, orthographic satellite photograph, looking vertically straight down from a drone onto an exceptionally detailed, continuous mixed evergreen broadleaf forest canopy covering hilly islands in summer in Japan. The width covers 520 meters. Many hundreds of trees, each tiny tree crown naturally distinct, a mixture of deep cool green firs, warm yellow-green foliage, darker moss and a few smaller lighter patches of meadow. Lovely lush variation in scale and botanical detail. Some fine gaps in the canopy with ground level ambient occlusion, subtle soft sun lighting, even illumination, no directional gradient. Entire image is woodland from edge to edge. No shadows of clouds or large mountain features. Absolutely NO sky, horizon, roads, structures, paths, human objects, rivers, border, lettering, or watermark. Tileable on all four edges.
```

</details>

### crag.png

<details>
<summary>生成時の指定を読む（英語）</summary>

```text
Use case: photorealistic-natural. A square seamless terrain diffuse texture for a 3D flight game. Perfectly perpendicular orthographic view down onto the side of a steep jagged mountain slope. Weathered gray and brown volcanic granite fractured bedrock of a massively craggy Japanese alpine mountain, very detailed with loose scree, sharp fissures, complex smaller erosion patterns. Natural irregular rock strata with a few subtle lichen stains, ridges and crevices running down hill from the top towards the bottom. Aerial view from far above, this area covers 600 meters across. Even neutral lighting, no directional gradient or large shadows. Perfectly tileable on all four sides. Absolutely no trees, green vegetation, snow, horizon, sky, water, subjects, text or lines at the border. Only a continuous seamlessly repeating stone cliff texture.
```

</details>
