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

# Initialize all pins as OUT and set them HIGH (turns off active-low LEDs)
pins = {}
for name, pin_num in gpios.items():
    try:
        pins[name] = machine.Pin(pin_num, machine.Pin.OUT)
        pins[name].value(1)
        print("Initialized", name)
    except Exception as e:
        print("Error initializing", name, ":", e)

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
