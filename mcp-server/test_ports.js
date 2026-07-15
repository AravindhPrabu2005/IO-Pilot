import { SerialPort } from 'serialport';

async function run() {
  try {
    const ports = await SerialPort.list();
    console.log("AVAILABLE PORTS:");
    ports.forEach(p => {
      console.log(`- Path: ${p.path}`);
      console.log(`  Manufacturer: ${p.manufacturer}`);
      console.log(`  Friendly Name: ${p.friendlyName}`);
      console.log(`  PNP ID: ${p.pnpId}`);
    });
  } catch (err) {
    console.error("Error listing ports:", err.message);
  }
}

run();
