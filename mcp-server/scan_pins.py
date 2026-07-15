import serial
import time

try:
    print("Opening COM3...")
    ser = serial.Serial('COM3', 115200, timeout=1)
    time.sleep(1)
    
    # Enter REPL
    ser.write(b'\x03')
    time.sleep(0.5)
    ser.write(b'\x03')
    time.sleep(0.5)
    
    # Clear buffer
    ser.read(ser.in_waiting)
    
    # Python code to upload and run for scanning
    scan_code = """
import machine
import time

# NodeMCU pins: D0(16), D1(5), D2(4), D3(0), D4(2), D5(14), D6(12), D7(13), D8(15)
gpios = {
    "D0 (GPIO16)": 16,
    "D1 (GPIO5)": 5,
    "D2 (GPIO4)": 4,
    "D3 (GPIO0)": 0,
    "D4 (GPIO2)": 2,
    "D5 (GPIO14)": 14,
    "D6 (GPIO12)": 12,
    "D7 (GPIO13)": 13,
    "D8 (GPIO15)": 15
}

# Initialize all pins as OUT and set them HIGH (turns off active-low LEDs)
pins = {}
for name, pin_num in gpios.items():
    try:
        pins[name] = machine.Pin(pin_num, machine.Pin.OUT)
        pins[name].value(1) 
    except:
        pass

time.sleep(1)

# Scan through each pin one by one
for name, pin in pins.items():
    print("TESTING PIN:", name)
    # Blink 3 times
    for _ in range(3):
        pin.value(0) # LOW (turns ON active-low, turns OFF active-high)
        time.sleep(0.5)
        pin.value(1) # HIGH (turns OFF active-low, turns ON active-high)
        time.sleep(0.5)

print("SCAN COMPLETED")
"""
    
    print("Sending diagnostic scanner program to NodeMCU...")
    for line in scan_code.strip().split('\n'):
        ser.write(line.encode('utf-8') + b'\r\n')
        time.sleep(0.05)
        
    # Read output as it runs
    print("\n--- Diagnostic Scanner Output ---")
    start_time = time.time()
    while time.time() - start_time < 35:
        if ser.in_waiting > 0:
            data = ser.read(ser.in_waiting).decode('utf-8', errors='ignore')
            print(data, end='')
        time.sleep(0.1)
        
    ser.close()
    print("Diagnostic closed.")
except Exception as e:
    print(f"Error: {e}")
