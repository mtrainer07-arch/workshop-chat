const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 25000,
  pingTimeout: 60000,
});

app.use(express.static(path.join(__dirname, 'public')));

// --- Random Name Generator ---
const adjectives = [
  'Swift', 'Bright', 'Calm', 'Daring', 'Eager', 'Fierce', 'Gentle', 'Happy',
  'Keen', 'Lively', 'Merry', 'Noble', 'Proud', 'Quick', 'Rare', 'Silent',
  'Tall', 'Unique', 'Vivid', 'Wise', 'Bold', 'Cool', 'Deep', 'Fair',
  'Grand', 'Humble', 'Iron', 'Jade', 'Kind', 'Lucky', 'Mystic', 'Neat',
  'Open', 'Pure', 'Royal', 'Sage', 'True', 'Ultra', 'Vast', 'Wild',
  'Amber', 'Azure', 'Coral', 'Dusty', 'Emerald', 'Frost', 'Golden', 'Hazy',
  'Ivory', 'Jolly', 'Lunar', 'Maple', 'Neon', 'Onyx', 'Pearl', 'Quartz',
  'Ruby', 'Silver', 'Topaz', 'Velvet', 'Zinc', 'Crimson', 'Scarlet', 'Teal'
];

const nouns = [
  'Fox', 'Owl', 'Bear', 'Wolf', 'Hawk', 'Lion', 'Deer', 'Raven',
  'Tiger', 'Eagle', 'Panda', 'Otter', 'Falcon', 'Heron', 'Lynx', 'Robin',
  'Whale', 'Crane', 'Bison', 'Gecko', 'Koala', 'Moose', 'Viper', 'Wren',
  'Cedar', 'Frost', 'River', 'Storm', 'Cloud', 'Ember', 'Comet', 'Spark',
  'Stone', 'Leaf', 'Wave', 'Peak', 'Star', 'Moon', 'Fern', 'Ridge',
  'Dune', 'Brook', 'Cliff', 'Flame', 'Gale', 'Isle', 'Marsh', 'Pine',
  'Reef', 'Sage', 'Tide', 'Vale', 'Crest', 'Dawn', 'Echo', 'Flint',
  'Grove', 'Helm', 'Iris', 'Jet', 'Knoll', 'Lark', 'Mist', 'North'
];

function generateName() {
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 100);
  return `${adj}${noun}${num}`;
}

// --- State ---
const users = new Map(); // socketId -> { name, color }
const chatHistory = []; // Store last 200 public messages
const MAX_HISTORY = 200;

function addToHistory(msg) {
  chatHistory.push(msg);
  if (chatHistory.length > MAX_HISTORY) chatHistory.shift();
}

// Generate a soft pastel-ish color for each user
function generateColor() {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue}, 70%, 65%)`;
}

function broadcastUserList() {
  const userList = Array.from(users.entries()).map(([id, u]) => ({
    id,
    name: u.name,
    color: u.color,
  }));
  io.emit('user_list', userList);
}

// --- Socket.IO ---
io.on('connection', (socket) => {
  const requestedName = socket.handshake.auth.name;
  const requestedColor = socket.handshake.auth.color;

  const existingNames = new Set(Array.from(users.values()).map(u => u.name));

  let name;
  if (requestedName && !existingNames.has(requestedName)) {
    // Reuse their previous name if it's not taken
    name = requestedName;
  } else {
    // Generate a new unique name
    name = generateName();
    while (existingNames.has(name)) {
      name = generateName();
    }
  }

  const color = requestedColor || generateColor();
  users.set(socket.id, { name, color });

  // Tell the user their info + send chat history
  socket.emit('welcome', { name, color, id: socket.id });
  socket.emit('chat_history', chatHistory);

  // Announce to everyone
  const joinMsg = { type: 'system', text: `${name} joined the chat`, time: Date.now() };
  addToHistory(joinMsg);
  io.emit('system_message', { text: joinMsg.text });;
  broadcastUserList();

  console.log(`+ ${name} connected (${users.size} online)`);

  // Public message
  socket.on('public_message', (msg) => {
    if (!msg || typeof msg !== 'string') return;
    const text = msg.trim().slice(0, 500); // limit length
    if (!text) return;
    const user = users.get(socket.id);
    if (!user) return;
    const msgData = {
      type: 'message',
      from: user.name,
      fromId: socket.id,
      color: user.color,
      text,
      time: Date.now(),
    };
    addToHistory(msgData);
    io.emit('public_message', msgData);
  });

  // Private message
  socket.on('private_message', ({ to, text }) => {
    if (!to || !text || typeof text !== 'string') return;
    const trimmed = text.trim().slice(0, 500);
    if (!trimmed) return;
    const sender = users.get(socket.id);
    const receiver = users.get(to);
    if (!sender || !receiver) return;

    const payload = {
      from: sender.name,
      fromId: socket.id,
      to: receiver.name,
      toId: to,
      color: sender.color,
      text: trimmed,
      time: Date.now(),
    };

    // Send to both sender and receiver
    socket.emit('private_message', payload);
    io.to(to).emit('private_message', payload);
  });

  // Typing indicator
  socket.on('typing', ({ to }) => {
    const user = users.get(socket.id);
    if (!user) return;
    if (to) {
      // Private typing
      io.to(to).emit('typing', { from: user.name, fromId: socket.id, private: true });
    } else {
      socket.broadcast.emit('typing', { from: user.name, fromId: socket.id, private: false });
    }
  });

  socket.on('stop_typing', ({ to }) => {
    const user = users.get(socket.id);
    if (!user) return;
    if (to) {
      io.to(to).emit('stop_typing', { fromId: socket.id });
    } else {
      socket.broadcast.emit('stop_typing', { fromId: socket.id });
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      console.log(`- ${user.name} disconnected (${users.size - 1} online)`);
      const leaveMsg = { type: 'system', text: `${user.name} left the chat`, time: Date.now() };
      addToHistory(leaveMsg);
      io.emit('system_message', { text: leaveMsg.text });
      users.delete(socket.id);
      broadcastUserList();
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Workshop Chat running on port ${PORT}`);
});
