import serial
import time

try:
    print("Opening COM3...")
    ser = serial.Serial('COM3', 115200, timeout=2)
    time.sleep(1)
    
    print("Interrupting board (Ctrl+C)...")
    ser.write(b'\x03')
    time.sleep(0.5)
    ser.write(b'\x03')
    time.sleep(0.5)
    
    print("Entering Raw REPL (Ctrl+A)...")
    ser.write(b'\x01')
    time.sleep(0.5)
    ser.read(ser.in_waiting)
    
    print("Sending blink loop code...")
    # MicroPython code to blink D0/D1 and D2/D3 20 times (40 seconds total)
    blink_code = (
        "import machine, time\n"
        "white_gnd = machine.Pin(5, machine.Pin.OUT)\n"
        "white_gnd.value(0)\n"
        "green_gnd = machine.Pin(0, machine.Pin.OUT)\n"
        "green_gnd.value(0)\n"
        "led1 = machine.Pin(16, machine.Pin.OUT)\n"
        "led2 = machine.Pin(4, machine.Pin.OUT)\n"
        "for i in range(20):\n"
        "    led1.value(1)\n"
        "    led2.value(1)\n"
        "    print('PULSE HIGH ' + str(i))\n"
        "    time.sleep(1.0)\n"
        "    led1.value(0)\n"
        "    led2.value(0)\n"
        "    print('PULSE LOW ' + str(i))\n"
        "    time.sleep(1.0)\n"
        "led1.value(0)\n"
        "led2.value(0)\n"
    )
    
    ser.write(blink_code.encode('utf-8'))
    time.sleep(0.5)
    
    print("Starting blink loop (Ctrl+D)...")
    ser.write(b'\x04')
    
    print("Monitoring output. Try wiggling/flipping LEDs now!")
    start_time = time.time()
    while time.time() - start_time < 42:
        if ser.in_waiting:
            line = ser.read(ser.in_waiting).decode('utf-8', errors='ignore')
            print(line, end="")
        time.sleep(0.5)
        
    print("\nPulse test complete. Soft rebooting board...")
    ser.write(b'\x02') # Exit raw REPL
    time.sleep(0.5)
    ser.write(b'\x04') # Soft reset
    time.sleep(0.5)
    ser.close()
    print("Closed port.")
except Exception as e:
    print(f"Blink test error: {e}")
