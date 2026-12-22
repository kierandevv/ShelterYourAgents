// Where the rooms are, what they mean and where people can stand in them.
export const H = 150, PITCH = 168, SHAFT = { x: 560, w: 90 }, DEEP = 190, LANE = 24;
const L = 0, R = SHAFT.x + SHAFT.w;
// A place to stand: x along the room, z into it, d = facing, up = height off the floor.
const st = (x, z, pose, d = 1, up = 0) => ({ x, z, pose, d, up });

// The vault door stands across the left corner of the entrance, turned by `turn`.
// `inside` is the tunnel behind it, `front` the floor just in front of it.
export const DOOR = { turn: Math.atan2(150, 165), x: 53, d: 48, y: 63, r: 47, roll: 104, inside: { x: 190 + 38, z: 66, up: 12 }, front: { x: 190 + 88, z: 26 } };

export const ROOMS = [
  { id: 'gate', name: 'Vault entrance', about: 'New sessions come in through the vault door and closed ones leave by it.', floor: 0, x: 190, w: 370, spots: [st(216, 46, 'type'), st(300, 60, 'stand', -1), st(336, 40, 'stand', -1)] },
  { id: 'office', name: "Overseer's office", about: 'Agents come here when they need you: a question, a plan or a permission.', floor: 0, x: R, w: 260, spots: [st(66, 40, 'wave'), st(212, 44, 'wave', -1), st(116, 30, 'wave'), st(34, 72, 'wave'), st(236, 84, 'wave', -1)] },
  { id: 'think', name: 'Think tank', about: 'Working something out before the next step.', floor: 1, x: L, w: 560, spots: [st(164, 70, 'think'), st(344, 60, 'think', -1), st(82, 104, 'type', -1), st(408, 76, 'think'), st(474, 100, 'type'), st(128, 40, 'stand'), st(310, 36, 'read', -1)] },
  { id: 'edit', name: 'Code workshop', about: 'Writing and changing files.', floor: 1, x: R, w: 480, spots: [st(72, 76, 'sittype'), st(180, 76, 'sittype'), st(288, 76, 'sittype'), st(384, 92, 'work'), st(126, 42, 'read'), st(446, 60, 'work', -1)] },
  { id: 'plan', name: 'Mission control', about: 'Planning, using connected tools and handing work to helpers.', floor: 2, x: L, w: 560, spots: [st(146, 60, 'read'), st(414, 60, 'stand', -1), st(76, 100, 'type', -1), st(484, 100, 'type'), st(200, 48, 'think'), st(364, 44, 'read', -1), st(280, 38, 'stand')] },
  { id: 'read', name: 'Archives', about: 'Reading files and searching the project.', floor: 2, x: R, w: 480, spots: [st(112, 100, 'read'), st(262, 50, 'read', -1), st(346, 84, 'read'), st(412, 90, 'type'), st(56, 60, 'read'), st(300, 44, 'think'), st(168, 46, 'read')] },
  { id: 'rest', name: 'Cafe and quarters', about: 'Idle agents take a break here. The longest idle are asleep.', floor: 3, x: L, w: 560,
    spots: [st(236, 78, 'sit'), st(302, 78, 'sit', -1), st(66, 48, 'stand'), st(112, 44, 'stand', -1), st(326, 78, 'sit'), st(392, 78, 'sit', -1), st(204, 110, 'cheer', -1), st(150, 40, 'stand', -1), st(269, 40, 'stand'), st(34, 60, 'stand'), st(200, 36, 'stand', -1), st(356, 34, 'stand')],
    beds: [14, 48, 82].flatMap((up) => [st(446, 86, 'sleep', 1, up), st(518, 86, 'sleep', 1, up)]) },
  { id: 'web', name: 'Radio room', about: 'Out on the web: searching, fetching pages and driving a browser.', floor: 3, x: R, w: 480, spots: [st(110, 78, 'type'), st(246, 78, 'type', -1), st(326, 76, 'sittype'), st(290, 44, 'stand'), st(438, 48, 'read', -1), st(52, 44, 'stand')] },
  { id: 'test', name: 'Testing chamber', about: 'Running tests and checks, and reviewing safety.', floor: 4, x: L, w: 560, spots: [st(74, 76, 'type'), st(226, 60, 'think'), st(362, 60, 'read', -1), st(432, 76, 'type'), st(190, 44, 'read', -1), st(152, 38, 'stand'), st(398, 40, 'stand')] },
  { id: 'run', name: 'Command reactor', about: 'Running commands and scripts on your computer.', floor: 4, x: R, w: 480, spots: [st(116, 76, 'type', -1), st(376, 76, 'type'), st(168, 60, 'work'), st(320, 54, 'read', -1), st(140, 38, 'stand'), st(350, 36, 'stand', -1)] },
];
for (const r of ROOMS) { r.y = r.floor * PITCH; r.left = r.x < SHAFT.x; }
export const room = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
