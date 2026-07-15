import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Device from '../models/Device.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/iopilot';

const devices = [
  {
    deviceId: 'led-1',
    name: 'LED 1',
    type: 'led',
    room: 'Bedroom',
    groups: ['bedroom', 'ambient'],
    status: 'online',
    state: {
      on: false,
      brightness: 100,
      color: '#FF5733',
    },
  },
  {
    deviceId: 'led-2',
    name: 'LED 2',
    type: 'led',
    room: 'Bedroom',
    groups: ['bedroom', 'main'],
    status: 'online',
    state: {
      on: false,
      brightness: 75,
      color: '#33FF57',
    },
  },
  {
    deviceId: 'led-3',
    name: 'LED 3',
    type: 'led',
    room: 'Living Room',
    groups: ['living-room', 'ambient'],
    status: 'online',
    state: {
      on: false,
      brightness: 100,
      color: '#3357FF',
    },
  },
  {
    deviceId: 'led-4',
    name: 'LED 4',
    type: 'led',
    room: 'Kitchen',
    groups: ['kitchen'],
    status: 'online',
    state: {
      on: false,
      brightness: 50,
      color: '#F3FF33',
    },
  },
];

async function seed() {
  try {
    console.log('Connecting to database...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected.');

    console.log('Clearing existing devices...');
    await Device.deleteMany({});
    console.log('Cleared.');

    console.log('Seeding devices...');
    await Device.insertMany(devices);
    console.log('Successfully seeded database!');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error(`Error seeding database: ${error.message}`);
    process.exit(1);
  }
}

seed();
