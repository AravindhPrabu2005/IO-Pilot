# IO-Pilot: AI-Powered IoT LED Control Platform

IO-Pilot is a production-ready, AI-powered IoT LED Control Platform built using the MERN stack (MongoDB, Express.js, React, Node.js) and the Groq API as the LLM provider. The chatbot interface lets users control LEDs using natural language. The AI uses an agent that interacts with a Model Context Protocol (MCP) server to dynamically discover and control devices.

---

## 🛠️ Architecture

IO-Pilot is designed around a decoupled architecture where the AI agent does not have hardcoded device configurations. Instead, it relies on a local Model Context Protocol (MCP) server to discover devices, query states, and execute actions.

1. **Frontend (React + Vite)**: A responsive dark-themed dashboard featuring real-time state displays, manual toggle switches, custom device creation, and an AI chat assistant. Uses WebSockets (Socket.io) for instant UI updates.
2. **Backend (Express + Node)**: Serves the REST API for JWT authentication, logs message history, and coordinates the Groq AI agent. Spawns the MCP Server as a stdio subprocess and serves as the MCP Client.
3. **MCP Server (Node.js)**: Runs over Stdio and exposes tools directly connecting to the MongoDB device register.
4. **LLM (Groq Llama 3)**: Serves as the natural language planner, determining which MCP tools to execute based on user inputs.

---

## 🚀 Setup & Installation

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [MongoDB](https://www.mongodb.com/) (running locally on port `27017`)

### 1. Configure Environment Variables
Create or open the backend environment file:
- **Location**: `backend/.env`
- **Required Variable**: `GROQ_API_KEY` (Get your key from the [Groq Console](https://console.groq.com/))

Example `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/iopilot
JWT_SECRET=iopilot_jwt_secure_secret_key_998877
GROQ_API_KEY=gsk_your_groq_api_key_goes_here
```

### 2. Seed the Database
Pre-populate the database with test LED devices:
```bash
cd backend
npm run seed
```

### 3. Run the Backend Server
Start the Express API and the WebSocket server:
```bash
cd backend
npm run dev
# or: npm start
```

### 4. Run the React Frontend
Start the Vite development server:
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 💬 Example AI Chat Commands

Register an account, log in, and try typing the following commands into the chatbot interface:

- **Single Device Actions**:
  - *"Turn on LED 1"*
  - *"Turn off LED 3"*
  - *"Set LED 2 color to hex #FF00FF"*
  - *"Blink LED 4"*
  - *"Set LED 1 brightness to 80%"*
- **Room / Group Actions**:
  - *"Turn on all bedroom LEDs"*
  - *"Turn off every LED"*
  - *"Set all living-room LEDs blue"*
  - *"Blink all my ambient lights"*
- **Multi-Device / Status Queries**:
  - *"What LEDs are currently online and what are their states?"*
  - *"Make LED 1 red and turn off LED 2"*

---

## 🛠️ MCP Tool Definitions

The platform leverages standard MCP JSON-RPC 2.0 tools:
- `listDevices()`: Fetch all active devices and status.
- `getDeviceState(deviceId)`: Retrieve individual light details.
- `turnOn(deviceId)`: Power on light.
- `turnOff(deviceId)`: Power off light.
- `setColor(deviceId, color)`: Hex representation change.
- `setBrightness(deviceId, brightness)`: Intensity percentage change (0-100).
- `blink(deviceId)`: Identify device.
- `controlGroup(groupName, action, parameters)`: Set state of entire room or custom labels.
