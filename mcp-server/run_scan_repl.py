import serial
import time

try:
    print("Opening COM3...")
    ser = serial.Serial('COM3', 115200, timeout=2)
    time.sleep(1)
    
    # Break any running loop
    print("Interrupting board...")
    ser.write(b'\x03')
    time.sleep(0.5)
    ser.write(b'\x03')
    time.sleep(0.5)
    
    # Enter Raw REPL (Ctrl+A)
    print("Entering Raw REPL mode...")
    ser.write(b'\x01')
    time.sleep(0.5)
    
    # Clear buffer
    ser.read(ser.in_waiting)
    
    # The scan code
    scan_code = """
import machine
import time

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

pins = {}
for name, pin_num in gpios.items():
    try:
        pins[name] = machine.Pin(pin_num, machine.Pin.OUT)
        pins[name].value(1) # Start with all pins HIGH (OFF for active-low)
    except:
        pass

print("ALL PINS SET HIGH")
time.sleep(1)

for name, pin in pins.items():
    print("BLINKING PIN:", name)
    for _ in range(3):
        pin.value(0) # LOW (turns ON active-low, turns OFF active-high)
        time.sleep(0.4)
        pin.value(1) # HIGH (turns OFF active-low, turns ON active-high)
        time.sleep(0.4)

print("SCAN COMPLETED")
"""
    
    print("Sending scan code...")
    ser.write(scan_code.encode('utf-8'))
    time.sleep(0.5)
    
    # Trigger execution (Ctrl+D)
    print("Executing script...")
    ser.write(b'\x04')
    
    # Read output
    print("\n--- Diagnostic Scanner Output ---")
    start_time = time.time()
    while time.time() - start_time < 40:
        if ser.in_waiting > 0:
            text = ser.read(ser.in_waiting).decode('utf-8', errors='ignore')
            print(text, end='')
        time.sleep(0.1)
        
    # Exit Raw REPL (Ctrl+B)
    ser.write(b'\x02')
    ser.close()
    print("\nDiagnostic closed.")
except Exception as e:
    print(f"Error: {e}")
