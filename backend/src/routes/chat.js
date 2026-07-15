import express from 'express';
import Message from '../models/Message.js';
import Device from '../models/Device.js';
import { runAgent } from '../mcp/aiAgent.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

const STATIC_USER_ID = '000000000000000000000000';

// @route   GET /api/chat/history
// @desc    Get recent chat history for the user
router.get('/history', async (req, res) => {
  try {
    const messages = await Message.find({ userId: STATIC_USER_ID })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json(messages.reverse()); // Reverse to chronological order
  } catch (error) {
    console.error(`Get chat history error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/chat
// @desc    Post a message to chat, run AI Agent, get response
router.post('/', async (req, res) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ message: 'Message content is required.' });
  }

  try {
    // 1. Save user's message
    const userMsg = await Message.create({
      userId: STATIC_USER_ID,
      role: 'user',
      content: message,
    });

    // 2. Fetch recent conversation history (keep to last 4 messages to prevent Groq 429 Rate Limit)
    const pastMessages = await Message.find({ userId: STATIC_USER_ID })
      .sort({ createdAt: -1 })
      .limit(4); // Grab last 4 for context

    // Reverse to chronological order for the model
    const history = pastMessages.reverse().map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // 3. Setup WebSocket callback for real-time tool logs
    const onToolCall = async (name, args, resultText) => {
      console.log(`Tool call event broadcasted: ${name}`);
      
      if (req.io) {
        // Emit tool execution details
        req.io.emit('agent-tool-call', {
          name,
          arguments: args,
          result: resultText,
        });

        // Broadcast device state updates
        if (name === 'blink') {
          req.io.emit('device-blink', { deviceId: args.deviceId });
        } else if (name === 'controlGroup' && args.action === 'blink') {
          const groupDevices = await Device.find({
            $or: [
              { room: { $regex: new RegExp(`^${args.groupName}$`, 'i') } },
              { groups: { $in: [args.groupName] } }
            ]
          });
          groupDevices.forEach((d) => {
            req.io.emit('device-blink', { deviceId: d.deviceId });
          });
        } else {
          // Any other tool might have mutated the state in DB, sync state across all clients
          const devices = await Device.find({});
          req.io.emit('devices-update', devices);
        }
      }
    };

    // 4. Run AI Agent
    const agentResult = await runAgent(history, onToolCall);

    // 5. Save assistant's response + tool logs
    const assistantMsg = await Message.create({
      userId: STATIC_USER_ID,
      role: 'assistant',
      content: agentResult.content,
      toolCalls: agentResult.toolCalls || [],
    });

    return res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (error) {
    console.error(`Chat processing error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/chat/history
// @desc    Clear chat history for the user
router.delete('/history', async (req, res) => {
  try {
    await Message.deleteMany({ userId: STATIC_USER_ID });
    return res.json({ message: 'Conversation history cleared.' });
  } catch (error) {
    console.error(`Clear chat history error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

export default router;
