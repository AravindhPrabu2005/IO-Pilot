import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: [true, 'Device ID is required'],
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Device name is required'],
      trim: true,
    },
    type: {
      type: String,
      required: true,
      default: 'led',
    },
    room: {
      type: String,
      required: [true, 'Room is required'],
      trim: true,
    },
    groups: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['online', 'offline'],
      default: 'online',
    },
    state: {
      on: {
        type: Boolean,
        default: false,
      },
      brightness: {
        type: Number,
        min: 0,
        max: 100,
        default: 100,
      },
      color: {
        type: String,
        default: '#FFFFFF', // Hex color representation
      },
    },
  },
  {
    timestamps: true,
  }
);

const Device = mongoose.model('Device', deviceSchema);
export default Device;
