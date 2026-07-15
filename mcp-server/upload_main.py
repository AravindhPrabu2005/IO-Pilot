import serial
import time

code_to_write = """import machine
import sys
import time

# Configure Cathodes (Grounds)
white_gnd = machine.Pin(5, machine.Pin.OUT) # D1 (Row 17) - Acts as GND
white_gnd.value(0) # Keep LOW to act as ground

green_gnd = machine.Pin(0, machine.Pin.OUT) # D3 (Row 19) - Acts as GND
green_gnd.value(0) # Keep LOW to act as ground

# Configure Anodes (Control Pins)
led1 = machine.Pin(16, machine.Pin.OUT) # D0 (Row 16) - White LED
led2 = machine.Pin(4, machine.Pin.OUT)  # D2 (Row 18) - Green LED

# Set startup states (both LEDs OFF)
led1.value(0)
led2.value(0)

print("Software-defined Ground Serial Receiver Active")

# Read from serial loop
while True:
    line = sys.stdin.readline()
    if line:
        cmd = line.strip()
        if cmd == "L1:ON":
            led1.value(1)
        elif cmd == "L1:OFF":
            led1.value(0)
        elif cmd == "L2:ON":
            led2.value(1)
        elif cmd == "L2:OFF":
            led2.value(0)
    time.sleep(0.05)
"""

try:
    print("Opening COM3...")
    ser = serial.Serial('COM3', 115200, timeout=2)
    time.sleep(1)
    
    print("Interrupting board...")
    ser.write(b'\x03')
    time.sleep(0.5)
    ser.write(b'\x03')
    time.sleep(0.5)
    
    print("Entering Raw REPL...")
    ser.write(b'\x01')
    time.sleep(0.5)
    
    # Clear buffer
    ser.read(ser.in_waiting)
    
    print("Uploading main.py...")
    write_cmd = f"f = open('main.py', 'w')\nf.write('''{code_to_write}''')\nf.close()\nprint('--- UPLOAD COMPLETE ---')\n"
    
    ser.write(write_cmd.encode('utf-8'))
    time.sleep(1)
    
    print("Executing write commands...")
    ser.write(b'\x04') # Ctrl+D to execute write cmd
    time.sleep(1.5)
    
    response = ser.read(ser.in_waiting).decode('utf-8', errors='ignore')
    print("Output from NodeMCU:\n", response)
    
    print("Soft-resetting board to boot the new main.py...")
    ser.write(b'\x02') # Exit raw REPL
    time.sleep(0.5)
    ser.write(b'\x04') # Send Ctrl+D soft reboot
    time.sleep(0.5)
    
    ser.close()
    print("Connection closed. Success!")
except Exception as e:
    print(f"Error: {e}")
