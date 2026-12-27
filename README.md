# Shelter Your Agents

A Fallout Shelter-style vault that shows what your AI coding agents are doing, live. Every dweller is a real session on your computer. They walk to the room that matches their current job, ride the lift between floors, and nap when idle.

## Run it

Needs [Node.js](https://nodejs.org) 22.13 or newer. There is nothing to install.

```
npm start
```

Then open http://localhost:4111. To see a full vault with made-up agents, open http://localhost:4111/?demo.

## See it on your phone

Press **Phone** in the vault on your computer, turn on phone access and scan the code. The phone must be on the same Wi-Fi. Windows may ask whether Node.js can use your network; allow it for private networks.

On a phone the rooms are stacked in one column: swipe up and down, or pinch to zoom.

Phone access is off until you turn it on, and off again when you turn it off or close the vault. Each time it gets a new code, and nobody gets in without it. A phone can only look. The connection is not encrypted, so use it on Wi-Fi you trust.

## Who lives here

| Suit | Agent | Where the activity comes from |
| --- | --- | --- |
| Orange | Claude (Claude Code, terminal or desktop) | `~/.claude` |
| White | Codex (terminal or desktop) | `~/.codex` |
| Blue | Gemini (inside Google Antigravity) | `~/.gemini/antigravity` |

A dweller in a hard hat is a helper started by another agent. The separate Gemini CLI is not supported yet.

## Rooms

| Room | Meaning |
| --- | --- |
| Overseer's office | Needs you: a question, a plan or a permission |
| Think tank | Thinking for more than a few seconds |
| Code workshop | Writing or changing files |
| Mission control | Planning, connected tools, handing out work |
| Archives | Reading and searching files |
| Radio room | Searching the web or using a browser |
| Testing chamber | Tests, checks and safety reviews |
| Command reactor | Running commands |
| Cafe and quarters | Idle; asleep after 30 minutes |

Click a dweller for its model, project, plan and recent activity. Click a room to see who is in it. Drag to move and scroll to zoom. The light outside follows your clock.

- **Agents**: everyone, grouped by Needs you, Working and Resting. Search by title, project, provider or current action.
- **Today**: what each agent did since midnight: how long it worked, turns finished, files edited, commands run and which projects it touched. Only time inside a turn counts, not the gaps between turns.
- **Alerts**: a desktop notification, a short sound, or both, when an agent needs you or finishes. Both are off until you turn them on, and the vault page must stay open. Notifications do not work on a phone, but sound can.

## Privacy

It only reads those folders, never writes to them, and sends nothing anywhere. The page is served to this computer only, unless you turn on phone access. Common kinds of passwords and keys are masked, but prompts and commands are shown as they are, so check before sharing a screenshot.

## Settings

- `PORT`: another port instead of 4111
- `PHONE_HOST`: this computer's Wi-Fi address, if a VPN makes the phone link use the wrong one
- `VAULT_DAYS`: how many days back to look for sessions (default 7)

## How it fits together

- `server/sources/`: one reader per agent. To add another agent, write a class with `discover(since)`, `poll(now)` and `items`, and list it in `server/vault.js`.
- `server/recap.js`: adds up what each agent did today.
- `server/phone.js`: the optional link for a phone, with its secret code.
- `server/classify.js`: decides which room an action belongs to.
- `public/js/`: the vault. Rooms are 3D models built in code, and the characters are flat 2D sprites that walk around inside them.
  - `rooms.js`: where rooms are, what they mean and where people can stand.
  - `interiors.js`, `outside.js`: the 3D models. `build.js` and `props.js` have the building blocks, `sky.js` the time of day, `atlas.js` the textures and live screens.
  - `bake.js`: works out each room's lighting once, when the page loads, on several processor cores (`light.js` has the sums).
  - `still.js`: keeps a picture of everything that stands still, so only people and moving parts are drawn each frame. `painter.js` draws the people beside the page.
  - `crew.js`: who goes to which room and how they walk there. `dweller.js` draws them.
  - `stage.js`: camera, drawing and clicks. `labels.js` places the speech bubbles, `column.js` stacks the rooms on a phone.
- `public/vendor/three/`: [three.js](https://threejs.org) 0.187.0 (MIT licence), included so there is nothing to install.

`npm test` runs the tests.

This is a fan project, not connected to Bethesda. All artwork is original.
