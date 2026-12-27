# Miralume Canyon

[Play Miralume Canyon · 进入映光峡谷](https://miralume.mirthilo.com/)

A third-person walking game set in a cliffside town above a turquoise river. There are no timers or required objectives. Start at Lirio Terrace and take as long as you like.

![A traveler looking up the river from Lirio Terrace](./preview.jpg)

## Play offline

After running `npm ci` and `npm run build`, open **`dist/Miralume.html`** in a browser with WebGL 2 and hardware acceleration. You can copy this single file to another folder or computer. It includes the engine, textures, models, map and sound. The top-level `index.html` also opens that copy when the project is kept together.

Sound is on by default. If your browser blocks autoplay, click **Enable sound**, tap the canyon or press a movement key. The game remembers your mute setting, voice volume, five local finds, eight field notes, language and graphics when the browser allows it. Moving the HTML file, switching browsers or browsing privately can give you a fresh collection.

On iPad, if **Tap for sound** appears, tap it once. Dragging the joystick alone may leave sound locked. If the speaker stays crossed out, tap it to unmute. The game tries to resume automatically after an app switch. If needed, check Silent Mode and media volume in Control Center. If you hear the river but no voices, check **Voice volume** in the game menu.

## Conversations and language

The default **System** setting follows the preferred languages reported by the browser. The game uses the first supported language, English or Simplified Chinese, and falls back to English. The toolbar shows **EN** for English and **中** for Chinese. Click that button, press **L** or choose **Language** in the pause menu to switch. An explicit choice is saved until you select **System** again. Changing languages updates the map, signs, illustrated prints, controls, subtitles and voices. It keeps your current walk and collection.

Shopkeepers welcome you as you enter. Residents occasionally wave and greet you as you pass. These brief greetings leave you free to walk, follow a route or start a conversation. They have short subtitles and never count as a local find.

Approach a local or a shop counter and press **E**. Each of the six residents and five shopkeepers has two lines that alternate on repeat visits. Switch languages mid-conversation to hear the same line from the beginning in the other language. Use **Replay voice** to listen again, or set **Voice volume** to zero in the menu for subtitles with ambient sound.

## 映光峡谷

打开 [映光峡谷](https://miralume.mirthilo.com/)，游戏默认跟随系统语言。右上角的 **中** 或 **EN** 表示当前语言。点击它、按 **L** 或在菜单中选择语言，地图、招牌、装饰画、字幕和配音会一起切换。切换语言时，行程和已收集的特产都会保留。选择 **跟随系统** 可恢复自动选择。

走进店铺，店主会主动招呼你。路上偶遇的居民也会不时挥手问好。你可以边听边走，也可以停下来按 **E** 交谈。

声音默认开启，游戏会记住你的静音设置。如果浏览器限制自动播放，请点击「开启声音」或「轻点开启声音」。在 iPad 上只拖动摇杆可能无法开启声音。如果扬声器图标仍显示静音，点一下即可取消静音。若只能听到水声，请在游戏菜单中调高**对白音量**。

用 **W A S D** 移动，或右键点击步道自动行走。按一下 **Shift** 开始奔跑，再按一下恢复原速。乘船时按住 **Shift** 加速，松开恢复船速。点击画面后移动鼠标即可环视，再次点击或按 **Esc** 显示光标，也可以直接拖动环视。按 **M** 打开地图，选择地点即可自动步行前往。走近居民或店铺柜台，按 **E** 互动。再次交谈可以听到另一句对白。点击对话框中的语言按钮可切换同一句对白的配音。按 **Esc** 打开菜单，将 **对白音量** 调到零，就能只听到峡谷里的环境声。

也可以使用手柄或 Steam Deck。左摇杆移动，右摇杆环视，按住 **R2** 奔跑，按 **A** 互动，按 **B** 返回，按 **Y** 打开地图，按 **X** 进入拍照模式。在菜单和地图中，用方向键或左摇杆选择，按 **A** 确定。

点击右上角菜单旁的四角图标，或按 **F** 进入或退出全屏。部分浏览器会限制全屏显示。

从百合露台沿西岸登上兰花石阶，在日晖桥西端背对桥面，走进石阶和花架之间的「日晖隧道」。下到听瀑桥，过桥后沿对岸的云间隧道上行，直接进入云间茶室二楼。面向河谷时，右手边的折返楼梯通往一楼柜台。全程都能反向走。也可以按 **M**，依次选择「日晖隧道」「听瀑桥」「云间茶室二楼」「云间茶室」。

### 水下与山顶

| 镜波拱廊 · Riverglass Arcade | 彩带云桥 · Ribbon Skybridge |
| --- | --- |
| ![玻璃拱顶上方的鱼群](./previews/riverglass.jpg) | ![从吊桥眺望西岸风车](./previews/skybridge.jpg) |

在百合露台向西转，书店和咖啡馆之间的蓝绿招牌下就是**镜波拱廊**。沿石阶往下走，到玻璃廊道的十字厅，向南是**水母幽湾**，向北是海龟常出没的**澄海穹顶**。继续向东穿过拱廊，可以从面包房旁回到街上。

在水母幽湾西边或澄海穹顶东边的长椅坐一会儿，看看小蟹会怎么回应你。

登山道从西岸栖云台和东岸云间茶室旁的露台出发。西岸的**风车花丘**可以启动风车，进石磨坊看齿轮带动磨盘。过**彩带云桥**后，在东岸的**铜镜星台**用黄铜望远镜寻找星群，或进穹顶星仪室加速行星仪。

按 **M** 选择地图上的地点、自然手记条目或底部的房间按钮，角色会沿步道前往。导航条显示剩余路程。点小人、按 **R** 或按下手柄左摇杆，可以在散步和小跑之间切换。按 **Shift** 开启或关闭奔跑。走近观察点按 **E**，可收集八篇手记。观星时按 **R**、手柄 **X** 或点击「转动铜轮」切换海龟、风帆和飞燕三幅星图。手记和商店特产分开记录，全部景点从一开始就能去。

## A walk around the canyon

1. Follow the left bank past Café Lirio. Stop under a parasol or try the house coffee at the counter.
2. Climb the Orchid Steps to the upper terrace. Cloudrest Point overlooks the next bend in the river.
3. Walk across **Sunspire Bridge**. Turn around halfway for a view down the canyon, then visit Nube for jasmine tea.
4. Descend the Mistfall Steps past the falls. Visit Azul for ceramics and Casa Sol for a honey roll.
5. Cross Willow Bridge and follow the landing sign to the wooden steps. Take a river cruise or head back to Paper & Tide, the bookshop near the start.

For a longer walk to Nube, face away from Sunspire Bridge at its west end. Enter **Sunspire Passage** between the steps and the trellis. Follow the stairs down to **Cascade Bridge**, cross the river between the waterfalls and climb through the opposite passage into **Nube Upstairs**. Facing the river, turn right to find the switchback stairs down to the tea counter. You can follow the entire route in reverse.

### Below the river and above the falls

At Lirio Terrace, turn west and look for the turquoise arch between Paper & Tide and Café Lirio. Descend the Tide Steps to **Riverglass Arcade**. At the glass crossroads, turn south for **Jellyfish Grotto** or north to watch a turtle pass the **Seabed Dome**. Follow the main gallery east to come up beside Casa Sol.

Sit for a while on the west bench in Jellyfish Grotto or the east bench in the Seabed Dome. Watch how the little crabs respond.

From Cloudrest Point or the terrace beside Nube, take either ridge trail to the summit. Start the sails in **Windmill Meadow** and step inside the stone mill to see the gears turn. Cross **Ribbon Skybridge** to **Brass Star Deck**. Turn the telescope dial to find three imaginary star groups, then step through the arch into the orrery to spin the planets.

Open the map and choose a pin, a field note or one of the two rooms. Follow the path and interact at each observation point to collect eight field notes. You can visit in any order. The map tracks shop souvenirs separately. Residential balconies remain scenery. The boat follows a set course and returns to the landing.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Walk | **W A S D**, or right-click a spot on the path |
| Toggle running | Tap **Shift**. Tap again to return to your previous pace |
| Speed up the boat | Hold **Shift** |
| Look around | Click the view and move the mouse. Click again or press **Esc** to show the cursor. You can also drag, or use **← →** and **Page Up / Page Down** |
| Move forward or back | **↑ ↓** |
| Zoom | Scroll |
| Observe wildlife, operate an exhibit, talk, sit, board or leave the boat | **E** or click the prompt |
| Change the telescope view | **R** or **Turn the dial** while stargazing |
| Switch between English and 简体中文 | **L** |
| Open or close the canyon map | **M** |
| Walk to a landmark | Choose a pin or its name on the map |
| Toggle jogging for this walk | Click the running figure beside the distance or press **R** |
| Interrupt a guided walk | Start walking manually, press **Esc**, or click the cross |
| Photo mode | **P** to enter or leave, **Space** or **Save photo** to save a PNG |
| Enter or exit full screen | Click the four-corner icon beside the menu or press **F** |
| Toggle sound or hide the interface | **N** for sound, **H** for the interface |
| Close a panel or pause | **Esc** |

On a touch screen, use the lower-left stick to walk and the running figure to toggle speed. Drag anywhere on the view to look, pinch to zoom and tap the action prompts. Tap the four-corner icon in the upper right to switch between full screen and windowed play where your browser allows it.

### Controller

Connect a controller, or use the built-in controls of a handheld such as Steam Deck, and press any button. The on-screen prompts follow the last device you used. Browsers report a controller only after its first button press.

| Action | Controller |
| --- | --- |
| Walk, with the tilt setting the pace | Left stick |
| Look around | Right stick |
| Run or speed up the boat | Hold **R2** (RT) or **R1** (RB), or click the left stick to keep running until you stop |
| Zoom | D-pad **↑ ↓** |
| Observe, talk, sit, board or confirm | **A** |
| Turn the telescope dial while stargazing | **X** |
| Toggle jogging during a guided walk | Click the left stick |
| Go back, stand up or stop a guided walk | **B** |
| Open or close the map | **Y** or **View** |
| Enter photo mode, then change the lighting | **X** |
| Save a photo | **A** in photo mode |
| Hide or show the interface | Click the right stick |
| Open or close the menu | **Menu** |

In the menu and on the map, move with the D-pad or left stick and choose with **A**. Press left or right to adjust the voice volume. In Steam Input, use a **Gamepad** layout.

The menu lets you switch among Sunlit, Golden hour and Twilight, choose a graphics preset, or return to the starting terrace. Try Light if the frame rate drops. Photo mode hides the traveler and lets you adjust the lens and lighting.

## Development

The project uses TypeScript, Three.js, custom GLSL and esbuild. For source changes, use Node.js 24 or newer.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked dependencies |
| `npm run dev` | Serve the source build at [localhost](http://127.0.0.1:5173/) and refresh the browser to see edits |
| `npm run check` | Check the TypeScript sources |
| `npm test` | Check controller input, greetings, language selection, routes, surfaces, seats, clearances, cameras and voice assets |
| `npm run build` | Regenerate both the standalone game and Cloudflare Pages files |
| `npm run build:web` | Generate only the versioned web directory |
| `npm run playtest` | Run the packaged game in installed Chrome with Playwright, then again with a simulated controller |

For the other browser engines, install the corresponding Playwright browsers and set `BROWSER_ENGINE=webkit` or `BROWSER_ENGINE=firefox` when running the playtest. Set `MIRALUME_SCREENSHOTS` to an output directory to save the checkpoints. The tests use the `?inspect` query to advance an isolated simulation and check the offline build for errors and external requests.

The map, movement, elevation, collision and route planner share coordinates in `src/layout.ts`, `src/circuit.ts` and `src/trails.ts`. Town streets, the upper tea room, the underwater walk and the summit paths each have a separate walking layer. Overlapping paths connect only at marked thresholds. Positive x points east and positive s points upriver along negative z. The rendering passes live in `src/render.ts` and `src/shaders/`. The browser generates the foliage, shop illustrations and ambient audio at runtime.

### Web builds and Cloudflare Pages

The final line of `npm run build:web` gives the release directory under `dist/web/`. Each release contains its own HTML, hashed assets, licenses, 404 page and CDN headers. The HTML revalidates on every visit and the immutable assets can be cached for a year. The browser requests voice clips on demand. Only the fallback audio decoder needs WebAssembly.

To preview a fresh web build, run the following in the project directory.

```sh
RELEASE=$(npm run --silent build:web | tail -1)
PORT=4197 npm run preview -- "$RELEASE"
```

In a second terminal, use `MIRALUME_PLAY_URL=http://127.0.0.1:4197/ npm run playtest` for the web version. The playtest uses a clean browser profile and checks for unexpected external requests.

The Pages project uses direct uploads. In the shell with `RELEASE` set, verify the Wrangler account with `wrangler whoami` and publish the tested directory with `wrangler pages deploy "$RELEASE" --project-name miralume --branch main`. Local environment files, development dependencies, preview videos and the standalone HTML stay out of the upload.

### Updating dialogue and lettering

Each of the eleven speakers has a greeting and two conversations per language, for 66 recordings in total. Playing, building and testing require no Fish Audio account or API key.

- Edit the performance scripts in `src/dialogue.ts`. Bracketed performance directions go to Fish Audio and are omitted from subtitles. Voice references are in `scripts/voices.mjs`.
- `npm run voices -- --check` checks the cached recordings without making API requests.
- To record missing or changed lines, install FFmpeg and set `FISH_AUDIO_API_KEY` in the local, ignored `.env` file or the shell. Run `npm run voices`. To request a new performance of a specific line, use its filename without the extension, such as `npm run voices -- zh-lirio`. These commands can use Fish Audio credits.
- For new Chinese characters, install Python's `fonttools` and `brotli` packages and run `python3 scripts/subset-font.py /path/to/NotoSerifSC.ttf` with the [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC) variable font.
- Run `npm test` and `npm run build` after updating the assets.

## License

The source code is available under the [MIT License](./LICENSE). Third-party textures, fonts and libraries keep their own licenses. See the [asset credits](./assets/CREDITS.md) for the textures, font and audio decoder. The voice recordings were generated with Fish Audio and are not covered by the MIT License. Check [Fish Audio's terms](https://fish.audio/) before reusing them.

The standalone file includes the Three.js, font and audio decoder licenses and the asset credits.
