import { SerialPort } from 'serialport';

const port = new SerialPort({
  path: 'COM3',
  baudRate: 115200,
});

port.on('open', () => {
  console.log('Port COM3 opened for diagnostics.');
  
  console.log('Sending Interrupt (Ctrl+C)...');
  port.write('\x03');
  
  setTimeout(() => {
    console.log('Sending Soft Reboot (Ctrl+D)...');
    port.write('\x04');
  }, 1500);
});

port.on('data', (data) => {
  process.stdout.write(data.toString());
});

port.on('error', (err) => {
  console.error('Serial Error: ', err.message);
});

// Close after 7 seconds
setTimeout(() => {
  port.close(() => {
    console.log('\nDiagnostic log capture complete. Port closed.');
    process.exit(0);
  });
}, 7000);
