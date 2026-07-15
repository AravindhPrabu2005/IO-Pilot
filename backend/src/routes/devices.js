import express from 'express';
import Device from '../models/Device.js';
import { protect } from '../middleware/auth.js';
import { callMcpTool } from '../mcp/mcpClient.js';

const router = express.Router();

// Helper to broadcast updated list of devices
const broadcastDevices = async (io) => {
  try {
    const devices = await Device.find({});
    io.emit('devices-update', devices);
  } catch (error) {
    console.error(`Error broadcasting devices: ${error.message}`);
  }
};

// @route   GET /api/devices
// @desc    Get all devices
router.get('/', async (req, res) => {
  try {
    const devices = await Device.find({});
    return res.json(devices);
  } catch (error) {
    console.error(`Get devices error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/devices
// @desc    Create a new device
router.post('/', async (req, res) => {
  const { deviceId, name, room, groups, status, state } = req.body;

  if (!deviceId || !name || !room) {
    return res.status(400).json({ message: 'Device ID, Name, and Room are required.' });
  }

  try {
    const deviceExists = await Device.findOne({ deviceId });
    if (deviceExists) {
      return res.status(400).json({ message: `Device with ID ${deviceId} already exists.` });
    }

    const device = await Device.create({
      deviceId,
      name,
      room,
      groups: groups || [],
      status: status || 'online',
      state: state || { on: false, brightness: 100, color: '#FFFFFF' },
    });

    // Broadcast the updated device list
    if (req.io) {
      await broadcastDevices(req.io);
    }

    return res.status(201).json(device);
  } catch (error) {
    console.error(`Create device error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/devices/:deviceId
// @desc    Update an existing device (toggle power, change brightness/color)
router.put('/:deviceId', async (req, res) => {
  const { deviceId } = req.params;
  const { name, room, groups, status, state } = req.body;

  try {
    const device = await Device.findOne({ deviceId });
    if (!device) {
      return res.status(404).json({ message: `Device ${deviceId} not found.` });
    }

    if (name !== undefined) device.name = name;
    if (room !== undefined) device.room = room;
    if (groups !== undefined) device.groups = groups;
    if (status !== undefined) device.status = status;
    
    if (state !== undefined) {
      if (state.on !== undefined) device.state.on = state.on;
      if (state.brightness !== undefined) device.state.brightness = state.brightness;
      if (state.color !== undefined) device.state.color = state.color;
    }

    await device.save();

    // Broadcast the updated device list
    if (req.io) {
      await broadcastDevices(req.io);
    }

    return res.json(device);
  } catch (error) {
    console.error(`Update device error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/devices/:deviceId
// @desc    Delete a device
router.delete('/:deviceId', async (req, res) => {
  const { deviceId } = req.params;

  try {
    const device = await Device.findOne({ deviceId });
    if (!device) {
      return res.status(404).json({ message: `Device ${deviceId} not found.` });
    }

    await Device.deleteOne({ deviceId });

    // Broadcast the updated device list
    if (req.io) {
      await broadcastDevices(req.io);
    }

    return res.json({ message: `Device ${deviceId} deleted successfully.` });
  } catch (error) {
    console.error(`Delete device error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/devices/stop
// @desc    Stop all blink loops and turn off all devices
router.post('/stop', async (req, res) => {
  try {
    const result = await callMcpTool('stopDevices', {});
    
    // Broadcast updated device list to all frontend clients via WebSocket
    if (req.io) {
      await broadcastDevices(req.io);
    }
    
    return res.json({ message: 'Stopped all devices successfully.', detail: result });
  } catch (error) {
    console.error(`Stop devices error: ${error.message}`);
    return res.status(500).json({ message: error.message });
  }
});

export default router;
