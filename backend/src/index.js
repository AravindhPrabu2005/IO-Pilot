import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import deviceRoutes from './routes/devices.js';
import chatRoutes from './routes/chat.js';
import { initMcpClient } from './mcp/mcpClient.js';

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();
const server = http.createServer(app);

// Setup Socket.io
const io = new Server(server, {
  cors: {
    origin: '*', // Allow connections from frontend
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

// Middleware
app.use(cors());
app.use(express.json());

// Attach socket.io to the request object so routes can broadcast updates
app.use((req, res, next) => {
  req.io = io;
  next();
});

// REST Routes
app.use('/api/auth', authRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/chat', chatRoutes);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

// Socket.io Connection Event
io.on('connection', (socket) => {
  console.log(`WebSocket client connected: ${socket.id}`);

  // Broadcast device status check or other messages
  socket.on('disconnect', () => {
    console.log(`WebSocket client disconnected: ${socket.id}`);
  });
});

// Start Servers
const PORT = process.env.PORT || 5000;

server.listen(PORT, async () => {
  console.log(`Express HTTP server running on port ${PORT}`);
  
  // Warm up and initialize the MCP server connection
  try {
    await initMcpClient();
  } catch (error) {
    console.error(`Warning: MCP Client could not connect to MCP Server at startup: ${error.message}`);
  }
});
