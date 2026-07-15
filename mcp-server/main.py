import machine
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
