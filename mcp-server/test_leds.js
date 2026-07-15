import { SerialPort } from 'serialport';

console.log("Opening COM3 at 115200 baud...");
const port = new SerialPort({
  path: 'COM3',
  baudRate: 115200,
});

port.on('open', () => {
  console.log("Serial port opened successfully!");
  
  // Step 1: Turn White LED (D0) ON
  console.log("Sending: L1:ON (White LED should turn ON)");
  port.write("L1:ON\n");
  
  setTimeout(() => {
    // Step 2: Turn Green LED (D3) ON
    console.log("Sending: L2:ON (Green LED should turn ON)");
    port.write("L2:ON\n");
    
    setTimeout(() => {
      // Step 3: Turn White LED (D0) OFF
      console.log("Sending: L1:OFF (White LED should turn OFF)");
      port.write("L1:OFF\n");
      
      setTimeout(() => {
        // Step 4: Turn Green LED (D3) OFF
        console.log("Sending: L2:OFF (Green LED should turn OFF)");
        port.write("L2:OFF\n");
        
        setTimeout(() => {
          port.close();
          console.log("Test sequence completed. Port closed.");
        }, 2000);
      }, 2000);
    }, 2000);
  }, 2000);
});

port.on('error', (err) => {
  console.error("Serial Port Error: ", err.message);
});
