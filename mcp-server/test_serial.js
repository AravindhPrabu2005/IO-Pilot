import { SerialPort } from 'serialport';

const port = new SerialPort({
  path: 'COM3',
  baudRate: 115200,
});

port.on('open', () => {
  console.log('Port COM3 opened successfully!');
  
  // Turn on White LED (L1) and Green LED (L2)
  console.log('Sending L1:ON and L2:ON to light both LEDs...');
  port.write('L1:ON\n');
  port.write('L2:ON\n');
  
  setTimeout(() => {
    // Turn off both
    console.log('Sending L1:OFF and L2:OFF to turn off both LEDs...');
    port.write('L1:OFF\n');
    port.write('L2:OFF\n');
    
    setTimeout(() => {
      port.close(() => {
        console.log('Port closed. Hardware test complete!');
        process.exit(0);
      });
    }, 2000);
  }, 4000);
});

port.on('error', (err) => {
  console.error('Serial port error: ', err.message);
});
