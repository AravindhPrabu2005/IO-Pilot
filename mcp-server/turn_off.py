import serial
import time

try:
    print("Opening COM3 at 115200 baud...")
    ser = serial.Serial('COM3', 115200, timeout=1)
    time.sleep(1)
    
    # Send Ctrl+C (interrupt) to enter REPL shell directly
    print("Stopping any running scripts on NodeMCU...")
    ser.write(b'\x03') 
    time.sleep(0.5)
    ser.write(b'\x03')
    time.sleep(0.5)
    
    # Read shell buffer
    buffer = ser.read(ser.in_waiting).decode('utf-8', errors='ignore')
    print("Shell Output:\n", buffer)
    
    # Send direct Python commands to turn off pins 5 (D1), 4 (D2), 2 (D4) by setting to 1 (HIGH)
    print("Executing Python commands directly on the NodeMCU chip...")
    commands = [
        "import machine",
        "machine.Pin(5, machine.Pin.OUT).value(1)",
        "machine.Pin(4, machine.Pin.OUT).value(1)",
        "machine.Pin(2, machine.Pin.OUT).value(1)",
        "print('--- PIN STATES FORCE-UPDATED ---')"
    ]
    
    for cmd in commands:
        ser.write(cmd.encode('utf-8') + b'\r\n')
        time.sleep(0.1)
        
    # Read output response
    response = ser.read(ser.in_waiting).decode('utf-8', errors='ignore')
    print("Chip Response:\n", response)
    
    ser.close()
    print("Completed and closed serial port.")
except Exception as e:
    print(f"Error during execution: {e}")
