import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import { SerialPort } from 'serialport';

dotenv.config();

// Debug logs must go to stderr
console.error('MCP Server starting...');

// USB Serial Connection for NodeMCU
let serialPortInstance = null;
let activeBlinkTimeouts = [];

async function autoConnectSerial() {
  if (serialPortInstance && serialPortInstance.isOpen) return;

  return new Promise(async (resolve, reject) => {
    try {
      const ports = await SerialPort.list();
      const targetPort = ports.find(p => 
        p.friendlyName?.toLowerCase().includes('usb') || 
        p.manufacturer?.toLowerCase().includes('silicon labs') ||
        p.manufacturer?.toLowerCase().includes('wch') ||
        p.manufacturer?.toLowerCase().includes('ch340') ||
        p.pnpId?.toLowerCase().includes('usb')
      ) || ports[0];

      if (targetPort) {
        console.error(`Auto-connecting to USB Serial port: ${targetPort.path}`);
        serialPortInstance = new SerialPort({
          path: targetPort.path,
          baudRate: 115200,
          autoOpen: false
        });

        // Event listener to prevent crashes on unhandled serial errors
        serialPortInstance.on('error', (err) => {
          console.error(`Serial Port Event Error: ${err.message}`);
        });

        serialPortInstance.open((err) => {
          if (err) {
            console.error(`Error opening serial port: ${err.message}`);
            resolve();
          } else {
            console.error('Serial port connected successfully! Waiting 1.5s for bootloader...');
            setTimeout(() => {
              resolve();
            }, 1500);
          }
        });
      } else {
        console.error('No USB serial ports found for NodeMCU.');
        resolve();
      }
    } catch (error) {
      console.error(`Serial port list error: ${error.message}`);
      resolve();
    }
  });
}

function sendSerialCommand(command) {
  if (serialPortInstance && serialPortInstance.isOpen) {
    console.error(`Sending serial command: ${command}`);
    serialPortInstance.write(`${command}\n`, (err) => {
      if (err) console.error(`Failed to write to serial: ${err.message}`);
    });
  } else {
    console.error('Serial port is not open. Reconnecting...');
    autoConnectSerial().then(() => {
      if (serialPortInstance && serialPortInstance.isOpen) {
        serialPortInstance.write(`${command}\n`);
      }
    });
  }
}

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/iopilot';

let isDbConnected = false;
async function connectDatabase() {
  if (isDbConnected) return;
  try {
    await mongoose.connect(MONGO_URI);
    isDbConnected = true;
    console.error('MCP Server connected to MongoDB.');
  } catch (error) {
    console.error(`MCP Server MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
}

// Define Schema for Device
const DeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    type: { type: String, required: true, default: 'led' },
    room: { type: String, required: true },
    groups: [String],
    status: { type: String, enum: ['online', 'offline'], default: 'online' },
    state: {
      on: { type: Boolean, default: false },
      brightness: { type: Number, default: 100 },
      color: { type: String, default: '#FFFFFF' },
    },
  },
  { timestamps: true }
);

const Device = mongoose.models.Device || mongoose.model('Device', DeviceSchema);

// Create MCP Server
const server = new Server(
  {
    name: 'iopilot-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register Tool Definitions
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'listDevices',
        description: 'Get a list of all IoT devices, their types, rooms, groups, online/offline status, and current state (on/off, brightness, color).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'getDeviceState',
        description: 'Get the detailed state of a specific device by its deviceId.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device (e.g. led-1)' },
          },
          required: ['deviceId'],
        },
      },
      {
        name: 'turnOn',
        description: 'Turn a specific LED/light device ON.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device (e.g. led-1)' },
          },
          required: ['deviceId'],
        },
      },
      {
        name: 'turnOff',
        description: 'Turn a specific LED/light device OFF.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device (e.g. led-1)' },
          },
          required: ['deviceId'],
        },
      },
      {
        name: 'setColor',
        description: 'Set the color of a specific LED/light device using a hex code (e.g., #FF0000 for red, #0000FF for blue, #00FF00 for green). Always turns the device ON.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device' },
            color: { type: 'string', description: 'Hex color code (must be in format #RRGGBB, e.g., #FF0000)' },
          },
          required: ['deviceId', 'color'],
        },
      },
      {
        name: 'setBrightness',
        description: 'Set the brightness level of a specific LED/light device. Always turns the device ON if brightness > 0.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device' },
            brightness: { type: 'number', description: 'Brightness level from 0 to 100' },
          },
          required: ['deviceId', 'brightness'],
        },
      },
      {
        name: 'blink',
        description: 'Blink a specific LED/light device multiple times in the background.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device' },
            times: { type: 'number', description: 'The number of times to blink (default: 2)' },
          },
          required: ['deviceId'],
        },
      },
      {
        name: 'controlGroup',
        description: 'Control a room (e.g., Bedroom, Living Room) or a custom group of devices simultaneously.',
        inputSchema: {
          type: 'object',
          properties: {
            groupName: { type: 'string', description: 'The name of the room or group to control' },
            action: { type: 'string', enum: ['turnOn', 'turnOff', 'setColor', 'setBrightness', 'blink'], description: 'The action to perform on the group' },
            parameters: {
              type: 'object',
              properties: {
                color: { type: 'string', description: 'Hex color code (required if action is setColor, e.g., #FF0000)' },
                brightness: { type: 'number', description: 'Brightness level 0 to 100 (required if action is setBrightness)' }
              }
            }
          },
          required: ['groupName', 'action'],
        },
      },
      {
        name: 'stopDevices',
        description: 'Stop all active blink sequences and turn off all LED devices immediately.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'blip',
        description: 'Pulsate/blip a specific light device: turn ON for 3 seconds, turn OFF for 3 seconds, repeating 10 times in the background.',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: { type: 'string', description: 'The unique ID of the device (e.g. led-1)' },
          },
          required: ['deviceId'],
        },
      },
    ],
  };
});

// Handle Tool Calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  
  await connectDatabase();

  console.error(`Executing tool: ${name} with args:`, JSON.stringify(args));

  try {
    switch (name) {
      case 'listDevices': {
        const devices = await Device.find({});
        return {
          content: [{ type: 'text', text: JSON.stringify(devices, null, 2) }],
        };
      }
      
      case 'getDeviceState': {
        const { deviceId } = args;
        const device = await Device.findOne({ deviceId });
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: JSON.stringify(device, null, 2) }],
        };
      }
      
      case 'turnOn': {
        const { deviceId } = args;
        const device = await Device.findOneAndUpdate(
          { deviceId },
          { $set: { 'state.on': true } },
          { new: true }
        );
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        // Send command to serial: L1 for led-1 (D0), L2 for led-2 (D4)
        if (deviceId === 'led-1') sendSerialCommand('L1:ON');
        else if (deviceId === 'led-2') sendSerialCommand('L2:ON');
        return {
          content: [{ type: 'text', text: `Device ${deviceId} has been turned ON. State: ${JSON.stringify(device.state)}` }],
        };
      }

      case 'turnOff': {
        const { deviceId } = args;
        const device = await Device.findOneAndUpdate(
          { deviceId },
          { $set: { 'state.on': false } },
          { new: true }
        );
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        // Send command to serial: L1 for led-1 (D0), L2 for led-2 (D4)
        if (deviceId === 'led-1') sendSerialCommand('L1:OFF');
        else if (deviceId === 'led-2') sendSerialCommand('L2:OFF');
        return {
          content: [{ type: 'text', text: `Device ${deviceId} has been turned OFF. State: ${JSON.stringify(device.state)}` }],
        };
      }

      case 'setColor': {
        const { deviceId, color } = args;
        if (!/^#[0-9A-F]{6}$/i.test(color)) {
          return {
            content: [{ type: 'text', text: `Invalid hex color code: ${color}. Must be in format #RRGGBB` }],
            isError: true,
          };
        }
        const device = await Device.findOneAndUpdate(
          { deviceId },
          { $set: { 'state.color': color, 'state.on': true } },
          { new: true }
        );
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        if (deviceId === 'led-1') sendSerialCommand('L1:ON');
        else if (deviceId === 'led-2') sendSerialCommand('L2:ON');
        return {
          content: [{ type: 'text', text: `Device ${deviceId} color set to ${color} and turned ON. State: ${JSON.stringify(device.state)}` }],
        };
      }

      case 'setBrightness': {
        const { deviceId, brightness } = args;
        const bNum = Number(brightness);
        if (isNaN(bNum) || bNum < 0 || bNum > 100) {
          return {
            content: [{ type: 'text', text: `Invalid brightness: ${brightness}. Must be between 0 and 100.` }],
            isError: true,
          };
        }
        const device = await Device.findOneAndUpdate(
          { deviceId },
          { $set: { 'state.brightness': bNum, 'state.on': bNum > 0 } },
          { new: true }
        );
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        const isOn = bNum > 0;
        if (deviceId === 'led-1') sendSerialCommand(isOn ? 'L1:ON' : 'L1:OFF');
        else if (deviceId === 'led-2') sendSerialCommand(isOn ? 'L2:ON' : 'L2:OFF');
        return {
          content: [{ type: 'text', text: `Device ${deviceId} brightness set to ${bNum}%. State: ${JSON.stringify(device.state)}` }],
        };
      }

      case 'blink': {
        const { deviceId, times } = args;
        const blinkTimes = Number(times) || 2;
        const device = await Device.findOne({ deviceId });
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        const lCmd = deviceId === 'led-1' ? 'L1' : 'L2';
        
        // Schedule all blinks asynchronously to return response immediately
        for (let i = 0; i < blinkTimes; i++) {
          const tOn = setTimeout(() => sendSerialCommand(`${lCmd}:ON`), i * 500);
          const tOff = setTimeout(() => sendSerialCommand(`${lCmd}:OFF`), i * 500 + 250);
          activeBlinkTimeouts.push(tOn, tOff);
        }
        
        // Update DB state to OFF after all blinks complete
        const finalTimeout = setTimeout(async () => {
          try {
            await Device.findOneAndUpdate({ deviceId }, { $set: { 'state.on': false } });
          } catch (e) { console.error(`Blink DB sync error: ${e.message}`); }
        }, blinkTimes * 500 + 100);
        activeBlinkTimeouts.push(finalTimeout);
        
        return {
          content: [{ type: 'text', text: `Blink command for ${blinkTimes} times scheduled successfully on device ${deviceId}.` }],
        };
      }

      case 'blip': {
        const { deviceId } = args;
        const device = await Device.findOne({ deviceId });
        if (!device) {
          return {
            content: [{ type: 'text', text: `Device ${deviceId} not found.` }],
            isError: true,
          };
        }
        const lCmd = deviceId === 'led-1' ? 'L1' : 'L2';
        
        // Loop 10 times: turn ON (1s) -> turn OFF (1s)
        const times = 10;
        const cycleDuration = 2000; // 2 seconds total per cycle
        for (let i = 0; i < times; i++) {
          const tOn = setTimeout(() => sendSerialCommand(`${lCmd}:ON`), i * cycleDuration);
          const tOff = setTimeout(() => sendSerialCommand(`${lCmd}:OFF`), i * cycleDuration + 1000);
          activeBlinkTimeouts.push(tOn, tOff);
        }
        
        // Sync DB state back to OFF when finished
        const finalTimeout = setTimeout(async () => {
          try {
            await Device.findOneAndUpdate({ deviceId }, { $set: { 'state.on': false } });
          } catch (e) { console.error(`Blip DB sync error: ${e.message}`); }
        }, times * cycleDuration);
        activeBlinkTimeouts.push(finalTimeout);
        
        return {
          content: [{ type: 'text', text: `Blip sequence (ON for 1s, OFF for 1s, repeating 10 times) scheduled successfully on device ${deviceId}.` }],
        };
      }

      case 'controlGroup': {
        const { groupName, action, parameters } = args;
        const filter = {
          $or: [
            { room: { $regex: new RegExp(`^${groupName}$`, 'i') } },
            { groups: { $in: [groupName] } }
          ]
        };
        
        const devices = await Device.find(filter);
        if (devices.length === 0) {
          return {
            content: [{ type: 'text', text: `No devices found in room/group '${groupName}'.` }],
          };
        }

        let updateDoc = {};
        switch (action) {
          case 'turnOn':
            updateDoc = { $set: { 'state.on': true } };
            break;
          case 'turnOff':
            updateDoc = { $set: { 'state.on': false } };
            break;
          case 'setColor':
            if (parameters && parameters.color) {
              updateDoc = { $set: { 'state.color': parameters.color, 'state.on': true } };
            }
            break;
          case 'setBrightness':
            if (parameters && parameters.brightness !== undefined) {
              const bVal = Number(parameters.brightness);
              updateDoc = { $set: { 'state.brightness': bVal, 'state.on': bVal > 0 } };
            }
            break;
          case 'blink': {
            // Actually blink all devices in the group via serial
            devices.forEach((d, dIdx) => {
              const lCmd = d.deviceId === 'led-1' ? 'L1' : 'L2';
              const blinkCount = (parameters && parameters.times) ? Number(parameters.times) : 3;
              for (let i = 0; i < blinkCount; i++) {
                const tOn = setTimeout(() => sendSerialCommand(`${lCmd}:ON`), (dIdx * blinkCount + i) * 500);
                const tOff = setTimeout(() => sendSerialCommand(`${lCmd}:OFF`), (dIdx * blinkCount + i) * 500 + 250);
                activeBlinkTimeouts.push(tOn, tOff);
              }
            });
            break;
          }
        }

        if (Object.keys(updateDoc).length > 0) {
          await Device.updateMany(filter, updateDoc);
        }

        const updatedDevices = await Device.find(filter);
        
        // Trigger serial commands for updated devices in group
        updatedDevices.forEach(d => {
          const isOn = d.state.on;
          if (d.deviceId === 'led-1') sendSerialCommand(isOn ? 'L1:ON' : 'L1:OFF');
          else if (d.deviceId === 'led-2') sendSerialCommand(isOn ? 'L2:ON' : 'L2:OFF');
        });

        return {
          content: [{
            type: 'text',
            text: `Successfully performed action '${action}' on ${updatedDevices.length} devices in room/group '${groupName}'. Updated statuses:\n${JSON.stringify(updatedDevices.map(d => ({ deviceId: d.deviceId, name: d.name, state: d.state })), null, 2)}`
          }],
        };
      }

      case 'stopDevices': {
        console.error(`Stopping all actions. Active timeouts: ${activeBlinkTimeouts.length}`);
        activeBlinkTimeouts.forEach(t => clearTimeout(t));
        activeBlinkTimeouts = [];
        
        // Physically turn off all LEDs
        sendSerialCommand('L1:OFF');
        sendSerialCommand('L2:OFF');
        
        // Update all states in database to OFF
        await Device.updateMany({}, { $set: { 'state.on': false } });
        
        return {
          content: [{ type: 'text', text: 'Successfully stopped all active blinking loops and powered off all devices.' }]
        };
      }

      default:
        return {
          content: [{ type: 'text', text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }
  } catch (error) {
    console.error(`Error in tool execution: ${error.message}`);
    return {
      content: [{ type: 'text', text: `Failed to execute tool ${name}: ${error.message}` }],
      isError: true,
    };
  }
});

// Run Server on Stdio
async function run() {
  await autoConnectSerial(); // Scan and open USB serial port
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('MCP Server running on Stdio transport.');
}

run().catch((error) => {
  console.error(`MCP Server failed to start: ${error.message}`);
  process.exit(1);
});
