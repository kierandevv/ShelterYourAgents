# Shelter Your Agents

A Fallout Shelter-style vault that shows what your AI coding agents are doing, live. Every dweller is a real session on your computer. They walk to the room that matches their current job, ride the lift between floors, and nap when idle.

## Run it

Needs [Node.js](https://nodejs.org) 22.13 or newer. There is nothing to install.

```
npm start
```

Then open http://localhost:4111. To see a full vault with made-up agents, open http://localhost:4111/?demo.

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

Click a dweller for its model, project, plan and recent activity. Click a room to see who is in it. Drag to move and scroll to zoom.

## Privacy

It only reads those folders, never writes to them, and sends nothing anywhere. The page is served to this computer only. Common kinds of passwords and keys are masked, but prompts and commands are shown as they are, so check before sharing a screenshot.

## Settings

- `PORT`: another port instead of 4111
- `VAULT_DAYS`: how many days back to look for sessions (default 7)

## How it fits together

- `server/sources/`: one reader per agent. To add another agent, write a class with `discover(since)`, `poll(now)` and `items`, and list it in `server/vault.js`.
- `server/classify.js`: decides which room an action belongs to.
- `public/js/`: the vault, drawn in code on a canvas. `rooms.js` holds the rooms and `dweller.js` the characters.

`npm test` runs the tests.

This is a fan project, not connected to Bethesda. All artwork is original.
