# Shelter Your Agents

Watch your AI coding agents live in an underground vault, in the style of Fallout Shelter.

![The vault, with agents at work in different rooms](docs/vault.jpg)

Every dweller is a real Claude, Codex or Gemini session on your computer. They walk to the room that matches what they are doing, ride the lift between floors, and nap when they have nothing to do.

## Set it up

1. Install [Node.js](https://nodejs.org) 22.13 or newer.
2. Get the code. Either press **Code > Download ZIP** at the top of this page and unpack it, or run:

   ```
   git clone https://github.com/kierandevv/ShelterYourAgents.git
   ```

3. Open a terminal in the `ShelterYourAgents` folder and start it:

   ```
   npm start
   ```

4. Open **http://localhost:4111**

That's it: no other installs, no account and no keys. Your agents from the last 7 days show up by themselves. Press `Ctrl+C` in the terminal to stop.

No agents yet? See a full vault with made-up ones at http://localhost:4111/?demo

It is built and tested on Windows. Mac and Linux have not been tried.

## Look around

Drag to move and scroll to zoom. Click a dweller to see its model, project, plan and recent activity, or click a room to see who is in it.

| Button | What it shows |
| --- | --- |
| **Agents** | Everyone, grouped by who needs you, who is working and who is resting. You can search. |
| **Today** | What each agent did since midnight: time worked, files edited, commands run |
| **Log** | Everything that happens, as it happens |
| **Rooms** | What each room means |
| **Alerts** | Turn on a notification or a sound for when an agent needs you or finishes. The page must stay open. |
| **Phone** | Turn on phone access |

### Who is who

| Suit | Agent |
| --- | --- |
| Orange | Claude Code, in the terminal or the desktop app |
| White | Codex, in the terminal or the desktop app |
| Blue | Gemini inside Google Antigravity. The separate Gemini CLI does not work yet. |

A hard hat means a helper that was started by another agent.

### The rooms

| Room | What the agent is doing |
| --- | --- |
| Overseer's office | Waiting for you: a question, a plan or a permission |
| Think tank | Thinking |
| Code workshop | Writing or changing files |
| Mission control | Planning, using connected tools or handing out work |
| Archives | Reading and searching files |
| Radio room | Searching the web or using a browser |
| Testing chamber | Running tests and checks |
| Command reactor | Running commands |
| Cafe and quarters | Taking a break; asleep after 30 minutes |

## On your phone

<p>
  <img src="docs/phone.jpg" width="260" alt="The whole vault on a phone">
  <img src="docs/phone-room.jpg" width="260" alt="Zoomed in on a few rooms on a phone">
</p>

1. Connect your phone to the same Wi-Fi as your computer.
2. Press **Phone** in the vault on your computer and turn on phone access. If Windows asks, allow Node.js on private networks.
3. Scan the code with your phone.

Drag to move and pinch to zoom. A phone can only look, never change anything. Access turns off when you close the vault, and you get a new code each time.

## Privacy

- Everything stays on your computer. The vault only reads the session files your agents already keep (`~/.claude`, `~/.codex` and `~/.gemini/antigravity`), and never changes them.
- Only your computer can open the page, unless you turn on phone access. That connection is not encrypted, so use it on Wi-Fi you trust.
- Common kinds of passwords and keys are hidden, but prompts and commands are shown as they are. Check before you share a screenshot.

## If something goes wrong

- **"Port 4111 is taken"**: the vault is probably already running in another terminal. Open http://localhost:4111, or stop the other one first.
- **The vault is empty**: it only shows sessions from the last 7 days. Start an agent and it will walk in.
- **The phone cannot connect**: check that both are on the same Wi-Fi. If you use a VPN, set `PHONE_HOST` as shown below.

## Settings

All optional. Set them as environment variables before `npm start`.

| Setting | What it does |
| --- | --- |
| `PORT` | Use another port instead of 4111 |
| `VAULT_DAYS` | How many days back to look for sessions (normally 7) |
| `PHONE_HOST` | Your computer's Wi-Fi address, if a VPN makes the phone link use the wrong one |

For example, in PowerShell: `$env:PORT = 5000; npm start`

<details>
<summary><b>For developers: how it fits together</b></summary>

The server is plain Node.js and the page is plain JavaScript, with nothing to build. `npm test` runs the tests.

- `server/sources/`: one reader per agent. To add another agent, write a class with `discover(since)`, `poll(now)` and `items`, and list it in `server/vault.js`.
- `server/classify.js`: decides which room an action belongs to.
- `server/recap.js`: adds up what each agent did today.
- `server/phone.js`: the link for a phone, with its secret code.
- `public/js/`: the vault. Rooms are 3D models built in code, and the characters are flat 2D sprites that walk around inside them.
  - `rooms.js`: where rooms are, what they mean and where people can stand.
  - `interiors.js`, `outside.js`: the 3D models. `build.js` and `props.js` have the building blocks, `sky.js` the time of day, `atlas.js` the textures and live screens.
  - `bake.js`: works out each room's lighting once, when the page loads, on several processor cores (`light.js` has the sums).
  - `still.js`: keeps a picture of everything that stands still, so only people and moving parts are drawn each frame. `painter.js` draws the people beside the page.
  - `crew.js`: who goes to which room and how they walk there. `dweller.js` draws them.
  - `stage.js`: camera, drawing and clicks. `labels.js` places the speech bubbles.
- `public/vendor/three/`: a copy of [three.js](https://threejs.org) 0.187.0.

</details>

## Licence

[MIT](LICENSE). three.js is also MIT, with [its own licence file](public/vendor/three/LICENSE).

This is a fan project, not connected to Bethesda. All artwork is original.
